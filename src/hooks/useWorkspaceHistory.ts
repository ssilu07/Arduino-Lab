import { useCallback, useEffect, useRef, useState } from 'react';
import { WorkspaceHistory } from '../workspace/history';
import { KEYS, writeJson } from '../workspace/storage';
import { toSaved, Workspace } from '../workspace/workspace';

const AUTO_SAVE_DELAY_MS = 800;

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)
  );
}

/** Records edits for undo/redo and keeps the current workspace saved on the device. */
export function useWorkspaceHistory(workspace: Workspace, restore: (w: Workspace) => void) {
  const latest = useRef(workspace);
  latest.current = workspace;
  const [history] = useState(() => new WorkspaceHistory(workspace));
  const [available, setAvailable] = useState({ canUndo: false, canRedo: false });
  const timer = useRef<number | null>(null);

  const saveNow = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    return writeJson(KEYS.workspace, toSaved(latest.current));
  }, []);

  const refresh = useCallback(() => {
    setAvailable((prev) =>
      prev.canUndo === history.canUndo && prev.canRedo === history.canRedo
        ? prev
        : { canUndo: history.canUndo, canRedo: history.canRedo }
    );
  }, [history]);

  const { activeProjectId, challengeMode, hintLevel, components, wires, blocks, code } = workspace;
  useEffect(() => {
    if (history.record(latest.current)) refresh();
    // Do not restart a running timer: constant changes must not postpone saving forever.
    if (timer.current === null) timer.current = window.setTimeout(saveNow, AUTO_SAVE_DELAY_MS);
  }, [history, refresh, saveNow, activeProjectId, challengeMode, hintLevel, components, wires, blocks, code]);

  // Android can kill a background app without warning, so save the moment it is hidden.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) saveNow();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', saveNow);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', saveNow);
    };
  }, [saveNow]);

  const step = useCallback(
    (direction: 'undo' | 'redo') => {
      const target = history[direction]();
      if (!target) return;
      restore(target);
      refresh();
    },
    [history, refresh, restore]
  );
  const undo = useCallback(() => step('undo'), [step]);
  const redo = useCallback(() => step('redo'), [step]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || isTyping(e.target)) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      e.preventDefault();
      if (key === 'y' || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  return { ...available, undo, redo };
}
