import type { Annotation, BacklogItem, ComponentDefinition, ConversionKind, Journey, JourneyNode, JourneyNodeData, JourneyTemplate, JourneyVersion, MeasurementSettings, Persona, TrackingDefinition, Workspace } from '../types/domain';
import { defaultMetricDictionary, ensureMetricDictionary } from './performance';
import { normalizeJourneyEdgeHandles } from './flowHandles';
import { CONSENT_SIGNALS, isJourneyNodeType, mediaTypeForPlatform, normalizeTrackingPlatform } from './nodeTypes';
import { systemTemplates } from './templates';

const now = () => new Date().toISOString();

/** Data-model revision written by this version. 1 = up to RC13, 2 = RC13.1 card set and measurement layer. */
export const CURRENT_MODEL_REVISION = 2;

export function workspaceModelRevision(workspace: { modelRevision?: unknown }): number {
  return typeof workspace.modelRevision === 'number' && workspace.modelRevision > 0 ? workspace.modelRevision : 1;
}

const LEGACY_CHANNELS: Record<string, string> = { meta: 'Meta', googleAds: 'Google Ads', chatgpt: 'ChatGPT' };
const LEGACY_CONVERSIONS: Record<string, ConversionKind> = { lead: 'lead', booking: 'booking' };

/** Converts pre-RC13.1 node types to the consolidated card set without losing information. */
function migrateNodeType(data: JourneyNodeData): JourneyNodeData {
  const raw = String((data as { type?: unknown }).type ?? '');
  if (raw in LEGACY_CHANNELS) {
    const platform = data.platform || LEGACY_CHANNELS[raw];
    return { ...data, type: 'touchpoint', platform, mediaType: data.mediaType ?? (raw === 'chatgpt' ? 'earned' : 'paid') };
  }
  if (raw in LEGACY_CONVERSIONS) return { ...data, type: 'conversion', conversionKind: data.conversionKind ?? LEGACY_CONVERSIONS[raw] };
  if (raw === 'need') return { ...data, type: 'trigger', triggerKind: data.triggerKind ?? 'need' };
  if (raw === 'tracking') return { ...data, type: 'trackingPoint' };
  if (raw === 'conversion') return { ...data, conversionKind: data.conversionKind ?? 'purchase' };
  if (raw === 'touchpoint') return { ...data, mediaType: data.mediaType ?? mediaTypeForPlatform(data.platform) };
  if (isJourneyNodeType(raw)) return data;
  return { ...data, type: 'note' };
}

/**
 * Normalizes tracking rows. Earlier versions modelled the Meta Conversions API as its own
 * platform ("CAPI"); it is now a property of the Meta Pixel row so deduplication can be checked.
 */
function normalizeTracking(rows: unknown): TrackingDefinition[] {
  if (!Array.isArray(rows)) return [];
  const list = rows
    .filter((row): row is TrackingDefinition => Boolean(row) && typeof row === 'object')
    .map(row => {
      const clean: TrackingDefinition = {
        ...row,
        id: row.id || crypto.randomUUID(),
        event: typeof row.event === 'string' ? row.event : '',
        status: (['implemented', 'validate', 'missing', 'planned'] as const).includes(row.status) ? row.status : 'planned'
      };
      if (Array.isArray(row.params)) clean.params = row.params.filter(p => p && typeof p.key === 'string').map(p => ({ key: p.key, value: String(p.value ?? '') }));
      else delete clean.params;
      if (Array.isArray(row.consent)) clean.consent = row.consent.filter(signal => CONSENT_SIGNALS.includes(signal));
      else delete clean.consent;
      return clean;
    });
  const result: TrackingDefinition[] = [];
  for (const row of list) {
    const platform = String(row.platform ?? '');
    if (/^capi$|conversions api/i.test(platform.trim())) {
      const pixel = result.find(item => item.platform === 'Meta Pixel' && item.event.trim().toLowerCase() === row.event.trim().toLowerCase());
      if (pixel) { pixel.capi = true; if (row.note && !pixel.note?.includes(row.note)) pixel.note = [pixel.note, row.note].filter(Boolean).join('\n'); continue; }
      result.push({ ...row, platform: 'Meta Pixel', capi: true });
      continue;
    }
    result.push({ ...row, platform: normalizeTrackingPlatform(platform) });
  }
  return result;
}

export function normalizeNodeData(data: JourneyNodeData): JourneyNodeData {
  const { runtimePerformance: _runtimePerformance, runtimeActualCount: _runtimeActualCount, runtimeActions: _runtimeActions, runtimeStageMismatch: _runtimeStageMismatch, runtimeSimulatedVolume: _runtimeSimulatedVolume, ...persisted } = (data ?? {}) as JourneyNodeData;
  const migrated = migrateNodeType({
    ...persisted,
    label: typeof persisted.label === 'string' ? persisted.label : '',
    stage: (['top', 'middle', 'bottom', 'lifecycle'] as const).includes(persisted.stage) ? persisted.stage : 'middle',
    tracking: normalizeTracking(persisted.tracking),
    creatives: Array.isArray(persisted.creatives) ? persisted.creatives : [],
    annotations: Array.isArray(persisted.annotations) ? persisted.annotations : []
  } as JourneyNodeData);
  if (typeof migrated.emotion === 'number') migrated.emotion = Math.max(-2, Math.min(2, Math.round(migrated.emotion)));
  else delete migrated.emotion;
  return migrated;
}

function normalizeNodes(nodes: JourneyNode[] | undefined): JourneyNode[] {
  return (Array.isArray(nodes) ? nodes : []).map(node => ({ ...node, data: normalizeNodeData(node.data) }));
}

function normalizeVersion(version: JourneyVersion): JourneyVersion {
  const snapshot = version.snapshot ?? ({} as JourneyVersion['snapshot']);
  const nodes = normalizeNodes(snapshot.nodes);
  return {
    ...version,
    snapshot: {
      ...snapshot,
      nodes,
      edges: Array.isArray(snapshot.edges) ? snapshot.edges : [],
      planInputs: snapshot.planInputs ?? {},
      crossJourneyLinks: Array.isArray(snapshot.crossJourneyLinks) ? snapshot.crossJourneyLinks : [],
      annotations: Array.isArray(snapshot.annotations) ? snapshot.annotations : []
    }
  };
}

function normalizeJourney(journey: Journey, personaIds: Set<string>): Journey {
  const nodes = normalizeNodes(journey.nodes);
  const simulation = journey.simulation && typeof journey.simulation === 'object' ? journey.simulation : undefined;
  return {
    ...journey,
    layoutOrientation: journey.layoutOrientation === 'vertical' ? 'vertical' : 'horizontal',
    nodes,
    edges: normalizeJourneyEdgeHandles(nodes, journey.edges ?? []).map(edge => {
      const rate = edge.data?.expectedRatePct;
      if (rate === undefined) return edge;
      const clean = typeof rate === 'number' && Number.isFinite(rate) ? Math.max(0, Math.min(100, rate)) : undefined;
      return { ...edge, data: { ...edge.data, expectedRatePct: clean } };
    }),
    planInputs: journey.planInputs ?? {},
    crossJourneyLinks: Array.isArray(journey.crossJourneyLinks) ? journey.crossJourneyLinks : [],
    annotations: Array.isArray(journey.annotations) ? journey.annotations : [],
    versions: Array.isArray(journey.versions) ? journey.versions.map(normalizeVersion) : [],
    personaIds: Array.isArray(journey.personaIds) ? journey.personaIds.filter(id => personaIds.has(id)) : [],
    simulation
  };
}

function normalizeComponent(raw: ComponentDefinition & { node?: { data?: JourneyNodeData } }): ComponentDefinition {
  const nodeData = raw.nodeData ?? raw.node?.data;
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description ?? '',
    nodeData: normalizeNodeData(nodeData ?? ({ label: raw.name, type: 'note', stage: 'middle', tracking: [], creatives: [], annotations: [] } as JourneyNodeData)),
    createdAt: raw.createdAt ?? now(),
    updatedAt: raw.updatedAt ?? now()
  };
}

export function normalizeTemplate(template: JourneyTemplate, workspace?: Pick<Workspace, 'organization' | 'createdAt' | 'updatedAt'>): JourneyTemplate {
  const nodes = normalizeNodes(template.nodes);
  return {
    ...template,
    version: template.version ?? '1.0.0',
    layoutOrientation: template.layoutOrientation === 'vertical' ? 'vertical' : 'horizontal',
    tags: Array.isArray(template.tags) ? template.tags : [],
    author: template.author ?? (template.system ? 'Journey Studio by Famme' : workspace?.organization || 'Local author'),
    createdAt: template.createdAt ?? workspace?.createdAt ?? now(),
    updatedAt: template.updatedAt ?? workspace?.updatedAt ?? now(),
    nodes,
    edges: normalizeJourneyEdgeHandles(nodes, template.edges ?? [])
  };
}

/**
 * Built-in templates are copied into a workspace when it is created. Built-in templates added
 * in later versions are appended once (matched by systemKey, or by name for older copies).
 * Templates the user already has are never changed.
 */
function withNewSystemTemplates(templates: JourneyTemplate[]): JourneyTemplate[] {
  const keys = new Set(templates.map(template => template.systemKey).filter(Boolean));
  const names = new Set(templates.filter(template => template.system).map(template => template.name));
  const missing = systemTemplates.filter(template => template.systemKey && !keys.has(template.systemKey) && !names.has(template.name));
  return missing.length ? [...templates, ...structuredClone(missing).map(template => normalizeTemplate(template))] : templates;
}

export function defaultMeasurementSettings(): MeasurementSettings {
  return { ga4MeasurementId: '', gtmContainerId: '', metaPixelId: '', googleAdsId: '', consentPlatform: '', consentMode: '', domains: [], crossDomainConfigured: false, referralExclusions: [], notes: '' };
}

function normalizeMeasurement(raw: Partial<MeasurementSettings> | undefined): MeasurementSettings {
  const base = defaultMeasurementSettings();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    consentMode: raw.consentMode === 'advanced' || raw.consentMode === 'basic' ? raw.consentMode : '',
    domains: Array.isArray(raw.domains) ? raw.domains.filter(item => item && typeof item.host === 'string').map(item => ({ id: item.id || crypto.randomUUID(), host: item.host, role: item.role ?? 'site' })) : [],
    crossDomainConfigured: Boolean(raw.crossDomainConfigured),
    referralExclusions: Array.isArray(raw.referralExclusions) ? raw.referralExclusions.filter(item => typeof item === 'string') : []
  };
}

function normalizePersona(raw: Persona): Persona {
  return { ...raw, name: raw.name ?? '', role: raw.role ?? '', description: raw.description ?? '', goals: raw.goals ?? '', needs: raw.needs ?? '', painPoints: raw.painPoints ?? '', channels: raw.channels ?? '', createdAt: raw.createdAt ?? now(), updatedAt: raw.updatedAt ?? now() };
}

const clampScore = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.max(1, Math.min(5, Math.round(value))) : 3;

function normalizeBacklogItem(raw: BacklogItem): BacklogItem {
  return {
    ...raw,
    title: raw.title ?? '',
    detail: raw.detail ?? '',
    source: raw.source ?? 'manual',
    impact: clampScore(raw.impact),
    confidence: clampScore(raw.confidence),
    ease: clampScore(raw.ease),
    status: (['idea', 'planned', 'doing', 'done', 'dropped'] as const).includes(raw.status) ? raw.status : 'idea',
    owner: raw.owner ?? '',
    createdAt: raw.createdAt ?? now(),
    updatedAt: raw.updatedAt ?? now()
  };
}

export function normalizeWorkspace(workspace: Workspace): Workspace {
  const performanceSnapshots = Array.isArray(workspace.performanceSnapshots) ? workspace.performanceSnapshots : [];
  const dictionary = ensureMetricDictionary(Array.isArray(workspace.metricDictionary) ? workspace.metricDictionary : defaultMetricDictionary(), performanceSnapshots);
  const personas = Array.isArray(workspace.personas) ? workspace.personas.filter(item => item && typeof item.id === 'string').map(normalizePersona) : [];
  const personaIds = new Set(personas.map(item => item.id));
  const templates = Array.isArray(workspace.templates) ? workspace.templates.map(template => normalizeTemplate(template, workspace)) : [];
  return {
    ...workspace,
    modelRevision: CURRENT_MODEL_REVISION,
    author: 'Mikkel Famme',
    journeys: Array.isArray(workspace.journeys) ? workspace.journeys.map(journey => normalizeJourney(journey, personaIds)) : [],
    templates: withNewSystemTemplates(templates),
    components: Array.isArray(workspace.components) ? workspace.components.map(c => normalizeComponent(c as ComponentDefinition & { node?: { data?: JourneyNodeData } })) : [],
    performanceSnapshots,
    metricDictionary: dictionary,
    mappingOverrides: Array.isArray(workspace.mappingOverrides) ? workspace.mappingOverrides : [],
    actualPathSnapshots: Array.isArray(workspace.actualPathSnapshots) ? workspace.actualPathSnapshots : [],
    personas,
    backlog: Array.isArray(workspace.backlog) ? workspace.backlog.filter(item => item && typeof item.id === 'string').map(normalizeBacklogItem) : [],
    measurement: normalizeMeasurement(workspace.measurement),
    settings: {
      defaultView: workspace.settings?.defaultView ?? 'journeys',
      showMiniMap: workspace.settings?.showMiniMap ?? true,
      snapToGrid: workspace.settings?.snapToGrid ?? true,
      keyboardShortcuts: workspace.settings?.keyboardShortcuts ?? true,
      showPerformanceOverlay: workspace.settings?.showPerformanceOverlay ?? true,
      activePerformanceSnapshotId: workspace.settings?.activePerformanceSnapshotId,
      comparePerformanceSnapshotId: workspace.settings?.comparePerformanceSnapshotId,
      activeActualPathSnapshotId: workspace.settings?.activeActualPathSnapshotId,
      freshnessThresholdHours: workspace.settings?.freshnessThresholdHours ?? 48,
      onboardingComplete: workspace.settings?.onboardingComplete ?? true,
      demoWorkspace: workspace.settings?.demoWorkspace ?? false,
      language: workspace.settings?.language ?? 'en'
    }
  };
}

export function newAnnotation(kind: Annotation['kind'], text: string): Annotation {
  return { id: crypto.randomUUID(), kind, text, createdAt: now(), done: false };
}
