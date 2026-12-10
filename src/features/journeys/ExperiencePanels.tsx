import { AlertTriangle, Calculator, HeartHandshake, TrendingDown } from 'lucide-react';
import type { Journey, Workspace } from '../../types/domain';
import { emotionCurve, journeySteps } from '../../lib/experience';
import { formatVolume, simulateJourney } from '../../lib/simulation';
import { activePerformanceSnapshot, metricDefinition, recordsForNode, formatMetric } from '../../lib/performance';
import { STAGE_DESIGN } from '../../lib/diagramDesign';
import { useI18n } from '../../i18n';
import { emotionIcon } from './JourneyNode';

/** Emotion curve in the style of journey-mapping tools: one point per customer step, -2 to +2. */
export function EmotionCurve({ journey, width = 320, height = 150, onSelect, compact = false, padX: padXOverride }: { journey: Journey; width?: number; height?: number; onSelect?: (nodeId: string) => void; compact?: boolean; padX?: number }) {
  const { t } = useI18n();
  const { steps, points } = emotionCurve(journey);
  if (steps.length === 0) return null;
  const padX = padXOverride ?? 18, padTop = 14, padBottom = compact ? 14 : 34;
  const innerW = width - padX * 2, innerH = height - padTop - padBottom;
  const x = (index: number) => padX + (steps.length === 1 ? innerW / 2 : (index / (steps.length - 1)) * innerW);
  const y = (value: number) => padTop + ((2 - value) / 4) * innerH;
  const path = points.map((point, i) => `${i ? 'L' : 'M'}${x(point.index).toFixed(1)} ${y(point.emotion).toFixed(1)}`).join(' ');
  const area = points.length > 1 ? `${path} L${x(points[points.length - 1].index).toFixed(1)} ${y(0).toFixed(1)} L${x(points[0].index).toFixed(1)} ${y(0).toFixed(1)} Z` : '';
  return <svg className="emotion-curve" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t('experience.curveLabel')}>
    <defs><linearGradient id="emotion-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1fa77a" stopOpacity=".22"/><stop offset=".5" stopColor="#ffffff" stopOpacity="0"/><stop offset="1" stopColor="#e0533d" stopOpacity=".2"/></linearGradient></defs>
    {[-2, -1, 0, 1, 2].map(level => <line key={level} x1={padX} x2={width - padX} y1={y(level)} y2={y(level)} className={level === 0 ? 'emotion-axis zero' : 'emotion-axis'}/>)}
    {steps.map((node, index) => <line key={node.id} x1={x(index)} x2={x(index)} y1={padTop} y2={padTop + innerH} className="emotion-step-line" stroke={STAGE_DESIGN[node.data.stage].ink}/>)}
    {area && <path d={area} fill="url(#emotion-fill)"/>}
    {points.length > 1 && <path d={path} className="emotion-line"/>}
    {points.map(point => <g key={point.node.id} className={`emotion-point ${point.emotion < 0 ? 'neg' : point.emotion > 0 ? 'pos' : 'neutral'}`} onClick={() => onSelect?.(point.node.id)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
      <circle cx={x(point.index)} cy={y(point.emotion)} r={5.5}/>
      <title>{`${point.node.data.label}: ${point.emotion > 0 ? '+' : ''}${point.emotion}`}</title>
    </g>)}
    {!compact && steps.map((node, index) => <text key={node.id} x={x(index)} y={height - 8} textAnchor="middle" className="emotion-label">{node.data.label.length > 14 ? `${node.data.label.slice(0, 13)}…` : node.data.label}</text>)}
  </svg>;
}

export function ExperiencePanel({ journey, onSelectNode }: { journey: Journey; onSelectNode: (nodeId: string) => void }) {
  const { t, tf, nodeType } = useI18n();
  const { steps, points, average, lowest } = emotionCurve(journey);
  const withPain = steps.filter(node => node.data.painPoints?.trim());
  return <aside className="editor-panel inspector-special experience-panel">
    <div className="panel-heading">{t('experience.title')}</div>
    <p className="muted-small">{t('experience.intro')}</p>
    {points.length === 0 ? <div className="inline-callout"><HeartHandshake size={16}/><span>{t('experience.empty')}</span></div> : <>
      <div className="experience-stats">
        <div><strong>{average !== null ? (average > 0 ? '+' : '') + average.toFixed(1) : '–'}</strong><span>{t('experience.average')}</span></div>
        <div><strong>{points.length}/{steps.length}</strong><span>{t('experience.rated')}</span></div>
        <div><strong>{withPain.length}</strong><span>{t('experience.painCount')}</span></div>
      </div>
      <EmotionCurve journey={journey} width={340} height={170} onSelect={onSelectNode}/>
      {lowest && <div className="inline-callout warn"><TrendingDown size={16}/><span>{tf('experience.lowest', { label: lowest.node.data.label })}</span></div>}
    </>}
    <div className="experience-steps">
      {steps.map(node => { const Icon = typeof node.data.emotion === 'number' ? emotionIcon(node.data.emotion) : null; return <button key={node.id} className="experience-step" onClick={() => onSelectNode(node.id)}>
        <span className={`experience-dot stage-${node.data.stage}`}/>
        <span className="experience-step-copy"><strong>{node.data.label}</strong><small>{nodeType(node.data.type)}{node.data.painPoints ? ` · ${node.data.painPoints}` : ''}</small></span>
        {Icon ? <span className={`experience-score emotion-${(node.data.emotion as number) > 0 ? 'pos' : (node.data.emotion as number) < 0 ? 'neg' : 'neutral'}`}><Icon size={14}/>{(node.data.emotion as number) > 0 ? '+' : ''}{node.data.emotion}</span> : <span className="experience-score empty">{t('experience.notRated')}</span>}
      </button>; })}
    </div>
  </aside>;
}

export function SimulationPanel({ journey, workspace, onChange, onSelectNode }: { journey: Journey; workspace?: Workspace; onChange: (simulation: Journey['simulation']) => void; onSelectNode: (nodeId: string) => void }) {
  const { t, tf, language } = useI18n();
  const sim = journey.simulation ?? {};
  const result = simulateJourney(journey);
  const snapshot = workspace ? activePerformanceSnapshot(workspace) : undefined;
  const currency = sim.currency || 'DKK';
  const set = (patch: Partial<NonNullable<Journey['simulation']>>) => onChange({ ...sim, ...patch });
  const num = (value: string) => value === '' ? undefined : Math.max(0, Number(value));
  const steps = journeySteps(journey).filter(node => node.data.type !== 'audienceSegment' || (result.volumes.get(node.id) ?? 0) > 0);
  const bottleneckSource = result.bottleneck ? journey.nodes.find(node => node.id === result.bottleneck!.source) : undefined;
  const bottleneckTarget = result.bottleneck ? journey.nodes.find(node => node.id === result.bottleneck!.target) : undefined;

  function actualFor(nodeId: string): string | null {
    if (!workspace || !snapshot) return null;
    const record = recordsForNode(workspace, journey.id, nodeId, snapshot)[0];
    if (!record) return null;
    const entry = Object.entries(record.metrics).find(([key]) => ['conversion', 'acquisition', 'engagement'].includes(metricDefinition(workspace, key).role));
    if (!entry) return null;
    const definition = metricDefinition(workspace, entry[0]);
    return `${formatMetric(entry[1], definition)} ${definition.label.toLowerCase()}`;
  }

  return <aside className="editor-panel inspector-special simulation-panel">
    <div className="panel-heading">{t('sim.title')}</div>
    <p className="muted-small">{t('sim.intro')}</p>
    <div className="property-two-col">
      <label>{t('sim.entryVolume')}<input type="number" min={0} value={sim.entryVolume ?? ''} placeholder="10000" onChange={event => set({ entryVolume: num(event.target.value) })}/></label>
      <label>{t('sim.period')}<input value={sim.periodLabel ?? ''} placeholder={t('sim.periodPlaceholder')} onChange={event => set({ periodLabel: event.target.value || undefined })}/></label>
    </div>
    <div className="property-two-col">
      <label>{t('sim.averageValue')}<input type="number" min={0} step="any" value={sim.averageValue ?? ''} onChange={event => set({ averageValue: num(event.target.value) })}/></label>
      <label>{t('sim.currency')}<input value={sim.currency ?? ''} placeholder="DKK" onChange={event => set({ currency: event.target.value || undefined })}/></label>
    </div>
    {!result.entryVolume ? <div className="inline-callout"><Calculator size={16}/><span>{t('sim.empty')}</span></div> : <>
      <div className="experience-stats sim-stats">
        <div><strong>{formatVolume(result.conversions, language)}</strong><span>{t('sim.conversions')}</span></div>
        <div><strong>{result.overallRatePct.toLocaleString(language === 'da' ? 'da-DK' : 'en-GB', { maximumFractionDigits: 2 })}%</strong><span>{t('sim.overallRate')}</span></div>
        <div><strong>{result.conversionValue ? `${formatVolume(result.conversionValue, language)} ${currency}` : '–'}</strong><span>{t('sim.value')}</span></div>
      </div>
      {result.bottleneck && bottleneckSource && bottleneckTarget && <div className="inline-callout warn"><TrendingDown size={16}/><span>{tf('sim.bottleneck', { from: bottleneckSource.data.label, to: bottleneckTarget.data.label, rate: result.bottleneck.ratePct })}</span></div>}
      {result.assumedEdgeCount > 0 && <div className="inline-callout"><AlertTriangle size={16}/><span>{tf('sim.assumed', { count: result.assumedEdgeCount })}</span></div>}
      {result.ignoredEdgeIds.length > 0 && <div className="inline-callout"><AlertTriangle size={16}/><span>{tf('sim.loops', { count: result.ignoredEdgeIds.length })}</span></div>}
      <table className="sim-table">
        <thead><tr><th>{t('sim.step')}</th><th>{t('sim.expected')}</th>{snapshot && <th>{t('sim.actual')}</th>}</tr></thead>
        <tbody>{steps.map(node => { const volume = result.volumes.get(node.id) ?? 0; const pct = result.entryVolume ? (volume / result.entryVolume) * 100 : 0; const actual = actualFor(node.id); return <tr key={node.id} onClick={() => onSelectNode(node.id)}>
          <td><span className={`experience-dot stage-${node.data.stage}`}/>{node.data.label}</td>
          <td><div className="sim-bar"><span style={{ width: `${Math.min(100, pct)}%` }}/></div><b>{formatVolume(volume, language)}</b></td>
          {snapshot && <td className="muted-cell">{actual ?? '–'}</td>}
        </tr>; })}</tbody>
      </table>
      {snapshot && <p className="muted-small">{tf('sim.actualFrom', { period: snapshot.period })}</p>}
    </>}
    <p className="muted-small">{t('sim.howTo')}</p>
  </aside>;
}
