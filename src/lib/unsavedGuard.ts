import { useEffect, useRef } from 'react';

/**
 * Central registry for editors that hold unsaved drafts outside the workspace.
 *
 * The journey and template editors keep their edits in a local draft until the
 * user presses Save. Anything that would unmount an editor (command palette
 * navigation, opening another journey, importing a workspace, applying an app
 * update, closing or reloading the tab) must ask first.
 */
export type UnsavedGuard = () => string | null;

const guards = new Set<UnsavedGuard>();
let beforeUnloadInstalled = false;

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (!pendingUnsavedMessage()) return;
  event.preventDefault();
  // Required by some browsers to show the native "leave site?" dialog.
  event.returnValue = '';
}

function ensureBeforeUnload() {
  if (beforeUnloadInstalled || typeof window === 'undefined') return;
  window.addEventListener('beforeunload', onBeforeUnload);
  beforeUnloadInstalled = true;
}

export function registerUnsavedGuard(guard: UnsavedGuard): () => void {
  guards.add(guard);
  ensureBeforeUnload();
  return () => { guards.delete(guard); };
}

export function pendingUnsavedMessage(): string | null {
  for (const guard of guards) {
    const message = guard();
    if (message) return message;
  }
  return null;
}

/** Returns true when it is safe to continue, asking the user if a draft is unsaved. */
export function confirmDiscardUnsaved(confirmFn: (message: string) => boolean = message => window.confirm(message)): boolean {
  const message = pendingUnsavedMessage();
  return !message || confirmFn(message);
}

/** Registers a guard for as long as the calling component is mounted. */
export function useUnsavedGuard(dirty: boolean, message: string) {
  const state = useRef({ dirty, message });
  state.current = { dirty, message };
  useEffect(() => registerUnsavedGuard(() => state.current.dirty ? state.current.message : null), []);
}
