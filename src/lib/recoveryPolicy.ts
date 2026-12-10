/**
 * Recovery snapshot policy.
 *
 * Before RC12.16 a snapshot was written on every autosave (about every 450 ms
 * while editing) and only five were kept, so the oldest restorable state was
 * typically a few seconds old. Snapshots are now spaced in time so the list
 * covers a useful working period, while explicit safety snapshots (before an
 * import replaces the workspace or before restoring) are always written.
 */
export const RECOVERY_LIMIT = 12;
export const RECOVERY_MIN_INTERVAL_MS = 5 * 60 * 1000;

export type RecoveryReason = 'autosave' | 'before-import' | 'before-restore' | 'before-reset' | 'before-migration';

export function shouldCreateAutosaveSnapshot(latestCreatedAt: string | undefined, now: number, minIntervalMs = RECOVERY_MIN_INTERVAL_MS): boolean {
  if (!latestCreatedAt) return true;
  const latest = Date.parse(latestCreatedAt);
  if (!Number.isFinite(latest)) return true;
  return now - latest >= minIntervalMs;
}

/** Keys are `${timestamp}-${workspaceId}`; returns the keys that exceed the limit, oldest first removed. */
export function recoveryKeysToDelete(keys: string[], limit = RECOVERY_LIMIT): string[] {
  const timestamp = (key: string) => Number.parseInt(key.split('-')[0] ?? '', 10) || 0;
  const newestFirst = [...keys].sort((a, b) => timestamp(b) - timestamp(a) || b.localeCompare(a));
  return newestFirst.slice(limit);
}
