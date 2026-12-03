import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import type { JourneyEdge } from '../../types/domain';
import { orthogonalRouteFromAnchors, type FlowSide } from '../../lib/graphGeometry';
import { roundedOrthogonalPath, type DiagramRoute } from '../../lib/diagramGeometry';
import { diagramEdgeLabel } from '../../lib/diagramDesign';

function asFlowSide(value:unknown):FlowSide {return value==='left'||value==='right'||value==='top'||value==='bottom'?value:'right';}
export function JourneyEdgeComponent({id,sourceX,sourceY,targetX,targetY,sourcePosition,targetPosition,markerEnd,style,data,selected}:EdgeProps<JourneyEdge>) {
  const text=String(data?.label||data?.signal||data?.condition||'');
  const planned=data?.runtimeRoute as DiagramRoute|undefined;
  const fallback=planned?undefined:orthogonalRouteFromAnchors({x:sourceX,y:sourceY},{x:targetX,y:targetY},asFlowSide(sourcePosition),asFlowSide(targetPosition),0);
  const path=planned?.d??roundedOrthogonalPath(fallback?.points??[]);
  const label=planned?.label??{...diagramEdgeLabel(text),x:fallback?.mx??0,y:(fallback?.my??0)-22};
  const attached=data?.connectionStyle==='attached';
  return <>
    <BaseEdge id={id} path={path} markerEnd={attached?undefined:markerEnd} style={{...style,strokeWidth:attached?2.5:1.9,strokeDasharray:planned?.obstructed?'5 4':undefined}}/>
    {label.lines.length>0&&<EdgeLabelRenderer><div title={text} className={`fjs-edge-label ${selected?'selected':''}`} style={{width:label.width,minHeight:label.height,transform:`translate(-50%, -50%) translate(${label.x}px,${label.y}px)`}}>{label.lines.map((line,i)=><span key={i}>{line}</span>)}</div></EdgeLabelRenderer>}
  </>;
}
