import type { JourneyEdge, JourneyNode, JourneyNodeData, JourneyTemplate, JourneyNodeType, FunnelStage, TrackingDefinition, WorkspaceScope } from '../types/domain';
import { defaultConsentFor } from './nodeTypes';
import { makeId } from './ids';
import { compactStageLayout } from './layout';

const now = () => new Date().toISOString();

type NodeSpec = { label: string; type: JourneyNodeType; stage: FunnelStage; data?: Partial<JourneyNodeData> };

function node(spec: NodeSpec, x: number, y: number): JourneyNode {
  return {
    id: makeId('node'),
    type: 'journey',
    position: { x, y },
    data: { description: '', tracking: [], creatives: [], annotations: [], ...structuredClone(spec.data ?? {}), label: spec.label, type: spec.type, stage: spec.stage }
  };
}

function connect(nodes: JourneyNode[], links?: Array<[number, number, number?]>): JourneyEdge[] {
  const pairs = links ?? nodes.slice(0, -1).map((_, index) => [index, index + 1] as [number, number]);
  return pairs.map(([from, to, rate]) => ({
    id: makeId('edge'),
    source: nodes[from].id,
    target: nodes[to].id,
    type: 'smoothstep',
    ...(rate !== undefined ? { data: { expectedRatePct: rate } } : {})
  }));
}

/** A planned measurement row. Templates describe what to measure; status starts as planned. */
function track(platform: string, event: string, extra: Partial<TrackingDefinition> = {}): TrackingDefinition {
  return { id: makeId('tracking'), platform, event, status: 'planned', note: '', consent: defaultConsentFor(platform), ...extra };
}

function template(systemKey: string, name: string, description: string, category: string, scope: WorkspaceScope, tags: string[], specs: NodeSpec[], links?: Array<[number, number, number?]>): JourneyTemplate {
  const nodes = specs.map((spec, i) => node(spec, 80 + i * 230, 120 + (i % 2) * 40));
  const timestamp = now();
  return {
    id: makeId('template'),
    systemKey,
    name,
    description,
    category,
    scope,
    system: true,
    version: '2.0.0',
    tags,
    author: 'Journey Studio by Famme',
    createdAt: timestamp,
    updatedAt: timestamp,
    ...tidyTemplateGeometry(nodes, connect(nodes, links))
  };
}

/**
 * Places built-in template nodes in their own funnel stage columns without overlaps,
 * the same result as pressing Tidy. Before RC13 built-in templates were laid out on a
 * diagonal that overlapped cards and put several of them in the wrong stage column.
 */
function tidyTemplateGeometry(nodes: JourneyNode[], edges: JourneyEdge[]): { nodes: JourneyNode[]; edges: JourneyEdge[] } {
  const laid = compactStageLayout({
    id: 'template-layout', name: '', description: '', audience: '', product: '', scope: 'B2C', status: 'draft', primaryConversion: '', owner: '',
    createdAt: '', updatedAt: '', layoutOrientation: 'horizontal', nodes, edges, planInputs: {}, crossJourneyLinks: [], annotations: [], versions: []
  });
  return { nodes: laid.nodes, edges: laid.edges };
}

export function createBlankTemplate(input: { name: string; description: string; category: string; scope: WorkspaceScope; version?: string; tags?: string[]; author?: string }): JourneyTemplate {
  const timestamp = now();
  return {
    id: makeId('template'),
    name: input.name.trim() || 'Untitled template',
    description: input.description.trim(),
    category: input.category.trim() || 'Custom',
    scope: input.scope,
    system: false,
    version: input.version?.trim() || '1.0.0',
    tags: (input.tags ?? []).map(tag => tag.trim()).filter(Boolean),
    author: input.author?.trim() || 'Local author',
    createdAt: timestamp,
    updatedAt: timestamp,
    nodes: [],
    edges: [],
    planInputs: {}
  };
}

const purchaseParams = [{ key: 'transaction_id', value: '{{order_id}}' }, { key: 'value', value: '{{order_value}}' }, { key: 'currency', value: 'DKK' }, { key: 'items', value: '{{items}}' }];

export const systemTemplates: JourneyTemplate[] = [
  template('b2c-purchase', 'B2C purchase journey', 'Acquisition to online purchase with a planned measurement layer for GA4, Meta and Google Ads.', 'Acquisition', 'B2C', ['B2C', 'Acquisition', 'Purchase'], [
    { label: 'Need / trigger', type: 'trigger', stage: 'top', data: { triggerKind: 'need', emotion: 0 } },
    { label: 'Paid search', type: 'touchpoint', stage: 'top', data: { platform: 'Google Ads', mediaType: 'paid', utm: { source: 'google', medium: 'cpc', campaign: '{campaign}' } } },
    { label: 'Relevant landing page', type: 'landingPage', stage: 'middle', data: { contentKind: 'landingPage', emotion: 1, tracking: [track('GA4', 'view_item', { params: [{ key: 'item_id', value: '{{item_id}}' }] }), track('Meta Pixel', 'ViewContent', { capi: true, dedupKey: 'event_id' })] } },
    { label: 'Consideration', type: 'decision', stage: 'middle', data: { emotion: 0, painPoints: 'Price, availability and practical details.' } },
    { label: 'Add to basket', type: 'cta', stage: 'bottom', data: { tracking: [track('GA4', 'add_to_cart'), track('Meta Pixel', 'AddToCart', { capi: true, dedupKey: 'event_id' })] } },
    { label: 'Checkout', type: 'shopCheckout', stage: 'bottom', data: { emotion: -1, painPoints: 'Form fields and payment step.', tracking: [track('GA4', 'begin_checkout'), track('Meta Pixel', 'InitiateCheckout', { capi: true, dedupKey: 'event_id' })] } },
    { label: 'Purchase', type: 'conversion', stage: 'bottom', data: { conversionKind: 'purchase', conversionPrimary: true, emotion: 2, tracking: [track('GA4', 'purchase', { keyEvent: true, params: purchaseParams }), track('Meta Pixel', 'Purchase', { capi: true, dedupKey: 'transaction_id' }), track('Google Ads', 'purchase', { conversionAction: 'Purchase', conversionRole: 'primary', enhancedConversions: true })] } },
    { label: 'Post-purchase / exclusion', type: 'exclusion', stage: 'lifecycle', data: { description: 'Exclude recent buyers from acquisition campaigns.' } }
  ], [[0, 1], [1, 2, 100], [2, 3, 60], [3, 4, 35], [4, 5, 70], [5, 6, 65], [6, 7]]),
  template('membership', 'Membership / subscription', 'A membership journey with comparison, purchase and onboarding in CRM.', 'Membership', 'B2C', ['B2C', 'Membership', 'Subscription'], [
    { label: 'Repeat visit or interest', type: 'trigger', stage: 'top', data: { triggerKind: 'event' } },
    { label: 'Membership page', type: 'landingPage', stage: 'middle', data: { contentKind: 'landingPage', tracking: [track('GA4', 'view_item', { params: [{ key: 'item_category', value: 'membership' }] })] } },
    { label: 'Value comparison', type: 'decision', stage: 'middle', data: { emotion: 0, painPoints: 'Is it worth it compared to single tickets?' } },
    { label: 'Join now', type: 'cta', stage: 'bottom', data: { tracking: [track('GA4', 'add_to_cart')] } },
    { label: 'Membership purchase', type: 'conversion', stage: 'bottom', data: { conversionKind: 'purchase', conversionPrimary: true, emotion: 2, tracking: [track('GA4', 'purchase', { keyEvent: true, params: purchaseParams }), track('Meta Pixel', 'Subscribe', { capi: true, dedupKey: 'transaction_id' })] } },
    { label: 'Welcome flow', type: 'crm', stage: 'lifecycle', data: { platform: 'Newsletter / e-mail', tracking: [track('CRM', 'welcome_email_opened')] } }
  ]),
  template('b2b-lead', 'B2B lead to sale', 'A B2B path from business need through lead form, qualification and booking.', 'Lead generation', 'B2B', ['B2B', 'Lead generation', 'Sales'], [
    { label: 'Business need', type: 'trigger', stage: 'top', data: { triggerKind: 'need' } },
    { label: 'Search / discovery', type: 'touchpoint', stage: 'top', data: { platform: 'Google Ads', mediaType: 'paid', utm: { source: 'google', medium: 'cpc', campaign: '{campaign}' } } },
    { label: 'Offer page', type: 'landingPage', stage: 'middle', data: { contentKind: 'landingPage' } },
    { label: 'Enquiry form', type: 'landingPage', stage: 'bottom', data: { contentKind: 'form', tracking: [track('GA4', 'form_start')] } },
    { label: 'Qualified enquiry', type: 'conversion', stage: 'bottom', data: { conversionKind: 'lead', conversionPrimary: true, tracking: [track('GA4', 'generate_lead', { keyEvent: true, params: [{ key: 'lead_type', value: '{{form_name}}' }] }), track('Google Ads', 'generate_lead', { conversionAction: 'Lead form', conversionRole: 'primary', enhancedConversions: true })] } },
    { label: 'Sales dialogue', type: 'crm', stage: 'bottom', data: { platform: 'Other', description: 'Qualification in CRM.' } },
    { label: 'Booking / sale', type: 'conversion', stage: 'bottom', data: { conversionKind: 'booking', tracking: [track('CRM', 'deal_won', { note: 'Import offline conversions to Google Ads when possible.' })] } },
    { label: 'Retention', type: 'crm', stage: 'lifecycle', data: { platform: 'Newsletter / e-mail' } }
  ]),
  template('event', 'Event ticket sale', 'Event awareness to ticket purchase, with checkout on a separate ticket domain.', 'Events', 'B2C', ['Events', 'Ticketing', 'Cross-domain'], [
    { label: 'Event announced', type: 'trigger', stage: 'top', data: { triggerKind: 'event' } },
    { label: 'Paid social', type: 'touchpoint', stage: 'top', data: { platform: 'Meta', mediaType: 'paid', utm: { source: 'facebook', medium: 'paid_social', campaign: '{campaign}' } } },
    { label: 'Event page', type: 'landingPage', stage: 'middle', data: { contentKind: 'landingPage', tracking: [track('GA4', 'view_item', { params: [{ key: 'item_category', value: 'event' }] }), track('Meta Pixel', 'ViewContent', { capi: true, dedupKey: 'event_id' })] } },
    { label: 'Availability / decision', type: 'decision', stage: 'middle', data: { painPoints: 'Date, price and how many tickets are left.' } },
    { label: 'Ticket checkout', type: 'shopCheckout', stage: 'bottom', data: { description: 'Often on a separate ticketing domain: needs cross-domain measurement.', tracking: [track('GA4', 'begin_checkout')] } },
    { label: 'Ticket purchase', type: 'conversion', stage: 'bottom', data: { conversionKind: 'purchase', conversionPrimary: true, tracking: [track('GA4', 'purchase', { keyEvent: true, params: purchaseParams }), track('Meta Pixel', 'Purchase', { capi: true, dedupKey: 'transaction_id' })] } },
    { label: 'Confirmation and reminders', type: 'crm', stage: 'lifecycle', data: { platform: 'Newsletter / e-mail' } }
  ]),
  template('newsletter-signup', 'Newsletter sign-up', 'Build an owned audience: social or search to sign-up form, welcome flow and exclusion.', 'Owned audience', 'B2C', ['B2C', 'Newsletter', 'Lead'], [
    { label: 'Interest in news and offers', type: 'trigger', stage: 'top', data: { triggerKind: 'need' } },
    { label: 'Organic and paid social', type: 'touchpoint', stage: 'top', data: { platform: 'Meta', mediaType: 'paid', utm: { source: 'facebook', medium: 'paid_social', campaign: 'newsletter' } } },
    { label: 'Sign-up page', type: 'landingPage', stage: 'middle', data: { contentKind: 'form', tracking: [track('GA4', 'form_start')] } },
    { label: 'Newsletter sign-up', type: 'conversion', stage: 'bottom', data: { conversionKind: 'signup', conversionPrimary: true, tracking: [track('GA4', 'sign_up', { keyEvent: true, params: [{ key: 'method', value: 'newsletter' }] }), track('Meta Pixel', 'CompleteRegistration', { capi: true, dedupKey: 'event_id' })] } },
    { label: 'Welcome flow', type: 'crm', stage: 'lifecycle', data: { platform: 'Newsletter / e-mail' } },
    { label: 'Exclude subscribers from sign-up ads', type: 'exclusion', stage: 'lifecycle' }
  ]),
  template('seasonal-campaign', 'Seasonal campaign', 'Several channels pointing to one campaign page, with checkout and lifecycle follow-up.', 'Campaign', 'B2C', ['B2C', 'Campaign', 'Multi-channel'], [
    { label: 'Season or holiday', type: 'trigger', stage: 'top', data: { triggerKind: 'season' } },
    { label: 'Paid social', type: 'touchpoint', stage: 'top', data: { platform: 'Meta', mediaType: 'paid', utm: { source: 'facebook', medium: 'paid_social', campaign: '{season}_{year}' } } },
    { label: 'Paid search', type: 'touchpoint', stage: 'top', data: { platform: 'Google Ads', mediaType: 'paid', utm: { source: 'google', medium: 'cpc', campaign: '{season}_{year}' } } },
    { label: 'Newsletter', type: 'touchpoint', stage: 'top', data: { platform: 'Newsletter / e-mail', mediaType: 'owned', utm: { source: 'newsletter', medium: 'email', campaign: '{season}_{year}' } } },
    { label: 'Campaign page', type: 'landingPage', stage: 'middle', data: { contentKind: 'landingPage', tracking: [track('GA4', 'view_promotion', { params: [{ key: 'promotion_name', value: '{season}_{year}' }] })] } },
    { label: 'Buy', type: 'cta', stage: 'bottom', data: { tracking: [track('GA4', 'select_promotion')] } },
    { label: 'Purchase', type: 'conversion', stage: 'bottom', data: { conversionKind: 'purchase', conversionPrimary: true, tracking: [track('GA4', 'purchase', { keyEvent: true, params: purchaseParams }), track('Google Ads', 'purchase', { conversionAction: 'Purchase', conversionRole: 'primary', enhancedConversions: true })] } },
    { label: 'Follow-up after the season', type: 'crm', stage: 'lifecycle', data: { platform: 'Newsletter / e-mail' } }
  ], [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [3, 4], [4, 5], [5, 6], [6, 7]]),
  template('visit-experience', 'Plan a visit', 'Visitor journey from planning online to the physical visit and back again.', 'Visit', 'B2C', ['B2C', 'Visit', 'Physical'], [
    { label: 'Planning a day out', type: 'trigger', stage: 'top', data: { triggerKind: 'need', emotion: 1 } },
    { label: 'Organic search', type: 'touchpoint', stage: 'top', data: { platform: 'Organic search', mediaType: 'earned' } },
    { label: 'Opening hours and prices', type: 'landingPage', stage: 'middle', data: { contentKind: 'landingPage', emotion: 0, painPoints: 'Hard to find practical information.' } },
    { label: 'Buy ticket online', type: 'conversion', stage: 'bottom', data: { conversionKind: 'purchase', conversionPrimary: true, tracking: [track('GA4', 'purchase', { keyEvent: true, params: purchaseParams })] } },
    { label: 'The visit', type: 'physicalVisit', stage: 'bottom', data: { emotion: 2 } },
    { label: 'Thank-you e-mail and survey', type: 'crm', stage: 'lifecycle', data: { platform: 'Newsletter / e-mail' } },
    { label: 'Return visit or membership', type: 'trigger', stage: 'lifecycle', data: { triggerKind: 'reactivation' } }
  ])
];
