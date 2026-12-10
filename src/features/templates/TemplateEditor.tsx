import { useCallback, useMemo, useState } from 'react';
import { Background, ConnectionMode, Controls, MarkerType, ReactFlow, addEdge, applyEdgeChanges, applyNodeChanges, reconnectEdge, type Connection, type Edge, type EdgeChange, type NodeChange, type OnSelectionChangeParams } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AlertTriangle, ArrowLeft, LayoutGrid, Maximize2, Save, Share2, Tag } from 'lucide-react';
import type { ComponentDefinition, FunnelOrientation, FunnelStage, Journey, JourneyNodeData, JourneyNodeType, JourneyTemplate, WorkspaceScope } from '../../types/domain';
import { makeId } from '../../lib/ids';
import { changeFunnelOrientation, compactStageLayout } from '../../lib/layout';
import { STAGE_NODE_X, STAGE_NODE_Y, isStageMismatch } from '../../lib/stageGeometry';
import { downloadJourneyTemplate } from '../../lib/templateFiles';
import { useWorkspace } from '../../store/WorkspaceContext';
import { useI18n } from '../../i18n';
import { JourneyNodeComponent } from '../journeys/JourneyNode';
import { NodePalette } from '../journeys/NodePalette';
import { PropertiesPanel } from '../journeys/PropertiesPanel';
import { EdgePropertiesPanel } from '../journeys/EdgePropertiesPanel';
import { StageBackdrop } from '../journeys/StageBackdrop';
import type { CanvasViewport } from '../../lib/stageGeometry';
import { componentFromNode, syncedNodeData } from '../../lib/workspace';
import { normalizeJourneyEdgeHandles } from '../../lib/flowHandles';
import { planDiagram } from '../../lib/diagramGeometry';
import { DIAGRAM } from '../../lib/diagramDesign';
import { JourneyEdgeComponent } from '../journeys/JourneyEdge';
import { useUnsavedGuard } from '../../lib/unsavedGuard';

const nodeTypes = { journey: JourneyNodeComponent };
const edgeTypes = { journeyEdge: JourneyEdgeComponent };

function asJourney(template: JourneyTemplate): Journey {
  const now = new Date().toISOString();
  return {
    id: `template:${template.id}`,
    name: template.name,
    description: template.description,
    audience: '', product: '', scope: template.scope, status: 'draft', primaryConversion: '', owner: template.author,
    createdAt: template.createdAt || now, updatedAt: template.updatedAt || now,
    layoutOrientation: template.layoutOrientation ?? 'horizontal',
    nodes: template.nodes, edges: template.edges, planInputs: template.planInputs ?? {}, crossJourneyLinks: [], annotations: [], versions: []
  };
}

export function TemplateEditor({ template, onClose }: { template: JourneyTemplate; onClose: () => void }) {
  const { workspace, updateWorkspace } = useWorkspace();
  const { t } = useI18n();
  const [draft, setDraft] = useState<JourneyTemplate>(() => {
    const initial = structuredClone(template);
    initial.edges = normalizeJourneyEdgeHandles(initial.nodes, initial.edges);
    return initial;
  });
  // Selection, measured size and other XYFlow runtime fields are ignored so only real edits count as unsaved.
  const signature = (value: JourneyTemplate) => JSON.stringify({ ...value, updatedAt: undefined, nodes: value.nodes.map(node => ({ id: node.id, position: node.position, data: node.data })), edges: value.edges.map(edge => ({ id: edge.id, source: edge.source, target: edge.target, sourceHandle: edge.sourceHandle, targetHandle: edge.targetHandle, label: edge.label, data: edge.data })) });
  const [savedSignature, setSavedSignature] = useState(() => signature(draft));
  const draftSignature = useMemo(() => signature(draft), [draft]);
  const dirty = draftSignature !== savedSignature;
  useUnsavedGuard(dirty, t('guard.templateUnsaved'));
  function close() { if (!dirty || window.confirm(t('guard.templateUnsaved'))) onClose(); }
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [canvasViewport, setCanvasViewport] = useState<CanvasViewport>({ x:0,y:0,zoom:1 });
  const [flowInstance, setFlowInstance] = useState<{ fitView: (o: { padding:number; duration:number; minZoom:number; maxZoom:number }) => void } | null>(null);
  const selected = selectedIds.length === 1 ? draft.nodes.find(node => node.id === selectedIds[0]) ?? null : null;
  const selectedEdge = selectedEdgeId ? draft.edges.find(edge => edge.id === selectedEdgeId) ?? null : null;

  const onNodesChange = useCallback((changes: NodeChange[]) => setDraft(current => ({ ...current, nodes: applyNodeChanges(changes, current.nodes) as JourneyTemplate['nodes'] })), []);
  const onEdgesChange = useCallback((changes: EdgeChange[]) => setDraft(current => ({ ...current, edges: applyEdgeChanges(changes, current.edges) as JourneyTemplate['edges'] })), []);
  const onConnect = useCallback((connection: Connection) => setDraft(current => ({ ...current, edges: addEdge({ ...connection, id: makeId('edge'), type:'journeyEdge' }, current.edges) })), []);
  const onReconnect = useCallback((oldEdge: Edge, connection: Connection) => setDraft(current => {
    const stored = current.edges.find(edge => edge.id === oldEdge.id);
    return stored ? { ...current, edges: reconnectEdge(stored, connection, current.edges) } : current;
  }), []);
  const onSelectionChange = useCallback((params: OnSelectionChangeParams) => { setSelectedIds(params.nodes.map(node => node.id)); setSelectedEdgeId(params.edges[0]?.id ?? null); }, []);

  function addNode(type: JourneyNodeType, label: string, stage: FunnelStage, extra: Partial<JourneyNodeData> = {}) {
    const count = draft.nodes.filter(node => node.data.stage === stage).length;
    setDraft(current => ({ ...current, nodes: [...current.nodes, { id:makeId('node'), type:'journey', position:(draft.layoutOrientation ?? 'horizontal') === 'vertical' ? { x:120+count*322, y:STAGE_NODE_Y[stage] } : { x:STAGE_NODE_X[stage], y:120+count*135 }, data:{ ...extra, label,type,stage,description:'',tracking:[],creatives:[],annotations:[] } }] }));
  }
  function addComponent(component: ComponentDefinition) {
    const stage = component.nodeData.stage;
    const count = draft.nodes.filter(node => node.data.stage === stage).length;
    setDraft(current => ({ ...current, nodes:[...current.nodes,{ id:makeId('node'), type:'journey', position:(draft.layoutOrientation ?? 'horizontal') === 'vertical' ? {x:120+count*322,y:STAGE_NODE_Y[stage]} : {x:STAGE_NODE_X[stage],y:120+count*135}, data:syncedNodeData(component) }] }));
  }
  function updateSelected(data: JourneyNodeData) { if (!selected) return; setDraft(current => ({ ...current, nodes: current.nodes.map(node => node.id===selected.id?{...node,data}:node) })); }
  function deleteSelection() { const ids=new Set(selectedIds); setDraft(current=>({...current,nodes:current.nodes.filter(node=>!ids.has(node.id)),edges:current.edges.filter(edge=>!ids.has(edge.source)&&!ids.has(edge.target)&&edge.id!==selectedEdgeId)})); setSelectedIds([]); setSelectedEdgeId(null); }
  function deleteNode(nodeId: string) {
    setDraft(current => ({ ...current, nodes: current.nodes.filter(node => node.id !== nodeId), edges: current.edges.filter(edge => edge.source !== nodeId && edge.target !== nodeId) }));
    setSelectedIds(ids => ids.filter(id => id !== nodeId));
  }
  function duplicateNode(nodeId: string) {
    const original = draft.nodes.find(node => node.id === nodeId);
    if (!original) return;
    const id = makeId('node');
    const copy = { ...structuredClone(original), id, position: { x: original.position.x + 36, y: original.position.y + 36 }, selected: true };
    setDraft(current => ({ ...current, nodes: [...current.nodes.map(node => ({ ...node, selected: false })), copy] }));
    setSelectedIds([id]);
  }

  function saveComponent() { if (!selected) return; const name=window.prompt(t('templateEditor.componentName'), selected.data.label); if(!name)return; const component=componentFromNode(name, selected.data.description??'', selected.data); updateWorkspace(ws=>({...ws,components:[...ws.components,component]})); updateSelected({...selected.data,componentId:component.id,componentSyncedAt:new Date().toISOString()}); }
  function updateComponent() { if(!selected?.data.componentId)return; const componentId=selected.data.componentId; const nodeData=selected.data; updateWorkspace(ws=>({...ws,components:ws.components.map(c=>c.id===componentId?{...componentFromNode(c.name,c.description,nodeData),id:c.id,createdAt:c.createdAt}:c)})); }
  function syncComponent() { if(!selected?.data.componentId||!workspace)return; const c=workspace.components.find(c=>c.id===selected.data.componentId); if(c)updateSelected(syncedNodeData(c)); }
  function unlinkComponent() { if(!selected)return; updateSelected({...selected.data,componentId:undefined,componentSyncedAt:undefined}); }

  function tidy() { const laid=compactStageLayout(asJourney(draft)); setDraft(current=>({...current,nodes:laid.nodes,edges:laid.edges,layoutOrientation:laid.layoutOrientation})); window.setTimeout(()=>flowInstance?.fitView({padding:.18,duration:250,minZoom:.4,maxZoom:1.05}),0); }
  function setFunnelOrientation(orientation: FunnelOrientation) { const laid=changeFunnelOrientation(asJourney(draft),orientation); setDraft(current=>({...current,layoutOrientation:orientation,nodes:laid.nodes,edges:laid.edges})); window.setTimeout(()=>flowInstance?.fitView({padding:.18,duration:250,minZoom:.35,maxZoom:1.05}),0); }
  function save() { const stamp=new Date().toISOString(); updateWorkspace(ws=>({...ws,templates:ws.templates.map(item=>item.id===draft.id?{...draft,updatedAt:stamp}:item)})); setDraft(current=>({...current,updatedAt:stamp})); setSavedSignature(draftSignature); }
  function setMeta<K extends keyof JourneyTemplate>(key: K, value: JourneyTemplate[K]) { setDraft(current=>({...current,[key]:value})); }

  const stageMismatchCount = useMemo(() => draft.nodes.filter(node => isStageMismatch(node.data.stage, node.position, draft.layoutOrientation ?? 'horizontal')).length, [draft.nodes, draft.layoutOrientation]);
  const flowNodes = useMemo(()=>draft.nodes.map(node=>({...node,data:{...node.data,runtimeStageMismatch:isStageMismatch(node.data.stage,node.position,draft.layoutOrientation ?? 'horizontal'),runtimeActions:{delete:()=>deleteNode(node.id),duplicate:()=>duplicateNode(node.id)}}})),[draft.nodes, draft.layoutOrientation]);
  const routes = useMemo(() => planDiagram(draft.nodes, draft.edges), [draft.nodes, draft.edges]);
  const flowEdges = useMemo(()=>draft.edges.map(edge=>{
    const attached=edge.data?.connectionStyle==='attached';
    return {...edge,type:'journeyEdge',animated:false,data:{...(edge.data??{}),runtimeRoute:routes.get(edge.id)},className:[edge.className,'fjs-flow-edge',attached?'fjs-attached-edge':''].filter(Boolean).join(' '),markerEnd:attached?undefined:{type:MarkerType.ArrowClosed,width:10,height:8,color:DIAGRAM.line},style:{...(edge.style??{}),stroke:DIAGRAM.line,strokeWidth:attached?2.5:1.9}};
  }),[draft.edges,routes]);

  return <div className="editor-screen template-editor-screen">
    <div className="editor-topbar">
      <div className="editor-topbar-left"><button className="icon-button" onClick={close} aria-label={t('guard.back')}><ArrowLeft size={18}/></button><div className="editor-title"><strong>{draft.name}</strong><span>{t('templateEditor.title')} · {draft.nodes.length} {t('templateEditor.nodes')} · v{draft.version}</span></div><span className={`editor-save-state ${dirty ? 'dirty' : 'clean'}`}>{dirty ? t('editor.unsaved') : t('editor.savedLocally')}</span></div>
      <div className="editor-actions">{stageMismatchCount>0&&<button className="stage-guardrail-warning" onClick={tidy} title={t('editor.stageMismatchHelp')}><AlertTriangle size={12}/>{stageMismatchCount} {t('editor.stageMismatch')}</button>}<button className="button" onClick={()=>flowInstance?.fitView({padding:.18,duration:250,minZoom:.4,maxZoom:1.05})}><Maximize2 size={15}/> {t('templateEditor.fit')}</button><button className="button" onClick={tidy}><LayoutGrid size={15}/> {t('templateEditor.tidy')}</button><label className="funnel-orientation-control"><span>{t('editor.orientation')}</span><select value={draft.layoutOrientation ?? 'horizontal'} onChange={e=>setFunnelOrientation(e.target.value as FunnelOrientation)}><option value="horizontal">{t('editor.horizontal')}</option><option value="vertical">{t('editor.vertical')}</option></select></label><button className="button" onClick={()=>downloadJourneyTemplate(draft)}><Share2 size={15}/> {t('templateEditor.share')}</button><button className="button primary" onClick={save}><Save size={15}/> {t('templateEditor.save')}</button></div>
    </div>
    <div className="editor-layout template-editor-layout">
      <NodePalette onAdd={addNode} components={workspace?.components??[]} onAddComponent={addComponent}/>
      <div className="canvas-wrap no-print">
        <ReactFlow nodes={flowNodes} edges={flowEdges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onInit={instance=>{setFlowInstance({fitView:o=>{void instance.fitView(o);}});setCanvasViewport(instance.getViewport());}} onMove={(_,v)=>setCanvasViewport(v)} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} onReconnect={onReconnect} onSelectionChange={onSelectionChange} onPaneClick={()=>{setSelectedIds([]);setSelectedEdgeId(null);}} fitView selectionOnDrag={false} panOnDrag={[0]} selectionKeyCode="Shift" multiSelectionKeyCode="Shift" edgesReconnectable connectionMode={ConnectionMode.Loose} snapToGrid={workspace?.settings.snapToGrid} snapGrid={[20,20]}><Background gap={20} size={1}/><Controls/></ReactFlow>
        <StageBackdrop viewport={canvasViewport} orientation={draft.layoutOrientation ?? 'horizontal'}/>
      </div>
      {selectedEdge ? <EdgePropertiesPanel edge={selectedEdge} onChange={edge=>setDraft(current=>({...current,edges:current.edges.map(item=>item.id===edge.id?edge:item)}))} onDelete={deleteSelection}/> : selected ? <PropertiesPanel data={selected.data} nodeId={selected.id} currentJourneyId={`template:${draft.id}`} journeys={[]} components={workspace?.components??[]} crossLinks={[]} onChange={updateSelected} onDelete={deleteSelection} onSaveComponent={saveComponent} onUpdateComponent={updateComponent} onSyncComponent={syncComponent} onUnlinkComponent={unlinkComponent} onAddCrossLink={()=>undefined} onRemoveCrossLink={()=>undefined}/> : <aside className="editor-panel properties-panel template-meta-panel"><div className="panel-heading">{t('templateEditor.metadata')}</div><label>{t('templateEditor.name')}<input value={draft.name} onChange={e=>setMeta('name',e.target.value)}/></label><label>{t('templateEditor.description')}<textarea rows={4} value={draft.description} onChange={e=>setMeta('description',e.target.value)}/></label><div className="property-two-col"><label>{t('templateEditor.category')}<input value={draft.category} onChange={e=>setMeta('category',e.target.value)}/></label><label>{t('templateEditor.scope')}<select value={draft.scope} onChange={e=>setMeta('scope',e.target.value as WorkspaceScope)}><option>B2C</option><option>B2B</option><option>Mixed</option></select></label></div><div className="property-two-col"><label>{t('templateEditor.version')}<input value={draft.version} onChange={e=>setMeta('version',e.target.value)}/></label><label>{t('templateEditor.author')}<input value={draft.author} onChange={e=>setMeta('author',e.target.value)}/></label></div><label>{t('templateEditor.tags')}<input value={draft.tags.join(', ')} onChange={e=>setMeta('tags',e.target.value.split(',').map(v=>v.trim()).filter(Boolean))}/></label><div className="template-meta-note"><Tag size={14}/> {t('templateEditor.metaNote')}</div>{!draft.nodes.length&&<div className="template-empty-canvas"><strong>{t('templateEditor.blankTitle')}</strong><span>{t('templateEditor.blankText')}</span></div>}</aside>}
    </div>
  </div>;
}
