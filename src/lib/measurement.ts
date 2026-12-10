import type { ConsentSignal, Journey, JourneyNode, JourneyNodeData, TrackingDefinition, UtmTemplate, Workspace } from '../types/domain';
import { defaultConsentFor, isGa4Platform, isGoogleAdsPlatform, isMetaPlatform, needsMeasurement } from './nodeTypes';

/** Lower-case host without "www.", or '' when the value is not an absolute http(s) URL. */
export function hostOf(value?: string): string {
  if (!value) return '';
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Hosts used by node URLs and creative final URLs across the workspace. */
export function workspaceHosts(workspace: Workspace): string[] {
  const hosts = new Set<string>();
  for (const journey of workspace.journeys) {
    for (const node of journey.nodes) {
      const host = hostOf(node.data.url);
      if (host) hosts.add(host);
      for (const creative of node.data.creatives) { const h = hostOf(creative.finalUrl); if (h) hosts.add(h); }
    }
  }
  return [...hosts].sort();
}

/** Accepts "https://shop.example.com/path", "www.example.com" or "example.com" and returns the bare host. */
export function cleanHost(value: string): string {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return '';
  return hostOf(/^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`) || '';
}

export const COMMON_PAYMENT_GATEWAYS = ['checkout.stripe.com', 'paypal.com', 'mobilepay.dk', 'nets.eu', 'dibspayment.eu', 'checkout.dibspayment.eu', 'quickpay.net', 'adyen.com', 'klarna.com', 'vipps.no'];

export function applyConsentDefaults(data: JourneyNodeData): JourneyNodeData {
  return { ...data, tracking: data.tracking.map(row => row.consent && row.consent.length ? row : { ...row, consent: defaultConsentFor(row.platform) }) };
}

const GA4_ECOMMERCE_EVENTS = new Set(['view_item_list', 'select_item', 'view_item', 'add_to_cart', 'remove_from_cart', 'view_cart', 'begin_checkout', 'add_shipping_info', 'add_payment_info', 'purchase', 'refund', 'view_promotion', 'select_promotion', 'add_to_wishlist']);

function paramLines(row: TrackingDefinition, indent: string): string[] {
  return (row.params ?? []).filter(param => param.key.trim()).map(param => `${indent}${JSON.stringify(param.key.trim())}: ${JSON.stringify(param.value)}`);
}

/**
 * dataLayer push the developer implements on the site. GA4 ecommerce events put their
 * parameters in `ecommerce`; other events use `event_params`, which GTM maps to tag fields.
 */
export function dataLayerSnippet(row: TrackingDefinition): string {
  const event = row.event.trim() || 'event_name';
  const dedup = isMetaPlatform(row.platform) && row.capi && row.dedupKey ? `,\n  event_id: ${JSON.stringify(`{{${row.dedupKey}}}`)}` : '';
  const ecommerce = GA4_ECOMMERCE_EVENTS.has(event);
  const lines = paramLines(row, ecommerce ? '    ' : '  ');
  const body = !lines.length ? '' : ecommerce ? `,\n  ecommerce: {\n${lines.join(',\n')}\n  }` : `,\n${lines.join(',\n')}`;
  const reset = ecommerce ? 'window.dataLayer.push({ ecommerce: null });\n' : '';
  return `window.dataLayer = window.dataLayer || [];\n${reset}window.dataLayer.push({\n  event: ${JSON.stringify(event)}${body}${dedup}\n});`;
}

export function defaultGtmTrigger(row: TrackingDefinition): string {
  return row.gtmTrigger?.trim() || (row.event.trim() ? `Custom Event – ${row.event.trim()}` : '');
}

export function utmQuery(utm?: UtmTemplate): string {
  if (!utm) return '';
  const pairs: Array<[string, string | undefined]> = [['utm_source', utm.source], ['utm_medium', utm.medium], ['utm_campaign', utm.campaign], ['utm_content', utm.content], ['utm_term', utm.term]];
  return pairs.filter(([, value]) => value && value.trim()).map(([key, value]) => `${key}=${encodeURIComponent(value!.trim()).replace(/%7B/g, '{').replace(/%7D/g, '}')}`).join('&');
}

export function utmUrl(base: string | undefined, utm?: UtmTemplate): string {
  const query = utmQuery(utm);
  if (!query) return base ?? '';
  if (!base) return `?${query}`;
  return `${base}${base.includes('?') ? '&' : '?'}${query}`;
}

export interface MeasurementPlanRow {
  journey: string;
  journeyId: string;
  step: string;
  nodeId: string;
  stepType: string;
  stage: string;
  channel: string;
  platform: string;
  event: string;
  parameters: string;
  keyEvent: string;
  gtmTrigger: string;
  dataLayer: string;
  metaCapi: string;
  dedupKey: string;
  adsConversion: string;
  enhancedConversions: string;
  consent: string;
  utm: string;
  url: string;
  status: string;
  owner: string;
  note: string;
}

function orderedNodes(journey: Journey): JourneyNode[] {
  const stageRank = { top: 0, middle: 1, bottom: 2, lifecycle: 3 } as const;
  return [...journey.nodes].sort((a, b) => stageRank[a.data.stage] - stageRank[b.data.stage] || a.position.x - b.position.x || a.position.y - b.position.y);
}

/** One row per tracking signal, plus one row per measurable step that has no signal yet (a gap). */
export function measurementPlanRows(workspace: Workspace, journeyIds?: string[]): MeasurementPlanRow[] {
  const rows: MeasurementPlanRow[] = [];
  for (const journey of workspace.journeys) {
    if (journeyIds && !journeyIds.includes(journey.id)) continue;
    for (const node of orderedNodes(journey)) {
      const d = node.data;
      const base = {
        journey: journey.name, journeyId: journey.id, step: d.label, nodeId: node.id, stepType: d.type, stage: d.stage,
        channel: d.platform ?? '', utm: utmQuery(d.utm), url: d.url ?? '', owner: d.owner ?? journey.owner ?? ''
      };
      if (d.tracking.length === 0) {
        if (needsMeasurement(d)) rows.push({ ...base, platform: '', event: '', parameters: '', keyEvent: '', gtmTrigger: '', dataLayer: '', metaCapi: '', dedupKey: '', adsConversion: '', enhancedConversions: '', consent: '', status: d.utm ? 'utm only' : 'gap', note: d.utm ? '' : 'No measurement defined' });
        continue;
      }
      for (const row of d.tracking) {
        const ga4 = isGa4Platform(row.platform);
        const meta = isMetaPlatform(row.platform);
        const ads = isGoogleAdsPlatform(row.platform);
        rows.push({
          ...base,
          platform: row.platform,
          event: row.event,
          parameters: (row.params ?? []).filter(p => p.key.trim()).map(p => `${p.key}=${p.value}`).join('; '),
          keyEvent: ga4 ? (row.keyEvent ? 'yes' : 'no') : '',
          gtmTrigger: /gtm|datalayer|ga4|meta|google ads|tiktok|linkedin|microsoft/i.test(row.platform) ? defaultGtmTrigger(row) : '',
          dataLayer: ga4 || /gtm|datalayer/i.test(row.platform) ? dataLayerSnippet(row) : '',
          metaCapi: meta ? (row.capi ? 'yes' : 'no') : '',
          dedupKey: meta ? row.dedupKey ?? '' : '',
          adsConversion: ads ? [row.conversionAction, row.conversionRole].filter(Boolean).join(' · ') : '',
          enhancedConversions: ads ? (row.enhancedConversions ? 'yes' : 'no') : '',
          consent: (row.consent ?? []).join(' + '),
          status: row.status,
          note: row.note ?? ''
        });
      }
    }
  }
  return rows;
}

const CSV_COLUMNS: Array<[keyof MeasurementPlanRow, string]> = [
  ['journey', 'Journey'], ['step', 'Step'], ['stepType', 'Step type'], ['stage', 'Stage'], ['channel', 'Channel'], ['platform', 'Platform'],
  ['event', 'Event'], ['parameters', 'Parameters'], ['keyEvent', 'GA4 key event'], ['gtmTrigger', 'GTM trigger'], ['dataLayer', 'dataLayer push'],
  ['metaCapi', 'Meta CAPI'], ['dedupKey', 'Dedup key (event_id)'], ['adsConversion', 'Google Ads conversion'], ['enhancedConversions', 'Enhanced conversions'],
  ['consent', 'Consent signals'], ['utm', 'UTM template'], ['url', 'URL'], ['status', 'Status'], ['owner', 'Owner'], ['note', 'Note'], ['nodeId', 'Step ID']
];

function csvCell(value: string): string {
  // Neutralise spreadsheet formulas and quote every cell.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function measurementPlanCsv(rows: MeasurementPlanRow[]): string {
  const header = CSV_COLUMNS.map(([, label]) => csvCell(label)).join(';');
  const body = rows.map(row => CSV_COLUMNS.map(([key]) => csvCell(String(row[key] ?? ''))).join(';'));
  // BOM so Excel opens UTF-8 (æ, ø, å) correctly; semicolon works in Danish Excel.
  return `﻿${[header, ...body].join('\r\n')}\r\n`;
}

function md(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
}

export function measurementPlanMarkdown(workspace: Workspace, rows: MeasurementPlanRow[], generatedAt = new Date()): string {
  const m = workspace.measurement;
  const lines: string[] = [
    `# Measurement plan – ${workspace.name}`,
    '',
    `${workspace.organization ? `${workspace.organization} · ` : ''}Generated ${generatedAt.toISOString().slice(0, 10)} with Journey Studio. Status values: planned, validate, missing, implemented. "gap" means the step has no measurement yet.`,
    '',
    '## Setup',
    '',
    `| Setting | Value |`,
    `| --- | --- |`,
    `| GA4 measurement ID | ${md(m.ga4MeasurementId || '–')} |`,
    `| GTM container | ${md(m.gtmContainerId || '–')} |`,
    `| Meta Pixel ID | ${md(m.metaPixelId || '–')} |`,
    `| Google Ads ID | ${md(m.googleAdsId || '–')} |`,
    `| Consent platform | ${md(m.consentPlatform || '–')} |`,
    `| Consent mode v2 | ${m.consentMode || 'not documented'} |`,
    `| Domains | ${md(m.domains.map(d => `${d.host} (${d.role})`).join(', ') || '–')} |`,
    `| Cross-domain configured | ${m.crossDomainConfigured ? 'yes' : 'no'} |`,
    `| Unwanted referrals (payment gateways) | ${md(m.referralExclusions.join(', ') || '–')} |`,
    ''
  ];
  if (m.notes.trim()) lines.push('### Notes', '', m.notes.trim(), '');
  const journeys = [...new Set(rows.map(row => row.journeyId))];
  for (const journeyId of journeys) {
    const journeyRows = rows.filter(row => row.journeyId === journeyId);
    lines.push(`## ${journeyRows[0].journey}`, '');
    lines.push('| Step | Platform | Event | Parameters | Trigger / flags | Consent | Status |', '| --- | --- | --- | --- | --- | --- | --- |');
    for (const row of journeyRows) {
      const flags = [row.gtmTrigger, row.keyEvent === 'yes' ? 'key event' : '', row.metaCapi === 'yes' ? `CAPI${row.dedupKey ? ` (dedup: ${row.dedupKey})` : ''}` : '', row.adsConversion, row.enhancedConversions === 'yes' ? 'enhanced conversions' : '', row.utm ? `UTM: ${row.utm}` : ''].filter(Boolean).join('<br>');
      lines.push(`| ${md(row.step)} | ${md(row.platform || '–')} | ${md(row.event ? `\`${row.event}\`` : '–')} | ${md(row.parameters || '–')} | ${md(flags || '–')} | ${md(row.consent || '–')} | ${md(row.status)} |`);
    }
    const snippets = journeyRows.filter(row => row.dataLayer);
    if (snippets.length) {
      lines.push('', '### dataLayer pushes', '');
      for (const row of snippets) lines.push(`**${row.step} – ${row.event}**`, '', '```js', row.dataLayer, '```', '');
    }
    lines.push('');
  }
  return lines.join('\n');
}

export interface MeasurementCoverage {
  measurable: number;
  measured: number;
  conversions: number;
  conversionsMeasured: number;
  events: number;
  eventsWithConsent: number;
  implemented: number;
  pct: number;
}

export function measurementCoverage(journeys: Journey[]): MeasurementCoverage {
  let measurable = 0, measured = 0, conversions = 0, conversionsMeasured = 0, events = 0, eventsWithConsent = 0, implemented = 0;
  for (const journey of journeys) for (const node of journey.nodes) {
    const d = node.data;
    if (needsMeasurement(d)) { measurable++; if (d.tracking.length || (d.type === 'touchpoint' && d.utm)) measured++; }
    if (d.type === 'conversion') { conversions++; if (d.tracking.length) conversionsMeasured++; }
    for (const row of d.tracking) {
      events++;
      if (/^(crm|manual|bigquery|other)$/i.test(row.platform) || (row.consent && row.consent.length)) eventsWithConsent++;
      if (row.status === 'implemented') implemented++;
    }
  }
  return { measurable, measured, conversions, conversionsMeasured, events, eventsWithConsent, implemented, pct: measurable ? Math.round((measured / measurable) * 100) : 100 };
}

export const CONSENT_LABEL: Record<ConsentSignal, string> = {
  analytics_storage: 'analytics_storage',
  ad_storage: 'ad_storage',
  ad_user_data: 'ad_user_data',
  ad_personalization: 'ad_personalization'
};
