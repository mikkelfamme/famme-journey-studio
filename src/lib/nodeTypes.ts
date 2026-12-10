import type { ConversionKind, ConsentSignal, ContentKind, FunnelStage, JourneyNodeData, JourneyNodeType, MediaType, TriggerKind } from '../types/domain';

export type NodeTypeGroup = 'customer' | 'channels' | 'experience' | 'outcomes' | 'lifecycle';

export interface NodeTypeDefinition {
  type: JourneyNodeType;
  labelKey: string;
  descriptionKey: string;
  defaultStage: FunnelStage;
  group: NodeTypeGroup;
}

/**
 * RC13.1 card set: 14 types, each with one clear job.
 * Channels are one `touchpoint` type with a platform, conversions are one type with a kind,
 * and measurement markers are one compact `trackingPoint`.
 */
export const NODE_TYPE_DEFINITIONS: NodeTypeDefinition[] = [
  { type: 'trigger', labelKey: 'node.trigger', descriptionKey: 'nodeDesc.trigger', defaultStage: 'top', group: 'customer' },
  { type: 'audienceSegment', labelKey: 'node.audienceSegment', descriptionKey: 'nodeDesc.audienceSegment', defaultStage: 'top', group: 'customer' },
  { type: 'customerStep', labelKey: 'node.customerStep', descriptionKey: 'nodeDesc.customerStep', defaultStage: 'middle', group: 'customer' },
  { type: 'decision', labelKey: 'node.decision', descriptionKey: 'nodeDesc.decision', defaultStage: 'middle', group: 'customer' },
  { type: 'touchpoint', labelKey: 'node.touchpoint', descriptionKey: 'nodeDesc.touchpoint', defaultStage: 'top', group: 'channels' },
  { type: 'landingPage', labelKey: 'node.landingPage', descriptionKey: 'nodeDesc.landingPage', defaultStage: 'middle', group: 'experience' },
  { type: 'shopCheckout', labelKey: 'node.shopCheckout', descriptionKey: 'nodeDesc.shopCheckout', defaultStage: 'bottom', group: 'experience' },
  { type: 'physicalVisit', labelKey: 'node.physicalVisit', descriptionKey: 'nodeDesc.physicalVisit', defaultStage: 'middle', group: 'experience' },
  { type: 'cta', labelKey: 'node.cta', descriptionKey: 'nodeDesc.cta', defaultStage: 'bottom', group: 'experience' },
  { type: 'trackingPoint', labelKey: 'node.trackingPoint', descriptionKey: 'nodeDesc.trackingPoint', defaultStage: 'middle', group: 'experience' },
  { type: 'conversion', labelKey: 'node.conversion', descriptionKey: 'nodeDesc.conversion', defaultStage: 'bottom', group: 'outcomes' },
  { type: 'exclusion', labelKey: 'node.exclusion', descriptionKey: 'nodeDesc.exclusion', defaultStage: 'lifecycle', group: 'lifecycle' },
  { type: 'crm', labelKey: 'node.crm', descriptionKey: 'nodeDesc.crm', defaultStage: 'lifecycle', group: 'lifecycle' },
  { type: 'note', labelKey: 'node.note', descriptionKey: 'nodeDesc.note', defaultStage: 'middle', group: 'lifecycle' }
];

export const NODE_TYPE_GROUPS: Array<{ id: NodeTypeGroup; labelKey: string }> = [
  { id: 'customer', labelKey: 'palette.customer' },
  { id: 'channels', labelKey: 'palette.channels' },
  { id: 'experience', labelKey: 'palette.experience' },
  { id: 'outcomes', labelKey: 'palette.outcomes' },
  { id: 'lifecycle', labelKey: 'palette.lifecycle' }
];

const KNOWN_TYPES = new Set<string>(NODE_TYPE_DEFINITIONS.map(item => item.type));

export function isJourneyNodeType(value: unknown): value is JourneyNodeType {
  return typeof value === 'string' && KNOWN_TYPES.has(value);
}

export function nodeTypeDefinition(type: JourneyNodeType) {
  return NODE_TYPE_DEFINITIONS.find(item => item.type === type) ?? NODE_TYPE_DEFINITIONS[NODE_TYPE_DEFINITIONS.length - 1];
}

/** Channel platforms offered for touchpoints. Free text is also allowed. */
export const CHANNEL_PLATFORMS: Array<{ id: string; media: MediaType }> = [
  { id: 'Google Ads', media: 'paid' },
  { id: 'Meta', media: 'paid' },
  { id: 'TikTok', media: 'paid' },
  { id: 'LinkedIn', media: 'paid' },
  { id: 'Pinterest', media: 'paid' },
  { id: 'YouTube', media: 'paid' },
  { id: 'ChatGPT', media: 'earned' },
  { id: 'Microsoft Ads', media: 'paid' },
  { id: 'Display / programmatic', media: 'paid' },
  { id: 'Organic search', media: 'earned' },
  { id: 'Organic social', media: 'owned' },
  { id: 'Newsletter / e-mail', media: 'owned' },
  { id: 'SMS', media: 'owned' },
  { id: 'App / push', media: 'owned' },
  { id: 'Website', media: 'owned' },
  { id: 'PR / press', media: 'earned' },
  { id: 'Partner / affiliate', media: 'shared' },
  { id: 'Influencer', media: 'shared' },
  { id: 'Out of home', media: 'paid' },
  { id: 'Print', media: 'paid' },
  { id: 'Radio / podcast', media: 'paid' },
  { id: 'TV / BVOD', media: 'paid' },
  { id: 'Word of mouth', media: 'earned' },
  { id: 'Event / venue', media: 'owned' },
  { id: 'Other', media: 'owned' }
];

/** Palette shortcuts: one card type, preset platforms. */
export const TOUCHPOINT_PRESETS: Array<{ platform: string; labelKey: string }> = [
  { platform: 'Google Ads', labelKey: 'preset.googleAds' },
  { platform: 'Meta', labelKey: 'preset.meta' },
  { platform: 'Organic search', labelKey: 'preset.organicSearch' },
  { platform: 'Newsletter / e-mail', labelKey: 'preset.email' },
  { platform: 'Organic social', labelKey: 'preset.organicSocial' },
  { platform: 'ChatGPT', labelKey: 'preset.chatgpt' }
];

export const MEDIA_TYPES: MediaType[] = ['paid', 'owned', 'earned', 'shared'];
export const TRIGGER_KINDS: TriggerKind[] = ['need', 'search', 'season', 'event', 'lifeEvent', 'reactivation', 'other'];
export const CONTENT_KINDS: ContentKind[] = ['landingPage', 'article', 'video', 'form', 'app', 'pdf', 'other'];
export const CONVERSION_KINDS: ConversionKind[] = ['purchase', 'lead', 'booking', 'signup', 'micro', 'other'];

export function mediaTypeForPlatform(platform?: string): MediaType | undefined {
  return CHANNEL_PLATFORMS.find(item => item.id === platform)?.media;
}

export function isPaidTouchpoint(data: Pick<JourneyNodeData, 'type' | 'mediaType' | 'platform'>): boolean {
  if (data.type !== 'touchpoint') return false;
  return (data.mediaType ?? mediaTypeForPlatform(data.platform)) === 'paid';
}

/** Steps where a user or system action happens that a marketer normally wants to measure. */
const MEASURABLE_TYPES = new Set<JourneyNodeType>(['touchpoint', 'landingPage', 'shopCheckout', 'cta', 'trackingPoint', 'conversion', 'crm']);

export function needsMeasurement(data: Pick<JourneyNodeData, 'type' | 'measurementNotNeeded'>): boolean {
  return MEASURABLE_TYPES.has(data.type) && !data.measurementNotNeeded;
}

export const TRACKING_PLATFORMS = ['GA4', 'Meta Pixel', 'Google Ads', 'GTM / dataLayer', 'TikTok Pixel', 'LinkedIn Insight', 'Microsoft Ads (UET)', 'CRM', 'Server-side', 'BigQuery', 'Manual', 'Other'];

/** Platform names written by earlier versions, mapped to the RC13.1 list. */
export function normalizeTrackingPlatform(platform: string): string {
  const value = (platform || '').trim();
  const lower = value.toLowerCase();
  if (lower === 'gtm' || lower === 'datalayer' || lower === 'data layer') return 'GTM / dataLayer';
  if (lower === 'meta' || lower === 'facebook pixel' || lower === 'meta pixel') return 'Meta Pixel';
  return value || 'GA4';
}

export function isMetaPlatform(platform: string) { return /meta|capi|facebook/i.test(platform); }
export function isGa4Platform(platform: string) { return /^ga4$|google analytics/i.test(platform); }
export function isGoogleAdsPlatform(platform: string) { return /google ads/i.test(platform); }

export const CONSENT_SIGNALS: ConsentSignal[] = ['analytics_storage', 'ad_storage', 'ad_user_data', 'ad_personalization'];

/** Consent mode v2 signals a tag on this platform normally depends on. */
export function defaultConsentFor(platform: string): ConsentSignal[] {
  if (isGa4Platform(platform)) return ['analytics_storage'];
  if (/^(crm|manual|bigquery)$/i.test(platform)) return [];
  if (/gtm|datalayer|server-side/i.test(platform)) return ['analytics_storage', 'ad_storage', 'ad_user_data', 'ad_personalization'];
  return ['ad_storage', 'ad_user_data', 'ad_personalization'];
}

/** Recommended GA4 event for a step, used as a starting point when tracking is added. */
export function suggestedGa4Event(data: Pick<JourneyNodeData, 'type' | 'conversionKind' | 'contentKind'>): string {
  switch (data.type) {
    case 'conversion':
      switch (data.conversionKind) {
        case 'lead': return 'generate_lead';
        case 'signup': return 'sign_up';
        case 'booking': return 'purchase';
        case 'micro': return 'select_content';
        default: return 'purchase';
      }
    case 'shopCheckout': return 'begin_checkout';
    case 'landingPage': return data.contentKind === 'form' ? 'form_start' : 'page_view';
    case 'cta': return 'select_promotion';
    case 'crm': return 'email_click';
    case 'touchpoint': return 'session_start';
    default: return '';
  }
}
