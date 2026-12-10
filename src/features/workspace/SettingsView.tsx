import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Database, Download, FileDown, FileUp, GraduationCap, Link2, MonitorDown, RotateCcw, ShieldCheck, Trash2, X } from 'lucide-react';
import { downloadActualPathMap, downloadPerformanceMap, downloadWorkspace, importPreview, parseStudioDataFile, type StudioImport, type StudioImportPreview } from '../../lib/files';
import { clearRecoverySnapshots, listRecoverySnapshots, restoreRecoverySnapshot, type RecoverySnapshot } from '../../lib/db';
import { ensureMetricDictionary } from '../../lib/performance';
import { ImportPreviewDialog } from '../../components/ImportPreviewDialog';
import { useWorkspace } from '../../store/WorkspaceContext';
import { useI18n } from '../../i18n';
import { usePwaInstall } from '../../lib/usePwaInstall';
import type { AppLanguage } from '../../types/domain';
import { isWindowsDesktop, launchWindowsShortcutHelper, WINDOWS_HELPER_INSTALLER, WINDOWS_HELPER_ZIP } from '../../lib/windowsHelper';

interface PendingImport { imported: StudioImport; preview: StudioImportPreview }

export function SettingsView() {
  const { workspace, saveState, lastSavedAt, saveError, setWorkspace, updateWorkspace, resetWorkspace, saveNow, replaceWorkspace, storagePersisted, requestPersistentStorage } = useWorkspace();
  const { t } = useI18n();
  const { canInstall, installed, install } = usePwaInstall();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [shortcutOpen, setShortcutOpen] = useState(false);
  const [helperLaunched, setHelperLaunched] = useState(false);
  const windowsDesktop = isWindowsDesktop();
  const [recoveries, setRecoveries] = useState<RecoverySnapshot[]>([]);
  useEffect(() => { void listRecoverySnapshots().then(setRecoveries); }, [workspace?.updatedAt]);
  if (!workspace) return null;

  async function readImport(file?: File) {
    if (!file) return;
    try {
      const imported = await parseStudioDataFile(file);
      setPendingImport({ imported, preview: importPreview(imported) });
    } catch (error) { window.alert(error instanceof Error ? error.message : 'Import failed'); }
  }
  function applyImport(imported: StudioImport) {
    setPendingImport(null);
    if (imported.kind === 'workspace') { void replaceWorkspace(imported.workspace); return; }
    if (imported.kind === 'performance') {
      updateWorkspace(ws => {
        const snapshots = [...ws.performanceSnapshots.filter(item => item.id !== imported.snapshot.id), imported.snapshot];
        return { ...ws, performanceSnapshots: snapshots, metricDictionary: ensureMetricDictionary(ws.metricDictionary, snapshots), settings: { ...ws.settings, activePerformanceSnapshotId: imported.snapshot.id } };
      });
      return;
    }
    updateWorkspace(ws => ({ ...ws, actualPathSnapshots: [...ws.actualPathSnapshots.filter(item => item.id !== imported.snapshot.id), imported.snapshot], settings: { ...ws.settings, activeActualPathSnapshotId: imported.snapshot.id } }));
  }
  async function restore(key: string) {
    if (!window.confirm('Restore this recovery snapshot and replace the current local workspace?')) return;
    const recovered = await restoreRecoverySnapshot(key);
    if (recovered) setWorkspace(recovered);
  }
  async function clearRecoveries() {
    if (!window.confirm('Delete all local recovery snapshots?')) return;
    await clearRecoverySnapshots();
    setRecoveries([]);
  }

  function createDesktopShortcut() {
    setHelperLaunched(true);
    launchWindowsShortcutHelper();
    window.setTimeout(() => setHelperLaunched(false), 7000);
  }


  return <section className="content-section settings-page">
    <div className="section-toolbar"><div><h2>{t('settings.title')}</h2><p>{t('settings.subtitle')}</p></div></div>
    <div className="settings-grid">
      <div className="settings-card"><h3>{t('settings.languageTitle')}</h3><p>{t('settings.languageText')}</p><label>{t('settings.language')}<select value={workspace.settings.language} onChange={e=>updateWorkspace(ws=>({...ws,settings:{...ws.settings,language:e.target.value as AppLanguage}}))}><option value="en">{t('settings.english')}</option><option value="da">{t('settings.danish')}</option></select></label></div>
      <div className="settings-card install-settings-card"><h3>{t('settings.installTitle')}</h3><p>{t('settings.installText')}</p>{installed?<><div className="save-detail save-saved"><CheckCircle2 size={17}/><div><strong>{t('settings.installed')}</strong><span>{t('settings.installInstalledText')}</span></div></div><div className="stack-actions"><button className="button primary" onClick={createDesktopShortcut}><Link2 size={16}/>{t('settings.shortcutButton')}</button><button className="button" onClick={()=>setShortcutOpen(true)}><Download size={16}/>{t('settings.helperSetupButton')}</button></div></>:canInstall?<button className="button primary" onClick={()=>void install()}><MonitorDown size={16}/>{t('settings.installButton')}</button>:<div className="empty-mini">{t('settings.installUnavailable')}</div>}<p className="muted-small">{t('settings.installNote')}</p></div>
      <div className="settings-card"><h3>{t('settings.workspace')}</h3><label>Name<input value={workspace.name} onChange={e=>updateWorkspace(ws=>({...ws,name:e.target.value}))}/></label><label>Organization<input value={workspace.organization} onChange={e=>updateWorkspace(ws=>({...ws,organization:e.target.value}))}/></label><label>Primary product<input value={workspace.product} onChange={e=>updateWorkspace(ws=>({...ws,product:e.target.value}))}/></label></div>
      <div className="settings-card"><h3>{t('settings.autosave')}</h3><div className={`save-detail save-${saveState}`}><ShieldCheck size={17}/><div><strong>{saveState === 'saving' ? 'Saving locally…' : saveState === 'error' ? 'Autosave error' : 'Local autosave active'}</strong><span>{saveError || (lastSavedAt ? `Last saved ${new Date(lastSavedAt).toLocaleString()}` : 'Changes are saved to IndexedDB in this browser.')}</span></div></div><button className="button" onClick={()=>void saveNow()}>{t('settings.saveNow')}</button>{storagePersisted===true?<div className="storage-status ok"><ShieldCheck size={15}/><div><strong>{t('storage.persistedTitle')}</strong>{t('storage.persistedText')}</div></div>:<div className="storage-status warn"><Database size={15}/><div><strong>{t('storage.notPersistedTitle')}</strong>{t(storagePersisted===null?'storage.unknownText':'storage.notPersistedText')}{storagePersisted===false&&<div><button className="button compact" onClick={()=>void requestPersistentStorage()}>{t('storage.request')}</button></div>}</div></div>}</div>
      <div className="settings-card"><h3>{t('settings.editor')}</h3><label className="toggle-row"><span>{t('settings.showMinimap')}</span><input type="checkbox" checked={workspace.settings.showMiniMap} onChange={e=>updateWorkspace(ws=>({...ws,settings:{...ws.settings,showMiniMap:e.target.checked}}))}/></label><label className="toggle-row"><span>{t('settings.snapGrid')}</span><input type="checkbox" checked={workspace.settings.snapToGrid} onChange={e=>updateWorkspace(ws=>({...ws,settings:{...ws.settings,snapToGrid:e.target.checked}}))}/></label><label className="toggle-row"><span>{t('settings.keyboard')}</span><input type="checkbox" checked={workspace.settings.keyboardShortcuts} onChange={e=>updateWorkspace(ws=>({...ws,settings:{...ws.settings,keyboardShortcuts:e.target.checked}}))}/></label><label className="toggle-row"><span>{t('settings.performance')}</span><input type="checkbox" checked={workspace.settings.showPerformanceOverlay} onChange={e=>updateWorkspace(ws=>({...ws,settings:{...ws.settings,showPerformanceOverlay:e.target.checked}}))}/></label><label>Freshness threshold (hours)<input type="number" min={1} max={720} value={workspace.settings.freshnessThresholdHours} onChange={e=>updateWorkspace(ws=>({...ws,settings:{...ws.settings,freshnessThresholdHours:Math.max(1,Number(e.target.value)||48)}}))}/></label><p className="muted-small"><strong>Ctrl/⌘ K</strong> command palette · <strong>Ctrl/⌘ Z/Y</strong> undo/redo · <strong>Delete</strong> remove · <strong>?</strong> help</p></div>
      <div className="settings-card"><h3>Portable workspace & data</h3><p>One importer recognizes current workspaces, legacy V1.x backups, performance snapshots and actual-path snapshots. Every import is previewed before it changes local data.</p><div className="stack-actions"><button className="button" onClick={()=>downloadWorkspace(workspace)}><Download size={16}/> Export .fjs</button><button className="button" onClick={()=>inputRef.current?.click()}><FileUp size={16}/> Preview & import data</button><input hidden ref={inputRef} type="file" accept=".fjs,.json,application/json" onChange={e=>{void readImport(e.target.files?.[0]); e.currentTarget.value='';}}/></div></div>
      <div className="settings-card recovery-card"><div className="card-heading-row"><div><h3>{t('recovery.title')}</h3><p>{t('recovery.text')}</p></div>{recoveries.length>0&&<button className="icon-button danger-icon" onClick={()=>void clearRecoveries()} title="Clear recovery snapshots"><Trash2 size={14}/></button>}</div>{recoveries.length===0?<div className="empty-mini">{t('recovery.empty')}</div>:<div className="recovery-list">{recoveries.map(item=><div className="recovery-row" key={item.key}><div><strong>{item.workspace.name}</strong><span>{new Date(item.createdAt).toLocaleString()} · {item.workspace.journeys.length} {t('recovery.journeys')}{item.reason&&item.reason!=='autosave'&&<em className="recovery-reason">{t(`recovery.reason.${item.reason}`)}</em>}</span></div><div className="recovery-row-actions"><button className="icon-button" title={t('recovery.download')} aria-label={t('recovery.download')} onClick={()=>downloadWorkspace(item.workspace)}><Download size={14}/></button><button className="button compact" onClick={()=>void restore(item.key)}>{t('recovery.restore')}</button></div></div>)}</div>}</div>
      <div className="settings-card"><h3>Data mapping exports</h3><p>Export stable IDs for an external analytics process, warehouse query or connector to map metrics and observed paths back to the visual journey.</p><div className="stack-actions"><button className="button" onClick={()=>downloadPerformanceMap(workspace)}><FileDown size={16}/> Export performance map</button><button className="button" onClick={()=>downloadActualPathMap(workspace)}><FileDown size={16}/> Export actual-path map</button></div></div>
      <div className="settings-card"><h3>Guided onboarding</h3><p>Restart the short product tour for this workspace. It explains journeys, intelligence data, reusable architecture and sharing.</p><button className="button" onClick={()=>updateWorkspace(ws=>({...ws,settings:{...ws.settings,onboardingComplete:false}}))}><GraduationCap size={16}/> Restart product tour</button></div>
      <div className="settings-card data-inventory"><h3>Data inventory</h3><div className="inventory-row"><Database size={15}/><div><strong>{workspace.performanceSnapshots.length} performance snapshot{workspace.performanceSnapshots.length===1?'':'s'}</strong><span>{workspace.performanceSnapshots.map(s=>s.period).join(' · ') || 'None imported'}</span></div></div><div className="inventory-row"><Database size={15}/><div><strong>{workspace.actualPathSnapshots.length} actual-path snapshot{workspace.actualPathSnapshots.length===1?'':'s'}</strong><span>{workspace.actualPathSnapshots.map(s=>s.period).join(' · ') || 'None imported'}</span></div></div><div className="inventory-row"><Database size={15}/><div><strong>{workspace.metricDictionary.length} KPI definitions</strong><span>Editable in Insights & Data.</span></div></div></div>
      <div className="settings-card danger-zone"><h3>Local data</h3><p>Remove the active workspace from this browser. Recovery snapshots remain available until separately cleared.</p><button className="button danger" onClick={()=>{if(window.confirm('Remove local workspace?')) void resetWorkspace();}}><RotateCcw size={16}/> Clear local workspace</button></div>
    </div>
    {pendingImport&&<ImportPreviewDialog imported={pendingImport.imported} preview={pendingImport.preview} onCancel={()=>setPendingImport(null)} onConfirm={applyImport}/>}
    {shortcutOpen&&<div className="modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setShortcutOpen(false);}}><section className="modal-card shortcut-modal" role="dialog" aria-modal="true"><div className="modal-header"><div className="modal-icon"><Link2 size={20}/></div><div><h2>{t('settings.shortcutTitle')}</h2><p>{t('settings.shortcutText')}</p></div><button className="icon-button" onClick={()=>setShortcutOpen(false)} aria-label="Close"><X size={16}/></button></div>{windowsDesktop?<><div className="save-detail save-saved helper-trust"><ShieldCheck size={17}/><div><strong>{t('settings.helperNoAdmin')}</strong><span>{t('settings.helperNoAdminText')}</span></div></div><div className="shortcut-steps"><div><strong>1</strong><span>{t('settings.helperStep1')}</span></div><div><strong>2</strong><span>{t('settings.helperStep2')}</span></div><div><strong>3</strong><span>{t('settings.helperStep3')}</span></div></div><div className="modal-actions helper-actions"><a className="button" href={WINDOWS_HELPER_INSTALLER} download><Download size={15}/>{t('settings.helperDownload')}</a><a className="button ghost-button" href={WINDOWS_HELPER_ZIP} download>{t('settings.helperDownloadZip')}</a><button className="button primary" onClick={createDesktopShortcut}><Link2 size={15}/>{t('settings.helperCreateNow')}</button></div>{helperLaunched&&<div className="helper-launch-status"><CheckCircle2 size={16}/><span>{t('settings.helperLaunchStatus')}</span></div>}<p className="muted-small helper-note">{t('settings.helperNote')}</p></>:<div className="empty-mini">{t('settings.helperWindowsOnly')}</div>}</section></div>}
  </section>;
}
