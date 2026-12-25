/**
 * ArduinoInterpreter.ts
 * 100% offline, non-blocking Arduino C++ interpreter with a step debugger.
 * Lexer, parser, type rules and compile checks live in ./arduino.
 */

import { ArduinoPinId, PinMode, PWM_PINS, SyntaxErrorInfo } from '../types/circuit';
import {
  callStringMethod, castValue, CONSTANTS, formatC, IMPLICIT_OBJECTS, OBJECT_CLASSES, PURE_FUNCTIONS, setCharArray,
} from './arduino/builtins';
import { checkSketch } from './arduino/checker';
import { ParseError } from './arduino/lexer';
import { Declarator, Expr, FuncDeclStmt, parseSketch, Stmt, VarDeclStmt } from './arduino/parser';
import {
  ArrayVal, binary, bool, Cell, convert, copyVal, describe, formatPrint, int, isNumType, isText, num, ObjVal, text, toNum, toText,
  truthy, TYPE_SIZE, unary, Val, writeCell,
} from './arduino/values';

export { blocksToArduinoCode, exportArduinoIno } from './BlockCodegen';

// ─── Hardware Bridge Interface ──────────────────────────────────────────────

export interface ArduinoHardwareBridge {
  pinMode: (pin: ArduinoPinId, mode: PinMode) => void;
  digitalWrite: (pin: ArduinoPinId, value: 0 | 1) => void;
  digitalRead: (pin: ArduinoPinId) => 0 | 1;
  analogWrite: (pin: ArduinoPinId, value: number) => void;
  analogRead: (pin: ArduinoPinId) => number;
  servoAttach: (servoName: string, pin: ArduinoPinId) => void;
  servoWrite: (servoName: string, angle: number) => void;
  tone: (pin: ArduinoPinId, freq: number, durationMs?: number) => void;
  noTone: (pin: ArduinoPinId) => void;
  lcdClear: () => void;
  lcdSetCursor: (col: number, row: number) => void;
  lcdPrint: (text: string) => void;
  oledClear: () => void;
  oledSetCursor: (x: number, y: number) => void;
  oledPrint: (text: string) => void;
  oledDrawRect: (x: number, y: number, w: number, h: number) => void;
  oledDrawCircle: (x: number, y: number, r: number) => void;
  oledDrawLine: (x1: number, y1: number, x2: number, y2: number) => void;
  oledDisplay: () => void;
  dhtReadTemperature: (pin?: ArduinoPinId) => number;
  dhtReadHumidity: (pin?: ArduinoPinId) => number;
  displayDigit: (num: number, dp?: boolean) => void;
  serialBegin: (baud: number) => void;
  serialPrint: (text: string, newline: boolean) => void;
  readUltrasonic: (trigPin: ArduinoPinId, echoPin: ArduinoPinId) => number;
}

/** Compiles the sketch without running it. An empty list means it is ready to run. */
export function validateArduinoCode(code: string): SyntaxErrorInfo[] {
  try {
    return checkSketch(parseSketch(code));
  } catch (err) {
    return [{ line: err instanceof ParseError ? err.line : 1, message: (err as Error).message }];
  }
}

// ─── Runtime ────────────────────────────────────────────────────────────────

export type ExecutionSpeed = 0.25 | 0.5 | 1 | 2;

export interface DebugState {
  currentLine: number | null;
  paused: boolean;
  variables: Record<string, string | number | boolean>;
}

class ReturnSignal {
  constructor(public readonly value?: Val) {}
}
class BreakSignal {}
class ContinueSignal {}

class Env {
  readonly vars = new Map<string, Cell>();
  constructor(readonly parent: Env | null) {}
  find(name: string): Cell | undefined {
    return this.vars.get(name) ?? this.parent?.find(name);
  }
}

const VOID = int(0);
const MAX_CALL_DEPTH = 120;
const MAX_ARRAY_ITEMS = 2048;
const PACE_MS: Record<ExecutionSpeed, number> = { 0.25: 180, 0.5: 75, 1: 14, 2: 0 };
const PIN_MODES: PinMode[] = ['INPUT', 'OUTPUT', 'INPUT_PULLUP'];
/** Echo pulse length for one centimetre (sound travels there and back). */
const ECHO_US_PER_CM = 58.3;

function pinId(v: Val): ArduinoPinId {
  const n = toNum(v);
  if (n >= 0 && n <= 13) return `D${Math.trunc(n)}` as ArduinoPinId;
  if (n >= 14 && n <= 19) return `A${Math.trunc(n) - 14}` as ArduinoPinId;
  throw new Error(`Pin ${n} does not exist on the Arduino Uno (use 0-13 or A0-A5)`);
}

export class ArduinoInterpreter {
  private running = false;
  private paused = false;
  private stepping = false;
  private abortController: AbortController | null = null;
  private stepsSinceYield = 0;
  private callDepth = 0;

  private builtins = new Env(null);
  private globals = new Env(this.builtins);
  private functions = new Map<string, FuncDeclStmt>();
  private structs = new Map<string, Declarator[]>();
  private statics = new Map<VarDeclStmt, Map<string, Cell>>();

  private currentLine: number | null = null;
  private currentEnv: Env = this.globals;
  private breakpoints = new Set<number>();
  private executionSpeed: ExecutionSpeed = 1;
  private pauseResolver: (() => void) | null = null;
  private paceResolver: (() => void) | null = null;
  private lastEmitTime = 0;

  /** Simulated clock: stops while paused and follows the speed setting. */
  private clockMs = 0;
  private clockAt = 0;

  private serialInput: string[] = [];
  private lastPulsePin: ArduinoPinId = 'D7';

  constructor(
    private readonly bridge: ArduinoHardwareBridge,
    private readonly onError: (err: SyntaxErrorInfo) => void,
    private readonly onDebugStateChange?: (state: DebugState) => void
  ) {}

  public isRunning(): boolean {
    return this.running;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setBreakpoints(lines: Set<number>): void {
    this.breakpoints = new Set(lines);
  }

  public setExecutionSpeed(multiplier: ExecutionSpeed): void {
    this.syncClock();
    this.executionSpeed = multiplier;
  }

  public pushSerialInput(line: string): void {
    if (line) this.serialInput.push(line);
  }

  public pause(): void {
    if (!this.running || this.paused) return;
    this.syncClock();
    this.paused = true;
    this.stepping = false;
    // Wake any inter-statement pacing sleep so pause feels instantaneous
    this.paceResolver?.();
    this.emitDebug(true);
  }

  public resume(): void {
    if (!this.running) return;
    this.syncClock();
    this.paused = false;
    this.stepping = false;
    this.pauseResolver?.();
    this.emitDebug(true);
  }

  public stepOver(): void {
    if (!this.running) return;
    this.syncClock();
    this.stepping = true;
    this.paused = false;
    this.pauseResolver?.();
  }

  public stop(): void {
    this.running = false;
    this.paused = false;
    this.stepping = false;
    this.currentLine = null;
    this.serialInput = [];
    this.pauseResolver?.();
    this.paceResolver?.();
    this.abortController?.abort();
    this.abortController = null;
    this.onDebugStateChange?.({ currentLine: null, paused: false, variables: {} });
  }

  public async start(code: string): Promise<void> {
    this.stop();

    let program: Stmt[];
    try {
      program = parseSketch(code);
    } catch (err) {
      this.onError({ line: err instanceof ParseError ? err.line : 1, message: (err as Error).message });
      return;
    }
    const [problem] = checkSketch(program);
    if (problem) {
      this.onError(problem);
      return;
    }

    this.builtins = new Env(null);
    for (const [name, v] of Object.entries(CONSTANTS)) this.builtins.vars.set(name, { type: v.t, v });
    for (const [name, cls] of Object.entries(IMPLICIT_OBJECTS)) {
      this.builtins.vars.set(name, { type: cls, v: makeObject(cls, name) });
    }
    this.globals = new Env(this.builtins);
    this.currentEnv = this.globals;
    this.functions.clear();
    this.structs.clear();
    this.statics.clear();
    this.callDepth = 0;
    this.stepsSinceYield = 0;
    this.lastEmitTime = 0;
    this.clockMs = 0;
    this.clockAt = performance.now();
    this.running = true;
    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    try {
      for (const s of program) if (s.kind === 'FuncDecl') this.functions.set(s.name, s);
      for (const s of program) if (s.kind !== 'FuncDecl') await this.exec(s, this.globals, signal);

      await this.runEntry('setup', signal);
      while (this.running && !signal.aborted) {
        await this.runEntry('loop', signal);
        // Always yield briefly between loop iterations so UI & 3D render stay at 60fps
        await this.asyncSleep(16, signal);
      }
    } catch (err) {
      if (signal.aborted || !this.running) return;
      const line = this.currentLine ?? 1;
      this.stop();
      this.onError({ line, message: (err as Error).message });
    }
  }

  private async runEntry(name: string, signal: AbortSignal): Promise<void> {
    try {
      await this.execBody(this.functions.get(name)!.body, new Env(this.globals), signal);
    } catch (sig) {
      if (!(sig instanceof ReturnSignal)) throw sig;
    }
  }

  // ─── Time & scheduling ────────────────────────────────────────────────────

  private syncClock(): number {
    const now = performance.now();
    if (!this.paused) this.clockMs += (now - this.clockAt) * this.executionSpeed;
    this.clockAt = now;
    return this.clockMs;
  }

  private asyncSleep(ms: number, signal: AbortSignal): Promise<void> {
    if (signal.aborted || !this.running) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort', done);
        resolve();
      };
      // Browsers fire immediately for delays above the 32-bit limit
      const timer = setTimeout(done, Math.max(1, Math.min(2147483647, ms)));
      signal.addEventListener('abort', done, { once: true });
    });
  }

  private async sleepSim(simMs: number, signal: AbortSignal): Promise<void> {
    const realMs = simMs / this.executionSpeed;
    await this.asyncSleep(this.stepping ? Math.min(realMs, 120) : realMs, signal);
  }

  private async tickGuard(signal: AbortSignal): Promise<void> {
    if (signal.aborted || !this.running) throw new Error('ABORTED');
    if (++this.stepsSinceYield > 120) {
      this.stepsSinceYield = 0;
      await this.asyncSleep(8, signal);
    }
  }

  private waitWhilePaused(signal: AbortSignal): Promise<void> {
    if (!this.paused || signal.aborted || !this.running) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        signal.removeEventListener('abort', done);
        this.pauseResolver = null;
        resolve();
      };
      this.pauseResolver = done;
      signal.addEventListener('abort', done, { once: true });
    });
  }

  private paceSleep(ms: number, signal: AbortSignal): Promise<void> {
    if (ms <= 0 || signal.aborted || !this.running || this.paused || this.stepping) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort', done);
        this.paceResolver = null;
        resolve();
      };
      const timer = setTimeout(done, ms);
      this.paceResolver = done;
      signal.addEventListener('abort', done, { once: true });
    });
  }

  // ─── Debugger ─────────────────────────────────────────────────────────────

  private emitDebug(force = false): void {
    if (!this.onDebugStateChange) return;
    const now = performance.now();
    if (!force && !this.paused && !this.stepping && now - this.lastEmitTime < 35) return;
    this.lastEmitTime = now;
    const variables: DebugState['variables'] = {};
    const chain: Env[] = [];
    for (let e: Env | null = this.currentEnv; e && e !== this.builtins; e = e.parent) chain.unshift(e);
    for (const env of chain) {
      for (const [name, cell] of env.vars) {
        if (cell.v.t !== 'object') variables[name] = describe(cell.v);
      }
    }
    this.onDebugStateChange({ currentLine: this.currentLine, paused: this.paused, variables });
  }

  private async pauseHere(signal: AbortSignal): Promise<void> {
    this.emitDebug(true);
    await this.waitWhilePaused(signal);
    if (signal.aborted || !this.running) throw new Error('ABORTED');
    this.emitDebug(true);
  }

  private async debugHook(line: number, env: Env, signal: AbortSignal): Promise<void> {
    this.currentLine = line;
    this.currentEnv = env;
    if (this.stepping || this.breakpoints.has(line)) {
      this.syncClock();
      this.stepping = false;
      this.paused = true;
    }
    if (this.paused) return this.pauseHere(signal);

    this.emitDebug();
    const pace = PACE_MS[this.executionSpeed];
    if (pace > 0) {
      await this.paceSleep(pace, signal);
      if (signal.aborted || !this.running) throw new Error('ABORTED');
      // If the user clicked Pause during the pacing sleep, stop before running this line
      if (this.paused) await this.pauseHere(signal);
    }
  }

  // ─── Statements ───────────────────────────────────────────────────────────

  private async execBody(stmts: Stmt[], env: Env, signal: AbortSignal): Promise<void> {
    for (const s of stmts) await this.exec(s, env, signal);
  }

  /** Runs a loop body. Returns false when the loop must end. */
  private async execLoopBody(body: Stmt, env: Env, signal: AbortSignal): Promise<boolean> {
    try {
      await this.exec(body, new Env(env), signal);
    } catch (sig) {
      if (sig instanceof BreakSignal) return false;
      if (!(sig instanceof ContinueSignal)) throw sig;
    }
    return true;
  }

  private async exec(s: Stmt, env: Env, signal: AbortSignal): Promise<void> {
    await this.tickGuard(signal);
    if (s.kind === 'Block') return this.execBody(s.body, new Env(env), signal);
    if (s.kind === 'StructDecl') {
      this.structs.set(s.name, s.fields);
      return;
    }
    if (s.kind === 'EnumDecl') {
      let value = 0;
      for (const item of s.items) {
        if (item.value) value = toNum(await this.eval(item.value, env, signal));
        env.vars.set(s.scope ? `${s.scope}::${item.name}` : item.name, { type: 'int', v: int(value++) });
      }
      return;
    }
    if (s.kind === 'FuncDecl') return;
    if (!(s.kind === 'VarDecl' && OBJECT_CLASSES.has(s.decls[0].type))) await this.debugHook(s.line, env, signal);

    switch (s.kind) {
      case 'VarDecl':
        await this.declare(s, env, signal);
        return this.emitDebug(this.stepping);
      case 'ExprStmt':
        await this.eval(s.expr, env, signal);
        return this.emitDebug(this.stepping);
      case 'If':
        if (truthy(await this.eval(s.test, env, signal))) await this.exec(s.consequent, new Env(env), signal);
        else if (s.alternate) await this.exec(s.alternate, new Env(env), signal);
        return;
      case 'While':
        while (truthy(await this.eval(s.test, env, signal))) {
          if (!(await this.execLoopBody(s.body, env, signal))) break;
        }
        return;
      case 'DoWhile':
        do {
          if (!(await this.execLoopBody(s.body, env, signal))) break;
        } while (truthy(await this.eval(s.test, env, signal)));
        return;
      case 'For': {
        const scope = new Env(env);
        if (s.init) await this.exec(s.init, scope, signal);
        while (!s.test || truthy(await this.eval(s.test, scope, signal))) {
          if (!(await this.execLoopBody(s.body, scope, signal))) break;
          if (s.update) await this.eval(s.update, scope, signal);
        }
        return;
      }
      case 'Switch': {
        const value = await this.eval(s.value, env, signal);
        let start = -1;
        for (let i = 0; i < s.cases.length && start < 0; i++) {
          const test = s.cases[i].test;
          if (test && truthy(binary('==', value, await this.eval(test, env, signal)))) start = i;
        }
        if (start < 0) start = s.cases.findIndex((c) => !c.test);
        if (start < 0) return;
        const scope = new Env(env);
        try {
          for (const c of s.cases.slice(start)) await this.execBody(c.body, scope, signal);
        } catch (sig) {
          if (!(sig instanceof BreakSignal)) throw sig;
        }
        return;
      }
      case 'Return':
        throw new ReturnSignal(s.value ? await this.eval(s.value, env, signal) : undefined);
      case 'Break':
        throw new BreakSignal();
      case 'Continue':
        throw new ContinueSignal();
    }
  }

  // ─── Declarations ─────────────────────────────────────────────────────────

  private async declare(s: VarDeclStmt, env: Env, signal: AbortSignal): Promise<void> {
    if (s.isStatic && env !== this.globals) {
      let saved = this.statics.get(s);
      if (!saved) {
        const init = new Env(env);
        for (const d of s.decls) init.vars.set(d.name, await this.makeCell(d, init, signal));
        saved = init.vars;
        this.statics.set(s, saved);
      }
      for (const [name, cell] of saved) env.vars.set(name, cell);
      return;
    }
    for (const d of s.decls) env.vars.set(d.name, await this.makeCell(d, env, signal));
  }

  private async makeCell(d: Declarator, env: Env, signal: AbortSignal): Promise<Cell> {
    const dims: (number | null)[] = [];
    for (const dim of d.dims) dims.push(dim ? toNum(await this.eval(dim, env, signal)) : null);
    const v = await this.makeValue(d.type, dims, d.init, d.name, env, signal);
    return { type: d.type === 'auto' ? v.t : d.type, v };
  }

  private async makeValue(
    type: string, dims: (number | null)[], init: Expr | undefined, name: string, env: Env, signal: AbortSignal
  ): Promise<Val> {
    if (dims.length > 0) {
      const items = init?.kind === 'InitList' ? init.items : [];
      const str = init?.kind === 'String' && type === 'char' && dims.length === 1 ? init.value : null;
      if (init && init.kind !== 'InitList' && str === null) throw new Error(`Array '${name}' must be set with { ... }`);
      const given = str !== null ? str.length + 1 : items.length;
      const size = dims[0] ?? given;
      if (size < 1) throw new Error(`Array '${name}' needs at least 1 item`);
      if (size > MAX_ARRAY_ITEMS) throw new Error(`Array '${name}' is too big for the Uno's 2 KB memory`);
      if (given > size) throw new Error(`Array '${name}' holds ${size} but got ${given} values`);
      const cells: Cell[] = [];
      for (let i = 0; i < size; i++) {
        const v = str !== null
          ? num('char', i < str.length ? str.charCodeAt(i) : 0)
          : await this.makeValue(type, dims.slice(1), items[i], `${name}[${i}]`, env, signal);
        cells.push({ type, v });
      }
      return { t: 'array', elem: type, cells };
    }
    if (OBJECT_CLASSES.has(type)) return makeObject(type, name);

    const fields = this.structs.get(type);
    if (fields) {
      if (init && init.kind !== 'InitList') return copyVal(convert(type, await this.eval(init, env, signal)));
      const items = init?.kind === 'InitList' ? init.items : [];
      if (items.length > fields.length) throw new Error(`'${type}' has ${fields.length} fields but got ${items.length} values`);
      const made = new Map<string, Cell>();
      for (let i = 0; i < fields.length; i++) {
        made.set(fields[i].name, await this.makeCell({ ...fields[i], init: items[i] ?? fields[i].init }, env, signal));
      }
      return { t: 'struct', name: type, fields: made };
    }
    if (init?.kind === 'InitList') init = init.items[0];
    if (init) return convert(type, await this.eval(init, env, signal));
    return isNumType(type) ? num(type, 0) : convert(type, text(''));
  }

  // ─── Expressions ──────────────────────────────────────────────────────────

  private async cellOf(e: Expr, env: Env, signal: AbortSignal): Promise<Cell> {
    if (e.kind === 'Ident') {
      const cell = env.find(e.name);
      if (!cell) throw new Error(`'${e.name}' is not declared`);
      return cell;
    }
    if (e.kind === 'Index') {
      const arr = await this.eval(e.object, env, signal);
      const i = toNum(await this.eval(e.index, env, signal));
      if (arr.t !== 'array') throw new Error('Only arrays and text can be used with [ ]');
      return itemAt(arr, i);
    }
    if (e.kind === 'Member') {
      const obj = await this.eval(e.object, env, signal);
      const cell = obj.t === 'struct' ? obj.fields.get(e.name) : undefined;
      if (!cell) throw new Error(`There is no field named '${e.name}'`);
      return cell;
    }
    const v = await this.eval(e, env, signal);
    return { type: v.t, v };
  }

  private async eval(e: Expr, env: Env, signal: AbortSignal): Promise<Val> {
    switch (e.kind) {
      case 'Number':
        return e.value;
      case 'String':
        return { t: 'cstr', v: e.value };
      case 'Ident':
      case 'Member':
        return (await this.cellOf(e, env, signal)).v;
      case 'Index': {
        const base = await this.eval(e.object, env, signal);
        const i = toNum(await this.eval(e.index, env, signal));
        if (base.t === 'array') return itemAt(base, i).v;
        if (isText(base)) return num('char', toText(base).charCodeAt(i) || 0);
        throw new Error('Only arrays and text can be used with [ ]');
      }
      case 'Unary':
        return unary(e.op, await this.eval(e.arg, env, signal));
      case 'Update': {
        const cell = await this.cellOf(e.target, env, signal);
        const before = cell.v;
        const after = writeCell(cell, binary(e.op === '++' ? '+' : '-', before, int(1)));
        return e.prefix ? after : before;
      }
      case 'Assign':
        return this.assign(e, env, signal);
      case 'Binary': {
        const l = await this.eval(e.left, env, signal);
        if (e.op === '&&') return bool(truthy(l) && truthy(await this.eval(e.right, env, signal)));
        if (e.op === '||') return bool(truthy(l) || truthy(await this.eval(e.right, env, signal)));
        return binary(e.op, l, await this.eval(e.right, env, signal));
      }
      case 'Cond':
        return this.eval(truthy(await this.eval(e.test, env, signal)) ? e.yes : e.no, env, signal);
      case 'Comma': {
        let v: Val = VOID;
        for (const item of e.items) v = await this.eval(item, env, signal);
        return v;
      }
      case 'InitList':
        throw new Error('{ ... } can only be used when creating a variable');
      case 'Cast': {
        const [first] = e.args;
        if (this.structs.has(e.type) || first?.kind === 'InitList') {
          const init: Expr = first?.kind === 'InitList' ? first : { kind: 'InitList', items: e.args, line: e.line };
          return this.makeValue(e.type, [], init, e.type, env, signal);
        }
        return castValue(e.type, await this.evalAll(e.args, env, signal));
      }
      case 'Sizeof':
        return num('uint', e.type ? this.sizeOfType(e.type) : this.sizeOf(await this.eval(e.arg!, env, signal)));
      case 'Call':
        if (e.object) {
          const target = await this.cellOf(e.object, env, signal);
          const args = await this.evalAll(e.args, env, signal);
          if (target.v.t === 'object') return this.callObject(target.v, e.callee, args);
          if (isText(target.v)) return callStringMethod(target, e.callee, args);
          throw new Error(`'${e.callee}()' cannot be called on this value`);
        }
        return this.call(e.callee, e.args, env, signal);
    }
  }

  private async evalAll(list: Expr[], env: Env, signal: AbortSignal): Promise<Val[]> {
    const out: Val[] = [];
    for (const e of list) out.push(await this.eval(e, env, signal));
    return out;
  }

  private async assign(e: Extract<Expr, { kind: 'Assign' }>, env: Env, signal: AbortSignal): Promise<Val> {
    const op = e.op.slice(0, -1);
    // text[i] = 'x'
    if (e.target.kind === 'Index') {
      const owner = await this.eval(e.target.object, env, signal);
      if (owner.t === 'String') {
        const cell = await this.cellOf(e.target.object, env, signal);
        const i = await this.eval(e.target.index, env, signal);
        const ch = await this.eval(e.value, env, signal);
        callStringMethod(cell, 'setCharAt', [i, ch]);
        return ch;
      }
    }
    const cell = await this.cellOf(e.target, env, signal);
    if (e.value.kind === 'InitList') {
      return writeCell(cell, await this.makeValue(cell.type, [], e.value, cell.type, env, signal));
    }
    const rhs = await this.eval(e.value, env, signal);
    return writeCell(cell, op ? binary(op, cell.v, rhs) : rhs);
  }

  private sizeOfType(type: string): number {
    const fields = this.structs.get(type);
    if (!fields) return TYPE_SIZE[type] ?? 2;
    return fields.reduce((sum, f) => {
      const count = f.dims.reduce((n, d) => n * (d?.kind === 'Number' ? d.value.v : 1), 1);
      return sum + count * this.sizeOfType(f.type);
    }, 0);
  }

  private sizeOf(v: Val): number {
    if (v.t === 'array') return v.cells.reduce((sum, c) => sum + this.sizeOf(c.v), 0);
    if (v.t === 'struct') return [...v.fields.values()].reduce((sum, c) => sum + this.sizeOf(c.v), 0);
    return TYPE_SIZE[v.t] ?? 2;
  }

  // ─── Function calls ───────────────────────────────────────────────────────

  private async call(name: string, argExprs: Expr[], env: Env, signal: AbortSignal): Promise<Val> {
    const user = this.functions.get(name);
    if (user) return this.callUser(user, argExprs, env, signal);

    if (name === 'bitSet' || name === 'bitClear' || name === 'bitWrite') {
      const cell = await this.cellOf(argExprs[0], env, signal);
      const rest = await this.evalAll(argExprs.slice(1), env, signal);
      const mask = 1 << toNum(rest[0]);
      const on = name === 'bitSet' || (name === 'bitWrite' && truthy(rest[1]));
      const current = toNum(cell.v);
      return writeCell(cell, num('ulong', on ? current | mask : current & ~mask));
    }

    const args = await this.evalAll(argExprs, env, signal);
    if (Object.hasOwn(PURE_FUNCTIONS, name)) return PURE_FUNCTIONS[name].run(args);
    return this.callHost(name, args, signal);
  }

  private async callUser(fn: FuncDeclStmt, argExprs: Expr[], env: Env, signal: AbortSignal): Promise<Val> {
    if (this.callDepth >= MAX_CALL_DEPTH) throw new Error(`'${fn.name}' keeps calling itself and never stops`);
    const scope = new Env(this.globals);
    for (let i = 0; i < fn.params.length; i++) {
      const p = fn.params[i];
      const arg = argExprs[i] ?? p.init;
      const cell = await this.cellOf(arg, env, signal);
      const shared = p.byRef || cell.v.t === 'object';
      if (p.isArray && cell.v.t !== 'array' && !isText(cell.v)) throw new Error(`'${fn.name}' needs an array for '${p.name}'`);
      scope.vars.set(
        p.name,
        shared ? cell : { type: p.type, v: cell.v.t === 'array' || p.isArray ? cell.v : copyVal(convert(p.type, cell.v)) }
      );
    }
    const line = this.currentLine;
    let result: Val = VOID;
    this.callDepth++;
    try {
      await this.execBody(fn.body, scope, signal);
    } catch (sig) {
      if (!(sig instanceof ReturnSignal)) throw sig;
      result = sig.value ?? VOID;
    }
    this.callDepth--;
    this.currentLine = line;
    this.currentEnv = env;
    if (fn.type === 'void') return VOID;
    return isNumType(fn.type) || result !== VOID ? copyVal(convert(fn.type, result)) : convert(fn.type, text(''));
  }

  private async callHost(name: string, args: Val[], signal: AbortSignal): Promise<Val> {
    const n = (i: number) => toNum(args[i]);
    const b = this.bridge;
    switch (name) {
      case 'pinMode': {
        const mode = PIN_MODES[n(1)];
        if (!mode) throw new Error('pinMode() needs INPUT, OUTPUT or INPUT_PULLUP');
        b.pinMode(pinId(args[0]), mode);
        return VOID;
      }
      case 'digitalWrite': {
        const pin = pinId(args[0]);
        if (n(1)) this.lastPulsePin = pin;
        b.digitalWrite(pin, n(1) ? 1 : 0);
        return VOID;
      }
      case 'digitalRead':
        return int(b.digitalRead(pinId(args[0])));
      case 'analogWrite': {
        const pin = pinId(args[0]);
        const value = Math.max(0, Math.min(255, Math.trunc(n(1))));
        // Pins without ~ cannot do PWM: they are only fully ON or OFF
        if (PWM_PINS.has(pin)) b.analogWrite(pin, value);
        else b.digitalWrite(pin, value >= 128 ? 1 : 0);
        return VOID;
      }
      case 'analogRead': {
        const channel = n(0);
        const pin = pinId(channel >= 0 && channel < 6 ? int(14 + channel) : args[0]);
        if (!pin.startsWith('A')) throw new Error(`analogRead() needs an analog pin (A0-A5), not ${channel}`);
        return int(b.analogRead(pin));
      }
      case 'delay':
        await this.sleepSim(toNum(convert('ulong', args[0])), signal);
        return VOID;
      case 'delayMicroseconds':
        if (n(0) >= 1000) await this.sleepSim(n(0) / 1000, signal);
        return VOID;
      case 'millis':
        return num('ulong', Math.floor(this.syncClock()));
      case 'micros':
        return num('ulong', Math.floor(this.syncClock() * 1000));
      case 'tone':
        b.tone(pinId(args[0]), n(1), args[2] ? n(2) : undefined);
        return VOID;
      case 'noTone':
        b.noTone(pinId(args[0]));
        return VOID;
      case 'readUltrasonic':
        return int(b.readUltrasonic(pinId(args[0]), pinId(args[1])));
      case 'pulseIn': {
        // HC-SR04 echo: the last pin driven HIGH is the trigger
        const cm = b.readUltrasonic(this.lastPulsePin, pinId(args[0]));
        return num('ulong', cm >= 400 ? 0 : Math.round(cm * ECHO_US_PER_CM));
      }
      case 'displayDigit':
        b.displayDigit(n(0), args[1] ? truthy(args[1]) : false);
        return VOID;
      case 'sprintf':
      case 'snprintf': {
        const at = name === 'sprintf' ? 1 : 2;
        const s = formatC(toText(args[at]), args.slice(at + 1));
        setCharArray(args[0], at === 2 ? s.slice(0, Math.max(0, n(1) - 1)) : s);
        return int(s.length);
      }
      case 'strcpy':
        setCharArray(args[0], toText(args[1]));
        return args[0];
      case 'strcat':
        setCharArray(args[0], toText(args[0]) + toText(args[1]));
        return args[0];
      default:
        return VOID; // yield, interrupts, noInterrupts, analogReference
    }
  }

  private callObject(obj: ObjVal, fn: string, args: Val[]): Val {
    const n = (i: number, d = 0) => (args[i] ? toNum(args[i]) : d);
    const b = this.bridge;
    const written = () => (args[0] && !isText(args[0]) ? String.fromCharCode(n(0)) : toText(args[0]));

    switch (obj.cls) {
      case 'Serial':
        return this.callSerial(fn, args);

      case 'Servo':
        switch (fn) {
          case 'attach':
            obj.attached = true;
            b.servoAttach(obj.name, pinId(args[0]));
            break;
          case 'detach':
            obj.attached = false;
            break;
          case 'attached': return bool(obj.attached);
          case 'read': return int(obj.angle);
          case 'write':
          case 'writeMicroseconds': {
            const us = fn === 'writeMicroseconds' || n(0) >= 544;
            obj.angle = Math.max(0, Math.min(180, Math.round(us ? ((n(0) - 544) * 180) / (2400 - 544) : n(0))));
            if (obj.attached) b.servoWrite(obj.name, obj.angle);
          }
        }
        return VOID;

      case 'DHT': {
        // The lab's own shorthand passes the pin; the real library passes a Fahrenheit flag
        const pin = args[0] && args[0].t !== 'bool' ? pinId(args[0]) : undefined;
        if (fn === 'readHumidity') return num('float', b.dhtReadHumidity(pin));
        if (fn === 'readTemperature') {
          const c = b.dhtReadTemperature(pin);
          return num('float', args[0]?.t === 'bool' && truthy(args[0]) ? c * 1.8 + 32 : c);
        }
        if (fn === 'computeHeatIndex') return num('float', n(0));
        return VOID;
      }

      case 'LiquidCrystal':
      case 'LiquidCrystal_I2C':
        if (fn === 'clear') b.lcdClear();
        else if (fn === 'home') b.lcdSetCursor(0, 0);
        else if (fn === 'setCursor') b.lcdSetCursor(n(0), n(1));
        else if (fn === 'print' || fn === 'println') b.lcdPrint(formatPrint(args[0], args[1]));
        else if (fn === 'write') b.lcdPrint(written());
        return VOID;

      case 'OLED':
      case 'SSD1306':
      case 'Adafruit_SSD1306':
        switch (fn) {
          case 'begin': return bool(true);
          case 'width': return int(128);
          case 'height': return int(64);
          case 'clear':
          case 'clearDisplay': b.oledClear(); break;
          case 'setCursor': b.oledSetCursor(n(0), n(1)); break;
          case 'print': b.oledPrint(formatPrint(args[0], args[1])); break;
          case 'println': b.oledPrint(`${formatPrint(args[0], args[1])}\n`); break;
          case 'write': b.oledPrint(written()); break;
          case 'drawRect':
          case 'fillRect':
          case 'drawRoundRect':
          case 'fillRoundRect': b.oledDrawRect(n(0), n(1), n(2, 10), n(3, 10)); break;
          case 'drawCircle':
          case 'fillCircle': b.oledDrawCircle(n(0), n(1), n(2, 5)); break;
          case 'drawLine': b.oledDrawLine(n(0), n(1), n(2), n(3)); break;
          case 'drawFastHLine': b.oledDrawLine(n(0), n(1), n(0) + n(2), n(1)); break;
          case 'drawFastVLine': b.oledDrawLine(n(0), n(1), n(0), n(1) + n(2)); break;
          case 'drawPixel': b.oledDrawRect(n(0), n(1), 1, 1); break;
          case 'display': b.oledDisplay(); break;
        }
        return VOID;
    }
    return VOID;
  }

  private callSerial(fn: string, args: Val[]): Val {
    const queue = this.serialInput;
    const takeNumber = (re: RegExp): number => {
      const head = queue.shift() ?? '';
      const m = head.match(re);
      if (!m) return 0;
      const rest = head.slice(m.index! + m[0].length);
      if (/\d/.test(rest)) queue.unshift(rest);
      return Number(m[0]);
    };
    switch (fn) {
      case 'begin':
        this.bridge.serialBegin(args[0] ? toNum(args[0]) : 9600);
        return VOID;
      case 'print':
      case 'println':
        this.bridge.serialPrint(formatPrint(args[0], args[1]), fn === 'println');
        return VOID;
      case 'write':
        this.bridge.serialPrint(isText(args[0]) ? toText(args[0]) : String.fromCharCode(toNum(args[0]) & 0xff), false);
        return int(1);
      case 'available':
        return int(queue.reduce((sum, s) => sum + s.length, 0));
      case 'peek':
        return int(queue.length ? queue[0].charCodeAt(0) : -1);
      case 'read': {
        if (!queue.length) return int(-1);
        const code = queue[0].charCodeAt(0);
        queue[0] = queue[0].slice(1);
        if (!queue[0]) queue.shift();
        return int(code);
      }
      case 'readString':
        return text(queue.shift() ?? '');
      case 'readStringUntil': {
        const head = queue.shift() ?? '';
        const stop = args[0] ? head.indexOf(String.fromCharCode(toNum(args[0]))) : -1;
        if (stop < 0) return text(head);
        if (head.length > stop + 1) queue.unshift(head.slice(stop + 1));
        return text(head.slice(0, stop));
      }
      case 'parseInt':
        return num('long', takeNumber(/-?\d+/));
      case 'parseFloat':
        return num('float', takeNumber(/-?\d+(?:\.\d+)?/));
      default:
        return VOID;
    }
  }
}

function makeObject(cls: string, name: string): ObjVal {
  return { t: 'object', cls, name, angle: 0, attached: false };
}

function itemAt(arr: ArrayVal, i: number): Cell {
  const cell = arr.cells[i];
  if (!cell) throw new Error(`Array index ${i} is out of range. It has ${arr.cells.length} items (0 to ${arr.cells.length - 1})`);
  return cell;
}
