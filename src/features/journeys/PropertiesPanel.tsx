import { useMemo, useState } from 'react';
import { Activity, Check, ClipboardCopy, Image, Link2, Plus, RefreshCw, Save, Settings2, ShieldCheck, StickyNote, Trash2, Unlink, Upload, X } from 'lucide-react';
import type { AnnotationKind, ComponentDefinition, ConsentSignal, ConversionKind, ContentKind, CreativeDefinition, FunnelStage, Journey, JourneyNodeData, JourneyNodeType, MediaType, NodeBackgroundTone, TrackingDefinition, TriggerKind, CrossJourneyLink, UtmTemplate } from '../../types/domain';
import { makeId } from '../../lib/ids';
import { CHANNEL_PLATFORMS, CONSENT_SIGNALS, CONTENT_KINDS, CONVERSION_KINDS, MEDIA_TYPES, NODE_TYPE_DEFINITIONS, NODE_TYPE_GROUPS, TRACKING_PLATFORMS, TRIGGER_KINDS, defaultConsentFor, isGa4Platform, isGoogleAdsPlatform, isMetaPlatform, mediaTypeForPlatform, needsMeasurement, nodeTypeDefinition, suggestedGa4Event } from '../../lib/nodeTypes';
import { applyConsentDefaults, dataLayerSnippet, defaultGtmTrigger, utmUrl } from '../../lib/measurement';
import { nodeHasMeasurement, trackingNeedsConsent } from '../../lib/health';
import { EMOTION_SCALE } from '../../lib/experience';
import { ExternalImage } from '../../components/ExternalImage';
import { emotionIcon } from './JourneyNode';
import { useI18n } from '../../i18n';

const trackingStatuses: TrackingDefinition['status'][] = ['planned', 'validate', 'missing', 'implemented'];
const annotationKinds: AnnotationKind[] = ['comment', 'decision', 'todo', 'hypothesis'];
const nodeBackgroundTones: NodeBackgroundTone[] = ['white', 'green', 'yellow', 'red', 'blue', 'gray'];
const creativeStatuses: NonNullable<CreativeDefinition['status']>[] = ['draft', 'ready', 'live', 'paused'];
const URL_TYPES = new Set<JourneyNodeType>(['landingPage', 'shopCheckout', 'cta', 'touchpoint', 'crm', 'conversion']);
const GA4_EVENTS = ['page_view', 'view_item', 'view_item_list', 'select_item', 'add_to_cart', 'view_cart', 'begin_checkout', 'add_shipping_info', 'add_payment_info', 'purchase', 'refund', 'generate_lead', 'sign_up', 'login', 'form_start', 'form_submit', 'search', 'select_content', 'select_promotion', 'view_promotion', 'file_download', 'video_start', 'video_complete', 'share', 'click'];
const META_EVENTS = ['PageView', 'ViewContent', 'Search', 'AddToCart', 'AddToWishlist', 'InitiateCheckout', 'AddPaymentInfo', 'Purchase', 'Lead', 'CompleteRegistration', 'Contact', 'Subscribe', 'Schedule', 'StartTrial', 'SubmitApplication', 'FindLocation'];

interface Props {
  data: JourneyNodeData | null;
  nodeId?: string;
  currentJourneyId: string;
  journeys: Journey[];
  components: ComponentDefinition[];
  crossLinks: CrossJourneyLink[];
  onChange: (data: JourneyNodeData) => void;
  onDelete: () => void;
  onSaveComponent: () => void;
  onUpdateComponent: () => void;
  onSyncComponent: () => void;
  onUnlinkComponent: () => void;
  onAddCrossLink: (link: Omit<CrossJourneyLink, 'id' | 'sourceNodeId'>) => void;
  onRemoveCrossLink: (id: string) => void;
}

type InspectorTab = 'general' | 'tracking' | 'creative' | 'notes' | 'links';

async function imageFileToThumbnail(file: File): Promise<string> {
  if (file.size > 6 * 1024 * 1024) throw new Error('too-large');
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode'));
    img.src = dataUrl;
  });
  const ratio = Math.min(1, 720 / image.width, 440 / image.height);
  const width = Math.max(1, Math.round(image.width * ratio));
  const height = Math.max(1, Math.round(image.height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL('image/webp', 0.78);
}

function Section({ title, children, defaultOpen = true, hint }: { title: string; children: React.ReactNode; defaultOpen?: boolean; hint?: string }) {
  return <details className="inspector-section" open={defaultOpen}>
    <summary><span>{title}</span>{hint && <small>{hint}</small>}</summary>
    <div className="inspector-section-body">{children}</div>
  </details>;
}

export function PropertiesPanel(props: Props) {
  const { data, nodeId, currentJourneyId, journeys, components, crossLinks, onChange, onDelete, onSaveComponent, onUpdateComponent, onSyncComponent, onUnlinkComponent, onAddCrossLink, onRemoveCrossLink } = props;
  const { t, nodeType, stage } = useI18n();
  const [tab, setTab] = useState<InspectorTab>('general');
  const [targetJourneyId, setTargetJourneyId] = useState('');
  const [targetNodeId, setTargetNodeId] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [noteKind, setNoteKind] = useState<AnnotationKind>('comment');
  const [noteText, setNoteText] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const targetJourney = useMemo(() => journeys.find(j => j.id === targetJourneyId), [journeys, targetJourneyId]);

  if (!data) return <aside className="editor-panel properties-panel empty-panel"><div className="empty-inspector"><div className="empty-inspector-icon"><Settings2 size={18}/></div><strong>{t('inspector.selectNode')}</strong><p>{t('inspector.selectNodeText')}</p><div className="shortcut-hint"><kbd>Shift</kbd><span>{t('inspector.multiSelectHint')}</span></div></div></aside>;
  const d = data;

  const set = (patch: Partial<JourneyNodeData>) => onChange({ ...d, ...patch });
  function updateTracking(id: string, patch: Partial<TrackingDefinition>) { set({ tracking: d.tracking.map(item => item.id === id ? { ...item, ...patch } : item) }); }
  function addTracking(platform = 'GA4') {
    const event = isGa4Platform(platform) ? suggestedGa4Event(d) : '';
    set({ tracking: [...d.tracking, { id: makeId('tracking'), platform, event, status: 'planned', note: '', consent: defaultConsentFor(platform), ...(isMetaPlatform(platform) ? { capi: true, dedupKey: 'event_id' } : {}), ...(isGoogleAdsPlatform(platform) && d.type === 'conversion' ? { conversionRole: 'primary' as const, enhancedConversions: true } : {}) }], measurementNotNeeded: undefined });
  }
  function removeTracking(id: string) { set({ tracking: d.tracking.filter(item => item.id !== id) }); }
  function toggleConsent(row: TrackingDefinition, signal: ConsentSignal) {
    const current = row.consent ?? [];
    updateTracking(row.id, { consent: current.includes(signal) ? current.filter(item => item !== signal) : [...current, signal] });
  }
  function setParam(row: TrackingDefinition, index: number, patch: Partial<{ key: string; value: string }>) {
    const params = [...(row.params ?? [])];
    params[index] = { ...params[index], ...patch };
    updateTracking(row.id, { params });
  }
  function setUtm(patch: Partial<UtmTemplate>) {
    const next = { source: '', medium: '', campaign: '', ...(d.utm ?? {}), ...patch };
    const empty = !next.source && !next.medium && !next.campaign && !next.content && !next.term;
    set({ utm: empty ? undefined : next });
  }
  async function copy(text: string, id: string) {
    try { await navigator.clipboard.writeText(text); setCopied(id); window.setTimeout(() => setCopied(null), 1600); } catch { window.prompt(t('common.copyManually'), text); }
  }
  function updateCreative(id: string, patch: Partial<CreativeDefinition>) { set({ creatives: d.creatives.map(item => item.id === id ? { ...item, ...patch } : item) }); }
  function addCreative() { set({ creatives: [...d.creatives, { id: makeId('creative'), format: 'Image', name: t('creative.newName'), status: 'draft', message: '', cta: '', finalUrl: '', imageUrl: '' }] }); }
  function removeCreative(id: string) { set({ creatives: d.creatives.filter(item => item.id !== id) }); }
  async function uploadCreativeImage(id: string, file?: File) {
    if (!file) return;
    try { updateCreative(id, { imageDataUrl: await imageFileToThumbnail(file) }); }
    catch (error) { window.alert(error instanceof Error && error.message === 'too-large' ? t('creative.tooLarge') : t('creative.uploadFailed')); }
  }
  function addAnnotation() {
    const text = noteText.trim();
    if (!text) return;
    set({ annotations: [...d.annotations, { id: makeId('annotation'), kind: noteKind, text, createdAt: new Date().toISOString(), done: false }] });
    setNoteText('');
  }
  function addLink() {
    if (!targetJourneyId) return;
    onAddCrossLink({ targetJourneyId, targetNodeId: targetNodeId || undefined, label: linkLabel.trim() || t('links.defaultLabel') });
    setTargetNodeId('');
    setLinkLabel('');
  }

  const ownLinks = crossLinks.filter(link => link.sourceNodeId === nodeId);
  const component = d.componentId ? components.find(item => item.id === d.componentId) : undefined;
  const openTodos = d.annotations.filter(annotation => annotation.kind === 'todo' && !annotation.done).length;
  const measurable = needsMeasurement({ type: d.type });
  const gap = needsMeasurement(d) && !nodeHasMeasurement(d);
  const missingConsent = d.tracking.some(row => trackingNeedsConsent(row) && !(row.consent && row.consent.length));
  const tabs: Array<{ id: InspectorTab; label: string; icon: typeof Settings2; count?: number; warn?: boolean }> = [
    { id: 'general', label: t('inspector.general'), icon: Settings2 },
    { id: 'tracking', label: t('inspector.measurement'), icon: Activity, count: d.tracking.length, warn: gap || missingConsent },
    { id: 'creative', label: t('inspector.creative'), icon: Image, count: d.creatives.length },
    { id: 'notes', label: t('inspector.notes'), icon: StickyNote, count: openTodos || d.annotations.length },
    { id: 'links', label: t('inspector.links'), icon: Link2, count: ownLinks.length }
  ];
  const currentTypeDefinition = nodeTypeDefinition(d.type);
  const platformOptions = [...TRACKING_PLATFORMS];
  const subtitle = d.type === 'touchpoint' && d.platform ? d.platform : nodeType(d.type);

  return <aside className="editor-panel properties-panel">
    <div className="inspector-node-header"><div className={`inspector-type-mark node-${d.type} stage-mark-${d.stage}`} /><div><span className="panel-heading">{t('inspector.title')}</span><strong>{d.label || t('inspector.untitled')}</strong><small>{subtitle} · {stage(d.stage)}</small></div></div>
    <div className="inspector-tabs">{tabs.map(item => { const Icon = item.icon; return <button key={item.id} className={`${tab === item.id ? 'active' : ''} ${item.warn ? 'warn' : ''}`} onClick={() => setTab(item.id)} title={item.label}><Icon size={15}/><span>{item.label}</span>{item.count ? <b>{item.count}</b> : item.warn ? <b className="tab-warn">!</b> : null}</button>; })}</div>

    {tab === 'general' && <>
      <label>{t('inspector.label')}<input value={d.label} onChange={event => set({ label: event.target.value })} /></label>
      <div className="property-two-col">
        <label>{t('inspector.type')}<select value={d.type} onChange={event => set({ type: event.target.value as JourneyNodeType })}>{NODE_TYPE_GROUPS.map(group => <optgroup key={group.id} label={t(group.labelKey)}>{NODE_TYPE_DEFINITIONS.filter(item => item.group === group.id).map(item => <option key={item.type} value={item.type}>{nodeType(item.type)}</option>)}</optgroup>)}</select></label>
        <label>{t('inspector.stage')}<select value={d.stage} onChange={event => set({ stage: event.target.value as FunnelStage })}>{(['top', 'middle', 'bottom', 'lifecycle'] as FunnelStage[]).map(item => <option key={item} value={item}>{stage(item)}</option>)}</select></label>
      </div>
      <p className="field-help type-help">{t(currentTypeDefinition.descriptionKey)}</p>

      {d.type === 'trigger' && <label>{t('inspector.triggerKind')}<select value={d.triggerKind ?? ''} onChange={event => set({ triggerKind: (event.target.value || undefined) as TriggerKind | undefined })}><option value="">{t('common.notSet')}</option>{TRIGGER_KINDS.map(kind => <option key={kind} value={kind}>{t(`triggerKind.${kind}`)}</option>)}</select></label>}
      {(d.type === 'touchpoint' || d.type === 'crm') && <div className="property-two-col">
        <label>{t('inspector.platform')}<input list="fjs-channel-platforms" value={d.platform ?? ''} placeholder={t('inspector.platformPlaceholder')} onChange={event => { const platform = event.target.value; set({ platform: platform || undefined, mediaType: d.type === 'touchpoint' ? (mediaTypeForPlatform(platform) ?? d.mediaType) : d.mediaType }); }}/></label>
        {d.type === 'touchpoint' && <label>{t('inspector.mediaType')}<select value={d.mediaType ?? ''} onChange={event => set({ mediaType: (event.target.value || undefined) as MediaType | undefined })}><option value="">{t('common.notSet')}</option>{MEDIA_TYPES.map(media => <option key={media} value={media}>{t(`media.${media}`)}</option>)}</select></label>}
        <datalist id="fjs-channel-platforms">{CHANNEL_PLATFORMS.map(item => <option key={item.id} value={item.id}/>)}</datalist>
      </div>}
      {d.type === 'landingPage' && <label>{t('inspector.contentKind')}<select value={d.contentKind ?? ''} onChange={event => set({ contentKind: (event.target.value || undefined) as ContentKind | undefined })}><option value="">{t('common.notSet')}</option>{CONTENT_KINDS.map(kind => <option key={kind} value={kind}>{t(`contentKind.${kind}`)}</option>)}</select></label>}
      {d.type === 'conversion' && <>
        <div className="property-two-col">
          <label>{t('inspector.conversionKind')}<select value={d.conversionKind ?? 'purchase'} onChange={event => set({ conversionKind: event.target.value as ConversionKind })}>{CONVERSION_KINDS.map(kind => <option key={kind} value={kind}>{t(`conversionKind.${kind}`)}</option>)}</select></label>
          <label>{t('inspector.conversionValue')}<input type="number" min={0} step="any" value={d.conversionValue ?? ''} onChange={event => set({ conversionValue: event.target.value === '' ? undefined : Number(event.target.value) })}/></label>
        </div>
        <label className="toggle-inline"><input type="checkbox" checked={Boolean(d.conversionPrimary)} onChange={event => set({ conversionPrimary: event.target.checked || undefined })}/><span>{t('inspector.conversionPrimary')}</span></label>
      </>}

      <Section title={t('inspector.section.customer')}>
        <label>{t('inspector.customerNeed')}<textarea rows={2} value={d.customerNeed ?? ''} onChange={event => set({ customerNeed: event.target.value })} placeholder={t('inspector.customerNeedPlaceholder')}/></label>
        <div className="emotion-field">
          <span className="field-label">{t('inspector.emotion')}</span>
          <div className="emotion-scale" role="radiogroup" aria-label={t('inspector.emotion')}>
            {EMOTION_SCALE.map(value => { const Icon = emotionIcon(value); const active = d.emotion === value; return <button type="button" key={value} role="radio" aria-checked={active} className={`emotion-option emotion-${value > 0 ? 'pos' : value < 0 ? 'neg' : 'neutral'} ${active ? 'selected' : ''}`} title={t(`emotion.${value}`)} onClick={() => set({ emotion: active ? undefined : value })}><Icon size={15}/><span>{value > 0 ? `+${value}` : value}</span></button>; })}
          </div>
          <small className="field-help">{typeof d.emotion === 'number' ? t(`emotion.${d.emotion}`) : t('inspector.emotionHelp')}</small>
        </div>
        <label>{t('inspector.painPoints')}<textarea rows={2} value={d.painPoints ?? ''} onChange={event => set({ painPoints: event.target.value || undefined })} placeholder={t('inspector.painPointsPlaceholder')}/></label>
      </Section>

      <Section title={t('inspector.section.message')}>
        <label>{t('inspector.communicationTask')}<textarea rows={2} value={d.communicationTask ?? ''} onChange={event => set({ communicationTask: event.target.value })}/></label>
        <div className="property-two-col">
          <label>{t('inspector.primaryCta')}<input value={d.primaryCta ?? ''} onChange={event => set({ primaryCta: event.target.value || undefined })}/></label>
          <label>{t('inspector.contentAsset')}<input value={d.contentAsset ?? ''} onChange={event => set({ contentAsset: event.target.value || undefined })} placeholder={t('inspector.contentAssetPlaceholder')}/></label>
        </div>
        <label>{t('inspector.description')}<textarea rows={3} value={d.description ?? ''} onChange={event => set({ description: event.target.value })} /></label>
        {URL_TYPES.has(d.type) && <label>{t('inspector.url')}<input type="url" placeholder="https://…" value={d.url ?? ''} onChange={event => set({ url: event.target.value })}/><span className="field-help">{t('inspector.urlHelp')}</span></label>}
      </Section>

      <Section title={t('inspector.section.ownership')}>
        <label>{t('inspector.owner')}<input value={d.owner ?? ''} onChange={event => set({ owner: event.target.value || undefined })} placeholder={t('inspector.ownerPlaceholder')}/></label>
        <div className="property-two-col">
          <label>{t('inspector.kpi')}<input value={d.kpi ?? ''} onChange={event => set({ kpi: event.target.value || undefined })} placeholder={t('inspector.kpiPlaceholder')}/></label>
          <label>{t('inspector.kpiTarget')}<input value={d.kpiTarget ?? ''} onChange={event => set({ kpiTarget: event.target.value || undefined })} placeholder={t('inspector.kpiTargetPlaceholder')}/></label>
        </div>
      </Section>

      <Section title={t('inspector.backgroundColor')} defaultOpen={false} hint={t(`nodeColor.${d.backgroundTone ?? 'white'}`)}>
        <div className="node-color-swatches" role="radiogroup" aria-label={t('inspector.backgroundColor')}>
          {nodeBackgroundTones.map(tone => {
            const selectedTone = (d.backgroundTone ?? 'white') === tone;
            return <button type="button" key={tone} className={`node-color-swatch tone-${tone} ${selectedTone ? 'selected' : ''}`} role="radio" aria-checked={selectedTone} title={t(`nodeColor.${tone}`)} onClick={() => set({ backgroundTone: tone })}><span className="swatch-dot"/><span>{t(`nodeColor.${tone}`)}</span>{selectedTone && <Check size={12}/>}</button>;
          })}
        </div>
        <small className="field-help">{t('inspector.backgroundColorHelp')}</small>
      </Section>

      <Section title={t('library.title')} defaultOpen={Boolean(component)}>
        {!component ? <button className="button full" onClick={onSaveComponent}><Save size={15}/> {t('library.save')}</button> : <div className="stack-actions vertical"><div className="library-status"><strong>{component.name}</strong><span>{t('library.linked')}</span></div><button className="button full" onClick={onSyncComponent}><RefreshCw size={15}/> {t('library.sync')}</button><button className="button full" onClick={onUpdateComponent}><Save size={15}/> {t('library.update')}</button><button className="button full" onClick={onUnlinkComponent}><Unlink size={15}/> {t('library.detach')}</button></div>}
      </Section>
      <button className="button danger full" onClick={onDelete}><Trash2 size={14}/> {t('inspector.delete')}</button>
    </>}

    {tab === 'tracking' && <div className="definition-list large-definition-list measurement-tab">
      {gap && <div className="inline-callout warn"><strong>{t('measure.gapTitle')}</strong><span>{d.type === 'touchpoint' ? t('measure.gapTouchpoint') : t('measure.gapText')}</span></div>}
      {measurable && <label className="toggle-inline"><input type="checkbox" checked={Boolean(d.measurementNotNeeded)} onChange={event => set({ measurementNotNeeded: event.target.checked || undefined })}/><span>{t('measure.notNeeded')}</span></label>}

      {d.type === 'touchpoint' && <div className="definition-card utm-card">
        <div className="definition-card-head"><div><strong>{t('measure.utmTitle')}</strong><small>{t('measure.utmHelp')}</small></div></div>
        <div className="property-two-col">
          <label>utm_source<input value={d.utm?.source ?? ''} onChange={event => setUtm({ source: event.target.value })} placeholder="google, facebook, newsletter"/></label>
          <label>utm_medium<input value={d.utm?.medium ?? ''} onChange={event => setUtm({ medium: event.target.value })} placeholder="cpc, paid_social, email"/></label>
        </div>
        <label>utm_campaign<input value={d.utm?.campaign ?? ''} onChange={event => setUtm({ campaign: event.target.value })} placeholder="{campaign}"/></label>
        <div className="property-two-col">
          <label>utm_content<input value={d.utm?.content ?? ''} onChange={event => setUtm({ content: event.target.value })} placeholder="{ad}"/></label>
          <label>utm_term<input value={d.utm?.term ?? ''} onChange={event => setUtm({ term: event.target.value })} placeholder="{keyword}"/></label>
        </div>
        {d.utm && <div className="code-preview"><code>{utmUrl(d.url || d.creatives.find(c => c.finalUrl)?.finalUrl, d.utm)}</code><button className="mini-icon" title={t('common.copy')} onClick={() => void copy(utmUrl(d.url || d.creatives.find(c => c.finalUrl)?.finalUrl, d.utm), 'utm')}>{copied === 'utm' ? <Check size={13}/> : <ClipboardCopy size={13}/>}</button></div>}
      </div>}

      <div className="tracking-add-row">
        <button className="button definition-add" onClick={() => addTracking('GA4')}><Plus size={15}/> GA4</button>
        <button className="button definition-add" onClick={() => addTracking('Meta Pixel')}><Plus size={15}/> Meta</button>
        <button className="button definition-add" onClick={() => addTracking('Google Ads')}><Plus size={15}/> Google Ads</button>
        <button className="button definition-add" onClick={() => addTracking('Other')}><Plus size={15}/> {t('measure.otherPlatform')}</button>
      </div>
      {missingConsent && <button className="button full" onClick={() => onChange(applyConsentDefaults(d))}><ShieldCheck size={14}/> {t('measure.applyConsent')}</button>}
      {d.tracking.length === 0 && !gap && <p className="muted-small">{t('tracking.empty')}</p>}

      {d.tracking.map(item => {
        const ga4 = isGa4Platform(item.platform);
        const meta = isMetaPlatform(item.platform);
        const ads = isGoogleAdsPlatform(item.platform);
        const options = platformOptions.includes(item.platform) ? platformOptions : [item.platform, ...platformOptions];
        const consentMissing = trackingNeedsConsent(item) && !(item.consent && item.consent.length);
        return <div className={`definition-card large-definition-card tracking-card status-${item.status}`} key={item.id}>
          <div className="definition-card-head"><div><strong>{item.event || t('tracking.unnamed')}</strong><small>{item.platform} · {t(`trackingStatus.${item.status}`)}</small></div><button className="mini-icon danger-icon" title={t('common.remove')} onClick={() => removeTracking(item.id)}><Trash2 size={14}/></button></div>
          <div className="property-two-col">
            <label>{t('tracking.platform')}<select value={item.platform} onChange={event => updateTracking(item.id, { platform: event.target.value, consent: item.consent?.length ? item.consent : defaultConsentFor(event.target.value) })}>{options.map(platform => <option key={platform}>{platform}</option>)}</select></label>
            <label>{t('tracking.status')}<select value={item.status} onChange={event => updateTracking(item.id, { status: event.target.value as TrackingDefinition['status'] })}>{trackingStatuses.map(value => <option key={value} value={value}>{t(`trackingStatus.${value}`)}</option>)}</select></label>
          </div>
          <label>{t('tracking.event')}<input list={ga4 ? 'fjs-ga4-events' : meta ? 'fjs-meta-events' : undefined} value={item.event} onChange={event => updateTracking(item.id, { event: event.target.value })} placeholder={ga4 ? 'purchase, generate_lead …' : meta ? 'Purchase, Lead …' : ''}/></label>

          {ga4 && <label className="toggle-inline"><input type="checkbox" checked={Boolean(item.keyEvent)} onChange={event => updateTracking(item.id, { keyEvent: event.target.checked || undefined })}/><span>{t('measure.keyEvent')}</span></label>}
          {meta && <>
            <label className="toggle-inline"><input type="checkbox" checked={Boolean(item.capi)} onChange={event => updateTracking(item.id, { capi: event.target.checked || undefined, dedupKey: event.target.checked ? item.dedupKey || 'event_id' : item.dedupKey })}/><span>{t('measure.capi')}</span></label>
            {item.capi && <label>{t('measure.dedupKey')}<input value={item.dedupKey ?? ''} onChange={event => updateTracking(item.id, { dedupKey: event.target.value || undefined })} placeholder="event_id"/><span className="field-help">{t('measure.dedupHelp')}</span></label>}
          </>}
          {ads && <>
            <div className="property-two-col">
              <label>{t('measure.conversionAction')}<input value={item.conversionAction ?? ''} onChange={event => updateTracking(item.id, { conversionAction: event.target.value || undefined })}/></label>
              <label>{t('measure.conversionRole')}<select value={item.conversionRole ?? ''} onChange={event => updateTracking(item.id, { conversionRole: (event.target.value || undefined) as TrackingDefinition['conversionRole'] })}><option value="">{t('common.notSet')}</option><option value="primary">{t('measure.rolePrimary')}</option><option value="secondary">{t('measure.roleSecondary')}</option></select></label>
            </div>
            <label className="toggle-inline"><input type="checkbox" checked={Boolean(item.enhancedConversions)} onChange={event => updateTracking(item.id, { enhancedConversions: event.target.checked || undefined })}/><span>{t('measure.enhanced')}</span></label>
          </>}

          {(ga4 || meta) && <div className="param-editor">
            <span className="field-label">{t('measure.params')}</span>
            {(item.params ?? []).map((param, index) => <div className="param-row" key={index}>
              <input aria-label={t('measure.paramKey')} value={param.key} placeholder="value" onChange={event => setParam(item, index, { key: event.target.value })}/>
              <input aria-label={t('measure.paramValue')} value={param.value} placeholder="{{order_value}}" onChange={event => setParam(item, index, { value: event.target.value })}/>
              <button className="mini-icon danger-icon" title={t('common.remove')} onClick={() => updateTracking(item.id, { params: (item.params ?? []).filter((_, i) => i !== index) })}><X size={12}/></button>
            </div>)}
            <button className="button compact" onClick={() => updateTracking(item.id, { params: [...(item.params ?? []), { key: '', value: '' }] })}><Plus size={12}/> {t('measure.addParam')}</button>
          </div>}

          {!/^(crm|manual|bigquery)$/i.test(item.platform) && <label>{t('measure.gtmTrigger')}<input value={item.gtmTrigger ?? ''} onChange={event => updateTracking(item.id, { gtmTrigger: event.target.value || undefined })} placeholder={defaultGtmTrigger({ ...item, gtmTrigger: '' }) || 'Custom Event – event_name'}/></label>}

          <div className={`consent-field ${consentMissing ? 'missing' : ''}`}>
            <span className="field-label">{t('measure.consent')}</span>
            <div className="consent-chips">{CONSENT_SIGNALS.map(signal => <button type="button" key={signal} className={`consent-chip ${(item.consent ?? []).includes(signal) ? 'on' : ''}`} aria-pressed={(item.consent ?? []).includes(signal)} onClick={() => toggleConsent(item, signal)}>{signal}</button>)}</div>
            {consentMissing && <small className="field-help warn-text">{t('measure.consentMissing')}</small>}
          </div>

          <label>{t('tracking.note')}<textarea rows={2} value={item.note ?? ''} onChange={event => updateTracking(item.id, { note: event.target.value })}/></label>
          {(ga4 || /gtm|datalayer/i.test(item.platform) || (meta && item.capi)) && item.event.trim() && <details className="code-details">
            <summary>{t('measure.dataLayer')}</summary>
            <div className="code-preview block"><pre>{dataLayerSnippet(item)}</pre><button className="mini-icon" title={t('common.copy')} onClick={() => void copy(dataLayerSnippet(item), item.id)}>{copied === item.id ? <Check size={13}/> : <ClipboardCopy size={13}/>}</button></div>
          </details>}
        </div>;
      })}
      <datalist id="fjs-ga4-events">{GA4_EVENTS.map(event => <option key={event} value={event}/>)}</datalist>
      <datalist id="fjs-meta-events">{META_EVENTS.map(event => <option key={event} value={event}/>)}</datalist>
    </div>}

    {tab === 'creative' && <div className="definition-list large-definition-list">
      <button className="button full definition-add" onClick={addCreative}><Plus size={16}/> {t('creative.add')}</button>
      {d.creatives.length === 0 && <p className="muted-small">{t('creative.empty')}</p>}
      {d.creatives.map(item => <div className="definition-card large-definition-card creative-definition-card" key={item.id}>
        <div className="definition-card-head"><div><strong>{item.name || t('creative.untitled')}</strong><small>{item.format} · {t(`creativeStatus.${item.status ?? 'draft'}`)}</small></div><button className="mini-icon danger-icon" title={t('common.remove')} onClick={() => removeCreative(item.id)}><Trash2 size={14}/></button></div>
        {(item.imageDataUrl || item.imageUrl) && <div className="creative-thumb-wrap"><ExternalImage dataUrl={item.imageDataUrl} url={item.imageUrl} alt={item.name || t('creative.preview')}/><button title={t('creative.removeImage')} onClick={() => updateCreative(item.id, { imageDataUrl: undefined, imageUrl: '' })}><X size={13}/></button></div>}
        <div className="creative-media-row"><label className="upload-button"><Upload size={14}/><span>{t('creative.upload')}</span><input type="file" accept="image/*" onChange={event => { void uploadCreativeImage(item.id, event.target.files?.[0]); event.currentTarget.value = ''; }}/></label></div>
        <span className="field-help">{t('creative.uploadHelp')}</span>
        <label>{t('creative.imageUrl')}<input type="url" placeholder="https://…" value={item.imageUrl ?? ''} onChange={event => updateCreative(item.id, { imageUrl: event.target.value })}/><span className="field-help">{t('creative.imageUrlHelp')}</span></label>
        <label>{t('creative.name')}<input value={item.name} onChange={event => updateCreative(item.id, { name: event.target.value })}/></label>
        <div className="property-two-col"><label>{t('creative.format')}<input value={item.format} onChange={event => updateCreative(item.id, { format: event.target.value })}/></label><label>{t('creative.status')}<select value={item.status ?? 'draft'} onChange={event => updateCreative(item.id, { status: event.target.value as CreativeDefinition['status'] })}>{creativeStatuses.map(value => <option key={value} value={value}>{t(`creativeStatus.${value}`)}</option>)}</select></label></div>
        <label>{t('creative.message')}<textarea rows={3} value={item.message ?? ''} onChange={event => updateCreative(item.id, { message: event.target.value })}/></label>
        <label>{t('creative.headline')}<input value={item.headline ?? ''} onChange={event => updateCreative(item.id, { headline: event.target.value })}/></label>
        <label>{t('creative.cta')}<input value={item.cta ?? ''} onChange={event => updateCreative(item.id, { cta: event.target.value })}/></label>
        <label>{t('creative.finalUrl')}<input type="url" value={item.finalUrl ?? ''} onChange={event => updateCreative(item.id, { finalUrl: event.target.value })}/></label>
        <label>{t('creative.audience')}<input value={item.audience ?? ''} onChange={event => updateCreative(item.id, { audience: event.target.value })}/></label>
      </div>)}
    </div>}

    {tab === 'notes' && <div className="definition-list">
      <div className="note-composer">
        <select value={noteKind} onChange={event => setNoteKind(event.target.value as AnnotationKind)} aria-label={t('notes.kind')}>{annotationKinds.map(kind => <option key={kind} value={kind}>{t(`annotation.${kind}`)}</option>)}</select>
        <textarea rows={2} value={noteText} placeholder={t('notes.placeholder')} onChange={event => setNoteText(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) addAnnotation(); }}/>
        <button className="button compact primary" disabled={!noteText.trim()} onClick={addAnnotation}><Plus size={12}/> {t('notes.add')}</button>
      </div>
      {d.annotations.length === 0 && <p className="muted-small">{t('notes.empty')}</p>}
      {d.annotations.map(annotation => <div className={`annotation-card annotation-${annotation.kind}`} key={annotation.id}><div className="definition-card-head"><span className="eyebrow-small">{t(`annotation.${annotation.kind}`)}</span><button className="mini-icon danger-icon" title={t('common.remove')} onClick={() => set({ annotations: d.annotations.filter(item => item.id !== annotation.id) })}><Trash2 size={13}/></button></div><p>{annotation.text}</p>{annotation.kind === 'todo' && <button className={`button compact ${annotation.done ? 'done' : ''}`} onClick={() => set({ annotations: d.annotations.map(item => item.id === annotation.id ? { ...item, done: !item.done } : item) })}><Check size={12}/>{annotation.done ? t('notes.done') : t('notes.markDone')}</button>}</div>)}
    </div>}

    {tab === 'links' && <div className="definition-list">
      <div className="panel-section-title">{t('links.title')}</div>
      <p className="muted-small">{t('links.help')}</p>
      <label>{t('links.targetJourney')}<select value={targetJourneyId} onChange={event => { setTargetJourneyId(event.target.value); setTargetNodeId(''); }}><option value="">{t('links.chooseJourney')}</option>{journeys.filter(item => item.id !== currentJourneyId).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>{t('links.targetNode')}<select value={targetNodeId} onChange={event => setTargetNodeId(event.target.value)} disabled={!targetJourney}><option value="">{t('links.entry')}</option>{targetJourney?.nodes.map(node => <option key={node.id} value={node.id}>{node.data.label}</option>)}</select></label>
      <label>{t('links.label')}<input value={linkLabel} placeholder={t('links.defaultLabel')} onChange={event => setLinkLabel(event.target.value)}/></label>
      <button className="button full" disabled={!targetJourneyId} onClick={addLink}><Link2 size={14}/> {t('links.add')}</button>
      {ownLinks.map(link => { const target = journeys.find(item => item.id === link.targetJourneyId); const targetNode = target?.nodes.find(node => node.id === link.targetNodeId); return <div className="definition-card" key={link.id}><div className="definition-card-head"><strong>{link.label}</strong><button className="mini-icon danger-icon" title={t('common.remove')} onClick={() => onRemoveCrossLink(link.id)}><Trash2 size={13}/></button></div><p className="muted-small">→ {target?.name ?? t('links.missing')}{targetNode ? ` / ${targetNode.data.label}` : ''}</p></div>; })}
    </div>}
  </aside>;
}
