import { openDB } from 'idb';
import type { Workspace } from '../types/domain';
import { CURRENT_MODEL_REVISION, normalizeWorkspace, workspaceModelRevision } from './migrate';
import { recoveryKeysToDelete, shouldCreateAutosaveSnapshot, type RecoveryReason } from './recoveryPolicy';

const DB_NAME = 'famme-journey-studio';
const WORKSPACE_STORE = 'workspace';
const RECOVERY_STORE = 'recovery';
const MIGRATION_STORE = 'migration-backup';
const KEY = 'active';

export interface RecoverySnapshot {
  key: string;
  createdAt: string;
  reason?: RecoveryReason;
  workspace: Workspace;
}

const dbPromise = openDB(DB_NAME, 3, {
  upgrade(db) {
    if (!db.objectStoreNames.contains(WORKSPACE_STORE)) db.createObjectStore(WORKSPACE_STORE);
    if (!db.objectStoreNames.contains(RECOVERY_STORE)) db.createObjectStore(RECOVERY_STORE);
    if (!db.objectStoreNames.contains(MIGRATION_STORE)) db.createObjectStore(MIGRATION_STORE);
  }
});

export async function loadWorkspace(): Promise<Workspace | null> {
  const db = await dbPromise;
  const raw = (await db.get(WORKSPACE_STORE, KEY)) as Workspace | undefined;
  if (!raw) return null;
  // Keep an untouched copy before any migration, including the RC13.1 card-set migration.
  if (raw.schema !== 'famme-journey-studio-workspace-v2' || raw.version !== '2.0' || workspaceModelRevision(raw) < CURRENT_MODEL_REVISION) {
    const backupKey = `${Date.now()}-${raw.id || 'workspace'}`;
    await db.put(MIGRATION_STORE, { createdAt: new Date().toISOString(), workspace: structuredClone(raw) }, backupKey);
    // Also visible (and downloadable as the original file) under Settings › Recovery.
    if (workspaceModelRevision(raw) < CURRENT_MODEL_REVISION) await addRecoverySnapshot(raw, 'before-migration');
  }
  return normalizeWorkspace(raw);
}

async function addRecoverySnapshot(workspace: Workspace, reason: RecoveryReason): Promise<void> {
  const db = await dbPromise;
  const key = `${Date.now()}-${workspace.id}`;
  await db.put(RECOVERY_STORE, { key, createdAt: new Date().toISOString(), reason, workspace: structuredClone(workspace) } satisfies RecoverySnapshot, key);
  const keys = (await db.getAllKeys(RECOVERY_STORE)).map(String);
  await Promise.all(recoveryKeysToDelete(keys).map(oldKey => db.delete(RECOVERY_STORE, oldKey)));
}

async function latestRecoveryCreatedAt(): Promise<string | undefined> {
  const snapshots = await listRecoverySnapshots();
  return snapshots[0]?.createdAt;
}

// Saves are chained so an autosave and a visibility/save-now flush can never interleave
// their read-previous / write-current steps.
let saveQueue: Promise<void> = Promise.resolve();

export function saveWorkspace(workspace: Workspace): Promise<void> {
  const run = async () => {
    const db = await dbPromise;
    const previous = (await db.get(WORKSPACE_STORE, KEY)) as Workspace | undefined;
    if (previous && previous.updatedAt !== workspace.updatedAt && shouldCreateAutosaveSnapshot(await latestRecoveryCreatedAt(), Date.now())) {
      await addRecoverySnapshot(previous, 'autosave');
    }
    await db.put(WORKSPACE_STORE, workspace, KEY);
  };
  const next = saveQueue.then(run, run);
  saveQueue = next.catch(() => undefined);
  return next;
}

/** Always stores the currently saved workspace as a recovery point, e.g. before an import replaces it. */
export async function createSafetySnapshot(reason: Exclude<RecoveryReason, 'autosave'>): Promise<void> {
  await saveQueue;
  const db = await dbPromise;
  const current = (await db.get(WORKSPACE_STORE, KEY)) as Workspace | undefined;
  if (current) await addRecoverySnapshot(current, reason);
}

export async function listRecoverySnapshots(): Promise<RecoverySnapshot[]> {
  const db = await dbPromise;
  const rows = await db.getAll(RECOVERY_STORE) as RecoverySnapshot[];
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function restoreRecoverySnapshot(key: string): Promise<Workspace | null> {
  const db = await dbPromise;
  const row = await db.get(RECOVERY_STORE, key) as RecoverySnapshot | undefined;
  if (!row?.workspace) return null;
  await createSafetySnapshot('before-restore');
  const normalized = normalizeWorkspace(row.workspace);
  await db.put(WORKSPACE_STORE, normalized, KEY);
  return normalized;
}

export async function restoreLatestRecovery(): Promise<Workspace | null> {
  // Skip snapshots taken just before a previous restore: in crash recovery those hold the state that crashed.
  const snapshots = (await listRecoverySnapshots()).filter(snapshot => snapshot.reason !== 'before-restore');
  return snapshots[0] ? restoreRecoverySnapshot(snapshots[0].key) : null;
}

export async function clearRecoverySnapshots(): Promise<void> {
  await (await dbPromise).clear(RECOVERY_STORE);
}

export async function clearWorkspace(): Promise<void> {
  await (await dbPromise).delete(WORKSPACE_STORE, KEY);
}
