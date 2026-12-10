import { describe, expect, it } from 'vitest';
import { recoveryKeysToDelete, shouldCreateAutosaveSnapshot, RECOVERY_MIN_INTERVAL_MS } from './recoveryPolicy';
import { confirmDiscardUnsaved, pendingUnsavedMessage, registerUnsavedGuard } from './unsavedGuard';

describe('recovery snapshot policy', () => {
  const now = Date.parse('2026-12-10T12:00:00.000Z');

  it('creates the first snapshot immediately', () => {
    expect(shouldCreateAutosaveSnapshot(undefined, now)).toBe(true);
  });

  it('does not snapshot every autosave', () => {
    expect(shouldCreateAutosaveSnapshot(new Date(now - 1000).toISOString(), now)).toBe(false);
    expect(shouldCreateAutosaveSnapshot(new Date(now - RECOVERY_MIN_INTERVAL_MS + 1).toISOString(), now)).toBe(false);
  });

  it('snapshots again when the interval has passed', () => {
    expect(shouldCreateAutosaveSnapshot(new Date(now - RECOVERY_MIN_INTERVAL_MS).toISOString(), now)).toBe(true);
  });

  it('treats an unreadable timestamp as missing', () => {
    expect(shouldCreateAutosaveSnapshot('not a date', now)).toBe(true);
  });

  it('removes the oldest keys beyond the limit, by numeric timestamp', () => {
    const keys = ['900-ws', '1000-ws', '1100-ws', '99-ws'];
    expect(recoveryKeysToDelete(keys, 2).sort()).toEqual(['900-ws', '99-ws'].sort());
    expect(recoveryKeysToDelete(keys, 10)).toEqual([]);
  });
});

describe('unsaved editor guard', () => {
  it('reports nothing when no editor is dirty', () => {
    const release = registerUnsavedGuard(() => null);
    expect(pendingUnsavedMessage()).toBeNull();
    expect(confirmDiscardUnsaved(() => false)).toBe(true);
    release();
  });

  it('asks before discarding a dirty draft and respects the answer', () => {
    const release = registerUnsavedGuard(() => 'Unsaved journey');
    const asked: string[] = [];
    expect(confirmDiscardUnsaved(message => { asked.push(message); return false; })).toBe(false);
    expect(confirmDiscardUnsaved(() => true)).toBe(true);
    expect(asked).toEqual(['Unsaved journey']);
    release();
    expect(pendingUnsavedMessage()).toBeNull();
  });
});
