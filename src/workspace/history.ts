/** Undo/redo over whole-workspace snapshots. */

import { Workspace } from './workspace';

const MAX_STEPS = 60;
const TYPING_PAUSE_MS = 1200;

/** Identifies an edit. Live values such as knob positions are left out, so they never fill the history. */
function signature(w: Workspace): { board: string; sketch: string } {
  return {
    board: JSON.stringify([
      w.activeProjectId,
      w.challengeMode,
      w.components.map((c) => [c.id, c.type, c.position.x, c.position.y, c.position.z, c.rotationY ?? 0]),
      w.wires.map((x) => [x.id, x.from, x.to, x.color]),
    ]),
    sketch: JSON.stringify([w.code, w.blocks]),
  };
}

export class WorkspaceHistory {
  private past: Workspace[] = [];
  private future: Workspace[] = [];
  private sig: { board: string; sketch: string };
  private lastTypedAt = -Infinity;

  constructor(private present: Workspace) {
    this.sig = signature(present);
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  /** Call with the latest workspace after every change. Returns true when it was a real edit. */
  record(next: Workspace, now = Date.now()): boolean {
    const sig = signature(next);
    const boardChanged = sig.board !== this.sig.board;
    const sketchChanged = sig.sketch !== this.sig.sketch;
    if (boardChanged || sketchChanged) {
      const stillTyping = !boardChanged && now - this.lastTypedAt < TYPING_PAUSE_MS;
      if (!stillTyping) {
        this.past.push(this.present);
        if (this.past.length > MAX_STEPS) this.past.shift();
      }
      this.lastTypedAt = boardChanged ? -Infinity : now;
      this.future = [];
      this.sig = sig;
    }
    this.present = next;
    return boardChanged || sketchChanged;
  }

  undo(): Workspace | null {
    return this.step(this.past, this.future);
  }

  redo(): Workspace | null {
    return this.step(this.future, this.past);
  }

  private step(from: Workspace[], to: Workspace[]): Workspace | null {
    const target = from.pop();
    if (!target) return null;
    to.push(this.present);
    // Parts that are still on the board keep their current readings (knob position, burnt LED, ...).
    const live = new Map(this.present.components.map((c) => [c.id, c.state]));
    this.present = {
      ...target,
      hintLevel:
        target.activeProjectId === this.present.activeProjectId
          ? (Math.max(target.hintLevel, this.present.hintLevel) as Workspace['hintLevel'])
          : target.hintLevel,
      components: target.components.map((c) => ({ ...c, state: live.get(c.id) ?? c.state })),
    };
    this.sig = signature(this.present);
    this.lastTypedAt = -Infinity;
    return this.present;
  }
}
