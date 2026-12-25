/** The user's circuit, wiring and sketch, plus validation of anything loaded from outside. */

import { COMPONENT_CATALOG } from '../data/ComponentCatalog';
import { ROBOTICS_PROJECTS, SANDBOX_PROJECT } from '../data/ProjectsData';
import { BlockKind, CircuitComponent, CodeBlock, ComponentType, JumperWire, RoboticsProject } from '../types/circuit';

export interface Workspace {
  activeProjectId: string;
  challengeMode: boolean;
  /** Kept with the circuit so reloading cannot reset the star penalty for used hints. */
  hintLevel: 0 | 1 | 2 | 3;
  components: CircuitComponent[];
  wires: JumperWire[];
  blocks: CodeBlock[];
  code: string;
}

const LIMITS = { components: 200, wires: 1000, blocks: 1000, code: 200_000, boardRadius: 60 };
const COMPONENT_TYPES = new Set<string>(COMPONENT_CATALOG.map((c) => c.type));
const BLOCK_KINDS = new Set<string>([
  'pinMode', 'digitalWrite', 'analogWrite', 'delay', 'servoAttach', 'servoWrite', 'tone', 'noTone', 'lcdClear',
  'lcdCursor', 'lcdPrint', 'serialBegin', 'serialPrint', 'readUltrasonic', 'readAnalog', 'readDigital', 'ifBlock',
  'forLoop', 'mapVar', 'setVar', 'comment',
] satisfies BlockKind[]);
const ID = /^[\w-]{1,80}$/;
const BOARD_PIN = /^(arduino:[\w.]{1,8}|bb:[\w-]{1,32})$/;
const COMPONENT_PIN = /^comp:([\w-]{1,80}):[\w-]{1,24}$/;

export function findProjectById(projectId?: string): RoboticsProject {
  if (projectId === SANDBOX_PROJECT.id) return SANDBOX_PROJECT;
  return ROBOTICS_PROJECTS.find((p) => p.id === projectId) ?? ROBOTICS_PROJECTS[0];
}

export function workspaceFromProject(project: RoboticsProject): Workspace {
  return {
    activeProjectId: project.id,
    challengeMode: false,
    hintLevel: 0,
    ...structuredClone({
      components: project.components,
      wires: project.wires,
      blocks: project.blocks,
      code: project.code,
    }),
  };
}

export function createComponentState(type: ComponentType): CircuitComponent['state'] {
  switch (type) {
    case 'potentiometer': return { potValue: 512 };
    case 'ultrasonic': return { distanceCm: 35 };
    case 'servo': return { servoAngle: 0 };
    case 'dc-motor': return { motorSpeed: 0 };
    case 'l298n': return { l298nPowered: false, channelASpeed: 0, channelBSpeed: 0 };
    case 'lcd1602': return { lcdPowered: false, lcdLines: ['                ', '                '] };
    case 'oled128x64': return { oledPowered: false, oledCommands: [], oledVersion: 0 };
    case 'dht11': return { temperature: 24, humidity: 55 };
    case 'ldr': return { lightLevel: 512 };
    case 'seven-seg': return { segments: { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 0, dp: 0 } };
    case 'led-rgb': return { rgb: { r: 0, g: 0, b: 0 }, burnt: false };
    default: return { brightness: 0, burnt: false, pressed: false };
  }
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const clampNumber = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

/** Keeps the values a person sets by hand. Everything the simulation computes starts fresh. */
function parseState(type: ComponentType, raw: unknown): CircuitComponent['state'] {
  const state = createComponentState(type);
  if (!isObject(raw)) return state;
  if (type === 'potentiometer') state.potValue = clampNumber(raw.potValue, 0, 1023, 512);
  if (type === 'ultrasonic') state.distanceCm = clampNumber(raw.distanceCm, 2, 400, 35);
  if (type === 'ldr') state.lightLevel = clampNumber(raw.lightLevel, 0, 1023, 512);
  if (type === 'dht11') {
    state.temperature = clampNumber(raw.temperature, 0, 50, 24);
    state.humidity = clampNumber(raw.humidity, 20, 90, 55);
  }
  if (type === 'switch') state.pressed = raw.pressed === true;
  if (type.startsWith('led-')) state.burnt = raw.burnt === true;
  return state;
}

function parseComponent(raw: unknown): CircuitComponent | null {
  if (!isObject(raw) || typeof raw.id !== 'string' || !ID.test(raw.id)) return null;
  if (typeof raw.type !== 'string' || !COMPONENT_TYPES.has(raw.type)) return null;
  const type = raw.type as ComponentType;
  const position = isObject(raw.position) ? raw.position : {};
  const r = LIMITS.boardRadius;
  return {
    id: raw.id,
    type,
    label: typeof raw.label === 'string' ? raw.label.slice(0, 80) : type,
    position: {
      x: clampNumber(position.x, -r, r, 0),
      y: clampNumber(position.y, -r, r, 0),
      z: clampNumber(position.z, -r, r, 0),
    },
    rotationY: clampNumber(raw.rotationY, -100, 100, 0),
    state: parseState(type, raw.state),
  };
}

function parseBlocks(raw: unknown, budget = { left: LIMITS.blocks }, depth = 0): CodeBlock[] {
  if (!Array.isArray(raw) || depth > 8) return [];
  const blocks: CodeBlock[] = [];
  for (const item of raw) {
    if (!isObject(item) || typeof item.id !== 'string' || typeof item.kind !== 'string') continue;
    if (!BLOCK_KINDS.has(item.kind) || budget.left-- <= 0) continue;
    const params: CodeBlock['params'] = {};
    if (isObject(item.params)) {
      for (const [k, v] of Object.entries(item.params)) {
        if (typeof v === 'string' || typeof v === 'number') params[k] = v;
      }
    }
    const block: CodeBlock = {
      id: item.id,
      section: item.section === 'setup' ? 'setup' : 'loop',
      kind: item.kind as BlockKind,
      params,
    };
    for (const key of ['thenBlocks', 'elseBlocks', 'bodyBlocks'] as const) {
      if (Array.isArray(item[key])) block[key] = parseBlocks(item[key], budget, depth + 1);
    }
    blocks.push(block);
  }
  return blocks;
}

/** Reads saved or imported data. Returns null when it is not a circuit; drops parts that make no sense. */
export function parseWorkspace(raw: unknown): Workspace | null {
  if (!isObject(raw) || !Array.isArray(raw.components) || !Array.isArray(raw.wires)) return null;
  const project = findProjectById(typeof raw.activeProjectId === 'string' ? raw.activeProjectId : SANDBOX_PROJECT.id);

  const components = new Map<string, CircuitComponent>();
  for (const item of raw.components.slice(0, LIMITS.components)) {
    const component = parseComponent(item);
    if (component && !components.has(component.id)) components.set(component.id, component);
  }

  const pinExists = (pin: unknown): pin is string => {
    if (typeof pin !== 'string') return false;
    const owner = COMPONENT_PIN.exec(pin)?.[1];
    return owner ? components.has(owner) : BOARD_PIN.test(pin);
  };
  const wires = new Map<string, JumperWire>();
  for (const w of raw.wires.slice(0, LIMITS.wires)) {
    if (!isObject(w) || typeof w.id !== 'string' || !pinExists(w.from) || !pinExists(w.to)) continue;
    const color = typeof w.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(w.color) ? w.color : '#06b6d4';
    wires.set(w.id, { id: w.id, from: w.from, to: w.to, color });
  }

  return {
    activeProjectId: project.id,
    challengeMode: raw.challengeMode === true && !project.isSandbox,
    hintLevel: Math.round(clampNumber(raw.hintLevel, 0, 3, 0)) as Workspace['hintLevel'],
    components: [...components.values()],
    wires: [...wires.values()],
    blocks: Array.isArray(raw.blocks) ? parseBlocks(raw.blocks) : structuredClone(project.blocks),
    code: typeof raw.code === 'string' ? raw.code.slice(0, LIMITS.code) : project.code,
  };
}

/** A copy without the live readings that only matter while the simulation runs. */
export const toSaved = (w: Workspace): Workspace => ({
  ...w,
  components: w.components.map((c) => ({ ...c, state: parseState(c.type, c.state) })),
});
