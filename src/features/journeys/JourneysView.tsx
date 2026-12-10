import { useRef, useState } from 'react';
import { Activity, CheckCircle2, Circle, Copy, Eye, FileUp, GitBranch, MoreHorizontal, Pencil, Plus, Share2, Sparkles, Trash2, Users, X } from 'lucide-react';
import type { AppView } from '../../components/Sidebar';
import { measurementCoverage } from '../../lib/measurement';
import { PersonaAvatar } from '../personas/PersonasView';
import { useWorkspace } from '../../store/WorkspaceContext';
import { createBlankJourney, journeyFromTemplate } from '../../lib/workspace';
import { downloadJourney, parseJourneyFile } from '../../lib/journeyFiles';
import { makeId } from '../../lib/ids';
import type { Journey, JourneyStatus } from '../../types/domain';

const BLANK_JOURNEY_ID = '__blank_journey__';
import { useI18n } from '../../i18n';
import { StageSpectrum } from '../../components/StageSpectrum';

const CHECKLIST_KEY = 'famme-journey-studio:getting-started-dismissed';

export function JourneysView({ onEdit, onView, onNavigate }: { onEdit: (journey: Journey) => void; onView: (journey: Journey) => void; onNavigate?: (view: AppView) => void }) {
  const { workspace, updateWorkspace } = useWorkspace();
  const { t, tf, status } = useI18n();
  const [templateId, setTemplateId] = useState(BLANK_JOURNEY_ID);
  const [menuId, setMenuId] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const [checklistHidden, setChecklistHidden] = useState(() => { try { return localStorage.getItem(CHECKLIST_KEY) === '1'; } catch { return false; } });
  if (!workspace) return null;
  const currentWorkspace = workspace;

  const nodes = currentWorkspace.journeys.flatMap(journey => journey.nodes);
  const checklist: Array<{ key: string; done: boolean; action?: () => void }> = [
    { key: 'journey', done: currentWorkspace.journeys.length > 0, action: () => create() },
    { key: 'channel', done: nodes.some(node => node.data.type === 'touchpoint' && !!node.data.platform), action: currentWorkspace.journeys[0] ? () => onEdit(currentWorkspace.journeys[0]) : undefined },
    { key: 'conversion', done: nodes.some(node => node.data.type === 'conversion' && node.data.tracking.length > 0), action: currentWorkspace.journeys[0] ? () => onEdit(currentWorkspace.journeys[0]) : undefined },
    { key: 'measurement', done: !!(currentWorkspace.measurement.ga4MeasurementId || currentWorkspace.measurement.gtmContainerId || currentWorkspace.measurement.domains.length), action: onNavigate ? () => onNavigate('measurement') : undefined },
    { key: 'persona', done: currentWorkspace.personas.length > 0, action: onNavigate ? () => onNavigate('personas') : undefined },
  ];
  const checklistDone = checklist.filter(item => item.done).length;
  function hideChecklist() { setChecklistHidden(true); try { localStorage.setItem(CHECKLIST_KEY, '1'); } catch { /* private mode */ } }

  function create(presetTemplateId?: string) {
    const chosen = presetTemplateId ?? templateId;
    const template = chosen === BLANK_JOURNEY_ID ? undefined : currentWorkspace.templates.find(item => item.id === chosen);
    const defaultName = template ? `New ${template.name}` : t('journeys.blankName');
    const name = window.prompt(t('journeys.namePrompt'), defaultName);
    if (!name) return;
    const journey = template
      ? journeyFromTemplate(template, name, currentWorkspace.organization)
      : createBlankJourney({ name, scope: currentWorkspace.scope, organization: currentWorkspace.organization });
    updateWorkspace(ws => ({ ...ws, journeys: [...ws.journeys, journey] }));
    onEdit(journey);
  }

  function duplicate(journey: Journey) {
    const copy: Journey = structuredClone(journey);
    const idMap = new Map<string, string>();
    copy.id = makeId('journey'); copy.name = `${journey.name} copy`;
    copy.nodes = copy.nodes.map(node => { const id=makeId('node'); idMap.set(node.id,id); return {...node,id}; });
    copy.edges = copy.edges.map(edge => ({ ...edge, id:makeId('edge'), source:idMap.get(edge.source)!, target:idMap.get(edge.target)! }));
    copy.createdAt = copy.updatedAt = new Date().toISOString(); copy.status='draft'; copy.versions=[]; copy.crossJourneyLinks=[];
    updateWorkspace(ws => ({ ...ws, journeys:[...ws.journeys,copy] }));
  }

  function remove(id:string){if(!window.confirm(t('journeys.deleteConfirm')))return;updateWorkspace(ws=>({...ws,journeys:ws.journeys.filter(j=>j.id!==id)}));}
  function rename(journey:Journey){const name=window.prompt(t('journeys.rename'),journey.name)?.trim();if(!name||name===journey.name)return;updateWorkspace(ws=>({...ws,journeys:ws.journeys.map(item=>item.id===journey.id?{...item,name,updatedAt:new Date().toISOString()}:item)}));}
  function setStatus(journey:Journey,next:JourneyStatus){updateWorkspace(ws=>({...ws,journeys:ws.journeys.map(item=>item.id===journey.id?{...item,status:next,updatedAt:new Date().toISOString()}:item)}));}
  async function importJourney(file?:File){if(!file)return;try{const journey=await parseJourneyFile(file);updateWorkspace(ws=>({...ws,journeys:[...ws.journeys,journey]}));onEdit(journey);}catch(error){window.alert(error instanceof Error?error.message:t('journeys.importError'));}}

  return <section className="content-section">
    <div className="section-toolbar"><div><h2>{t('journeys.title')}</h2><p>{t('journeys.subtitle')}</p></div><div className="journey-toolbar-actions"><button className="button" onClick={()=>importRef.current?.click()}><FileUp size={15}/>{t('journeys.import')}</button><div className="inline-form"><select value={templateId} onChange={e=>setTemplateId(e.target.value)}><option value={BLANK_JOURNEY_ID}>{t('journeys.blankOption')}</option>{currentWorkspace.templates.map(tpl=><option key={tpl.id} value={tpl.id}>{tpl.name}</option>)}</select><button className="button primary" onClick={()=>create()}><Plus size={16}/> {t('journeys.createTemplate')}</button></div><input ref={importRef} type="file" accept=".jsjourney,.json,application/json" hidden onChange={event=>{void importJourney(event.target.files?.[0]);event.currentTarget.value='';}}/></div></div>
    {!checklistHidden && checklistDone < checklist.length && <div className="getting-started">
      <div className="getting-started-head"><Sparkles size={18}/><div><strong>{t('start.title')}</strong><span>{tf('start.progress', { done: checklistDone, total: checklist.length })}</span></div><div className="getting-started-bar"><i style={{ width: `${(checklistDone / checklist.length) * 100}%` }}/></div><button className="icon-button" aria-label={t('start.hide')} title={t('start.hide')} onClick={hideChecklist}><X size={15}/></button></div>
      <ol className="getting-started-list">{checklist.map(item => <li key={item.key} className={item.done ? 'done' : ''}>
        {item.done ? <CheckCircle2 size={17}/> : <Circle size={17}/>}
        <span><strong>{t(`start.${item.key}.title`)}</strong><small>{t(`start.${item.key}.text`)}</small></span>
        {!item.done && item.action && <button className="button small" onClick={item.action}>{t(`start.${item.key}.cta`)}</button>}
      </li>)}</ol>
    </div>}
    {currentWorkspace.journeys.length===0?<div className="empty-state starter">
      <GitBranch size={32}/><h3>{t('journeys.emptyTitle')}</h3><p>{t('journeys.emptyText')}</p>
      {currentWorkspace.templates.length > 0 && <div className="starter-grid">{currentWorkspace.templates.slice(0, 6).map(tpl => <button key={tpl.id} className="starter-card" onClick={() => create(tpl.id)}><strong>{tpl.name}</strong><span>{tpl.description || `${tpl.nodes.length} ${t('journeys.nodes')}`}</span></button>)}</div>}
      <button className="button primary" onClick={()=>create(BLANK_JOURNEY_ID)}><Plus size={16}/>{t('journeys.createBlank')}</button>
    </div>:<div className="card-grid">{currentWorkspace.journeys.map(journey=><article className="journey-card" key={journey.id}><div className="card-top"><div className="card-tags"><span className={`status status-${journey.status}`}>{status(journey.status)}</span><span className="scope-tag">{journey.scope}</span></div><div className="journey-card-menu-wrap"><button className="icon-button card-menu-trigger" title={t('journeys.menu')} onClick={()=>setMenuId(menuId===journey.id?null:journey.id)}><MoreHorizontal size={17}/></button>{menuId===journey.id&&<div className="journey-card-menu"><button onClick={()=>{onView(journey);setMenuId(null);}}><Eye size={14}/>{t('journeys.view')}</button><button onClick={()=>{onEdit(journey);setMenuId(null);}}><Pencil size={14}/>{t('journeys.edit')}</button><button onClick={()=>{rename(journey);setMenuId(null);}}><Pencil size={14}/>{t('journeys.rename')}</button><button onClick={()=>{downloadJourney(journey);setMenuId(null);}}><Share2 size={14}/>{t('journeys.share')}</button><div className="menu-divider"/>{(['draft','active','paused','archived'] as JourneyStatus[]).map(item=><button key={item} className={journey.status===item?'selected':''} onClick={()=>{setStatus(journey,item);setMenuId(null);}}><span className={`menu-status-dot status-${item}`}/>{status(item)}</button>)}<div className="menu-divider"/><button onClick={()=>{duplicate(journey);setMenuId(null);}}><Copy size={14}/>{t('journeys.duplicate')}</button><button className="danger" onClick={()=>{remove(journey.id);setMenuId(null);}}><Trash2 size={14}/>{t('journeys.delete')}</button></div>}</div></div><h3>{journey.name}</h3><p>{journey.description||t('journeys.noDescription')}</p><StageSpectrum nodes={journey.nodes}/>{(()=>{const coverage=measurementCoverage([journey]);const pct=coverage.measurable?Math.round(coverage.measured/coverage.measurable*100):null;const personas=currentWorkspace.personas.filter(p=>journey.personaIds?.includes(p.id));return <><div className="metrics-row"><div><strong>{journey.nodes.length}</strong><span>{t('journeys.nodes')}</span></div><div><strong>{journey.nodes.reduce((sum,node)=>sum+node.data.tracking.length,0)}</strong><span>{t('journeys.trackingPoints')}</span></div><div title={t('journeys.coverageHelp')}><strong className={pct===null?'':pct>=80?'tone-good':pct>=50?'tone-warn':'tone-bad'}><Activity size={13}/>{pct===null?'–':`${pct}%`}</strong><span>{t('journeys.coverage')}</span></div></div>{personas.length>0&&<div className="card-personas"><Users size={13}/>{personas.map(p=><span key={p.id} className="persona-chip"><PersonaAvatar persona={p} size={18}/>{p.name}</span>)}</div>}</>;})()}<div className="card-actions journey-card-actions"><button className="button" onClick={()=>onView(journey)}><Eye size={15}/>{t('journeys.view')}</button><button className="button primary" onClick={()=>onEdit(journey)}><Pencil size={15}/>{t('journeys.edit')}</button></div></article>)}</div>}
  </section>;
}
