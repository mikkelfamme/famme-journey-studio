import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  Controls,
  ConnectionMode,
  MiniMap,
  MarkerType,
  ReactFlow,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  reconnectEdge,
  type Connection,
  type Edge,
  type EdgeChange,
  type NodeChange,
  type OnSelectionChangeParams
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AlignHorizontalJustifyStart, AlertTriangle, ArrowLeft, BarChart3, CheckCircle2, ChevronDown, Copy, FileImage, FileText, GitCompareArrows, HeartPulse, Layers3, LayoutGrid, Maximize2, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Printer, Redo2, Save, Shapes, Trash2, Undo2, Waypoints } from 'lucide-react';
import type { ComponentDefinition, CrossJourneyLink, FunnelOrientation, FunnelStage, Journey, JourneyEdge, JourneyNode, JourneyNodeData, JourneyNodeType, JourneyStatus, JourneyVersion } from '../../types/domain';
import { makeId } from '../../lib/ids';
import { generateJourneyPlan } from '../../lib/plan';
import { createJourneyVersion, restoreVersion } from '../../lib/versions';
import { componentFromNode, syncedNodeData } from '../../lib/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { EdgePropertiesPanel } from './EdgePropertiesPanel';
import { HealthPanel } from './HealthPanel';
import { JourneyNodeComponent } from './JourneyNode';
import { JourneyEdgeComponent } from './JourneyEdge';
import { NodePalette } from './NodePalette';
import { PropertiesPanel } from './PropertiesPanel';
import { VersionsPanel } from './VersionsPanel';
import { ActualPanel } from './ActualPanel';
import { activeActualSnapshot, pathsForJourney } from '../../lib/actual';
import { activePerformanceSnapshot, mappingQuality, preferredMetrics, recordsForNode } from '../../lib/performance';
import { useHistoryState } from '../../lib/useHistory';
import { changeFunnelOrientation, compactStageLayout, traceConnectedPath } from '../../lib/layout';
import { useI18n } from '../../i18n';
import { JourneyPrintSheet } from './JourneyPrintSheet';
import { StageBackdrop } from './StageBackdrop';
import { isStageMismatch, STAGE_NODE_X, STAGE_NODE_Y, type CanvasViewport } from '../../lib/stageGeometry';
import { downloadJourneyPng, downloadJourneySvg } from '../../lib/journeyImageExport';
import { normalizeJourneyEdgeHandles } from '../../lib/flowHandles';
import { areNodesAdjacent } from '../../lib/graphGeometry';
import { planDiagram } from '../../lib/diagramGeometry';
import { DIAGRAM } from '../../lib/diagramDesign';
import { useUnsavedGuard } from '../../lib/unsavedGuard';
import { ExperiencePanel, SimulationPanel } from './ExperiencePanels';
import { simulateJourney } from '../../lib/simulation';
import { createBacklogItem } from '../../lib/experience';
import { applyConsentDefaults } from '../../lib/measurement';
import { isMetaPlatform } from '../../lib/nodeTypes';
import type { HealthIssue } from '../../lib/health';
import { useHealthText } from './HealthPanel';
import { Calculator, HeartHandshake } from 'lucide-react';

const nodeTypes = { journey: JourneyNodeComponent };
const edgeTypes = { journeyEdge: JourneyEdgeComponent };
type InspectorMode = 'properties' | 'plan' | 'health' | 'versions' | 'actual' | 'experience' | 'simulation';

export function JourneyEditor({ journey, initialNodeId, onClose }: { journey: Journey; initialNodeId?: string; onClose: () => void }) {
  const { workspace, updateJourney, updateWorkspace } = useWorkspace();
  const { t, tf, status, stage, language } = useI18n();
  const healthText = useHealthText();
  const initialDraft = structuredClone(journey);
  initialDraft.edges = normalizeJourneyEdgeHandles(initialDraft.nodes, initialDraft.edges);
  const draftHistory = useHistoryState<Journey>(initialDraft);
  const draft = draftHistory.value;
  const setDraft = draftHistory.set;
  const setDraftTransient = draftHistory.setTransient;
  useUnsavedGuard(draftHistory.canUndo, t('guard.journeyUnsaved'));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [inspectorMode, setInspectorMode] = useState<InspectorMode>('properties');
  const [showPerformance, setShowPerformance] = useState(Boolean(workspace?.settings.showPerformanceOverlay));
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [reviewMenuOpen, setReviewMenuOpen] = useState(false);
  type FlowController = {
    fitView: (options: { padding: number; duration: number; minZoom: number; maxZoom: number }) => void;
  };
  const [flowInstance, setFlowInstance] = useState<FlowController | null>(null);
  const [canvasViewport, setCanvasViewport] = useState<CanvasViewport>({ x: 0, y: 0, zoom: 1 });
  const selected = selectedIds.length === 1 ? draft.nodes.find(n => n.id === selectedIds[0]) ?? null : null;
  const selectedEdge = selectedEdgeId ? draft.edges.find(e => e.id === selectedEdgeId) ?? null : null;

  useEffect(() => {
    const next = structuredClone(journey);
    next.edges = normalizeJourneyEdgeHandles(next.nodes, next.edges);
    draftHistory.reset(next);
    setSelectedIds([]);
    setSelectedEdgeId(null);
    setInspectorOpen(false);
    setReviewMenuOpen(false);
    if (initialNodeId) { setSelectedIds([initialNodeId]); setInspectorOpen(true); }
  }, [journey.id, initialNodeId]);

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    // Selection and XYFlow's own size measurements (emitted on mount) are not user edits:
    // keep them out of undo history so a freshly opened journey is not marked unsaved.
    const setter = changes.every(change => change.type === 'select' || change.type === 'dimensions') ? setDraftTransient : setDraft;
    setter(d => ({ ...d, nodes: applyNodeChanges(changes, d.nodes) as Journey['nodes'] }));
  }, [setDraft, setDraftTransient]);
  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    const setter = changes.every(change => change.type === 'select') ? setDraftTransient : setDraft;
    setter(d => ({ ...d, edges: applyEdgeChanges(changes, d.edges) }));
  }, [setDraft, setDraftTransient]);
  const onConnect = useCallback((connection: Connection) => setDraft(d => {
    const source = d.nodes.find(node => node.id === connection.source);
    const target = d.nodes.find(node => node.id === connection.target);
    const connectionStyle = source && target && areNodesAdjacent(source, target) ? 'attached' : 'arrow';
    return { ...d, edges: addEdge({ ...connection, id: makeId('edge'), type: 'journeyEdge', data: { label: '', condition: '', signal: '', timing: '', comment: '', connectionStyle } }, d.edges) };
  }), []);
  const onReconnect = useCallback((oldEdge: Edge, connection: Connection) => setDraft(d => {
    const stored = d.edges.find(edge => edge.id === oldEdge.id);
    return stored ? { ...d, edges: reconnectEdge(stored, connection, d.edges) } : d;
  }), []);
  const onSelectionChange = useCallback((selection: OnSelectionChangeParams) => {
    setSelectedIds(selection.nodes.map(node => node.id));
    setSelectedEdgeId(selection.nodes.length === 0 && selection.edges.length === 1 ? selection.edges[0].id : null);
  }, []);

  function addNode(type: JourneyNodeType, label: string, stage: FunnelStage, extra: Partial<JourneyNodeData> = {}) {
    const count = draft.nodes.filter(node => node.data.stage === stage).length;
    const orientation = draft.layoutOrientation ?? 'horizontal';
    const position = orientation === 'vertical'
      ? { x: 110 + count * 322, y: STAGE_NODE_Y[stage] }
      : { x: STAGE_NODE_X[stage], y: 110 + count * 166 };
    const id = makeId('node');
    setDraft(d => ({ ...d, nodes: [...d.nodes, { id, type: 'journey', position, data: { ...extra, label, type, stage, description: '', tracking: [], creatives: [], annotations: [] } }] }));
    setSelectedIds([id]);
    setSelectedEdgeId(null);
    setInspectorMode('properties');
    setInspectorOpen(true);
  }

  function addComponent(component: ComponentDefinition) {
    const stage = component.nodeData.stage;
    const count = draft.nodes.filter(node => node.data.stage === stage).length;
    const orientation = draft.layoutOrientation ?? 'horizontal';
    const position = orientation === 'vertical'
      ? { x: 110 + count * 322, y: STAGE_NODE_Y[stage] }
      : { x: STAGE_NODE_X[stage], y: 110 + count * 166 };
    const id = makeId('node');
    setDraft(d => ({ ...d, nodes: [...d.nodes, { id, type: 'journey', position, data: syncedNodeData(component) }] }));
    setSelectedIds([id]);
    setSelectedEdgeId(null);
    setInspectorMode('properties');
    setInspectorOpen(true);
  }

  function updateSelected(data: JourneyNodeData) {
    if (!selected) return;
    setDraft(d => ({ ...d, nodes: d.nodes.map(n => n.id === selected.id ? { ...n, data } : n) }));
  }

  function clearSelection() {
    setSelectedIds([]);
    setSelectedEdgeId(null);
    if (inspectorMode === 'properties') setInspectorOpen(false);
    setDraftTransient(d => ({ ...d, nodes: d.nodes.map(n => n.selected ? { ...n, selected: false } : n), edges: d.edges.map(e => e.selected ? { ...e, selected: false } : e) }));
  }

  function deleteSelection() {
    if (selectedIds.length === 0 && !selectedEdgeId) return;
    if (selectedIds.length === 0 && selectedEdgeId) { setDraft(d => ({ ...d, edges: d.edges.filter(e => e.id !== selectedEdgeId) })); setSelectedEdgeId(null); return; }
    const set = new Set(selectedIds);
    setDraft(d => ({
      ...d,
      nodes: d.nodes.filter(n => !set.has(n.id)),
      edges: d.edges.filter(e => !set.has(e.source) && !set.has(e.target)),
      crossJourneyLinks: d.crossJourneyLinks.filter(link => !set.has(link.sourceNodeId))
    }));
    setSelectedIds([]);
    setSelectedEdgeId(null);
  }

  function deleteNode(nodeId: string) {
    setDraft(d => ({
      ...d,
      nodes: d.nodes.filter(node => node.id !== nodeId),
      edges: d.edges.filter(edge => edge.source !== nodeId && edge.target !== nodeId),
      crossJourneyLinks: d.crossJourneyLinks.filter(link => link.sourceNodeId !== nodeId)
    }));
    setSelectedIds(ids => ids.filter(id => id !== nodeId));
    if (selectedIds.length <= 1 && inspectorMode === 'properties') setInspectorOpen(false);
  }

  function duplicateNode(nodeId: string) {
    const original = draft.nodes.find(node => node.id === nodeId);
    if (!original) return;
    const id = makeId('node');
    const copy = { ...structuredClone(original), id, position: { x: original.position.x + 34, y: original.position.y + 34 }, selected: true };
    setDraft(d => ({ ...d, nodes: [...d.nodes.map(node => ({ ...node, selected: false })), copy] }));
    setSelectedIds([id]);
    setSelectedEdgeId(null);
    setInspectorMode('properties');
    setInspectorOpen(true);
  }

  function duplicateSelection() {
    if (selectedIds.length === 0) return;
    const selectedSet = new Set(selectedIds);
    setDraft(d => {
      const idMap = new Map<string, string>();
      const copies = d.nodes.filter(n => selectedSet.has(n.id)).map(n => {
        const id = makeId('node'); idMap.set(n.id, id);
        return { ...structuredClone(n), id, position: { x: n.position.x + 40, y: n.position.y + 40 }, selected: true };
      });
      const copiedEdges = d.edges.filter(e => selectedSet.has(e.source) && selectedSet.has(e.target)).map(e => ({ ...structuredClone(e), id: makeId('edge'), source: idMap.get(e.source)!, target: idMap.get(e.target)!, selected: false }));
      const unselected = d.nodes.map(n => n.selected ? { ...n, selected: false } : n);
      setSelectedIds(copies.map(n => n.id));
      return { ...d, nodes: [...unselected, ...copies], edges: [...d.edges, ...copiedEdges] };
    });
  }

  function setSelectionStage(stage: FunnelStage) {
    const set = new Set(selectedIds);
    setDraft(d => ({ ...d, nodes: d.nodes.map(n => set.has(n.id) ? { ...n, data: { ...n.data, stage } } : n) }));
  }

  function alignSelectionLeft() {
    if (selectedIds.length < 2) return;
    const set = new Set(selectedIds);
    const xs = draft.nodes.filter(n => set.has(n.id)).map(n => n.position.x);
    const x = Math.min(...xs);
    setDraft(d => ({ ...d, nodes: d.nodes.map(n => set.has(n.id) ? { ...n, position: { ...n.position, x } } : n) }));
  }

  function distributeSelection() {
    if (selectedIds.length < 3) return;
    const set = new Set(selectedIds);
    const nodes = draft.nodes.filter(n => set.has(n.id)).sort((a,b) => a.position.x - b.position.x);
    const min = nodes[0].position.x; const max = nodes[nodes.length - 1].position.x; const gap = (max - min) / (nodes.length - 1);
    const map = new Map(nodes.map((n,i) => [n.id, min + gap * i]));
    setDraft(d => ({ ...d, nodes: d.nodes.map(n => map.has(n.id) ? { ...n, position: { ...n.position, x: map.get(n.id)! } } : n) }));
  }

  function fitJourney() {
    flowInstance?.fitView({ padding: 0.16, duration: 320, minZoom: 0.45, maxZoom: 1.08 });
  }

  function tidyLayout() {
    setDraft(current => compactStageLayout(current));
    window.setTimeout(() => flowInstance?.fitView({ padding: 0.16, duration: 380, minZoom: 0.45, maxZoom: 1.08 }), 40);
  }


  function setFunnelOrientation(orientation: FunnelOrientation) {
    setDraft(current => changeFunnelOrientation(current, orientation));
    window.setTimeout(() => flowInstance?.fitView({ padding: 0.16, duration: 380, minZoom: 0.35, maxZoom: 1.08 }), 40);
  }

  function save() { updateJourney(draft); draftHistory.reset(structuredClone(draft)); }

  function setJourneyStatus(next: JourneyStatus) { setDraft(current => ({ ...current, status: next })); }

  function saveAsTemplate() {
    if (!workspace) return;
    const name = window.prompt(t('editor.templateName'), draft.name);
    if (!name) return;
    // Copy the journey's structure (before RC13.1 the template was saved without any steps).
    const nodes = structuredClone(draft.nodes).map(node => ({ ...node, selected: false, data: { ...node.data, annotations: [], componentId: undefined, componentSyncedAt: undefined } }));
    const edges = structuredClone(draft.edges).map(edge => ({ ...edge, selected: false }));
    updateWorkspace(ws => ({ ...ws, templates: [...ws.templates, {
      id: makeId('template'),
      name,
      description: draft.description,
      category: 'Custom',
      scope: draft.scope,
      system: false,
      version: '1.0.0',
      tags: [],
      author: ws.organization || 'Local author',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      layoutOrientation: draft.layoutOrientation,
      nodes,
      edges,
      planInputs: structuredClone(draft.planInputs)
    }] }));
    window.alert(t('editor.templateSaved'));
  }

  function saveSelectedAsComponent() {
    if (!selected || !workspace) return;
    const name = window.prompt(t('library.namePrompt'), selected.data.label); if (!name) return;
    const description = window.prompt(t('library.descriptionPrompt'), selected.data.description ?? '') ?? '';
    const component = componentFromNode(name, description, selected.data);
    updateWorkspace(ws => ({ ...ws, components: [...ws.components, component] }));
    setDraft(d => ({ ...d, nodes: d.nodes.map(n => n.id === selected.id ? { ...n, data: { ...n.data, componentId: component.id, componentSyncedAt: component.updatedAt } } : n) }));
  }

  function updateComponentFromSelected() {
    if (!selected?.data.componentId) return;
    const componentId = selected.data.componentId;
    const stamp = new Date().toISOString();
    updateWorkspace(ws => ({ ...ws, components: ws.components.map(c => c.id === componentId ? { ...c, nodeData: structuredClone({ ...selected.data, annotations: [], componentId: undefined, componentSyncedAt: undefined }), updatedAt: stamp } : c) }));
    setDraft(d => ({ ...d, nodes: d.nodes.map(n => n.id === selected.id ? { ...n, data: { ...n.data, componentSyncedAt: stamp } } : n) }));
  }

  function syncSelectedComponent() {
    if (!selected?.data.componentId || !workspace) return;
    const component = workspace.components.find(c => c.id === selected.data.componentId); if (!component) return;
    setDraft(d => ({ ...d, nodes: d.nodes.map(n => n.id === selected.id ? { ...n, data: { ...syncedNodeData(component), annotations: n.data.annotations } } : n) }));
  }

  function unlinkSelectedComponent() {
    if (!selected) return;
    updateSelected({ ...selected.data, componentId: undefined, componentSyncedAt: undefined });
  }

  function addCrossLink(link: Omit<CrossJourneyLink, 'id' | 'sourceNodeId'>) {
    if (!selected) return;
    setDraft(d => ({ ...d, crossJourneyLinks: [...d.crossJourneyLinks, { ...link, id: makeId('crosslink'), sourceNodeId: selected.id }] }));
  }

  function removeCrossLink(id: string) { setDraft(d => ({ ...d, crossJourneyLinks: d.crossJourneyLinks.filter(link => link.id !== id) })); }

  function saveVersion() {
    const defaultLabel = `v${draft.versions.length + 1}`;
    const label = window.prompt(t('versions.labelPrompt'), defaultLabel); if (!label) return;
    const note = window.prompt(t('versions.notePrompt'), '') ?? '';
    setDraft(d => ({ ...d, versions: [...d.versions, createJourneyVersion(d, label, note)] }));
  }

  function restoreJourneyVersion(version: JourneyVersion) {
    if (!window.confirm(tf('versions.restoreConfirm', { label: version.label }))) return;
    setDraft(d => restoreVersion(d, version));
    clearSelection();
  }

  function deleteVersion(versionId: string) {
    if (!window.confirm(t('versions.deleteConfirm'))) return;
    setDraft(d => ({ ...d, versions: d.versions.filter(v => v.id !== versionId) }));
  }

  useEffect(() => {
    if (!workspace?.settings.keyboardShortcuts) return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.matches('input, textarea, select, [contenteditable="true"]')) return;
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === 's') { event.preventDefault(); save(); }
      if (mod && event.key.toLowerCase() === 'd') { event.preventDefault(); duplicateSelection(); }
      if (mod && event.key.toLowerCase() === 'z' && !event.shiftKey) { event.preventDefault(); draftHistory.undo(); }
      if ((mod && event.key.toLowerCase() === 'y') || (mod && event.shiftKey && event.key.toLowerCase() === 'z')) { event.preventDefault(); draftHistory.redo(); }
      if ((event.key === 'Delete' || event.key === 'Backspace') && (selectedIds.length || selectedEdgeId)) { event.preventDefault(); deleteSelection(); }
      if (event.key === 'Escape') clearSelection();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [workspace?.settings.keyboardShortcuts, draft, selectedIds, selectedEdgeId, draftHistory.canUndo, draftHistory.canRedo]);

  const plan = useMemo(() => generateJourneyPlan(draft, workspace?.journeys ?? [], workspace ?? undefined), [draft, workspace]);
  const activeSnapshot = workspace ? activePerformanceSnapshot(workspace) : undefined;
  const actualSnapshot = workspace ? activeActualSnapshot(workspace) : undefined;
  const actualPaths = workspace ? pathsForJourney(workspace, draft.id, actualSnapshot) : [];
  const activePath = useMemo(() => selected ? traceConnectedPath(draft.nodes, draft.edges, selected.id) : null, [selected?.id, draft.nodes, draft.edges]);
  const stageMismatchCount = useMemo(() => draft.nodes.filter(node => isStageMismatch(node.data.stage, node.position, draft.layoutOrientation ?? 'horizontal')).length, [draft.nodes, draft.layoutOrientation]);
  const diagramRoutes = useMemo(() => planDiagram(draft.nodes, draft.edges), [draft.edges, draft.nodes]);
  const simulation = useMemo(() => inspectorMode === 'simulation' && inspectorOpen && draft.simulation?.entryVolume ? simulateJourney(draft) : null, [inspectorMode, inspectorOpen, draft]);

  const flowNodes = useMemo(() => draft.nodes.map(node => {
    const data: JourneyNodeData = {
      ...node.data,
      runtimePerformance: undefined,
      runtimeActualCount: undefined,
      runtimeStageMismatch: isStageMismatch(node.data.stage, node.position, draft.layoutOrientation ?? 'horizontal'),
      runtimeActions: { duplicate: () => duplicateNode(node.id), delete: () => deleteNode(node.id) }
    };
    if (showPerformance && workspace && activeSnapshot) {
      const records = recordsForNode(workspace, draft.id, node.id, activeSnapshot);
      const record = [...records].sort((a,b) => {
        const rank = (q: string) => q === 'direct' ? 2 : q === 'proxy' ? 1 : 0;
        return rank(mappingQuality(workspace,b)) - rank(mappingQuality(workspace,a));
      })[0];
      if (record) data.runtimePerformance = {
        source: record.source,
        quality: mappingQuality(workspace, record),
        metrics: preferredMetrics(workspace, record, 2).map(metric => ({ key: metric.key, label: metric.label, formatted: metric.formatted }))
      };
    }
    if (simulation) data.runtimeSimulatedVolume = simulation.volumes.get(node.id) ?? 0;
    if (inspectorMode === 'actual' && actualSnapshot) {
      const count = actualPaths.reduce((sum, path) => sum + path.steps.filter(step => step.nodeId === node.id).length, 0);
      if (count) data.runtimeActualCount = count;
    }
    const pathClass = activePath ? (activePath.activeNodes.has(node.id) ? 'path-active' : 'path-muted') : '';
    return { ...node, className: [node.className, pathClass].filter(Boolean).join(' '), data };
  }), [draft.nodes, draft.id, draft.layoutOrientation, showPerformance, workspace, activeSnapshot, actualSnapshot, actualPaths, inspectorMode, activePath, simulation]);

  const flowEdges = useMemo(() => draft.edges.map(edge => {
    const simEdge = simulation?.edges.get(edge.id);
    const baseLabel = edge.data?.label || edge.data?.signal || edge.data?.condition || undefined;
    const label = simEdge ? `${simEdge.assumed ? '≈' : ''}${Math.round(simEdge.ratePct * 10) / 10}%${baseLabel ? ` · ${baseLabel}` : ''}` : baseLabel;
    const pathClass = activePath ? (activePath.activeEdges.has(edge.id) ? 'path-active' : 'path-muted') : '';
    const attached = edge.data?.connectionStyle === 'attached';
    return {
      ...edge,
      type: 'journeyEdge',
      data: { ...(edge.data ?? {}), runtimeRoute: diagramRoutes.get(edge.id) },
      animated: false,
      label,
      className: [edge.className, 'fjs-flow-edge', attached ? 'fjs-attached-edge' : '', pathClass].filter(Boolean).join(' '),
      markerEnd: attached ? undefined : { type: MarkerType.ArrowClosed, width: 10, height: 8, color: DIAGRAM.line },
      style: { ...(edge.style ?? {}), stroke: DIAGRAM.line, strokeWidth: attached ? 2.5 : 1.9 },
      labelStyle: { fill: '#435160', fontSize: 10, fontWeight: 750 },
      labelBgStyle: { fill: '#ffffff', fillOpacity: 0.96, stroke: '#d6dde5', strokeWidth: 1 },
      labelBgPadding: [6, 4] as [number, number],
      labelBgBorderRadius: 8
    };
  }), [draft.edges, activePath, diagramRoutes, simulation]);

  function selectHealthNode(nodeId: string) {
    setSelectedIds([nodeId]);
    setSelectedEdgeId(null);
    setDraftTransient(d => ({ ...d, nodes: d.nodes.map(n => ({ ...n, selected: n.id === nodeId })) }));
    setInspectorMode('properties');
    setInspectorOpen(true);
  }

  function fixHealthIssue(issue: HealthIssue) {
    if (!issue.nodeId) return;
    setDraft(d => ({ ...d, nodes: d.nodes.map(node => {
      if (node.id !== issue.nodeId) return node;
      if (issue.fix === 'applyConsent') return { ...node, data: applyConsentDefaults(node.data) };
      if (issue.fix === 'markNotNeeded') return { ...node, data: { ...node.data, measurementNotNeeded: true } };
      if (issue.fix === 'enableCapi') return { ...node, data: { ...node.data, tracking: node.data.tracking.map(row => isMetaPlatform(row.platform) ? { ...row, capi: true, dedupKey: row.dedupKey || 'event_id' } : row) } };
      return node;
    }) }));
  }

  function addIssueToBacklog(issue: HealthIssue) {
    const copy = healthText(issue);
    updateWorkspace(ws => ws.backlog.some(item => item.sourceId === `${draft.id}:${issue.id}`) ? ws : ({ ...ws, backlog: [...ws.backlog, createBacklogItem({ title: copy.title, detail: copy.detail, journeyId: draft.id, nodeId: issue.nodeId, source: issue.category === 'measurement' ? 'measurement' : 'health', sourceId: `${draft.id}:${issue.id}`, impact: issue.severity === 'error' ? 5 : issue.severity === 'warning' ? 3 : 2 })] }));
  }

  function closeEditor() {
    if (draftHistory.canUndo && !window.confirm(t('guard.journeyUnsaved'))) return;
    onClose();
  }

  return (
    <div className="editor-screen">
      <div className="editor-topbar">
        <div className="editor-topbar-left">
          <button className="icon-button" onClick={closeEditor} title={t('common.back')} aria-label={t('common.back')}><ArrowLeft size={18} /></button>
          <button className="icon-button panel-toggle" onClick={() => setPaletteOpen(value => !value)} title={paletteOpen ? t('editor.hidePalette') : t('editor.showPalette')}>{paletteOpen ? <PanelLeftClose size={16}/> : <PanelLeftOpen size={16}/>}</button>
          <div className="editor-title"><strong>{draft.name}</strong><span>{status(draft.status)} · {draft.scope} · {draft.nodes.length} {t('journeys.nodes')} · {draft.edges.length} {t('journeys.connections')}</span></div>
          <label className="editor-status-control" title={t('editor.status')}><select value={draft.status} onChange={event => setJourneyStatus(event.target.value as JourneyStatus)}>{(['draft','active','paused','archived'] as JourneyStatus[]).map(value => <option key={value} value={value}>{status(value)}</option>)}</select></label>
          <span className={`editor-save-state ${draftHistory.canUndo ? 'dirty' : 'clean'}`}>{draftHistory.canUndo ? t('editor.unsaved') : <><CheckCircle2 size={12}/> {t('editor.savedLocally')}</>}</span>{stageMismatchCount>0&&<button className="stage-guardrail-warning" onClick={tidyLayout} title={t('editor.stageMismatchHelp')}><AlertTriangle size={12}/>{stageMismatchCount} {t('editor.stageMismatch')}</button>}
        </div>
        <div className="editor-actions">
          <div className="editor-action-group history-actions">
            <button className="icon-button" onClick={draftHistory.undo} disabled={!draftHistory.canUndo} title={`${t('editor.undo')} (Ctrl/⌘ Z)`} aria-label={t('editor.undo')}><Undo2 size={16}/></button>
            <button className="icon-button" onClick={draftHistory.redo} disabled={!draftHistory.canRedo} title={`${t('editor.redo')} (Ctrl/⌘ Y)`} aria-label={t('editor.redo')}><Redo2 size={16}/></button>
          </div>
          <div className="editor-action-group canvas-actions">
            <button className="button" onClick={fitJourney} title={t('editor.fitHelp')}><Maximize2 size={15}/> {t('editor.fit')}</button>
            <button className="button" onClick={tidyLayout} title={t('editor.tidyHelp')}><LayoutGrid size={15}/> {t('editor.tidy')}</button>
            <label className="funnel-orientation-control" title={t('editor.orientationHelp')}><span>{t('editor.orientation')}</span><select value={draft.layoutOrientation ?? 'horizontal'} onChange={event => setFunnelOrientation(event.target.value as FunnelOrientation)}><option value="horizontal">{t('editor.horizontal')}</option><option value="vertical">{t('editor.vertical')}</option></select></label>
          </div>
          <div className="review-menu-wrap">
            <button className={`button review-button ${inspectorMode !== 'properties' || showPerformance ? 'active-button' : ''}`} onClick={() => setReviewMenuOpen(value => !value)}><HeartPulse size={15}/> {t('editor.review')} <ChevronDown size={13}/></button>
            {reviewMenuOpen && <div className="review-menu">
              <button onClick={() => { setInspectorMode('plan'); setInspectorOpen(true); setReviewMenuOpen(false); }}><FileText size={15}/><span><strong>{t('editor.plan')}</strong><small>{t('editor.planDesc')}</small></span></button>
              <button onClick={() => { setInspectorMode('health'); setInspectorOpen(true); setReviewMenuOpen(false); }}><HeartPulse size={15}/><span><strong>{t('editor.health')}</strong><small>{t('editor.healthDesc')}</small></span></button>
              <button onClick={() => { setInspectorMode('experience'); setInspectorOpen(true); setReviewMenuOpen(false); }}><HeartHandshake size={15}/><span><strong>{t('editor.experience')}</strong><small>{t('editor.experienceDesc')}</small></span></button>
              <button onClick={() => { setInspectorMode('simulation'); setInspectorOpen(true); setReviewMenuOpen(false); }}><Calculator size={15}/><span><strong>{t('editor.simulation')}</strong><small>{t('editor.simulationDesc')}</small></span></button>
              <button onClick={() => { setInspectorMode('versions'); setInspectorOpen(true); setReviewMenuOpen(false); }}><Layers3 size={15}/><span><strong>{t('editor.versions')}</strong><small>{t('editor.versionsDesc')}</small></span></button>
              <button onClick={() => { setInspectorMode('actual'); setInspectorOpen(true); setReviewMenuOpen(false); }}><GitCompareArrows size={15}/><span><strong>{t('editor.actual')}</strong><small>{t('editor.actualDesc')}</small></span></button>
              <button className={showPerformance ? 'selected' : ''} onClick={() => { const next=!showPerformance; setShowPerformance(next); updateWorkspace(ws=>({...ws,settings:{...ws.settings,showPerformanceOverlay:next}})); setReviewMenuOpen(false); }}><BarChart3 size={15}/><span><strong>{t('editor.performance')}</strong><small>{showPerformance ? t('editor.performanceHide') : t('editor.performanceShow')}</small></span></button>
            </div>}
          </div>
          <button className="icon-button" title={t('editor.exportSvg')} aria-label={t('editor.exportSvg')} onClick={()=>downloadJourneySvg(draft, language)}><FileImage size={15}/></button><button className="icon-button" title={t('editor.exportPng')} aria-label={t('editor.exportPng')} onClick={()=>void downloadJourneyPng(draft, language)}><FileImage size={15}/></button><button className="button" onClick={() => window.print()}><Printer size={15}/>{t('editor.print')}</button>
          <button className="button template-button" onClick={saveAsTemplate}><Shapes size={15} /> {t('editor.template')}</button>
          <button className="button primary" onClick={save}><Save size={15} /> {t('editor.save')}</button>
          <button className="icon-button panel-toggle" onClick={() => setInspectorOpen(value => !value)} title={inspectorOpen ? t('editor.hideInspector') : t('editor.showInspector')}>{inspectorOpen ? <PanelRightClose size={16}/> : <PanelRightOpen size={16}/>}</button>
        </div>
      </div>
      <div className={`editor-layout ${paletteOpen ? '' : 'palette-collapsed'} ${inspectorOpen ? '' : 'inspector-collapsed'}`}>
        {paletteOpen && <NodePalette onAdd={addNode} components={workspace?.components ?? []} onAddComponent={addComponent} />}
        <div className="canvas-wrap no-print">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onInit={instance => {
              setFlowInstance({ fitView: options => { void instance.fitView(options); } });
              setCanvasViewport(instance.getViewport());
            }}
            onMove={(_, viewport) => setCanvasViewport(viewport)}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onReconnect={onReconnect}
            onSelectionChange={onSelectionChange}
            onNodeClick={() => { setSelectedEdgeId(null); setInspectorMode('properties'); setInspectorOpen(true); }}
            onEdgeClick={(_, edge) => { setSelectedIds([]); setSelectedEdgeId(edge.id); setInspectorMode('properties'); setInspectorOpen(true); }}
            onPaneClick={() => { clearSelection(); setReviewMenuOpen(false); }}
            fitView
            fitViewOptions={{ padding: 0.16, minZoom: 0.45, maxZoom: 1.08 }}
            snapToGrid={workspace?.settings.snapToGrid}
            snapGrid={[20, 20]}
            selectionOnDrag={false}
            panOnDrag={[0]}
            selectionKeyCode="Shift"
            multiSelectionKeyCode="Shift"
            edgesReconnectable
            connectionMode={ConnectionMode.Loose}
          >
            <Background gap={20} size={1} />
            <Controls />
            {workspace?.settings.showMiniMap && draft.nodes.length >= 10 && <MiniMap pannable zoomable />}
          </ReactFlow>
          <StageBackdrop viewport={canvasViewport} orientation={draft.layoutOrientation ?? 'horizontal'}/>
          <div className="canvas-pan-hint no-print">{t('editor.panHint')}</div>
          {selectedIds.length > 1 && <div className="bulk-toolbar">
            <strong>{selectedIds.length} {t('editor.selected')}</strong>
            <button className="mini-action" onClick={alignSelectionLeft}><AlignHorizontalJustifyStart size={14}/> {t('editor.alignLeft')}</button>
            <button className="mini-action" onClick={distributeSelection}><Waypoints size={14}/> {t('editor.distribute')}</button>
            <select defaultValue="" onChange={e => { if (e.target.value) setSelectionStage(e.target.value as FunnelStage); e.target.value = ''; }}><option value="">{t('editor.setStage')}</option>{(['top','middle','bottom','lifecycle'] as FunnelStage[]).map(value => <option key={value} value={value}>{stage(value)}</option>)}</select>
            <button className="mini-action" onClick={duplicateSelection}><Copy size={14}/> {t('node.duplicate')}</button>
            <button className="mini-action danger-icon" onClick={deleteSelection}><Trash2 size={14}/> {t('node.delete')}</button>
          </div>}
        </div>
        {inspectorOpen && (inspectorMode === 'plan' ? (
          <aside className="editor-panel plan-panel"><div className="panel-heading">{t('editor.planHeading')}</div><pre>{plan}</pre></aside>
        ) : inspectorMode === 'health' ? (
          <HealthPanel journey={draft} workspace={workspace ?? undefined} onSelectNode={selectHealthNode} onFix={fixHealthIssue} onAddToBacklog={addIssueToBacklog}/>
        ) : inspectorMode === 'experience' ? (
          <ExperiencePanel journey={draft} onSelectNode={selectHealthNode}/>
        ) : inspectorMode === 'simulation' ? (
          <SimulationPanel journey={draft} workspace={workspace ?? undefined} onChange={simulationInput => setDraft(d => ({ ...d, simulation: simulationInput }))} onSelectNode={selectHealthNode}/>
        ) : inspectorMode === 'versions' ? (
          <VersionsPanel journey={draft} onSaveVersion={saveVersion} onRestore={restoreJourneyVersion} onDelete={deleteVersion}/>
        ) : inspectorMode === 'actual' && workspace ? (
          <ActualPanel journey={draft} workspace={workspace}/>
        ) : selectedEdge ? (
          <EdgePropertiesPanel edge={selectedEdge} sourceLabel={draft.nodes.find(node => node.id === selectedEdge.source)?.data.label} targetLabel={draft.nodes.find(node => node.id === selectedEdge.target)?.data.label} onChange={edge => setDraft(d => ({ ...d, edges: d.edges.map(e => e.id === edge.id ? edge : e) }))} onDelete={deleteSelection}/>
        ) : (
          <PropertiesPanel
            data={selected?.data ?? null}
            nodeId={selected?.id}
            currentJourneyId={draft.id}
            journeys={workspace?.journeys ?? []}
            components={workspace?.components ?? []}
            crossLinks={draft.crossJourneyLinks}
            onChange={updateSelected}
            onDelete={deleteSelection}
            onSaveComponent={saveSelectedAsComponent}
            onUpdateComponent={updateComponentFromSelected}
            onSyncComponent={syncSelectedComponent}
            onUnlinkComponent={unlinkSelectedComponent}
            onAddCrossLink={addCrossLink}
            onRemoveCrossLink={removeCrossLink}
          />
        ))}
      </div>
      <JourneyPrintSheet journey={draft}/>
    </div>
  );
}
