import type { Edge, Node } from '@xyflow/react';

export type WorkspaceScope = 'B2C' | 'B2B' | 'Mixed';
export type JourneyStatus = 'draft' | 'active' | 'paused' | 'archived';
export type FunnelStage = 'top' | 'middle' | 'bottom' | 'lifecycle';
export type FunnelOrientation = 'horizontal' | 'vertical';
export type NodeBackgroundTone = 'white' | 'green' | 'yellow' | 'red' | 'blue' | 'gray';
export type AnnotationKind = 'comment' | 'decision' | 'todo' | 'hypothesis';
export type JourneyNodeType =
  | 'trigger'
  | 'audienceSegment'
  | 'customerStep'
  | 'decision'
  | 'touchpoint'
  | 'landingPage'
  | 'shopCheckout'
  | 'physicalVisit'
  | 'cta'
  | 'trackingPoint'
  | 'conversion'
  | 'exclusion'
  | 'crm'
  | 'note';

/** Node types used before RC13.1. They are migrated on load and never written again. */
export type LegacyJourneyNodeType = 'need' | 'meta' | 'googleAds' | 'chatgpt' | 'tracking' | 'lead' | 'booking';

export type TriggerKind = 'need' | 'search' | 'season' | 'event' | 'lifeEvent' | 'reactivation' | 'other';
export type MediaType = 'paid' | 'owned' | 'earned' | 'shared';
export type ContentKind = 'landingPage' | 'article' | 'video' | 'form' | 'app' | 'pdf' | 'other';
export type ConversionKind = 'purchase' | 'lead' | 'booking' | 'signup' | 'micro' | 'other';
export type ConsentSignal = 'analytics_storage' | 'ad_storage' | 'ad_user_data' | 'ad_personalization';

export type MappingQuality = 'direct' | 'proxy' | 'unmapped';
export type MetricUnit = 'count' | 'currency' | 'percent' | 'duration' | 'ratio' | 'number';
export type MetricRole = 'acquisition' | 'engagement' | 'conversion' | 'revenue' | 'efficiency' | 'quality' | 'other';
export type MetricDirection = 'higher' | 'lower' | 'neutral';

export interface TrackingParameter {
  key: string;
  value: string;
}

/**
 * One measurement signal on a touchpoint. Everything after `note` was added in RC13.1
 * and is optional, so tracking rows from older workspaces stay valid.
 */
export interface TrackingDefinition {
  id: string;
  platform: string;
  event: string;
  status: 'implemented' | 'validate' | 'missing' | 'planned';
  note?: string;
  /** GA4 event parameters or Meta custom data. */
  params?: TrackingParameter[];
  /** GA4: mark the event as a key event. */
  keyEvent?: boolean;
  /** GTM trigger that fires the tag, e.g. "Custom Event - purchase". */
  gtmTrigger?: string;
  /** Meta: the same event is also sent server-side through the Conversions API. */
  capi?: boolean;
  /** Meta: event_id used to deduplicate Pixel and Conversions API events. */
  dedupKey?: string;
  /** Google Ads: the conversion action this signal feeds. */
  conversionAction?: string;
  conversionRole?: 'primary' | 'secondary';
  enhancedConversions?: boolean;
  /** Consent mode v2 signals that must be granted before the tag may use full data. */
  consent?: ConsentSignal[];
}

export interface UtmTemplate {
  source: string;
  medium: string;
  campaign: string;
  content?: string;
  term?: string;
}

export interface CreativeDefinition {
  id: string;
  format: string;
  name: string;
  imageUrl?: string;
  imageDataUrl?: string;
  message?: string;
  headline?: string;
  description?: string;
  cta?: string;
  finalUrl?: string;
  audience?: string;
  status?: 'draft' | 'ready' | 'live' | 'paused';
}

export interface Annotation {
  id: string;
  kind: AnnotationKind;
  text: string;
  done?: boolean;
  createdAt: string;
}

export interface RuntimePerformanceSummary {
  source: string;
  quality: MappingQuality;
  metrics: Array<{ key: string; label: string; formatted: string }>;
}

export interface JourneyNodeData extends Record<string, unknown> {
  label: string;
  type: JourneyNodeType;
  stage: FunnelStage;
  backgroundTone?: NodeBackgroundTone;
  description?: string;
  customerNeed?: string;
  communicationTask?: string;
  channel?: string;
  primaryCta?: string;
  landingPage?: string;
  url?: string;
  tracking: TrackingDefinition[];
  creatives: CreativeDefinition[];
  annotations: Annotation[];
  componentId?: string;
  componentSyncedAt?: string;
  /** RC13.1 marketing fields (all optional). */
  triggerKind?: TriggerKind;
  platform?: string;
  mediaType?: MediaType;
  contentKind?: ContentKind;
  conversionKind?: ConversionKind;
  conversionValue?: number;
  conversionPrimary?: boolean;
  owner?: string;
  kpi?: string;
  kpiTarget?: string;
  /** Customer emotion at this step, -2 (very negative) to +2 (very positive). */
  emotion?: number;
  painPoints?: string;
  contentAsset?: string;
  utm?: UtmTemplate;
  /** The user has confirmed this step needs no measurement. */
  measurementNotNeeded?: boolean;
  runtimePerformance?: RuntimePerformanceSummary;
  runtimeActualCount?: number;
  runtimeActions?: { duplicate?: () => void; delete?: () => void };
  runtimeStageMismatch?: boolean;
  runtimeSimulatedVolume?: number;
}

export type JourneyNode = Node<JourneyNodeData, 'journey'>;
export interface JourneyEdgeData extends Record<string, unknown> {
  label?: string;
  condition?: string;
  signal?: string;
  timing?: string;
  comment?: string;
  connectionStyle?: 'arrow' | 'attached';
  routeLane?: number;
  /** Funnel simulation: expected share (0-100) of the source volume that continues here. */
  expectedRatePct?: number;
}
export type JourneyEdge = Edge<JourneyEdgeData>;

export interface JourneyPlanInputs {
  objective?: string;
  primaryMessage?: string;
  successCriteria?: string;
  dependencies?: string;
}

export interface JourneySimulation {
  /** Expected number of people entering the journey in the simulated period. */
  entryVolume?: number;
  periodLabel?: string;
  /** Average value per conversion, used when a conversion node has no own value. */
  averageValue?: number;
  currency?: string;
}

export interface CrossJourneyLink {
  id: string;
  sourceNodeId: string;
  targetJourneyId: string;
  targetNodeId?: string;
  label: string;
  condition?: string;
  audience?: string;
  window?: string;
  exitRule?: string;
}

export interface JourneyVersionSnapshot {
  name: string;
  description: string;
  audience: string;
  product: string;
  scope: WorkspaceScope;
  status: JourneyStatus;
  primaryConversion: string;
  owner: string;
  layoutOrientation?: FunnelOrientation;
  nodes: JourneyNode[];
  edges: JourneyEdge[];
  planInputs: JourneyPlanInputs;
  crossJourneyLinks: CrossJourneyLink[];
  annotations: Annotation[];
}

export interface JourneyVersion {
  id: string;
  label: string;
  note?: string;
  createdAt: string;
  snapshot: JourneyVersionSnapshot;
}

export interface Journey {
  id: string;
  name: string;
  description: string;
  audience: string;
  product: string;
  scope: WorkspaceScope;
  status: JourneyStatus;
  primaryConversion: string;
  owner: string;
  layoutOrientation?: FunnelOrientation;
  createdAt: string;
  updatedAt: string;
  nodes: JourneyNode[];
  edges: JourneyEdge[];
  planInputs: JourneyPlanInputs;
  crossJourneyLinks: CrossJourneyLink[];
  annotations: Annotation[];
  versions: JourneyVersion[];
  personaIds?: string[];
  simulation?: JourneySimulation;
}

export interface JourneyTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  scope: WorkspaceScope;
  system: boolean;
  version: string;
  tags: string[];
  author: string;
  createdAt: string;
  updatedAt: string;
  layoutOrientation?: FunnelOrientation;
  nodes: JourneyNode[];
  edges: JourneyEdge[];
  planInputs?: JourneyPlanInputs;
  /** Stable key of a built-in template, used to add new built-in templates to existing workspaces. */
  systemKey?: string;
}

export interface ComponentDefinition {
  id: string;
  name: string;
  description: string;
  nodeData: JourneyNodeData;
  createdAt: string;
  updatedAt: string;
}

export interface MetricDefinition {
  key: string;
  label: string;
  unit: MetricUnit;
  role: MetricRole;
  direction: MetricDirection;
  currency?: string;
  decimals?: number;
  primary?: boolean;
  description?: string;
}

export interface PerformanceSource {
  id?: string;
  name: string;
  generatedAt?: string;
  note?: string;
}

export interface NodePerformanceRecord {
  id: string;
  journeyId: string;
  nodeId: string;
  source: string;
  quality: MappingQuality;
  mappingNote?: string;
  metrics: Record<string, number>;
}

export interface JourneyPerformanceSummary {
  journeyId: string;
  mappedNodes?: number;
  note?: string;
  metrics?: Record<string, number>;
}

export interface PerformanceSnapshot {
  schema: 'famme-journey-performance-v1';
  id: string;
  generatedAt: string;
  period: string;
  sources: PerformanceSource[];
  nodeMetrics: NodePerformanceRecord[];
  journeyMetrics: JourneyPerformanceSummary[];
}

export interface MappingOverride {
  journeyId: string;
  nodeId: string;
  quality: MappingQuality;
  note?: string;
  updatedAt: string;
}

export interface ActualPathStep {
  nodeId?: string;
  label?: string;
}

export interface ObservedPath {
  id: string;
  label: string;
  count?: number;
  users?: number;
  sessions?: number;
  sharePct?: number;
  steps: ActualPathStep[];
}

export interface JourneyActualPaths {
  journeyId: string;
  paths: ObservedPath[];
}

export interface ActualPathSnapshot {
  schema: 'famme-journey-actual-paths-v1';
  id: string;
  generatedAt: string;
  period: string;
  source: string;
  journeyPaths: JourneyActualPaths[];
}

export interface Persona {
  id: string;
  name: string;
  role: string;
  description: string;
  goals: string;
  needs: string;
  painPoints: string;
  channels: string;
  quote?: string;
  color?: string;
  createdAt: string;
  updatedAt: string;
}

export type BacklogStatus = 'idea' | 'planned' | 'doing' | 'done' | 'dropped';
export type BacklogSource = 'manual' | 'health' | 'measurement' | 'insight';

export interface BacklogItem {
  id: string;
  title: string;
  detail: string;
  journeyId?: string;
  nodeId?: string;
  source: BacklogSource;
  /** Origin finding id, so the same finding is not added twice. */
  sourceId?: string;
  impact: number;
  confidence: number;
  ease: number;
  status: BacklogStatus;
  owner: string;
  createdAt: string;
  updatedAt: string;
}

export type DomainRole = 'site' | 'shop' | 'booking' | 'app' | 'other';

export interface MeasurementDomain {
  id: string;
  host: string;
  role: DomainRole;
}

export interface MeasurementSettings {
  ga4MeasurementId: string;
  gtmContainerId: string;
  metaPixelId: string;
  googleAdsId: string;
  consentPlatform: string;
  consentMode: 'advanced' | 'basic' | '';
  domains: MeasurementDomain[];
  /** GA4 cross-domain measurement is configured for every domain in the list. */
  crossDomainConfigured: boolean;
  /** Hosts excluded as referrals in GA4, typically payment gateways. */
  referralExclusions: string[];
  notes: string;
}

export type AppLanguage = 'en' | 'da';

export interface WorkspaceSettings {
  defaultView: 'journeys' | 'master' | 'templates';
  showMiniMap: boolean;
  snapToGrid: boolean;
  keyboardShortcuts: boolean;
  showPerformanceOverlay: boolean;
  activePerformanceSnapshotId?: string;
  comparePerformanceSnapshotId?: string;
  activeActualPathSnapshotId?: string;
  freshnessThresholdHours: number;
  onboardingComplete: boolean;
  demoWorkspace: boolean;
  language: AppLanguage;
}

export interface Workspace {
  schema: 'famme-journey-studio-workspace-v2';
  version: '2.0';
  /** Data-model revision inside schema v2. 1 = up to RC13, 2 = RC13.1. */
  modelRevision?: number;
  id: string;
  name: string;
  organization: string;
  scope: WorkspaceScope;
  product: string;
  createdAt: string;
  updatedAt: string;
  author: 'Mikkel Famme';
  journeys: Journey[];
  templates: JourneyTemplate[];
  components: ComponentDefinition[];
  performanceSnapshots: PerformanceSnapshot[];
  metricDictionary: MetricDefinition[];
  mappingOverrides: MappingOverride[];
  actualPathSnapshots: ActualPathSnapshot[];
  personas: Persona[];
  backlog: BacklogItem[];
  measurement: MeasurementSettings;
  settings: WorkspaceSettings;
}
