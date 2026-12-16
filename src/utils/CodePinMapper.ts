/**
 * CodePinMapper.ts
 * Lightweight pure utility for bidirectional Code <-> 3D Hardware Sync Highlight:
 * - Parses Arduino C++ lines & Visual Blocks to extract referenced Arduino pins
 * - Traces electrical signal nets (through breadboard strips & series resistors)
 *   to map between ArduinoPinId[] and 3D CircuitComponent IDs
 */

import { ArduinoPinId, CircuitComponent, CodeBlock, JumperWire, PinRef } from '../types/circuit';
import { getBreadboardStripId } from '../engine/CircuitGraph';

const GPIO_PIN_SET = new Set<ArduinoPinId>([
  'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7',
  'D8', 'D9', 'D10', 'D11', 'D12', 'D13',
  'A0', 'A1', 'A2', 'A3', 'A4', 'A5',
]);

const POWER_PINS: PinRef[] = [
  'arduino:5V',
  'arduino:3.3V',
  'arduino:VIN',
  'arduino:GND1',
  'arduino:GND2',
];

class SimpleDsu {
  private parent = new Map<string, string>();

  public find(x: string): string {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      return x;
    }
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent.get(curr)!;
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  public union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

export function normalizeArduinoPinToken(
  raw: string | number | undefined | null,
  aliases?: Map<string, ArduinoPinId>
): ArduinoPinId | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  if (aliases?.has(trimmed)) {
    return aliases.get(trimmed)!;
  }

  const upper = trimmed.toUpperCase();
  if (upper === 'LED_BUILTIN') return 'D13';

  if (/^A[0-5]$/.test(upper)) {
    return upper as ArduinoPinId;
  }
  if (/^D(1[0-3]|[0-9])$/.test(upper)) {
    return upper as ArduinoPinId;
  }
  if (/^(1[0-3]|[0-9])$/.test(trimmed)) {
    return `D${trimmed}` as ArduinoPinId;
  }
  return null;
}

function buildCodeSymbolMaps(fullCode: string): {
  pinAliases: Map<string, ArduinoPinId>;
  servoPins: Map<string, ArduinoPinId>;
} {
  const pinAliases = new Map<string, ArduinoPinId>();
  const servoPins = new Map<string, ArduinoPinId>();

  const lines = fullCode.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.split('//')[0];
    if (!line.trim()) continue;

    // #define LED_PIN 11
    const defMatch = line.match(/^\s*#define\s+([A-Za-z_][A-Za-z0-9_]*)\s+([A-Za-z0-9_]+)/);
    if (defMatch) {
      const pin = normalizeArduinoPinToken(defMatch[2], pinAliases);
      if (pin) pinAliases.set(defMatch[1], pin);
      continue;
    }

    // const int LED_PIN = 11;  or  int potPin = A0;
    const varMatch = line.match(
      /\b(?:const\s+)?(?:int|byte|uint8_t|short|long)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Za-z0-9_]+)\s*;/
    );
    if (varMatch) {
      const pin = normalizeArduinoPinToken(varMatch[2], pinAliases);
      if (pin) pinAliases.set(varMatch[1], pin);
    }
  }

  // Resolve servo.attach(pin) so servo.write(...) also highlights the attached pin
  for (const rawLine of lines) {
    const line = rawLine.split('//')[0];
    const attachRe = /\b([A-Za-z_][A-Za-z0-9_]*)\s*\.\s*attach\s*\(\s*([A-Za-z0-9_]+)\s*\)/g;
    let m: RegExpExecArray | null;
    while ((m = attachRe.exec(line)) !== null) {
      const pin = normalizeArduinoPinToken(m[2], pinAliases);
      if (pin) servoPins.set(m[1], pin);
    }
  }

  return { pinAliases, servoPins };
}

/**
 * Extracts all Arduino pins referenced by a single line of C++ code, resolving
 * simple `#define` / `const int` / `int` pin aliases and `servo.attach(pin)` bindings.
 */
export function extractPinsFromCodeLine(line: string, fullCode: string): ArduinoPinId[] {
  const codePart = line.split('//')[0];
  if (!codePart.trim()) return [];

  const { pinAliases, servoPins } = buildCodeSymbolMaps(fullCode);
  const found = new Set<ArduinoPinId>();

  const addToken = (tok: string | undefined) => {
    const pin = normalizeArduinoPinToken(tok, pinAliases);
    if (pin && GPIO_PIN_SET.has(pin)) {
      found.add(pin);
    }
  };

  // 1. Single-pin Arduino functions: pinMode, digitalWrite, digitalRead, analogWrite, analogRead, tone, noTone, dhtRead*
  const singlePinRe =
    /\b(?:pinMode|digitalWrite|digitalRead|analogWrite|analogRead|tone|noTone|dhtReadTemperature|dhtReadHumidity)\s*\(\s*([A-Za-z0-9_]+)/g;
  let m: RegExpExecArray | null;
  while ((m = singlePinRe.exec(codePart)) !== null) {
    addToken(m[1]);
  }

  // 2. readUltrasonic(trig, echo)
  const usRe = /\breadUltrasonic\s*\(\s*([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_]+)\s*\)/g;
  while ((m = usRe.exec(codePart)) !== null) {
    addToken(m[1]);
    addToken(m[2]);
  }

  // 3. servo.attach(pin)
  const attachRe = /\b[A-Za-z_][A-Za-z0-9_]*\s*\.\s*attach\s*\(\s*([A-Za-z0-9_]+)\s*\)/g;
  while ((m = attachRe.exec(codePart)) !== null) {
    addToken(m[1]);
  }

  // 4. servo.write(angle) -> resolves via servoPins map
  const writeRe = /\b([A-Za-z_][A-Za-z0-9_]*)\s*\.\s*write\s*\(/g;
  while ((m = writeRe.exec(codePart)) !== null) {
    const pin = servoPins.get(m[1]);
    if (pin && GPIO_PIN_SET.has(pin)) {
      found.add(pin);
    }
  }

  // 5. Pin constant/alias declarations themselves (e.g. const int LED_PIN = 11; or #define TRIG 7)
  const defMatch = codePart.match(/^\s*#define\s+([A-Za-z_][A-Za-z0-9_]*)\s+([A-Za-z0-9_]+)/);
  if (defMatch) {
    addToken(defMatch[2]);
  }
  const declMatch = codePart.match(
    /\b(?:const\s+)?(?:int|byte|uint8_t|short|long)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Za-z0-9_]+)\s*;/
  );
  if (declMatch && /pin|led|btn|button|trig|echo|servo|buzz|pot|ldr|motor|ena|enb|in[1-4]/i.test(declMatch[1])) {
    addToken(declMatch[2]);
  }

  return Array.from(found);
}

/**
 * Extracts referenced Arduino pins from a Visual Block card.
 */
export function extractPinsFromBlock(block: CodeBlock, allBlocks?: CodeBlock[]): ArduinoPinId[] {
  const found = new Set<ArduinoPinId>();
  const add = (val: string | number | undefined) => {
    const p = normalizeArduinoPinToken(val);
    if (p && GPIO_PIN_SET.has(p)) found.add(p);
  };

  if (block.params.pin !== undefined) add(block.params.pin);
  if (block.params.trig !== undefined) add(block.params.trig);
  if (block.params.echo !== undefined) add(block.params.echo);

  // If user taps servoWrite, look up servoAttach block pin
  if (block.kind === 'servoWrite' && allBlocks) {
    const attach = allBlocks.find((b) => b.kind === 'servoAttach');
    if (attach?.params.pin !== undefined) add(attach.params.pin);
  }

  return Array.from(found);
}

/**
 * Builds a signal-tracing Disjoint Set uniting jumper wires, breadboard strips,
 * and series resistors (only bridging a resistor when neither end is on a power/GND rail).
 */
function buildSignalNetDsu(wires: JumperWire[], components?: CircuitComponent[]): SimpleDsu {
  const baseDsu = new SimpleDsu();
  baseDsu.union('arduino:GND1', 'arduino:GND2');

  const compPinPairs = new Map<string, { hasP1: boolean; hasP2: boolean }>();

  for (const w of wires) {
    const stripA = getBreadboardStripId(w.from);
    const stripB = getBreadboardStripId(w.to);
    if (stripA) baseDsu.union(w.from, stripA);
    if (stripB) baseDsu.union(w.to, stripB);
    baseDsu.union(w.from, w.to);

    for (const ref of [w.from, w.to]) {
      if (ref.startsWith('comp:')) {
        const parts = ref.split(':');
        if (parts.length >= 3) {
          const cid = parts[1];
          const pname = parts[2];
          if (pname === 'p1' || pname === 'p2') {
            const entry = compPinPairs.get(cid) ?? { hasP1: false, hasP2: false };
            if (pname === 'p1') entry.hasP1 = true;
            if (pname === 'p2') entry.hasP2 = true;
            compPinPairs.set(cid, entry);
          }
        }
      }
    }
  }

  const powerRoots = new Set(POWER_PINS.map((p) => baseDsu.find(p)));
  const resistorIdSet = components
    ? new Set(components.filter((c) => c.type.startsWith('resistor-')).map((c) => c.id))
    : null;

  for (const [cid, pair] of compPinPairs.entries()) {
    if (!pair.hasP1 || !pair.hasP2) continue;
    const isResistor = resistorIdSet
      ? resistorIdSet.has(cid)
      : /^(?:res|r\d)/i.test(cid);
    if (!isResistor) continue;

    const p1 = `comp:${cid}:p1`;
    const p2 = `comp:${cid}:p2`;
    // Do not bridge pull-up/pull-down resistors into shared GND/5V rails
    if (!powerRoots.has(baseDsu.find(p1)) && !powerRoots.has(baseDsu.find(p2))) {
      baseDsu.union(p1, p2);
    }
  }

  return baseDsu;
}

/**
 * Returns all Arduino GPIO pins electrically connected to `comp:<componentId>:*`.
 */
export function getComponentArduinoPins(
  componentId: string,
  wires: JumperWire[],
  components?: CircuitComponent[]
): ArduinoPinId[] {
  const dsu = buildSignalNetDsu(wires, components);
  const compRoots = new Set<string>();
  const prefix = `comp:${componentId}:`;

  for (const w of wires) {
    if (w.from.startsWith(prefix)) compRoots.add(dsu.find(w.from));
    if (w.to.startsWith(prefix)) compRoots.add(dsu.find(w.to));
  }

  if (compRoots.size === 0) return [];

  const connected: ArduinoPinId[] = [];
  for (const pin of GPIO_PIN_SET) {
    if (compRoots.has(dsu.find(`arduino:${pin}`))) {
      connected.push(pin);
    }
  }
  return connected;
}

/**
 * Traces all Arduino pins electrically connected to `comp:<componentId>:*`
 * and returns 1-indexed line numbers in `code` that reference those pins.
 */
export function findCodeLinesForComponent(
  componentId: string,
  wires: JumperWire[],
  code: string
): number[] {
  const connectedPins = getComponentArduinoPins(componentId, wires);
  if (connectedPins.length === 0) return [];

  const pinSet = new Set<ArduinoPinId>(connectedPins);
  const lines = code.split('\n');
  const matchingLines: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    const linePins = extractPinsFromCodeLine(lines[i], code);
    if (linePins.some((p) => pinSet.has(p))) {
      matchingLines.push(i + 1);
    }
  }

  return matchingLines;
}

/**
 * Given a set of Arduino GPIO pins (e.g. from a clicked code line or block),
 * returns the 3D component IDs electrically connected to those pins.
 */
export function findConnectedComponentsForPins(
  pins: ArduinoPinId[],
  wires: JumperWire[],
  components: CircuitComponent[]
): string[] {
  if (pins.length === 0) return [];

  const dsu = buildSignalNetDsu(wires, components);
  const targetRoots = new Set<string>();
  for (const pin of pins) {
    if (GPIO_PIN_SET.has(pin)) {
      targetRoots.add(dsu.find(`arduino:${pin}`));
    }
  }

  const allMatched = new Set<string>();
  for (const w of wires) {
    for (const ref of [w.from, w.to]) {
      if (!ref.startsWith('comp:')) continue;
      if (targetRoots.has(dsu.find(ref))) {
        const cid = ref.split(':')[1];
        if (cid) allMatched.add(cid);
      }
    }
  }

  // Prefer highlighting active components (LEDs, Servos, Sensors, Buzzers, etc.)
  // rather than cluttering with series resistors when both are on the same net
  const compById = new Map(components.map((c) => [c.id, c]));
  const nonResistors = Array.from(allMatched).filter((id) => {
    const c = compById.get(id);
    return c && !c.type.startsWith('resistor-');
  });

  return nonResistors.length > 0 ? nonResistors : Array.from(allMatched);
}
