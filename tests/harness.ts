import { ArduinoHardwareBridge, ArduinoInterpreter, DebugState } from '../src/engine/ArduinoInterpreter';
import { SyntaxErrorInfo } from '../src/types/circuit';

export interface RunResult {
  serial: string[];
  calls: [string, ...unknown[]][];
  errors: SyntaxErrorInfo[];
  running: boolean;
  debug: DebugState | null;
}

export interface RunOptions {
  ms?: number;
  input?: string[];
  /** Fixed results of hardware calls, or functions that work them out. */
  returns?: Record<string, unknown>;
}

/** Runs a sketch at 2x speed until it prints `DONE`, stops, or `ms` passes. */
export async function run(code: string, { ms = 1500, input = [], returns = {} }: RunOptions = {}): Promise<RunResult> {
  const serial: string[] = [];
  const calls: RunResult['calls'] = [];
  const errors: SyntaxErrorInfo[] = [];
  let line = '';
  let debug: DebugState | null = null;
  const bridge = new Proxy({} as ArduinoHardwareBridge, {
    get: (_, name: string) => (...args: unknown[]) => {
      if (name === 'serialPrint') {
        line += args[0];
        if (args[1]) {
          serial.push(line);
          line = '';
        }
      } else calls.push([name, ...args]);
      const result = returns[name] ?? 0;
      return typeof result === 'function' ? result(...args) : result;
    },
  });
  const sim = new ArduinoInterpreter(bridge, (e) => errors.push(e), (d) => {
    if (d.currentLine !== null) debug = d;
  });
  sim.setExecutionSpeed(2);
  void sim.start(code);
  input.forEach((s) => sim.pushSerialInput(s));
  const end = performance.now() + ms;
  while (performance.now() < end && !serial.includes('DONE') && errors.length === 0) {
    await new Promise((r) => setTimeout(r, 5));
  }
  const running = sim.isRunning();
  sim.stop();
  return { serial: serial.filter((s) => s !== 'DONE'), calls, errors, running, debug };
}

/** Wraps statements in setup() and returns what they print. */
export async function out(body: string, globals = '', options?: RunOptions): Promise<string[]> {
  const r = await run(`${globals}\nvoid setup() {\n${body}\nSerial.println("DONE");\n}\nvoid loop() { delay(1000); }`, options);
  if (r.errors.length) throw new Error(`line ${r.errors[0].line}: ${r.errors[0].message}`);
  return r.serial;
}

/** Prints each expression on its own line. */
export const values = (exprs: string[], globals = ''): Promise<string[]> =>
  out(exprs.map((e) => `Serial.println(${e});`).join('\n'), globals);
