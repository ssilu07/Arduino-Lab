import { beforeEach, describe, expect, it } from 'vitest';
import { ROBOTICS_PROJECTS, SANDBOX_PROJECT } from '../src/data/ProjectsData';
import { WorkspaceHistory } from '../src/workspace/history';
import {
  deleteCircuit, exportCircuit, importCircuit, listCircuits, MAX_CIRCUITS, migrateLegacySave, saveCircuit,
} from '../src/workspace/library';
import { KEYS, readJson, writeJson } from '../src/workspace/storage';
import { parseWorkspace, toSaved, workspaceFromProject } from '../src/workspace/workspace';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  } as Storage;
});

const base = () => workspaceFromProject(ROBOTICS_PROJECTS[0]);

describe('parseWorkspace', () => {
  it.each([SANDBOX_PROJECT, ...ROBOTICS_PROJECTS])('keeps every part and wire of $id', (p) => {
    const w = workspaceFromProject(p);
    const parsed = parseWorkspace(JSON.parse(JSON.stringify(w)))!;
    expect(parsed.components.map((c) => c.id)).toEqual(w.components.map((c) => c.id));
    expect(parsed.wires).toEqual(w.wires);
    expect(parsed.blocks).toEqual(w.blocks);
    expect(parsed.code).toBe(w.code);
  });
  it('rejects things that are not circuits', () => {
    for (const bad of [null, 5, 'x', [], {}, { components: {}, wires: [] }]) expect(parseWorkspace(bad)).toBeNull();
  });
  it('drops broken parts instead of crashing', () => {
    const w = parseWorkspace({
      components: [
        null, { id: 'a', type: 'laser' }, { id: 'a:b', type: 'servo' },
        { id: 'p', type: 'potentiometer', position: { x: 'NaN', z: 1e9 }, state: { potValue: 9e9 } },
        { id: 'p', type: 'servo' },
      ],
      wires: [
        { id: '1', from: 'comp:p:wiper', to: 'arduino:A0', color: 'url(x)' },
        { id: '2', from: 'comp:gone:p1', to: 'arduino:A0', color: '#fff' }, { id: '3', from: 4 },
      ],
      blocks: [{ id: 'x', kind: 'evil' }, { id: 'y', kind: 'delay', params: { ms: 5, z: {} } }],
      code: 5,
    })!;
    expect(w.components).toHaveLength(1);
    expect(w.components[0]).toMatchObject({ position: { x: 0, y: 0, z: 60 }, state: { potValue: 1023 } });
    expect(w.wires).toEqual([{ id: '1', from: 'comp:p:wiper', to: 'arduino:A0', color: '#06b6d4' }]);
    expect(w.blocks).toEqual([{ id: 'y', section: 'loop', kind: 'delay', params: { ms: 5 } }]);
  });
});

describe('library', () => {
  it('saves many circuits, replaces the same name and deletes', () => {
    expect(saveCircuit('One', base(), 1)).toBe('saved');
    expect(saveCircuit('Two', base(), 2)).toBe('saved');
    expect(saveCircuit(' one ', { ...base(), code: 'new' }, 3)).toBe('saved');
    expect(listCircuits().map((c) => c.name)).toEqual(['one', 'Two']);
    expect(listCircuits()[0].workspace.code).toBe('new');
    deleteCircuit(listCircuits()[0].id);
    expect(listCircuits().map((c) => c.name)).toEqual(['Two']);
  });
  it('reports a full library and a refused write', () => {
    for (let i = 0; i < MAX_CIRCUITS; i++) saveCircuit(`c${i}`, base());
    expect(saveCircuit('extra', base())).toBe('full');
    localStorage.setItem = () => { throw new Error('quota'); };
    expect(saveCircuit('c1', base())).toBe('storage-error');
  });
  it('keeps the old single save, once', () => {
    writeJson(KEYS.workspace, { ...base(), code: 'old' });
    migrateLegacySave();
    writeJson(KEYS.workspace, { ...base(), code: 'newer' });
    migrateLegacySave();
    expect(listCircuits().map((c) => c.workspace.code)).toEqual(['old']);
    store.clear();
    migrateLegacySave();
    expect(readJson(KEYS.library)).toEqual([]);
  });
  it('exports and imports a circuit, never as a challenge', () => {
    const w = { ...base(), challengeMode: true, hintLevel: 2 as const };
    const back = importCircuit(exportCircuit('Signal', w))!;
    expect(back).toEqual({ name: 'Signal', workspace: { ...parseWorkspace(toSaved(w)), challengeMode: false, hintLevel: 0 } });
    for (const bad of ['', 'null', '{}', '{"components":[],"wires":[]}', '{"type":"arduinolab3d-circuit"}']) {
      expect(importCircuit(bad)).toBeNull();
    }
  });
});

describe('undo and redo', () => {
  it('restores deleted wires and parts, then redoes', () => {
    const a = base();
    const h = new WorkspaceHistory(a);
    const b = { ...a, wires: a.wires.slice(1) };
    expect(h.record(b)).toBe(true);
    expect(h.undo()!.wires).toEqual(a.wires);
    expect(h.canUndo).toBe(false);
    expect(h.redo()!.wires).toEqual(b.wires);
    expect(h.redo()).toBeNull();
  });
  it('ignores live readings and keeps them when undoing', () => {
    const a = base();
    const h = new WorkspaceHistory(a);
    const burnt = { ...a, components: a.components.map((c) => ({ ...c, state: { ...c.state, burnt: true } })) };
    expect(h.record(burnt)).toBe(false);
    h.record({ ...burnt, components: burnt.components.slice(1) });
    const back = h.undo()!;
    expect(back.components).toHaveLength(a.components.length);
    expect(back.components.every((c) => c.state.burnt)).toBe(true);
  });
  it('joins fast typing into one step and separates it from board edits', () => {
    const a = base();
    const h = new WorkspaceHistory(a);
    h.record({ ...a, code: 'x' }, 0);
    h.record({ ...a, code: 'xy' }, 500);
    h.record({ ...a, code: 'xy', wires: [] }, 600);
    h.record({ ...a, code: 'xyz', wires: [] }, 700);
    expect(h.undo()).toMatchObject({ code: 'xy', wires: [] });
    expect(h.undo()).toMatchObject({ code: 'xy', wires: a.wires });
    expect(h.undo()).toMatchObject({ code: a.code });
  });
  it('a new edit clears redo, and undo never lowers used hints', () => {
    const a = base();
    const h = new WorkspaceHistory(a);
    h.record({ ...a, wires: [], hintLevel: 3 });
    expect(h.undo()!.hintLevel).toBe(3);
    h.record({ ...a, code: 'z' });
    expect(h.canRedo).toBe(false);
  });
});
