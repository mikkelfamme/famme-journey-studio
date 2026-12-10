import type { FunnelStage, JourneyNode } from '../types/domain';
import { STAGE_ORDER } from '../lib/stageGeometry';
import { useI18n } from '../i18n';

export function stageCounts(nodes: JourneyNode[]): Record<FunnelStage, number> {
  const counts = Object.fromEntries(STAGE_ORDER.map(stage => [stage, 0])) as Record<FunnelStage, number>;
  for (const node of nodes) if (node.data.stage in counts) counts[node.data.stage] += 1;
  return counts;
}

/**
 * How a journey's components are spread across the four funnel stages.
 * Each segment's width is its share of the components; empty stages show as a thin gap
 * so a journey with no lifecycle step, for example, is visible at a glance.
 */
export function StageSpectrum({ nodes, showLegend = true, compact = false }: { nodes: JourneyNode[]; showLegend?: boolean; compact?: boolean }) {
  const { t } = useI18n();
  const stage = (item: FunnelStage) => t(`stage.${item}Long`);
  const counts = stageCounts(nodes);
  const total = nodes.length;
  const label = STAGE_ORDER.map(item => `${stage(item)}: ${counts[item]}`).join(', ');
  return <div className={`stage-spectrum${compact ? ' compact' : ''}`}>
    <div className="stage-spectrum-bar" role="img" aria-label={label}>
      {STAGE_ORDER.map(item => <span key={item} className={`spectrum-seg spectrum-${item}${counts[item] === 0 ? ' empty' : ''}`} style={{ flexGrow: total ? Math.max(counts[item], 0.12) : 1 }} title={`${stage(item)}: ${counts[item]}`}/>)}
    </div>
    {showLegend && <ul className="stage-spectrum-legend" aria-hidden="true">
      {STAGE_ORDER.map(item => <li key={item} className={counts[item] === 0 ? 'empty' : ''}><i className={`spectrum-dot spectrum-${item}`}/>{stage(item)} <b>{counts[item]}</b></li>)}
    </ul>}
  </div>;
}

/** Brand mark: four funnel stages narrowing from discovery to lifecycle. */
export function SpectrumMark({ size = 34 }: { size?: number }) {
  return <svg className="spectrum-mark" width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
    <rect x="3" y="4" width="6" height="26" rx="3" className="mark-top"/>
    <rect x="11" y="8" width="6" height="18" rx="3" className="mark-middle"/>
    <rect x="19" y="11" width="6" height="12" rx="3" className="mark-bottom"/>
    <rect x="27" y="13" width="5" height="8" rx="2.5" className="mark-lifecycle"/>
  </svg>;
}
