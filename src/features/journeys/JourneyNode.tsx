import type { CSSProperties } from 'react';
import { Handle, NodeToolbar, Position, type NodeProps } from '@xyflow/react';
import { AlertTriangle, BarChart3, BellRing, Bot, CircleDot, Copy, FileText, Flag, Frown, GitBranch, Goal, Handshake, Image as ImageIcon, Mail, Megaphone, MessageSquare, Meh, MousePointerClick, Newspaper, Radio, Search, Share2, ShieldCheck, ShoppingCart, Smartphone, Smile, MapPin, Sparkles, StickyNote, Trash2, Tv, UserRound, Users, Workflow } from 'lucide-react';
import { needsMeasurement } from '../../lib/nodeTypes';
import { nodeHasMeasurement } from '../../lib/health';
import { formatVolume } from '../../lib/simulation';
import type { JourneyNode } from '../../types/domain';
import { useI18n } from '../../i18n';
import { NODE_FILL, nodeAccent, STAGE_DESIGN } from '../../lib/diagramDesign';

const icons = {
  trigger: BellRing,
  audienceSegment: UserRound,
  customerStep: Workflow,
  decision: GitBranch,
  touchpoint: Megaphone,
  landingPage: FileText,
  shopCheckout: ShoppingCart,
  physicalVisit: MapPin,
  cta: MousePointerClick,
  trackingPoint: BarChart3,
  conversion: Goal,
  exclusion: ShieldCheck,
  crm: Mail,
  note: StickyNote
} as const;

/** Icon for a touchpoint's platform, so a canvas of channels stays scannable. */
export function platformIcon(platform?: string) {
  const p = (platform ?? '').toLowerCase();
  if (/google|microsoft|organic search|bing/.test(p)) return Search;
  if (/chatgpt|ai/.test(p)) return Bot;
  if (/mail|newsletter/.test(p)) return Mail;
  if (/sms/.test(p)) return MessageSquare;
  if (/app|push/.test(p)) return Smartphone;
  if (/pr|press|print/.test(p)) return Newspaper;
  if (/radio|podcast/.test(p)) return Radio;
  if (/tv|bvod|youtube/.test(p)) return Tv;
  if (/partner|affiliate/.test(p)) return Handshake;
  if (/influencer|word of mouth/.test(p)) return Users;
  if (/out of home|display/.test(p)) return ImageIcon;
  if (/event|venue/.test(p)) return MapPin;
  if (/social|meta|tiktok|linkedin|pinterest/.test(p)) return Share2;
  return Megaphone;
}

export function emotionIcon(value: number) {
  return value > 0 ? Smile : value < 0 ? Frown : Meh;
}

const handles = [
  // RC12.14: every physical port can both start and receive a connection.
  // React Flow still requires a nominal handle type, so the historical types/IDs
  // are retained for file compatibility and ConnectionMode.Loose makes them bidirectional.
  ['target-top-left', 'target', Position.Top, { left: '25%' }],
  ['target-top', 'target', Position.Top, { left: '50%' }],
  ['target-top-right', 'target', Position.Top, { left: '75%' }],
  ['target-left-top', 'target', Position.Left, { top: '35%' }],
  ['target-left-bottom', 'target', Position.Left, { top: '65%' }],

  ['source-bottom-left', 'source', Position.Bottom, { left: '25%' }],
  ['source-bottom', 'source', Position.Bottom, { left: '50%' }],
  ['source-bottom-right', 'source', Position.Bottom, { left: '75%' }],
  ['source-right-top', 'source', Position.Right, { top: '35%' }],
  ['source-right-bottom', 'source', Position.Right, { top: '65%' }]
] as const;

export function JourneyNodeComponent({ data, selected }: NodeProps<JourneyNode>) {
  const { nodeType, stage, language, t } = useI18n();
  const openTodos = data.annotations.filter(a => a.kind === 'todo' && !a.done).length;
  const Icon = data.type === 'touchpoint' ? platformIcon(data.platform) : icons[data.type as keyof typeof icons] ?? CircleDot;
  const measurementGap = needsMeasurement(data) && !nodeHasMeasurement(data);
  const hasEmotion = typeof data.emotion === 'number';
  const EmotionIcon = hasEmotion ? emotionIcon(data.emotion as number) : null;
  const hasSignals = data.tracking.length > 0 || data.creatives.length > 0 || openTodos > 0 || Boolean(data.componentId) || measurementGap || hasEmotion || Boolean(data.owner);
  const kicker = data.type === 'touchpoint' && data.platform ? data.platform : data.type === 'conversion' && data.conversionKind ? t(`conversionKind.${data.conversionKind}`) : nodeType(data.type);
  const backgroundTone = data.backgroundTone ?? 'white';
  const compactTracking = data.type === 'trackingPoint';

  return (
    <div style={{'--node-accent':nodeAccent(data.type),'--node-fill':NODE_FILL[backgroundTone]??NODE_FILL.white,'--node-stage-ink':STAGE_DESIGN[data.stage]?.ink} as CSSProperties} className={`journey-node ${compactTracking ? 'journey-node-compact-tracking' : ''} node-${data.type} stage-${data.stage} node-tone-${backgroundTone} ${selected ? 'selected' : ''} ${data.componentId ? 'library-linked' : ''}`}>
      <NodeToolbar isVisible={selected} position={Position.Top} offset={10} className="node-quick-toolbar">
        <button type="button" title={t('node.duplicate')} onClick={event => { event.stopPropagation(); data.runtimeActions?.duplicate?.(); }}><Copy size={13}/><span>{t('node.duplicate')}</span></button>
        <button type="button" className="danger" title={t('node.delete')} onClick={event => { event.stopPropagation(); data.runtimeActions?.delete?.(); }}><Trash2 size={13}/><span>{t('node.delete')}</span></button>
      </NodeToolbar>
      {handles.map(([id, type, position, style]) => <Handle key={id} id={id} type={type} position={position} className="journey-handle bidirectional" style={style} title={language==='da'?'Træk en forbindelse til eller fra dette punkt':'Send or receive connection'}/>) }
      {compactTracking ? <div className="compact-tracking-content"><BarChart3 size={13}/><span title={data.label}>{data.label}</span></div> : <>
        <div className="node-head">
          <div className="node-icon"><Icon size={16}/></div>
          <div className="node-head-copy">
            <div className="node-meta"><div className="node-kicker">{kicker}</div><span className={`node-stage stage-pill-${data.stage}`}>{stage(data.stage)}</span></div>
            <div className="node-title">{data.label}</div>
          </div>
        </div>
        {data.description && <div className="node-desc">{data.description}</div>}
      </>}
      {!compactTracking && data.runtimePerformance && <div className={`node-performance quality-${data.runtimePerformance.quality}`}><div><strong>{data.runtimePerformance.quality}</strong><span>{data.runtimePerformance.source}</span></div>{data.runtimePerformance.metrics.map(metric => <div className="node-kpi" key={metric.key}><span>{metric.label}</span><b>{metric.formatted}</b></div>)}</div>}
      {!compactTracking && data.runtimeActualCount ? <div className="node-actual-badge"><Sparkles size={10}/> {t('node.actualBadge')} · {data.runtimeActualCount}</div> : null}{data.runtimeStageMismatch ? <div className="node-stage-warning" title={t('node.stageMismatchHelp')}><AlertTriangle size={10}/> {t('node.stageMismatch')}</div> : null}
      {typeof data.runtimeSimulatedVolume === 'number' ? <div className="node-sim-badge" title={t('sim.nodeBadgeHelp')}><b>{formatVolume(data.runtimeSimulatedVolume, language)}</b><span>{t('sim.expected')}</span></div> : null}
      {!compactTracking && hasSignals && <div className="node-signals">
        {measurementGap && <span className="signal-gap" title={t('node.noMeasurementHelp')}><AlertTriangle size={9}/>{t('node.noMeasurement')}</span>}
        {data.tracking.length > 0 && <span><BarChart3 size={9}/>{data.tracking.length} {t('node.events')}</span>}
        {data.creatives.length > 0 && <span><ImageIcon size={9}/>{data.creatives.length} {t('node.creatives')}</span>}
        {openTodos > 0 && <span><Flag size={9}/>{openTodos} {t('node.todos')}</span>}
        {hasEmotion && EmotionIcon && <span className={`signal-emotion emotion-${(data.emotion as number) > 0 ? 'pos' : (data.emotion as number) < 0 ? 'neg' : 'neutral'}`} title={t('inspector.emotion')}><EmotionIcon size={10}/>{(data.emotion as number) > 0 ? `+${data.emotion}` : data.emotion}</span>}
        {data.owner && <span title={t('inspector.owner')}><UserRound size={9}/>{data.owner}</span>}
        {data.componentId && <span><Sparkles size={9}/>{t('node.library')}</span>}
      </div>}
    </div>
  );
}
