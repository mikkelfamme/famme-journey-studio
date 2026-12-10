import type { ReactNode } from 'react';
import type { Journey, JourneyNode } from '../../types/domain';
import { journeySteps } from '../../lib/experience';
import { needsMeasurement } from '../../lib/nodeTypes';
import { STAGE_DESIGN } from '../../lib/diagramDesign';
import { useI18n } from '../../i18n';
import { EmotionCurve } from './ExperiencePanels';
import { emotionIcon, platformIcon } from './JourneyNode';

/**
 * Journey map as swimlanes: one column per customer step (reading order by funnel stage),
 * one row per lens – need, emotion, channel, message, measurement and ownership. This is the
 * view stakeholders know from journey-mapping tools; it is computed from the same nodes as the
 * diagram, so there is nothing extra to maintain.
 */
export function JourneyMap({ journey, onSelect }: { journey: Journey; onSelect?: (nodeId: string) => void }) {
  const { t, nodeType, stage } = useI18n();
  const steps = journeySteps(journey);
  if (steps.length === 0) return <div className="empty-state compact"><strong>{t('map.emptyTitle')}</strong><p>{t('map.empty')}</p></div>;
  const hasEmotion = steps.some(node => typeof node.data.emotion === 'number');
  const colWidth = 188;
  const lanes: Array<{ key: string; label: string; render: (node: JourneyNode) => ReactNode }> = [
    { key: 'need', label: t('map.lane.need'), render: node => <>
      {node.data.customerNeed ? <p>{node.data.customerNeed}</p> : <span className="map-empty">–</span>}
      {node.data.painPoints && <p className="map-pain">{node.data.painPoints}</p>}
    </> },
    { key: 'channel', label: t('map.lane.channel'), render: node => {
      const Icon = node.data.platform ? platformIcon(node.data.platform) : null;
      return node.data.platform ? <span className="map-chip">{Icon && <Icon size={13}/>}{node.data.platform}{node.data.mediaType ? <small>{t(`media.${node.data.mediaType}`)}</small> : null}</span> : <span className="map-empty">–</span>;
    } },
    { key: 'message', label: t('map.lane.message'), render: node => {
      const text = node.data.communicationTask || node.data.description;
      return <>
        {text ? <p>{text}</p> : <span className="map-empty">–</span>}
        {node.data.primaryCta && <span className="map-cta">{node.data.primaryCta}</span>}
        {node.data.creatives.length > 0 && <small className="map-muted">{node.data.creatives.length} {t('map.creatives')}</small>}
      </>;
    } },
    { key: 'measurement', label: t('map.lane.measurement'), render: node => {
      if (node.data.tracking.length) return <ul className="map-events">{node.data.tracking.slice(0, 3).map(row => <li key={row.id} className={`status-${row.status}`}><strong>{row.event || t('tracking.unnamed')}</strong><small>{row.platform}</small></li>)}{node.data.tracking.length > 3 && <li className="map-muted">+{node.data.tracking.length - 3}</li>}</ul>;
      if (needsMeasurement(node.data)) return <span className="map-gap">{t('map.noMeasurement')}</span>;
      return <span className="map-empty">–</span>;
    } },
    { key: 'owner', label: t('map.lane.owner'), render: node => node.data.owner || node.data.kpi ? <>
      {node.data.owner && <strong className="map-owner">{node.data.owner}</strong>}
      {node.data.kpi && <small>{node.data.kpi}{node.data.kpiTarget ? ` · ${node.data.kpiTarget}` : ''}</small>}
    </> : <span className="map-empty">–</span> },
  ];
  return <div className="journey-map" style={{ ['--map-cols' as string]: steps.length, ['--map-col' as string]: `${colWidth}px` }}>
    <div className="journey-map-grid">
      <div className="map-corner"/>
      {steps.map(node => <button key={node.id} type="button" className="map-step" style={{ borderTopColor: STAGE_DESIGN[node.data.stage].ink }} onClick={() => onSelect?.(node.id)}>
        <small style={{ color: STAGE_DESIGN[node.data.stage].ink }}>{stage(node.data.stage)}</small>
        <strong>{node.data.label}</strong>
        <span>{nodeType(node.data.type)}</span>
      </button>)}
      {hasEmotion && <>
        <div className="map-lane-label">{t('map.lane.emotion')}</div>
        <div className="map-emotion" style={{ gridColumn: `span ${steps.length}` }}>
          <EmotionCurve journey={journey} width={steps.length * colWidth} height={96} compact padX={colWidth / 2} onSelect={onSelect}/>
          <div className="map-emotion-scores">{steps.map(node => { const value = node.data.emotion; const Icon = typeof value === 'number' ? emotionIcon(value) : null; return <span key={node.id}>{Icon && <><Icon size={13}/>{t(`emotion.${value}`)}</>}</span>; })}</div>
        </div>
      </>}
      {lanes.map(lane => <div className="map-row" key={lane.key} style={{ display: 'contents' }}>
        <div className="map-lane-label">{lane.label}</div>
        {steps.map(node => <div key={node.id} className={`map-cell lane-${lane.key}`} onClick={() => onSelect?.(node.id)}>{lane.render(node)}</div>)}
      </div>)}
    </div>
  </div>;
}
