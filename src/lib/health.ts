import type { Journey, JourneyNode, JourneyNodeData, TrackingDefinition, Workspace } from '../types/domain';
import { isGa4Platform, isGoogleAdsPlatform, isMetaPlatform, isPaidTouchpoint, needsMeasurement } from './nodeTypes';
import { hostOf, workspaceHosts } from './measurement';

export type HealthSeverity = 'error' | 'warning' | 'info';
export type HealthCategory = 'structure' | 'measurement' | 'content';
export type HealthFix = 'applyConsent' | 'markNotNeeded' | 'enableCapi';

export interface HealthIssue {
  id: string;
  severity: HealthSeverity;
  category: HealthCategory;
  /** Stable code. The UI translates `health.<code>.title` / `.detail` with `params`. */
  code: string;
  params: Record<string, string | number>;
  /** English fallback text, also used by exports and opportunity detection. */
  title: string;
  detail: string;
  nodeId?: string;
  fix?: HealthFix;
}

const NO_CONSENT_PLATFORMS = /^(crm|manual|bigquery|other)$/i;
const GA4_EVENT_NAME = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/;
const GA4_RESERVED_PREFIX = /^(google_|ga_|firebase_)/i;

function predecessors(journey: Journey, nodeId: string): JourneyNode[] {
  const ids = new Set(journey.edges.filter(edge => edge.target === nodeId).map(edge => edge.source));
  return journey.nodes.filter(node => ids.has(node.id));
}

function successors(journey: Journey, nodeId: string): JourneyNode[] {
  const ids = new Set(journey.edges.filter(edge => edge.source === nodeId).map(edge => edge.target));
  return journey.nodes.filter(node => ids.has(node.id));
}

export function trackingNeedsConsent(row: TrackingDefinition): boolean {
  return !NO_CONSENT_PLATFORMS.test(row.platform.trim());
}

export function nodeHasMeasurement(data: JourneyNodeData): boolean {
  return data.tracking.length > 0 || (data.type === 'touchpoint' && Boolean(data.utm?.source || data.utm?.medium));
}

function issue(list: HealthIssue[], item: Omit<HealthIssue, 'params'> & { params?: HealthIssue['params'] }) {
  list.push({ ...item, params: item.params ?? {} });
}

/** Structure and measurement checks for one journey. Pass the workspace to include domain checks. */
export function validateJourney(journey: Journey, workspace?: Workspace): HealthIssue[] {
  const issues: HealthIssue[] = [];
  const connected = new Set(journey.edges.flatMap(edge => [edge.source, edge.target]));

  journey.nodes.forEach(node => {
    const data = node.data;
    const label = data.label || 'Untitled';
    const p = { label };

    // Structure
    if (journey.nodes.length > 1 && !connected.has(node.id)) {
      issue(issues, { id: `isolated-${node.id}`, severity: 'warning', category: 'structure', code: 'isolated', params: p, title: 'Isolated step', detail: `${label} is not connected to the journey.`, nodeId: node.id });
    }
    if (data.type === 'cta' && !predecessors(journey, node.id).some(n => ['landingPage', 'touchpoint', 'shopCheckout', 'crm'].includes(n.data.type))) {
      issue(issues, { id: `cta-lp-${node.id}`, severity: 'info', category: 'structure', code: 'ctaWithoutPage', params: p, title: 'CTA without a page or touchpoint before it', detail: `${label} is not directly connected from a page, touchpoint or e-mail.`, nodeId: node.id });
    }
    if (data.type === 'conversion' && data.conversionKind !== 'micro' && !successors(journey, node.id).some(n => ['exclusion', 'crm'].includes(n.data.type))) {
      issue(issues, { id: `conversion-exclusion-${node.id}`, severity: 'info', category: 'structure', code: 'conversionWithoutFollowUp', params: p, title: 'No follow-up after conversion', detail: `${label} does not lead to an exclusion or CRM step, so converted people may keep seeing acquisition messages.`, nodeId: node.id });
    }
    if (data.type === 'touchpoint' && !data.platform) {
      issue(issues, { id: `touchpoint-platform-${node.id}`, severity: 'info', category: 'content', code: 'touchpointWithoutPlatform', params: p, title: 'Touchpoint without channel', detail: `Choose the channel or platform for ${label}.`, nodeId: node.id });
    }
    if (isPaidTouchpoint(data)) {
      if (data.creatives.length === 0) issue(issues, { id: `paid-creative-${node.id}`, severity: 'warning', category: 'content', code: 'paidWithoutCreative', params: p, title: 'Paid touchpoint without creative', detail: `${label} has no creative.`, nodeId: node.id });
      else if (data.creatives.every(c => !c.finalUrl)) issue(issues, { id: `paid-url-${node.id}`, severity: 'warning', category: 'content', code: 'paidWithoutUrl', params: p, title: 'Paid touchpoint without final URL', detail: `${label} has creatives, but none has a final URL.`, nodeId: node.id });
    }

    // Measurement
    if (data.type === 'conversion' && data.tracking.length === 0) {
      issue(issues, { id: `conversion-tracking-${node.id}`, severity: 'error', category: 'measurement', code: 'conversionWithoutEvent', params: p, title: 'Conversion without event', detail: `${label} has no measurement event.`, nodeId: node.id });
    } else if (needsMeasurement(data) && !nodeHasMeasurement(data)) {
      issue(issues, { id: `untracked-${node.id}`, severity: 'warning', category: 'measurement', code: data.type === 'touchpoint' ? 'touchpointWithoutUtm' : 'stepWithoutMeasurement', params: p, title: data.type === 'touchpoint' ? 'Touchpoint without UTM or event' : 'Step without measurement', detail: data.type === 'touchpoint' ? `${label} has no UTM template or event, so its traffic cannot be told apart.` : `${label} has no measurement. Add an event or mark it as not needing measurement.`, nodeId: node.id, fix: 'markNotNeeded' });
    }
    if (data.type === 'conversion' && data.tracking.length > 0 && !data.tracking.some(row => (isGa4Platform(row.platform) && row.keyEvent) || isGoogleAdsPlatform(row.platform) || /crm/i.test(row.platform))) {
      issue(issues, { id: `conversion-key-${node.id}`, severity: 'warning', category: 'measurement', code: 'conversionNotKeyEvent', params: p, title: 'Conversion is not a key event', detail: `No event on ${label} is marked as a GA4 key event or Google Ads conversion.`, nodeId: node.id });
    }
    if (data.tracking.some(t => ['missing', 'validate'].includes(t.status))) {
      issue(issues, { id: `tracking-status-${node.id}`, severity: 'warning', category: 'measurement', code: 'trackingNeedsAttention', params: p, title: 'Tracking needs attention', detail: `${label} has missing or unvalidated tracking.`, nodeId: node.id });
    }
    const unnamed = data.tracking.filter(row => !row.event.trim()).length;
    if (unnamed) issue(issues, { id: `tracking-unnamed-${node.id}`, severity: 'warning', category: 'measurement', code: 'eventWithoutName', params: { ...p, count: unnamed }, title: 'Event without name', detail: `${label} has ${unnamed} tracking row(s) without an event name.`, nodeId: node.id });
    const withoutConsent = data.tracking.filter(row => trackingNeedsConsent(row) && !(row.consent && row.consent.length));
    if (withoutConsent.length) {
      issue(issues, { id: `consent-${node.id}`, severity: 'warning', category: 'measurement', code: 'eventWithoutConsent', params: { ...p, count: withoutConsent.length }, title: 'Event without consent handling', detail: `${withoutConsent.length} event(s) on ${label} do not state which consent mode v2 signals they depend on.`, nodeId: node.id, fix: 'applyConsent' });
    }
    for (const row of data.tracking) {
      const event = row.event.trim();
      if (isGa4Platform(row.platform) && event && (!GA4_EVENT_NAME.test(event) || GA4_RESERVED_PREFIX.test(event))) {
        issue(issues, { id: `ga4-name-${node.id}-${row.id}`, severity: 'warning', category: 'measurement', code: 'ga4InvalidName', params: { ...p, event }, title: 'Invalid GA4 event name', detail: `"${event}" on ${label}: use letters, digits and underscores, start with a letter, max 40 characters and no google_, ga_ or firebase_ prefix.`, nodeId: node.id });
      }
      if (isGa4Platform(row.platform) && (row.params?.length ?? 0) > 25) {
        issue(issues, { id: `ga4-params-${node.id}-${row.id}`, severity: 'warning', category: 'measurement', code: 'ga4TooManyParams', params: { ...p, event }, title: 'Too many GA4 parameters', detail: `"${event}" on ${label} has more than 25 parameters.`, nodeId: node.id });
      }
      if (isMetaPlatform(row.platform) && (data.type === 'conversion' || data.type === 'shopCheckout') && !row.capi) {
        issue(issues, { id: `capi-${node.id}-${row.id}`, severity: 'info', category: 'measurement', code: 'metaWithoutCapi', params: { ...p, event }, title: 'Meta event without Conversions API', detail: `"${event}" on ${label} is browser-only. Sending it through the Conversions API as well makes it more robust.`, nodeId: node.id, fix: 'enableCapi' });
      }
      if (isMetaPlatform(row.platform) && row.capi && !row.dedupKey?.trim()) {
        issue(issues, { id: `dedup-${node.id}-${row.id}`, severity: 'warning', category: 'measurement', code: 'capiWithoutDedup', params: { ...p, event }, title: 'Conversions API without deduplication', detail: `"${event}" on ${label} is sent by Pixel and Conversions API but has no event_id for deduplication, so it may be counted twice.`, nodeId: node.id });
      }
      if (isGoogleAdsPlatform(row.platform) && data.type === 'conversion' && !row.enhancedConversions) {
        issue(issues, { id: `enhanced-${node.id}-${row.id}`, severity: 'info', category: 'measurement', code: 'adsWithoutEnhanced', params: { ...p, event }, title: 'Google Ads conversion without enhanced conversions', detail: `"${event}" on ${label} does not use enhanced conversions.`, nodeId: node.id });
      }
    }
  });

  if (journey.nodes.length > 2 && !journey.nodes.some(node => node.data.type === 'conversion')) {
    issue(issues, { id: 'no-conversion', severity: 'warning', category: 'structure', code: 'noConversion', title: 'No conversion step', detail: 'The journey has no conversion step, so its outcome cannot be measured.' });
  }
  if (!journey.primaryConversion.trim()) issue(issues, { id: 'primary-conversion', severity: 'warning', category: 'structure', code: 'primaryConversion', title: 'Primary conversion not defined', detail: 'Define the primary business conversion for this journey.' });

  if (workspace) issues.push(...crossDomainIssues(journey, workspace));
  return issues;
}

function nodeHost(data: JourneyNodeData): string {
  return hostOf(data.url) || hostOf(data.creatives.find(creative => creative.finalUrl)?.finalUrl);
}

/** Connections that move a visitor between two of the workspace's own domains. */
function crossDomainIssues(journey: Journey, workspace: Workspace): HealthIssue[] {
  const own = new Set(workspace.measurement.domains.map(domain => domain.host));
  if (own.size < 2 || workspace.measurement.crossDomainConfigured) return [];
  const issues: HealthIssue[] = [];
  for (const edge of journey.edges) {
    const source = journey.nodes.find(node => node.id === edge.source);
    const target = journey.nodes.find(node => node.id === edge.target);
    if (!source || !target || source.data.type === 'touchpoint') continue;
    const from = nodeHost(source.data);
    const to = nodeHost(target.data);
    if (from && to && from !== to && own.has(from) && own.has(to)) {
      issues.push({ id: `cross-domain-${edge.id}`, severity: 'warning', category: 'measurement', code: 'crossDomainStep', params: { from, to, label: target.data.label }, title: 'Visitors cross domains here', detail: `The step to ${target.data.label} moves from ${from} to ${to}, but cross-domain measurement is not marked as configured. GA4 will start a new session.`, nodeId: target.id });
    }
  }
  return issues;
}

/** Workspace-wide measurement checks (Measurement view). */
export function validateMeasurementSetup(workspace: Workspace): HealthIssue[] {
  const issues: HealthIssue[] = [];
  const m = workspace.measurement;
  const rows = workspace.journeys.flatMap(journey => journey.nodes.flatMap(node => node.data.tracking));
  const siteDomains = m.domains.filter(domain => domain.role !== 'app');
  if (siteDomains.length >= 2 && !m.crossDomainConfigured) {
    issue(issues, { id: 'ws-cross-domain', severity: 'warning', category: 'measurement', code: 'crossDomainMissing', params: { hosts: siteDomains.map(d => d.host).join(', ') }, title: 'Cross-domain measurement not configured', detail: `${siteDomains.map(d => d.host).join(', ')} should be listed together in GA4 › Data streams › Configure tag settings › Configure your domains.` });
  }
  const hasCheckout = workspace.journeys.some(journey => journey.nodes.some(node => node.data.type === 'shopCheckout' || (node.data.type === 'conversion' && node.data.conversionKind === 'purchase')));
  if (hasCheckout && m.referralExclusions.length === 0) {
    issue(issues, { id: 'ws-referral', severity: 'warning', category: 'measurement', code: 'referralMissing', title: 'Payment gateway not excluded as referral', detail: 'Journeys contain a checkout or purchase. Add the payment gateway domains as unwanted referrals in GA4, or purchases will be credited to the gateway.' });
  }
  if (rows.some(trackingNeedsConsent) && !m.consentMode) {
    issue(issues, { id: 'ws-consent-mode', severity: 'warning', category: 'measurement', code: 'consentModeMissing', title: 'Consent mode not documented', detail: 'State whether the site runs consent mode v2 in basic or advanced mode, and which consent platform sets the signals.' });
  }
  const known = new Set(m.domains.map(domain => domain.host));
  const unknown = workspaceHosts(workspace).filter(host => !known.has(host));
  if (unknown.length) {
    issue(issues, { id: 'ws-unknown-hosts', severity: 'info', category: 'measurement', code: 'unknownHosts', params: { hosts: unknown.slice(0, 5).join(', ') }, title: 'Domains used but not registered', detail: `URLs in journeys use ${unknown.slice(0, 5).join(', ')}. Add your own domains to the domain list so cross-domain checks work.` });
  }
  return issues;
}
