/** Named circuits saved on this device, and the file format used to share them. */

import { KEYS, readJson, writeJson } from './storage';
import { parseWorkspace, toSaved, Workspace } from './workspace';

export interface SavedCircuit {
  id: string;
  name: string;
  updatedAt: number;
  workspace: Workspace;
}

const FILE_TYPE = 'arduinolab3d-circuit';
export const MAX_CIRCUITS = 50;
export const MAX_IMPORT_BYTES = 1_000_000;

const cleanName = (name: string): string => name.trim().replace(/\s+/g, ' ').slice(0, 60) || 'My circuit';

export function listCircuits(): SavedCircuit[] {
  const raw = readJson(KEYS.library);
  if (!Array.isArray(raw)) return [];
  const circuits: SavedCircuit[] = [];
  for (const item of raw as Partial<SavedCircuit>[]) {
    const workspace = parseWorkspace(item?.workspace);
    if (!workspace || typeof item.id !== 'string') continue;
    circuits.push({
      id: item.id,
      name: cleanName(String(item.name ?? '')),
      updatedAt: Number(item.updatedAt) || 0,
      workspace,
    });
  }
  return circuits.sort((a, b) => b.updatedAt - a.updatedAt);
}

export type SaveResult = 'saved' | 'full' | 'storage-error';

/** Saves under a name. The same name replaces the older copy. */
export function saveCircuit(name: string, workspace: Workspace, now = Date.now()): SaveResult {
  const circuits = listCircuits();
  const clean = cleanName(name);
  const existing = circuits.find((c) => c.name.toLowerCase() === clean.toLowerCase());
  if (!existing && circuits.length >= MAX_CIRCUITS) return 'full';
  const entry: SavedCircuit = {
    id: existing?.id ?? `c_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: clean,
    updatedAt: now,
    workspace: toSaved(workspace),
  };
  const next = [entry, ...circuits.filter((c) => c !== existing)];
  return writeJson(KEYS.library, next) ? 'saved' : 'storage-error';
}

export const deleteCircuit = (id: string): boolean =>
  writeJson(KEYS.library, listCircuits().filter((c) => c.id !== id));

/** Before auto-save existed there was one manual save. Keep it, because auto-save now reuses that slot. */
export function migrateLegacySave(): void {
  if (readJson(KEYS.library) !== null) return;
  const legacy = parseWorkspace(readJson(KEYS.workspace));
  if (legacy) saveCircuit('Saved circuit', legacy);
  else writeJson(KEYS.library, []);
}

export const exportCircuit = (name: string, workspace: Workspace): string =>
  JSON.stringify({ type: FILE_TYPE, version: 1, name: cleanName(name), workspace: toSaved(workspace) }, null, 1);

export function importCircuit(text: string): { name: string; workspace: Workspace } | null {
  if (text.length > MAX_IMPORT_BYTES) return null;
  try {
    const raw = JSON.parse(text) as { type?: unknown; name?: unknown; workspace?: unknown } | null;
    if (raw?.type !== FILE_TYPE) return null;
    const workspace = parseWorkspace(raw.workspace);
    if (!workspace) return null;
    return {
      name: cleanName(typeof raw.name === 'string' ? raw.name : ''),
      workspace: { ...workspace, challengeMode: false, hintLevel: 0 },
    };
  } catch {
    return null;
  }
}
