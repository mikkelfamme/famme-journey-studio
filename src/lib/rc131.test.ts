import { describe, expect, it } from 'vitest';
import type { Journey, JourneyNode, Workspace } from '../types/domain';
import { CURRENT_MODEL_REVISION, normalizeWorkspace } from './migrate';
import { createWorkspace } from './workspace';
import { createDemoWorkspace } from './demo';
import { validateJourney, validateMeasurementSetup } from './health';
import { dataLayerSnippet, hostOf, measurementPlanCsv, measurementPlanMarkdown, measurementPlanRows, utmQuery, cleanHost } from './measurement';
import { simulateJourney } from './simulation';
import { emotionCurve, iceScore, sortBacklog, createBacklogItem } from './experience';
import { parseJourneyData } from './journeyFiles';
import { NODE_TYPE_DEFINITIONS } from './nodeTypes';
import { systemTemplates } from './templates';

function n(id: string, type: string, extra: Record<string, unknown> = {}, x = 0): JourneyNode {
  return { id, type: 'journey', position: { x, y: 0 }, data: { label: id, type, stage: 'middle', tracking: [], creatives: [], annotations: [], ...extra } } as unknown as JourneyNode;
}

function journey(nodes: JourneyNode[], edges: Array<[string, string, number?]> = [], extra: Partial<Journey> = {}): Journey {
  return {
    id: 'j1', name: 'J', description: '', audience: '', product: '', scope: 'B2C', status: 'draft', primaryConversion: 'Purchase', owner: '', createdAt: '', updatedAt: '',
    nodes, edges: edges.map(([s, t, r], i) => ({ id: `e${i}`, source: s, target: t, ...(r !== undefined ? { data: { expectedRatePct: r } } : {}) })),
    planInputs: {}, crossJourneyLinks: [], annotations: [], versions: [], ...extra
  };
}

function rc13Workspace(): Workspace {
  const ws = createWorkspace({ name: 'Old', organization: 'Org', scope: 'B2C', product: '' }) as Workspace & Record<string, unknown>;
  delete ws.modelRevision;
  delete (ws as Record<string, unknown>).personas;
  delete (ws as Record<string, unknown>).backlog;
  delete (ws as Record<string, unknown>).measurement;
  ws.templates = [];
  const nodes = [
    n('need', 'need'), n('meta', 'meta'), n('ads', 'googleAds'), n('gpt', 'chatgpt'), n('trk', 'tracking'),
    n('lead', 'lead', { tracking: [{ id: 't1', platform: 'Meta Pixel', event: 'Lead', status: 'implemented' }, { id: 't2', platform: 'CAPI', event: 'lead', status: 'validate', note: 'server' }, { id: 't3', platform: 'DataLayer', event: 'generate_lead', status: 'planned' }] }),
    n('book', 'booking'), n('weird', 'somethingElse')
  ];
  ws.journeys = [journey(nodes, [['need', 'meta'], ['meta', 'lead']], {
    versions: [{ id: 'v1', label: 'v1', createdAt: '', snapshot: { ...journey([n('old', 'googleAds')]), } as unknown as Journey }] as unknown as Journey['versions']
  })];
  ws.components = [{ id: 'c1', name: 'Comp', description: '', nodeData: n('c', 'booking').data, createdAt: '', updatedAt: '' }];
  return ws;
}

describe('RC13.1 card-set migration', () => {
  it('converts every retired type without losing information', () => {
    const migrated = normalizeWorkspace(rc13Workspace());
    expect(migrated.modelRevision).toBe(CURRENT_MODEL_REVISION);
    const byId = Object.fromEntries(migrated.journeys[0].nodes.map(node => [node.id, node.data]));
    expect(byId.need).toMatchObject({ type: 'trigger', triggerKind: 'need' });
    expect(byId.meta).toMatchObject({ type: 'touchpoint', platform: 'Meta', mediaType: 'paid' });
    expect(byId.ads).toMatchObject({ type: 'touchpoint', platform: 'Google Ads', mediaType: 'paid' });
    expect(byId.gpt).toMatchObject({ type: 'touchpoint', platform: 'ChatGPT', mediaType: 'earned' });
    expect(byId.trk.type).toBe('trackingPoint');
    expect(byId.lead).toMatchObject({ type: 'conversion', conversionKind: 'lead' });
    expect(byId.book).toMatchObject({ type: 'conversion', conversionKind: 'booking' });
    expect(byId.weird.type).toBe('note');
    // CAPI row merged into the Meta Pixel row with the same event; DataLayer renamed.
    expect(byId.lead.tracking).toHaveLength(2);
    expect(byId.lead.tracking[0]).toMatchObject({ platform: 'Meta Pixel', capi: true });
    expect(byId.lead.tracking[0].note).toContain('server');
    expect(byId.lead.tracking[1].platform).toBe('GTM / dataLayer');
    // Saved versions and library components are migrated too.
    expect(migrated.journeys[0].versions[0].snapshot.nodes[0].data.type).toBe('touchpoint');
    expect(migrated.components[0].nodeData).toMatchObject({ type: 'conversion', conversionKind: 'booking' });
    expect(migrated.personas).toEqual([]);
    expect(migrated.backlog).toEqual([]);
    expect(migrated.measurement.domains).toEqual([]);
  });

  it('is idempotent', () => {
    const once = normalizeWorkspace(rc13Workspace());
    expect(normalizeWorkspace(structuredClone(once))).toEqual(once);
  });

  it('only writes current types and adds new built-in templates once', () => {
    const migrated = normalizeWorkspace(rc13Workspace());
    const valid = new Set(NODE_TYPE_DEFINITIONS.map(item => item.type));
    for (const node of migrated.journeys[0].nodes) expect(valid.has(node.data.type)).toBe(true);
    expect(migrated.templates.length).toBe(systemTemplates.length);
    expect(normalizeWorkspace(migrated).templates.length).toBe(systemTemplates.length);
  });

  it('migrates imported journey files', () => {
    const imported = parseJourneyData({ schema: 'journey-studio-journey-v1', journey: journey([n('a', 'googleAds'), n('b', 'lead')], [['a', 'b']]) });
    expect(imported.nodes.map(node => node.data.type)).toEqual(['touchpoint', 'conversion']);
  });
});

describe('measurement health', () => {
  it('flags conversions of every kind without an event (lead and booking included)', () => {
    const issues = validateJourney(journey([n('l', 'conversion', { conversionKind: 'lead' }), n('b', 'conversion', { conversionKind: 'booking' })]));
    expect(issues.filter(i => i.code === 'conversionWithoutEvent')).toHaveLength(2);
  });

  it('flags missing consent, missing dedup key and invalid GA4 names', () => {
    const node = n('p', 'conversion', { tracking: [
      { id: 'a', platform: 'GA4', event: 'google_purchase', status: 'planned', keyEvent: true },
      { id: 'b', platform: 'Meta Pixel', event: 'Purchase', status: 'planned', capi: true, consent: ['ad_storage'] }
    ] });
    const codes = validateJourney(journey([node])).map(i => i.code);
    expect(codes).toContain('eventWithoutConsent');
    expect(codes).toContain('capiWithoutDedup');
    expect(codes).toContain('ga4InvalidName');
  });

  it('accepts a touchpoint measured by UTM template', () => {
    const tp = n('t', 'touchpoint', { platform: 'Meta', utm: { source: 'facebook', medium: 'paid_social', campaign: 'x' } });
    expect(validateJourney(journey([tp])).map(i => i.code)).not.toContain('touchpointWithoutUtm');
  });

  it('detects cross-domain steps and missing referral exclusions', () => {
    const ws = createWorkspace({ name: 'W', organization: '', scope: 'B2C', product: '' });
    ws.measurement.domains = [{ id: '1', host: 'site.dk', role: 'site' }, { id: '2', host: 'shop.site.dk', role: 'shop' }];
    ws.journeys = [journey([n('lp', 'landingPage', { url: 'https://www.site.dk/a' }), n('co', 'shopCheckout', { url: 'https://shop.site.dk/checkout' })], [['lp', 'co']])];
    expect(validateJourney(ws.journeys[0], ws).map(i => i.code)).toContain('crossDomainStep');
    const setup = validateMeasurementSetup(ws).map(i => i.code);
    expect(setup).toContain('crossDomainMissing');
    expect(setup).toContain('referralMissing');
    ws.measurement.crossDomainConfigured = true;
    ws.measurement.referralExclusions = ['nets.eu'];
    expect(validateJourney(ws.journeys[0], ws).map(i => i.code)).not.toContain('crossDomainStep');
    expect(validateMeasurementSetup(ws).map(i => i.code)).not.toContain('referralMissing');
  });
});

describe('measurement plan export', () => {
  it('lists events and gaps, neutralises formulas and keeps Danish characters', () => {
    const ws = createDemoWorkspace();
    ws.journeys[0].nodes[0].data.label = '=Køb æøå';
    const page = ws.journeys[0].nodes.find(node => node.data.type === 'landingPage')!;
    page.data.tracking = [];
    const rows = measurementPlanRows(ws);
    expect(rows.some(row => row.event === 'purchase')).toBe(true);
    expect(rows.some(row => row.status === 'gap' && row.nodeId === page.id)).toBe(true);
    const csv = measurementPlanCsv(rows);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).not.toContain('"=Køb');
    const md = measurementPlanMarkdown(ws, rows);
    expect(md).toContain('# Measurement plan');
    expect(md).toContain('dataLayer.push');
  });

  it('builds GA4 ecommerce dataLayer pushes and UTM strings', () => {
    const snippet = dataLayerSnippet({ id: 'x', platform: 'GA4', event: 'purchase', status: 'planned', params: [{ key: 'value', value: '{{v}}' }] });
    expect(snippet).toContain('ecommerce: null');
    expect(snippet).toContain('"value": "{{v}}"');
    expect(utmQuery({ source: 'google', medium: 'cpc', campaign: '{campaign}' })).toBe('utm_source=google&utm_medium=cpc&utm_campaign={campaign}');
    expect(hostOf('https://www.Example.com/x')).toBe('example.com');
    expect(cleanHost('Shop.example.com/path')).toBe('shop.example.com');
  });
});

describe('funnel simulation', () => {
  it('propagates volume along expected rates and splits unknown rates', () => {
    const j = journey([n('a', 'trigger'), n('b', 'landingPage'), n('c', 'conversion', { conversionValue: 100 }), n('d', 'touchpoint'), n('e', 'touchpoint')], [['a', 'b', 50], ['b', 'c', 10], ['a', 'd'], ['a', 'e']], { simulation: { entryVolume: 1000 } });
    const result = simulateJourney(j);
    expect(result.volumes.get('b')).toBe(500);
    expect(result.volumes.get('c')).toBe(50);
    expect(result.volumes.get('d')).toBe(250);
    expect(result.conversions).toBe(50);
    expect(result.conversionValue).toBe(5000);
    expect(result.overallRatePct).toBe(5);
    expect(result.assumedEdgeCount).toBe(2);
  });

  it('ignores loops instead of hanging', () => {
    const j = journey([n('a', 'trigger'), n('b', 'landingPage'), n('c', 'conversion')], [['a', 'b', 80], ['b', 'c', 50], ['c', 'b', 10]], { simulation: { entryVolume: 100 } });
    const result = simulateJourney(j);
    expect(result.ignoredEdgeIds).toHaveLength(1);
    expect(result.conversions).toBe(40);
  });
});

describe('experience and backlog', () => {
  it('orders steps and finds the lowest emotion', () => {
    const j = journey([n('b', 'decision', { emotion: -2 }, 300), n('a', 'trigger', { emotion: 1 }, 0), n('note', 'note', { emotion: 2 }, 100)]);
    const curve = emotionCurve(j);
    expect(curve.steps.map(s => s.id)).toEqual(['a', 'b']);
    expect(curve.lowest?.node.id).toBe('b');
  });

  it('ranks backlog by status then ICE', () => {
    const a = createBacklogItem({ title: 'a', impact: 5, confidence: 5, ease: 5 });
    const b = createBacklogItem({ title: 'b', impact: 1, confidence: 1, ease: 1, status: 'doing' });
    expect(iceScore(a)).toBe(125);
    expect(sortBacklog([a, b]).map(item => item.title)).toEqual(['b', 'a']);
  });
});
