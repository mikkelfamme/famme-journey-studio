import { useEffect, useMemo, useState } from 'react';
import { Background, ConnectionMode, MarkerType, ReactFlow, type NodeMouseHandler, type NodeChange } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, FileImage, Maximize, Minimize, Pencil, Printer, X } from 'lucide-react';
import type { Journey, JourneyNode } from '../../types/domain';
import { JourneyNodeComponent } from './JourneyNode';
import { JourneyEdgeComponent } from './JourneyEdge';
import { JourneyPrintSheet } from './JourneyPrintSheet';
import { StageBackdrop } from './StageBackdrop';
import type { CanvasViewport } from '../../lib/stageGeometry';
import { useI18n } from '../../i18n';
import { downloadJourneyPng, downloadJourneySvg } from '../../lib/journeyImageExport';
import { normalizeJourneyEdgeHandles } from '../../lib/flowHandles';
import { planDiagram } from '../../lib/diagramGeometry';
import { DIAGRAM } from '../../lib/diagramDesign';

const nodeTypes = { journey: JourneyNodeComponent };
const edgeTypes = { journeyEdge: JourneyEdgeComponent };

export function JourneyViewer({ journey, initialSelectedId, onClose, onEdit }: { journey: Journey; initialSelectedId?: string; onClose: () => void; onEdit: () => void }) {
  const { t, status, language } = useI18n();
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId ?? null);
  const [measurements, setMeasurements] = useState<Record<string, {width:number;height:number}>>({});
  const [presenting, setPresenting] = useState(false);
  const [canvasViewport, setCanvasViewport] = useState<CanvasViewport>({ x: 0, y: 0, zoom: 1 });
  const selected = useMemo(() => journey.nodes.find(node => node.id === selectedId) ?? null, [journey.nodes, selectedId]);
  const presentationOrder = useMemo(() => [...journey.nodes].sort((a,b) => (journey.layoutOrientation ?? 'horizontal') === 'vertical' ? (a.position.y - b.position.y || a.position.x - b.position.x) : (a.position.x - b.position.x || a.position.y - b.position.y)), [journey.nodes, journey.layoutOrientation]);
  const presentationIndex = selectedId ? presentationOrder.findIndex(node => node.id === selectedId) : -1;
  const measuredNodes = useMemo(() => journey.nodes.map(node => measurements[node.id] ? {...node, measured: measurements[node.id]} : node), [journey.nodes, measurements]);
  const measuredJourney = useMemo(() => ({...journey, nodes: measuredNodes}), [journey, measuredNodes]);
  function onMeasured(changes: NodeChange[]) {
    const dimensions = changes.filter(change => change.type === 'dimensions');
    if (!dimensions.length) return;
    setMeasurements(previous => {
      let changed = false;
      const next = {...previous};
      for (const change of dimensions) {
        if (change.type !== 'dimensions' || !change.dimensions) continue;
        const {width,height} = change.dimensions;
        if (width > 0 && height > 0 && (next[change.id]?.width !== width || next[change.id]?.height !== height)) { next[change.id] = {width,height}; changed = true; }
      }
      return changed ? next : previous;
    });
  }
  const nodes = useMemo(() => measuredNodes.map(node => ({
    ...node,
    draggable: false,
    selectable: false,
    focusable: false,
    selected: node.id === selectedId,
    data: { ...node.data, runtimeActions: undefined }
  })), [measuredNodes, selectedId]);
  const edges = useMemo(() => {
    const normalized = normalizeJourneyEdgeHandles(measuredNodes, journey.edges);
    const routes = planDiagram(measuredNodes, journey.edges);
    return normalized.map(edge => {
      const attached = edge.data?.connectionStyle === 'attached';
      return {
        ...edge,
        type: 'journeyEdge',
        selectable: false,
        focusable: false,
        animated: false,
        data: { ...(edge.data ?? {}), runtimeRoute: routes.get(edge.id) },
        className: [edge.className, 'fjs-flow-edge', attached ? 'fjs-attached-edge' : ''].filter(Boolean).join(' '),
        markerEnd: attached ? undefined : { type: MarkerType.ArrowClosed, width: 10, height: 8, color: DIAGRAM.line },
        style: { ...(edge.style ?? {}), stroke: DIAGRAM.line, strokeWidth: attached ? 2.5 : 1.9 }
      };
    });
  }, [measuredNodes, journey.edges]);
  const onNodeClick: NodeMouseHandler<JourneyNode> = (_, node) => setSelectedId(node.id);
  const nodeUrl = selected?.data.url || (selected?.data.type === 'landingPage' ? selected.data.landingPage : undefined);

  useEffect(() => { if (initialSelectedId) setSelectedId(initialSelectedId); }, [initialSelectedId, journey.id]);
  useEffect(() => { const onFull = () => setPresenting(Boolean(document.fullscreenElement)); document.addEventListener('fullscreenchange', onFull); return () => document.removeEventListener('fullscreenchange', onFull); }, []);
  async function togglePresentation() {
    if (document.fullscreenElement) { await document.exitFullscreen(); return; }
    if (!selectedId && presentationOrder[0]) setSelectedId(presentationOrder[0].id);
    await document.documentElement.requestFullscreen();
  }
  function stepPresentation(direction: -1 | 1) {
    if (!presentationOrder.length) return;
    const current = presentationIndex >= 0 ? presentationIndex : 0;
    const next = Math.max(0, Math.min(presentationOrder.length - 1, current + direction));
    setSelectedId(presentationOrder[next].id);
  }

  return <div className={`viewer-screen ${presenting ? 'presentation-mode' : ''}` }>
    <header className="viewer-topbar no-print">
      <div className="viewer-topbar-left">
        <button className="icon-button" onClick={onClose} title={t('viewer.back')}><ArrowLeft size={18}/></button>
        <div className="editor-title"><strong>{journey.name}</strong><span>{t('viewer.readOnly')} · {status(journey.status)} · {journey.scope} · {journey.nodes.length} {t('journeys.nodes')}</span></div>
      </div>
      <div className="viewer-topbar-actions">
        {presenting ? <>
          <button className="button" disabled={presentationIndex <= 0} onClick={()=>stepPresentation(-1)}><ChevronLeft size={15}/>{t('viewer.previous')}</button>
          <span className="presentation-progress">{Math.max(0,presentationIndex)+1} / {Math.max(1,presentationOrder.length)}</span>
          <button className="button" disabled={presentationIndex < 0 || presentationIndex >= presentationOrder.length-1} onClick={()=>stepPresentation(1)}>{t('viewer.next')}<ChevronRight size={15}/></button>
          <button className="button primary" onClick={()=>void togglePresentation()}><Minimize size={15}/>{t('viewer.exitPresentation')}</button>
        </> : <>
          <button className="button" onClick={()=>void togglePresentation()}><Maximize size={15}/>{t('viewer.presentation')}</button>
          <button className="button" onClick={()=>downloadJourneySvg(measuredJourney, language)}><FileImage size={15}/> SVG</button>
          <button className="button" onClick={()=>void downloadJourneyPng(measuredJourney, language)}><FileImage size={15}/> PNG</button>
          <button className="button" onClick={() => window.print()}><Printer size={15}/>{t('viewer.print')}</button>
          <button className="button primary" onClick={onEdit}><Pencil size={15}/>{t('viewer.edit')}</button>
        </>}
      </div>
    </header>
    {presenting&&<div className="presentation-hint no-print">{t('viewer.presentationHint')}</div>}
    <div className={`viewer-layout ${selected ? 'details-open' : ''}` }>
      <div className="viewer-canvas canvas-wrap no-print">
        <StageBackdrop viewport={canvasViewport} orientation={journey.layoutOrientation ?? 'horizontal'}/>
        <ReactFlow onNodesChange={onMeasured}
          nodes={nodes}
          edges={edges}
          onInit={instance => setCanvasViewport(instance.getViewport())}
          onMove={(_, viewport) => setCanvasViewport(viewport)}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={onNodeClick}
          onPaneClick={() => setSelectedId(null)}
          nodesDraggable={false}
          nodesConnectable={false}
          edgesReconnectable={false}
          elementsSelectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          deleteKeyCode={null}
          selectionKeyCode={null}
          multiSelectionKeyCode={null}
          panOnDrag={false}
          panOnScroll={false}
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          selectionOnDrag={false}
          fitView
          connectionMode={ConnectionMode.Loose}
          fitViewOptions={{ padding: 0.18, minZoom: 0.45, maxZoom: 1.05 }}
        >
          <Background gap={20} size={1}/>
        </ReactFlow>
      </div>
      {selected && <aside className="viewer-details no-print">
        <div className="viewer-details-head"><div><span>{t('viewer.details')}</span><strong>{selected.data.label}</strong><small>{selected.data.type} · {selected.data.stage}</small></div><button className="icon-button" onClick={() => setSelectedId(null)}><X size={15}/></button></div>
        {selected.data.description && <p className="viewer-description">{selected.data.description}</p>}
        {nodeUrl && <div className="viewer-link-card"><span>URL</span><a href={nodeUrl} target="_blank" rel="noreferrer">{nodeUrl}<ExternalLink size={13}/></a></div>}
        <section className="viewer-detail-section">
          <h4>{t('viewer.creatives')} <span>{selected.data.creatives.length}</span></h4>
          {selected.data.creatives.length === 0 ? <p className="muted-small">{t('viewer.noMedia')}</p> : selected.data.creatives.map(creative => {
            const image = creative.imageDataUrl || creative.imageUrl;
            return <article className="viewer-creative" key={creative.id}>
              {image && <img src={image} alt={creative.name || 'Creative preview'} loading="lazy"/>}
              <div className="viewer-creative-body"><strong>{creative.name || 'Creative'}</strong><small>{creative.format} · {creative.status ?? 'draft'}</small>{creative.headline && <p>{creative.headline}</p>}{creative.finalUrl && <a href={creative.finalUrl} target="_blank" rel="noreferrer">{t('viewer.openUrl')}<ExternalLink size={12}/></a>}</div>
            </article>;
          })}
        </section>
        <section className="viewer-detail-section">
          <h4>{t('viewer.tracking')} <span>{selected.data.tracking.length}</span></h4>
          {selected.data.tracking.map(item => <div className="viewer-tracking-row" key={item.id}><strong>{item.event || 'Signal'}</strong><span>{item.platform} · {item.status}</span></div>)}
        </section>
      </aside>}
    </div>
    <JourneyPrintSheet journey={measuredJourney}/>
  </div>;
}
