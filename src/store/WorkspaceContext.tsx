import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Journey, Workspace } from '../types/domain';
import { clearWorkspace, createSafetySnapshot, loadWorkspace, saveWorkspace } from '../lib/db';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

interface WorkspaceContextValue {
  workspace: Workspace | null;
  loading: boolean;
  saveState: SaveState;
  lastSavedAt?: string;
  saveError?: string;
  setWorkspace: (workspace: Workspace | null) => void;
  updateWorkspace: (updater: (workspace: Workspace) => Workspace) => void;
  updateJourney: (journey: Journey) => void;
  saveNow: () => Promise<void>;
  resetWorkspace: () => Promise<void>;
  /** Replaces the whole workspace (e.g. an import) after flushing and snapshotting the current one. */
  replaceWorkspace: (workspace: Workspace) => Promise<void>;
  /** true/false once known; null when the browser cannot report it. */
  storagePersisted: boolean | null;
  requestPersistentStorage: () => Promise<boolean | null>;
  /** Set when another open tab saved a newer workspace than the one shown here. */
  externalChangeAt?: string;
  reloadFromStorage: () => Promise<void>;
}

const CHANNEL_NAME = 'famme-journey-studio';
const TAB_ID = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
interface SavedMessage { type: 'saved'; tabId: string; updatedAt: string }

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [workspace, setWorkspaceState] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string>();
  const [saveError, setSaveError] = useState<string>();
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [externalChangeAt, setExternalChangeAt] = useState<string>();
  const saveTimer = useRef<number | null>(null);
  const workspaceRef = useRef<Workspace | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const persistRequested = useRef(false);

  const requestPersistentStorage = useCallback(async (): Promise<boolean | null> => {
    const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (!storage?.persist) { setStoragePersisted(null); return null; }
    try {
      const granted = (await storage.persisted?.()) || await storage.persist();
      setStoragePersisted(granted);
      return granted;
    } catch {
      setStoragePersisted(null);
      return null;
    }
  }, []);

  // Ask the browser to exempt the local workspace from automatic storage eviction once a workspace exists.
  useEffect(() => {
    if (!workspace || persistRequested.current) return;
    persistRequested.current = true;
    void requestPersistentStorage();
  }, [workspace, requestPersistentStorage]);

  // Detect saves from another open tab so they are not silently overwritten.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent<SavedMessage>) => {
      const message = event.data;
      if (message?.type !== 'saved' || message.tabId === TAB_ID) return;
      if (message.updatedAt !== workspaceRef.current?.updatedAt) setExternalChangeAt(message.updatedAt);
    };
    return () => { channel.close(); channelRef.current = null; };
  }, []);

  useEffect(() => {
    loadWorkspace().then(ws => {
      workspaceRef.current = ws;
      setWorkspaceState(ws);
      setLoading(false);
      if (ws) {
        setSaveState('saved');
        setLastSavedAt(ws.updatedAt);
      }
    }).catch(error => {
      setLoading(false);
      setSaveState('error');
      setSaveError(error instanceof Error ? error.message : 'Could not load the local workspace.');
    });
  }, []);

  useEffect(() => { workspaceRef.current = workspace; }, [workspace]);

  const persist = useCallback(async (target?: Workspace | null) => {
    const current = target ?? workspaceRef.current;
    if (!current) return;
    setSaveState('saving');
    setSaveError(undefined);
    try {
      await saveWorkspace(current);
      channelRef.current?.postMessage({ type: 'saved', tabId: TAB_ID, updatedAt: current.updatedAt } satisfies SavedMessage);
      const stamp = new Date().toISOString();
      setSaveState('saved');
      setLastSavedAt(stamp);
    } catch (error) {
      setSaveState('error');
      setSaveError(error instanceof Error ? error.message : 'Autosave failed.');
      return;
    }
  }, []);

  useEffect(() => {
    if (loading || !workspace) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    setSaveState('saving');
    saveTimer.current = window.setTimeout(() => { void persist(workspace).catch(() => undefined); }, 450);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [workspace, loading, persist]);

  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState === 'hidden' && workspaceRef.current) void persist(workspaceRef.current).catch(() => undefined);
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [persist]);

  const setWorkspace = useCallback((ws: Workspace | null) => {
    workspaceRef.current = ws;
    setWorkspaceState(ws);
    setSaveState(ws ? 'saving' : 'idle');
  }, []);
  const updateWorkspace = useCallback((updater: (workspace: Workspace) => Workspace) => {
    setWorkspaceState(current => current ? { ...updater(current), updatedAt: new Date().toISOString() } : current);
  }, []);
  const updateJourney = useCallback((journey: Journey) => {
    updateWorkspace(ws => ({ ...ws, journeys: ws.journeys.map(j => j.id === journey.id ? { ...journey, updatedAt: new Date().toISOString() } : j) }));
  }, [updateWorkspace]);
  const saveNow = useCallback(async () => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    await persist(workspaceRef.current);
  }, [persist]);
  const resetWorkspace = useCallback(async () => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    await persist(workspaceRef.current);
    await createSafetySnapshot('before-reset');
    await clearWorkspace();
    workspaceRef.current = null;
    setWorkspaceState(null);
    setSaveState('idle');
    setLastSavedAt(undefined);
    setSaveError(undefined);
  }, [persist]);
  const replaceWorkspace = useCallback(async (next: Workspace) => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    await persist(workspaceRef.current);
    await createSafetySnapshot('before-import');
    setWorkspace(next);
  }, [persist, setWorkspace]);
  const reloadFromStorage = useCallback(async () => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    const stored = await loadWorkspace();
    workspaceRef.current = stored;
    setWorkspaceState(stored);
    setExternalChangeAt(undefined);
    if (stored) { setSaveState('saved'); setLastSavedAt(stored.updatedAt); }
  }, []);

  const value = useMemo(() => ({ workspace, loading, saveState, lastSavedAt, saveError, setWorkspace, updateWorkspace, updateJourney, saveNow, resetWorkspace, replaceWorkspace, storagePersisted, requestPersistentStorage, externalChangeAt, reloadFromStorage }), [workspace, loading, saveState, lastSavedAt, saveError, setWorkspace, updateWorkspace, updateJourney, saveNow, resetWorkspace, replaceWorkspace, storagePersisted, requestPersistentStorage, externalChangeAt, reloadFromStorage]);
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
