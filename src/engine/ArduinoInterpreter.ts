/**
 * ArduinoInterpreter.ts
 * 100% offline, safe, non-blocking async Arduino C++ lexer, recursive-descent parser,
 * AST interpreter, syntax validator, and Visual Block-to-C++ code generator.
 */

import { ArduinoPinId, CodeBlock, PinMode, SyntaxErrorInfo } from '../types/circuit';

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

// ─── Pin Resolution Helper ──────────────────────────────────────────────────

export function resolveArduinoPin(val: unknown): ArduinoPinId {
  if (typeof val === 'string') {
    const upper = val.trim().toUpperCase();
    if (/^D([0-9]|1[0-3])$/.test(upper)) return upper as ArduinoPinId;
    if (/^A[0-5]$/.test(upper)) return upper as ArduinoPinId;
    const num = Number(upper);
    if (!Number.isNaN(num)) return resolveArduinoPin(num);
  }
  if (typeof val === 'number') {
    const n = Math.round(val);
    if (n >= 0 && n <= 13) return `D${n}` as ArduinoPinId;
    if (n >= 14 && n <= 19) return `A${n - 14}` as ArduinoPinId;
  }
  return 'D13';
}

// ─── Lexer ──────────────────────────────────────────────────────────────────

type TokenType =
  | 'NUMBER'
  | 'STRING'
  | 'IDENT'
  | 'OP'
  | 'PUNC'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string;
  line: number;
}

const TWO_CHAR_OPS = new Set(['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=']);
const SINGLE_CHAR_OPS = new Set(['+', '-', '*', '/', '%', '=', '<', '>', '!', '&', '|']);
const PUNC_CHARS = new Set(['(', ')', '{', '}', '[', ']', ';', ',', '.', ':']);

const TYPE_KEYWORDS = new Set([
  'void', 'int', 'float', 'double', 'long', 'unsigned', 'short', 'byte',
  'bool', 'boolean', 'char', 'String', 'Servo', 'LiquidCrystal', 'const',
  'DHT', 'OLED', 'SSD1306', 'Adafruit_SSD1306',
]);

class ParseError extends Error {
  public line: number;
  constructor(line: number, message: string) {
    super(message);
    this.line = line;
  }
}

function preprocessDefines(code: string): string {
  const defines = new Map<string, string>();
  const lines = code.split(/\r?\n/);
  const cleaned = lines.map((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('#include')) {
      return '';
    }
    const defMatch = trimmed.match(/^#define\s+([A-Za-z_]\w*)\s+(.+)$/);
    if (defMatch) {
      defines.set(defMatch[1], defMatch[2].trim());
      return '';
    }
    return line;
  });

  let out = cleaned.join('\n');
  for (const [key, val] of defines.entries()) {
    const re = new RegExp(`\\b${key}\\b`, 'g');
    out = out.replace(re, val);
  }
  return out;
}

function tokenize(rawCode: string): Token[] {
  const code = preprocessDefines(rawCode);
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;

  while (i < code.length) {
    const ch = code[i];

    if (ch === '\n') {
      line++;
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Single-line comment
    if (ch === '/' && code[i + 1] === '/') {
      while (i < code.length && code[i] !== '\n') i++;
      continue;
    }

    // Multi-line comment
    if (ch === '/' && code[i + 1] === '*') {
      i += 2;
      while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') line++;
        i++;
      }
      i += 2;
      continue;
    }

    // String literal
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const startLine = line;
      i++;
      let str = '';
      while (i < code.length && code[i] !== quote) {
        if (code[i] === '\\' && i + 1 < code.length) {
          const esc = code[i + 1];
          if (esc === 'n') str += '\n';
          else if (esc === 't') str += '\t';
          else str += esc;
          i += 2;
        } else {
          if (code[i] === '\n') throw new ParseError(startLine, 'Unterminated string literal');
          str += code[i++];
        }
      }
      if (i >= code.length) throw new ParseError(startLine, 'Unterminated string literal');
      i++; // closing quote
      tokens.push({ type: 'STRING', value: str, line: startLine });
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch)) {
      let num = '';
      while (i < code.length && /[0-9.]/.test(code[i])) {
        num += code[i++];
      }
      tokens.push({ type: 'NUMBER', value: num, line });
      continue;
    }

    // Identifier
    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < code.length && /[A-Za-z0-9_]/.test(code[i])) {
        ident += code[i++];
      }
      tokens.push({ type: 'IDENT', value: ident, line });
      continue;
    }

    // Two-char operator
    const two = code.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ type: 'OP', value: two, line });
      i += 2;
      continue;
    }

    // Single-char operator
    if (SINGLE_CHAR_OPS.has(ch)) {
      tokens.push({ type: 'OP', value: ch, line });
      i++;
      continue;
    }

    // Punctuation
    if (PUNC_CHARS.has(ch)) {
      tokens.push({ type: 'PUNC', value: ch, line });
      i++;
      continue;
    }

    throw new ParseError(line, `Unexpected character '${ch}'`);
  }

  tokens.push({ type: 'EOF', value: '', line });
  return tokens;
}

// ─── AST Nodes ──────────────────────────────────────────────────────────────

type Expr =
  | { kind: 'Number'; value: number; line: number }
  | { kind: 'String'; value: string; line: number }
  | { kind: 'Bool'; value: boolean; line: number }
  | { kind: 'Ident'; name: string; line: number }
  | { kind: 'Unary'; op: string; arg: Expr; line: number }
  | { kind: 'Update'; op: '++' | '--'; name: string; prefix: boolean; line: number }
  | { kind: 'Binary'; op: string; left: Expr; right: Expr; line: number }
  | { kind: 'Assign'; op: string; name: string; value: Expr; line: number }
  | { kind: 'Call'; callee: string; object?: string; args: Expr[]; line: number };

type Stmt =
  | { kind: 'Block'; body: Stmt[]; line: number }
  | { kind: 'VarDecl'; varType: string; name: string; init?: Expr; ctorArgs?: Expr[]; line: number }
  | { kind: 'FuncDecl'; name: string; params: string[]; body: Stmt[]; line: number }
  | { kind: 'ExprStmt'; expr: Expr; line: number }
  | { kind: 'If'; test: Expr; consequent: Stmt; alternate?: Stmt; line: number }
  | { kind: 'While'; test: Expr; body: Stmt; line: number }
  | { kind: 'For'; init?: Stmt; test?: Expr; update?: Expr; body: Stmt; line: number }
  | { kind: 'Return'; value?: Expr; line: number }
  | { kind: 'Break'; line: number }
  | { kind: 'Continue'; line: number };

// ─── Parser ─────────────────────────────────────────────────────────────────

class Parser {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private next(): Token {
    return this.tokens[this.pos++];
  }

  private match(type: TokenType, value?: string): boolean {
    const t = this.peek();
    if (t.type !== type) return false;
    if (value !== undefined && t.value !== value) return false;
    this.pos++;
    return true;
  }

  private expect(type: TokenType, value?: string): Token {
    const t = this.peek();
    if (t.type !== type || (value !== undefined && t.value !== value)) {
      throw new ParseError(
        t.line,
        `Expected '${value ?? type}' but found '${t.value || 'end of file'}'`
      );
    }
    return this.next();
  }

  public parseProgram(): Stmt[] {
    const stmts: Stmt[] = [];
    while (this.peek().type !== 'EOF') {
      stmts.push(this.parseStatement());
    }
    return stmts;
  }

  private isTypeStart(): boolean {
    const t = this.peek();
    return t.type === 'IDENT' && TYPE_KEYWORDS.has(t.value);
  }

  private parseStatement(): Stmt {
    const t = this.peek();

    if (t.type === 'PUNC' && t.value === ';') {
      this.next();
      return { kind: 'Block', body: [], line: t.line };
    }

    if (t.type === 'PUNC' && t.value === '{') {
      return this.parseBlock();
    }

    if (t.type === 'IDENT' && t.value === 'if') {
      return this.parseIf();
    }

    if (t.type === 'IDENT' && t.value === 'while') {
      return this.parseWhile();
    }

    if (t.type === 'IDENT' && t.value === 'for') {
      return this.parseFor();
    }

    if (t.type === 'IDENT' && t.value === 'return') {
      this.next();
      if (this.match('PUNC', ';')) {
        return { kind: 'Return', line: t.line };
      }
      const value = this.parseExpression();
      this.expect('PUNC', ';');
      return { kind: 'Return', value, line: t.line };
    }

    if (t.type === 'IDENT' && t.value === 'break') {
      this.next();
      this.expect('PUNC', ';');
      return { kind: 'Break', line: t.line };
    }

    if (t.type === 'IDENT' && t.value === 'continue') {
      this.next();
      this.expect('PUNC', ';');
      return { kind: 'Continue', line: t.line };
    }

    // Type declaration: variable OR function
    if (this.isTypeStart()) {
      return this.parseDecl();
    }

    const expr = this.parseExpression();
    this.expect('PUNC', ';');
    return { kind: 'ExprStmt', expr, line: t.line };
  }

  private parseDecl(consumeSemicolon = true): Stmt {
    const startLine = this.peek().line;
    let varType = '';
    while (this.isTypeStart()) {
      varType = this.next().value;
    }

    const nameTok = this.expect('IDENT');

    // Function declaration: type name(...) { ... }
    if (this.peek().type === 'PUNC' && this.peek().value === '(') {
      // Distinguish `LiquidCrystal lcd(12, 11, ...);` / `DHT dht(2, DHT11);` / `Adafruit_SSD1306 oled(128, 64);` constructor from function decl
      if (
        varType === 'LiquidCrystal' ||
        varType === 'Servo' ||
        varType === 'DHT' ||
        varType === 'OLED' ||
        varType === 'SSD1306' ||
        varType === 'Adafruit_SSD1306'
      ) {
        this.next(); // '('
        const ctorArgs: Expr[] = [];
        if (!(this.peek().type === 'PUNC' && this.peek().value === ')')) {
          do {
            ctorArgs.push(this.parseExpression());
          } while (this.match('PUNC', ','));
        }
        this.expect('PUNC', ')');
        if (consumeSemicolon) this.expect('PUNC', ';');
        return { kind: 'VarDecl', varType, name: nameTok.value, ctorArgs, line: startLine };
      }

      this.next(); // '('
      const params: string[] = [];
      if (!(this.peek().type === 'PUNC' && this.peek().value === ')')) {
        do {
          while (this.isTypeStart()) this.next();
          const p = this.expect('IDENT');
          params.push(p.value);
        } while (this.match('PUNC', ','));
      }
      this.expect('PUNC', ')');
      const body = this.parseBlock();
      return { kind: 'FuncDecl', name: nameTok.value, params, body: body.body, line: startLine };
    }

    // Variable declaration: type name = expr;
    let init: Expr | undefined;
    if (this.match('OP', '=')) {
      init = this.parseExpression();
    }
    if (consumeSemicolon) {
      this.expect('PUNC', ';');
    }
    return { kind: 'VarDecl', varType, name: nameTok.value, init, line: startLine };
  }

  private parseBlock(): { kind: 'Block'; body: Stmt[]; line: number } {
    const open = this.expect('PUNC', '{');
    const body: Stmt[] = [];
    while (!(this.peek().type === 'PUNC' && this.peek().value === '}')) {
      if (this.peek().type === 'EOF') {
        throw new ParseError(open.line, "Unclosed '{' block");
      }
      body.push(this.parseStatement());
    }
    this.expect('PUNC', '}');
    return { kind: 'Block', body, line: open.line };
  }

  private parseIf(): Stmt {
    const tok = this.next(); // 'if'
    this.expect('PUNC', '(');
    const test = this.parseExpression();
    this.expect('PUNC', ')');
    const consequent = this.parseStatement();
    let alternate: Stmt | undefined;
    if (this.peek().type === 'IDENT' && this.peek().value === 'else') {
      this.next();
      alternate = this.parseStatement();
    }
    return { kind: 'If', test, consequent, alternate, line: tok.line };
  }

  private parseWhile(): Stmt {
    const tok = this.next(); // 'while'
    this.expect('PUNC', '(');
    const test = this.parseExpression();
    this.expect('PUNC', ')');
    const body = this.parseStatement();
    return { kind: 'While', test, body, line: tok.line };
  }

  private parseFor(): Stmt {
    const tok = this.next(); // 'for'
    this.expect('PUNC', '(');
    let init: Stmt | undefined;
    if (!(this.peek().type === 'PUNC' && this.peek().value === ';')) {
      if (this.isTypeStart()) {
        init = this.parseDecl(false);
      } else {
        init = { kind: 'ExprStmt', expr: this.parseExpression(), line: this.peek().line };
      }
    }
    this.expect('PUNC', ';');

    let test: Expr | undefined;
    if (!(this.peek().type === 'PUNC' && this.peek().value === ';')) {
      test = this.parseExpression();
    }
    this.expect('PUNC', ';');

    let update: Expr | undefined;
    if (!(this.peek().type === 'PUNC' && this.peek().value === ')')) {
      update = this.parseExpression();
    }
    this.expect('PUNC', ')');
    const body = this.parseStatement();
    return { kind: 'For', init, test, update, body, line: tok.line };
  }

  private parseExpression(): Expr {
    return this.parseAssignment();
  }

  private parseAssignment(): Expr {
    const left = this.parseLogicalOr();
    const t = this.peek();
    if (t.type === 'OP' && ['=', '+=', '-=', '*=', '/='].includes(t.value)) {
      if (left.kind !== 'Ident') {
        throw new ParseError(t.line, 'Left-hand side of assignment must be a variable');
      }
      this.next();
      const right = this.parseAssignment();
      return { kind: 'Assign', op: t.value, name: left.name, value: right, line: t.line };
    }
    return left;
  }

  private parseLogicalOr(): Expr {
    let left = this.parseLogicalAnd();
    while (this.peek().type === 'OP' && this.peek().value === '||') {
      const op = this.next();
      const right = this.parseLogicalAnd();
      left = { kind: 'Binary', op: op.value, left, right, line: op.line };
    }
    return left;
  }

  private parseLogicalAnd(): Expr {
    let left = this.parseEquality();
    while (this.peek().type === 'OP' && this.peek().value === '&&') {
      const op = this.next();
      const right = this.parseEquality();
      left = { kind: 'Binary', op: op.value, left, right, line: op.line };
    }
    return left;
  }

  private parseEquality(): Expr {
    let left = this.parseComparison();
    while (this.peek().type === 'OP' && (this.peek().value === '==' || this.peek().value === '!=')) {
      const op = this.next();
      const right = this.parseComparison();
      left = { kind: 'Binary', op: op.value, left, right, line: op.line };
    }
    return left;
  }

  private parseComparison(): Expr {
    let left = this.parseAdditive();
    while (
      this.peek().type === 'OP' &&
      ['<', '<=', '>', '>='].includes(this.peek().value)
    ) {
      const op = this.next();
      const right = this.parseAdditive();
      left = { kind: 'Binary', op: op.value, left, right, line: op.line };
    }
    return left;
  }

  private parseAdditive(): Expr {
    let left = this.parseMultiplicative();
    while (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.next();
      const right = this.parseMultiplicative();
      left = { kind: 'Binary', op: op.value, left, right, line: op.line };
    }
    return left;
  }

  private parseMultiplicative(): Expr {
    let left = this.parseUnary();
    while (
      this.peek().type === 'OP' &&
      (this.peek().value === '*' || this.peek().value === '/' || this.peek().value === '%')
    ) {
      const op = this.next();
      const right = this.parseUnary();
      left = { kind: 'Binary', op: op.value, left, right, line: op.line };
    }
    return left;
  }

  private parseUnary(): Expr {
    const t = this.peek();
    if (t.type === 'OP' && (t.value === '-' || t.value === '!' || t.value === '+')) {
      this.next();
      const arg = this.parseUnary();
      return { kind: 'Unary', op: t.value, arg, line: t.line };
    }
    if (t.type === 'OP' && (t.value === '++' || t.value === '--')) {
      this.next();
      const target = this.expect('IDENT');
      return { kind: 'Update', op: t.value as '++' | '--', name: target.value, prefix: true, line: t.line };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): Expr {
    const t = this.peek();

    if (t.type === 'NUMBER') {
      this.next();
      return { kind: 'Number', value: Number(t.value), line: t.line };
    }

    if (t.type === 'STRING') {
      this.next();
      return { kind: 'String', value: t.value, line: t.line };
    }

    if (t.type === 'PUNC' && t.value === '(') {
      this.next();
      const expr = this.parseExpression();
      this.expect('PUNC', ')');
      return expr;
    }

    if (t.type === 'IDENT') {
      this.next();
      if (t.value === 'true') return { kind: 'Bool', value: true, line: t.line };
      if (t.value === 'false') return { kind: 'Bool', value: false, line: t.line };

      // Member call: obj.method(args)
      if (this.match('PUNC', '.')) {
        const method = this.expect('IDENT');
        this.expect('PUNC', '(');
        const args = this.parseArgList();
        return { kind: 'Call', object: t.value, callee: method.value, args, line: t.line };
      }

      // Function call: fn(args)
      if (this.match('PUNC', '(')) {
        const args = this.parseArgList();
        return { kind: 'Call', callee: t.value, args, line: t.line };
      }

      // Postfix ++ / --
      if (this.peek().type === 'OP' && (this.peek().value === '++' || this.peek().value === '--')) {
        const op = this.next();
        return { kind: 'Update', op: op.value as '++' | '--', name: t.value, prefix: false, line: op.line };
      }

      return { kind: 'Ident', name: t.value, line: t.line };
    }

    throw new ParseError(t.line, `Unexpected token '${t.value || 'EOF'}'`);
  }

  private parseArgList(): Expr[] {
    const args: Expr[] = [];
    if (!(this.peek().type === 'PUNC' && this.peek().value === ')')) {
      do {
        args.push(this.parseExpression());
      } while (this.match('PUNC', ','));
    }
    this.expect('PUNC', ')');
    return args;
  }
}

// ─── Syntax Validator ───────────────────────────────────────────────────────

export function validateArduinoCode(code: string): SyntaxErrorInfo[] {
  try {
    const tokens = tokenize(code);
    const parser = new Parser(tokens);
    const stmts = parser.parseProgram();
    const hasSetup = stmts.some((s) => s.kind === 'FuncDecl' && s.name === 'setup');
    const hasLoop = stmts.some((s) => s.kind === 'FuncDecl' && s.name === 'loop');
    const errs: SyntaxErrorInfo[] = [];
    if (!hasSetup) {
      errs.push({ line: 1, message: 'Missing required void setup() { ... } function' });
    }
    if (!hasLoop) {
      errs.push({ line: 1, message: 'Missing required void loop() { ... } function' });
    }
    return errs;
  } catch (err) {
    if (err instanceof ParseError) {
      return [{ line: err.line, message: err.message }];
    }
    return [{ line: 1, message: (err as Error).message }];
  }
}

// ─── Async Non-Blocking Interpreter ─────────────────────────────────────────

type RuntimeVal = number | string | boolean;

class ReturnSignal {
  public value?: RuntimeVal;
  constructor(value?: RuntimeVal) {
    this.value = value;
  }
}
class BreakSignal {}
class ContinueSignal {}

export type ExecutionSpeed = 0.25 | 0.5 | 1 | 2;

export interface DebugState {
  currentLine: number | null;
  paused: boolean;
  variables: Record<string, string | number | boolean>;
}

const BUILTIN_CONSTANT_NAMES = new Set<string>([
  'HIGH',
  'LOW',
  'INPUT',
  'OUTPUT',
  'INPUT_PULLUP',
  'LED_BUILTIN',
  'DHT11',
  'A0',
  'A1',
  'A2',
  'A3',
  'A4',
  'A5',
  'D0',
  'D1',
  'D2',
  'D3',
  'D4',
  'D5',
  'D6',
  'D7',
  'D8',
  'D9',
  'D10',
  'D11',
  'D12',
  'D13',
]);

export class ArduinoInterpreter {
  private running = false;
  private abortController: AbortController | null = null;
  private startTime = 0;
  private stepsSinceYield = 0;

  private globals = new Map<string, RuntimeVal>();
  private hiddenGlobals = new Set<string>();
  private functions = new Map<string, { params: string[]; body: Stmt[] }>();
  private bridge: ArduinoHardwareBridge;
  private onError: (err: SyntaxErrorInfo) => void;
  private onDebugStateChange?: (state: DebugState) => void;

  // Debugger state
  private paused = false;
  private stepping = false;
  private currentLine: number | null = null;
  private breakpoints = new Set<number>();
  private executionSpeed: ExecutionSpeed = 1;
  private pauseResolver: (() => void) | null = null;
  private paceResolver: (() => void) | null = null;
  private lastVariables: Record<string, RuntimeVal> = {};
  private lastEmitTime = 0;
  private serialInputQueue: string[] = [];

  constructor(
    bridge: ArduinoHardwareBridge,
    onError: (err: SyntaxErrorInfo) => void,
    onDebugStateChange?: (state: DebugState) => void
  ) {
    this.bridge = bridge;
    this.onError = onError;
    this.onDebugStateChange = onDebugStateChange;
  }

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
    this.executionSpeed = multiplier;
  }

  public pushSerialInput(text: string): void {
    this.serialInputQueue.push(text);
  }

  public pause(): void {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.stepping = false;
    // Wake any inter-statement pacing sleep so pause feels instantaneous
    if (this.paceResolver) {
      const wake = this.paceResolver;
      this.paceResolver = null;
      wake();
    }
    this.emitCurrentSnapshot(true);
  }

  public resume(): void {
    if (!this.running) return;
    this.paused = false;
    this.stepping = false;
    if (this.pauseResolver) {
      const wake = this.pauseResolver;
      this.pauseResolver = null;
      wake();
    }
    this.emitCurrentSnapshot(true);
  }

  public stepOver(): void {
    if (!this.running) return;
    this.stepping = true;
    this.paused = false;
    if (this.pauseResolver) {
      const wake = this.pauseResolver;
      this.pauseResolver = null;
      wake();
    }
  }

  public stop(): void {
    this.running = false;
    this.paused = false;
    this.stepping = false;
    this.currentLine = null;
    this.lastVariables = {};
    this.serialInputQueue = [];
    if (this.pauseResolver) {
      const wake = this.pauseResolver;
      this.pauseResolver = null;
      wake();
    }
    if (this.paceResolver) {
      const wake = this.paceResolver;
      this.paceResolver = null;
      wake();
    }
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.onDebugStateChange?.({
      currentLine: null,
      paused: false,
      variables: {},
    });
  }

  public async start(code: string): Promise<void> {
    this.stop();

    let ast: Stmt[];
    try {
      const tokens = tokenize(code);
      const parser = new Parser(tokens);
      ast = parser.parseProgram();
    } catch (err) {
      if (err instanceof ParseError) {
        this.onError({ line: err.line, message: err.message });
      } else {
        this.onError({ line: 1, message: (err as Error).message });
      }
      return;
    }

    this.globals.clear();
    this.hiddenGlobals.clear();
    this.functions.clear();
    this.seedConstants();

    this.running = true;
    this.paused = false;
    this.stepping = false;
    this.currentLine = null;
    this.lastVariables = {};
    this.serialInputQueue = [];
    this.lastEmitTime = 0;
    this.abortController = new AbortController();
    this.startTime = performance.now();
    this.stepsSinceYield = 0;

    const signal = this.abortController.signal;

    try {
      // Register functions and evaluate global variables
      for (const stmt of ast) {
        if (stmt.kind === 'FuncDecl') {
          this.functions.set(stmt.name, { params: stmt.params, body: stmt.body });
        } else {
          await this.execStmt(stmt, this.globals, signal);
        }
      }

      const setupFn = this.functions.get('setup');
      const loopFn = this.functions.get('loop');

      if (!setupFn) {
        this.onError({ line: 1, message: 'Missing void setup() function' });
        this.stop();
        return;
      }

      // Run setup() once
      const setupScope = new Map<string, RuntimeVal>();
      await this.execBlock(setupFn.body, setupScope, signal);

      // Run loop() continuously while running
      while (this.running && !signal.aborted && loopFn) {
        const loopScope = new Map<string, RuntimeVal>();
        await this.execBlock(loopFn.body, loopScope, signal);
        // Always yield briefly between loop iterations so UI & 3D render stay at 60fps
        await this.asyncSleep(16, signal);
      }
    } catch (err) {
      if (signal.aborted || !this.running) return;
      if (err instanceof ParseError) {
        this.onError({ line: err.line, message: err.message });
      } else {
        this.onError({ line: 1, message: (err as Error).message });
      }
      this.stop();
    }
  }

  private seedConstants(): void {
    this.globals.set('HIGH', 1);
    this.globals.set('LOW', 0);
    this.globals.set('INPUT', 'INPUT');
    this.globals.set('OUTPUT', 'OUTPUT');
    this.globals.set('INPUT_PULLUP', 'INPUT_PULLUP');
    this.globals.set('LED_BUILTIN', 13);
    this.globals.set('DHT11', 11);
    this.globals.set('A0', 14);
    this.globals.set('A1', 15);
    this.globals.set('A2', 16);
    this.globals.set('A3', 17);
    this.globals.set('A4', 18);
    this.globals.set('A5', 19);
    for (let i = 0; i <= 13; i++) {
      this.globals.set(`D${i}`, i);
    }
  }

  private asyncSleep(ms: number, signal: AbortSignal): Promise<void> {
    if (signal.aborted || !this.running) return Promise.resolve();
    const clamped = Math.max(1, Math.min(30000, ms));
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      }, clamped);
      const onAbort = () => {
        window.clearTimeout(timer);
        resolve();
      };
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  private async tickGuard(signal: AbortSignal): Promise<void> {
    if (signal.aborted || !this.running) {
      throw new Error('ABORTED');
    }
    this.stepsSinceYield++;
    if (this.stepsSinceYield > 120) {
      this.stepsSinceYield = 0;
      await this.asyncSleep(8, signal);
    }
  }

  private getVar(name: string, local: Map<string, RuntimeVal>): RuntimeVal {
    if (local.has(name)) return local.get(name)!;
    if (this.globals.has(name)) return this.globals.get(name)!;
    return 0;
  }

  private setVar(name: string, val: RuntimeVal, local: Map<string, RuntimeVal>): void {
    if (local.has(name)) {
      local.set(name, val);
    } else if (this.globals.has(name)) {
      this.globals.set(name, val);
    } else {
      local.set(name, val);
    }
  }

  private collectVariables(scope: Map<string, RuntimeVal>): Record<string, RuntimeVal> {
    const vars: Record<string, RuntimeVal> = {};
    for (const [k, v] of this.globals.entries()) {
      if (!BUILTIN_CONSTANT_NAMES.has(k) && !this.hiddenGlobals.has(k)) {
        vars[k] = v;
      }
    }
    if (scope !== this.globals) {
      for (const [k, v] of scope.entries()) {
        if (!BUILTIN_CONSTANT_NAMES.has(k)) {
          vars[k] = v;
        }
      }
    }
    return vars;
  }

  private emitDebugState(scope: Map<string, RuntimeVal>, force = false): void {
    this.lastVariables = this.collectVariables(scope);
    this.emitCurrentSnapshot(force);
  }

  private emitCurrentSnapshot(force = false): void {
    if (!this.onDebugStateChange) return;
    const now = performance.now();
    if (!force && !this.paused && !this.stepping && now - this.lastEmitTime < 35) {
      return;
    }
    this.lastEmitTime = now;
    this.onDebugStateChange({
      currentLine: this.currentLine,
      paused: this.paused,
      variables: { ...this.lastVariables },
    });
  }

  private waitWhilePaused(signal: AbortSignal): Promise<void> {
    if (!this.paused || signal.aborted || !this.running) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const onAbort = () => {
        this.pauseResolver = null;
        resolve();
      };
      signal.addEventListener('abort', onAbort, { once: true });
      this.pauseResolver = () => {
        signal.removeEventListener('abort', onAbort);
        this.pauseResolver = null;
        resolve();
      };
    });
  }

  private paceSleep(ms: number, signal: AbortSignal): Promise<void> {
    if (ms <= 0 || signal.aborted || !this.running || this.paused || this.stepping) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const finish = () => {
        signal.removeEventListener('abort', onAbort);
        this.paceResolver = null;
        resolve();
      };
      const timer = window.setTimeout(finish, ms);
      const onAbort = () => {
        window.clearTimeout(timer);
        finish();
      };
      this.paceResolver = () => {
        window.clearTimeout(timer);
        finish();
      };
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  private async debugHookBeforeStmt(stmt: Stmt, scope: Map<string, RuntimeVal>, signal: AbortSignal): Promise<void> {
    if (stmt.kind === 'Block' || stmt.kind === 'FuncDecl') return;
    if (stmt.kind === 'VarDecl' && (stmt.varType === 'LiquidCrystal' || stmt.varType === 'Servo')) {
      return;
    }

    this.currentLine = stmt.line;

    if (this.stepping) {
      this.stepping = false;
      this.paused = true;
    } else if (this.breakpoints.has(stmt.line)) {
      this.paused = true;
    }

    if (this.paused) {
      this.emitDebugState(scope, true);
      await this.waitWhilePaused(signal);
      if (signal.aborted || !this.running) {
        throw new Error('ABORTED');
      }
      this.emitDebugState(scope, true);
    } else {
      this.emitDebugState(scope, false);
      const paceMs =
        this.executionSpeed === 0.25
          ? 180
          : this.executionSpeed === 0.5
          ? 75
          : this.executionSpeed === 1
          ? 14
          : 0;
      if (paceMs > 0) {
        await this.paceSleep(paceMs, signal);
        if (signal.aborted || !this.running) {
          throw new Error('ABORTED');
        }
        // If user clicked Pause during paceSleep, pause cleanly before executing this line
        if (this.paused) {
          this.emitDebugState(scope, true);
          await this.waitWhilePaused(signal);
          if (signal.aborted || !this.running) {
            throw new Error('ABORTED');
          }
          this.emitDebugState(scope, true);
        }
      }
    }
  }

  private async execBlock(stmts: Stmt[], scope: Map<string, RuntimeVal>, signal: AbortSignal): Promise<void> {
    for (const stmt of stmts) {
      await this.tickGuard(signal);
      await this.execStmt(stmt, scope, signal);
    }
  }

  private async execStmt(stmt: Stmt, scope: Map<string, RuntimeVal>, signal: AbortSignal): Promise<void> {
    await this.tickGuard(signal);
    await this.debugHookBeforeStmt(stmt, scope, signal);

    switch (stmt.kind) {
      case 'Block': {
        await this.execBlock(stmt.body, scope, signal);
        return;
      }
      case 'VarDecl': {
        if (stmt.varType === 'LiquidCrystal' || stmt.varType === 'Servo') {
          this.hiddenGlobals.add(stmt.name);
        }
        let val: RuntimeVal = 0;
        if (stmt.varType === 'String') val = '';
        else if (stmt.varType === 'bool' || stmt.varType === 'boolean') val = false;
        if (stmt.init) {
          val = await this.evalExpr(stmt.init, scope, signal);
        }
        scope.set(stmt.name, val);
        this.emitDebugState(scope, this.stepping);
        return;
      }
      case 'ExprStmt': {
        await this.evalExpr(stmt.expr, scope, signal);
        this.emitDebugState(scope, this.stepping);
        return;
      }
      case 'If': {
        const cond = await this.evalExpr(stmt.test, scope, signal);
        if (Boolean(cond)) {
          await this.execStmt(stmt.consequent, scope, signal);
        } else if (stmt.alternate) {
          await this.execStmt(stmt.alternate, scope, signal);
        }
        return;
      }
      case 'While': {
        while (this.running && !signal.aborted) {
          const cond = await this.evalExpr(stmt.test, scope, signal);
          if (!Boolean(cond)) break;
          try {
            await this.execStmt(stmt.body, scope, signal);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return;
      }
      case 'For': {
        if (stmt.init) await this.execStmt(stmt.init, scope, signal);
        while (this.running && !signal.aborted) {
          if (stmt.test) {
            const cond = await this.evalExpr(stmt.test, scope, signal);
            if (!Boolean(cond)) break;
          }
          try {
            await this.execStmt(stmt.body, scope, signal);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) {
              if (stmt.update) await this.evalExpr(stmt.update, scope, signal);
              continue;
            }
            throw sig;
          }
          if (stmt.update) await this.evalExpr(stmt.update, scope, signal);
        }
        return;
      }
      case 'Return': {
        const val = stmt.value ? await this.evalExpr(stmt.value, scope, signal) : undefined;
        throw new ReturnSignal(val);
      }
      case 'Break':
        throw new BreakSignal();
      case 'Continue':
        throw new ContinueSignal();
      case 'FuncDecl':
        return;
    }
  }

  private async evalExpr(expr: Expr, scope: Map<string, RuntimeVal>, signal: AbortSignal): Promise<RuntimeVal> {
    switch (expr.kind) {
      case 'Number':
        return expr.value;
      case 'String':
        return expr.value;
      case 'Bool':
        return expr.value;
      case 'Ident':
        return this.getVar(expr.name, scope);
      case 'Unary': {
        const v = await this.evalExpr(expr.arg, scope, signal);
        if (expr.op === '-') return -Number(v);
        if (expr.op === '+') return Number(v);
        if (expr.op === '!') return !Boolean(v);
        return v;
      }
      case 'Update': {
        const oldVal = Number(this.getVar(expr.name, scope));
        const newVal = expr.op === '++' ? oldVal + 1 : oldVal - 1;
        this.setVar(expr.name, newVal, scope);
        return expr.prefix ? newVal : oldVal;
      }
      case 'Assign': {
        const rhs = await this.evalExpr(expr.value, scope, signal);
        if (expr.op === '=') {
          this.setVar(expr.name, rhs, scope);
          return rhs;
        }
        const curr = this.getVar(expr.name, scope);
        let next: RuntimeVal = rhs;
        if (expr.op === '+=') {
          next = typeof curr === 'string' || typeof rhs === 'string'
            ? String(curr) + String(rhs)
            : Number(curr) + Number(rhs);
        } else if (expr.op === '-=') next = Number(curr) - Number(rhs);
        else if (expr.op === '*=') next = Number(curr) * Number(rhs);
        else if (expr.op === '/=') next = Number(rhs) === 0 ? 0 : Number(curr) / Number(rhs);
        this.setVar(expr.name, next, scope);
        return next;
      }
      case 'Binary': {
        if (expr.op === '&&') {
          const l = await this.evalExpr(expr.left, scope, signal);
          if (!Boolean(l)) return false;
          return Boolean(await this.evalExpr(expr.right, scope, signal));
        }
        if (expr.op === '||') {
          const l = await this.evalExpr(expr.left, scope, signal);
          if (Boolean(l)) return true;
          return Boolean(await this.evalExpr(expr.right, scope, signal));
        }
        const l = await this.evalExpr(expr.left, scope, signal);
        const r = await this.evalExpr(expr.right, scope, signal);
        switch (expr.op) {
          case '+':
            return typeof l === 'string' || typeof r === 'string'
              ? String(l) + String(r)
              : Number(l) + Number(r);
          case '-':
            return Number(l) - Number(r);
          case '*':
            return Number(l) * Number(r);
          case '/':
            return Number(r) === 0 ? 0 : Number(l) / Number(r);
          case '%':
            return Number(r) === 0 ? 0 : Number(l) % Number(r);
          case '==':
            return l == r;
          case '!=':
            return l != r;
          case '<':
            return Number(l) < Number(r);
          case '<=':
            return Number(l) <= Number(r);
          case '>':
            return Number(l) > Number(r);
          case '>=':
            return Number(l) >= Number(r);
          default:
            return 0;
        }
      }
      case 'Call': {
        const args: RuntimeVal[] = [];
        for (const a of expr.args) {
          args.push(await this.evalExpr(a, scope, signal));
        }
        return this.invokeCall(expr.object, expr.callee, args, signal, scope);
      }
    }
  }

  private async invokeCall(
    obj: string | undefined,
    fn: string,
    args: RuntimeVal[],
    signal: AbortSignal,
    scope?: Map<string, RuntimeVal>
  ): Promise<RuntimeVal> {
    // Object method calls
    if (obj) {
      if (obj === 'Serial') {
        if (fn === 'begin') {
          this.bridge.serialBegin(Number(args[0] ?? 9600));
          return 0;
        }
        if (fn === 'print') {
          this.bridge.serialPrint(String(args[0] ?? ''), false);
          return 0;
        }
        if (fn === 'println') {
          this.bridge.serialPrint(String(args[0] ?? ''), true);
          return 0;
        }
        if (fn === 'available') {
          return this.serialInputQueue.length;
        }
        if (fn === 'readString' || fn === 'readStringUntil') {
          const next = this.serialInputQueue.shift();
          return next !== undefined ? next : '';
        }
        if (fn === 'parseInt') {
          const next = this.serialInputQueue.shift();
          if (next === undefined) return 0;
          const m = next.match(/-?\d+/);
          return m ? parseInt(m[0], 10) : 0;
        }
        if (fn === 'parseFloat') {
          const next = this.serialInputQueue.shift();
          if (next === undefined) return 0;
          const m = next.match(/-?\d+(?:\.\d+)?/);
          return m ? parseFloat(m[0]) : 0;
        }
        if (fn === 'read') {
          if (this.serialInputQueue.length === 0) return -1;
          const head = this.serialInputQueue[0];
          if (head.length === 0) {
            this.serialInputQueue.shift();
            return 10; // '\n'
          }
          const code = head.charCodeAt(0);
          const rest = head.slice(1);
          if (rest.length === 0) this.serialInputQueue.shift();
          else this.serialInputQueue[0] = rest;
          return code;
        }
      }

      if (obj === 'lcd' || obj.toLowerCase().includes('lcd')) {
        if (fn === 'begin') return 0;
        if (fn === 'clear') {
          this.bridge.lcdClear();
          return 0;
        }
        if (fn === 'setCursor') {
          this.bridge.lcdSetCursor(Number(args[0] ?? 0), Number(args[1] ?? 0));
          return 0;
        }
        if (fn === 'print') {
          this.bridge.lcdPrint(String(args[0] ?? ''));
          return 0;
        }
      }

      // OLED 128x64 I2C Display methods
      if (obj === 'oled' || obj.toLowerCase().includes('oled') || obj.toLowerCase().includes('display')) {
        if (fn === 'begin' || fn === 'setTextSize' || fn === 'setTextColor') return 0;
        if (fn === 'clear' || fn === 'clearDisplay') {
          this.bridge.oledClear();
          return 0;
        }
        if (fn === 'setCursor') {
          this.bridge.oledSetCursor(Number(args[0] ?? 0), Number(args[1] ?? 0));
          return 0;
        }
        if (fn === 'print') {
          this.bridge.oledPrint(String(args[0] ?? ''));
          return 0;
        }
        if (fn === 'println') {
          this.bridge.oledPrint(`${String(args[0] ?? '')}\n`);
          return 0;
        }
        if (fn === 'drawRect') {
          this.bridge.oledDrawRect(
            Number(args[0] ?? 0),
            Number(args[1] ?? 0),
            Number(args[2] ?? 10),
            Number(args[3] ?? 10)
          );
          return 0;
        }
        if (fn === 'drawCircle') {
          this.bridge.oledDrawCircle(
            Number(args[0] ?? 0),
            Number(args[1] ?? 0),
            Number(args[2] ?? 5)
          );
          return 0;
        }
        if (fn === 'drawLine') {
          this.bridge.oledDrawLine(
            Number(args[0] ?? 0),
            Number(args[1] ?? 0),
            Number(args[2] ?? 10),
            Number(args[3] ?? 10)
          );
          return 0;
        }
        if (fn === 'display') {
          this.bridge.oledDisplay();
          return 0;
        }
      }

      // DHT11 Temperature & Humidity Sensor methods
      if (obj === 'dht' || obj.toLowerCase().includes('dht')) {
        if (fn === 'begin') return 0;
        if (fn === 'readTemperature') {
          const pin = args.length > 0 ? resolveArduinoPin(args[0]) : undefined;
          return this.bridge.dhtReadTemperature(pin);
        }
        if (fn === 'readHumidity') {
          const pin = args.length > 0 ? resolveArduinoPin(args[0]) : undefined;
          return this.bridge.dhtReadHumidity(pin);
        }
      }

      // Servo methods
      if (fn === 'attach') {
        this.bridge.servoAttach(obj, resolveArduinoPin(args[0]));
        return 0;
      }
      if (fn === 'write') {
        this.bridge.servoWrite(obj, Number(args[0] ?? 0));
        return 0;
      }

      // String variable helper methods (e.g. cmd.trim(), cmd.toInt(), cmd.equals("ON"))
      if (scope) {
        const varVal = this.getVar(obj, scope);
        if (typeof varVal === 'string') {
          if (fn === 'trim') {
            const trimmed = varVal.trim();
            this.setVar(obj, trimmed, scope);
            return trimmed;
          }
          if (fn === 'toInt') {
            const n = parseInt(varVal, 10);
            return Number.isNaN(n) ? 0 : n;
          }
          if (fn === 'toFloat') {
            const n = parseFloat(varVal);
            return Number.isNaN(n) ? 0 : n;
          }
          if (fn === 'length') return varVal.length;
          if (fn === 'toUpperCase') return varVal.toUpperCase();
          if (fn === 'toLowerCase') return varVal.toLowerCase();
          if (fn === 'equals') return varVal === String(args[0] ?? '');
          if (fn === 'startsWith') return varVal.startsWith(String(args[0] ?? ''));
          if (fn === 'indexOf') return varVal.indexOf(String(args[0] ?? ''));
        }
      }
      return 0;
    }

    // Built-in Arduino functions
    switch (fn) {
      case 'pinMode': {
        const pin = resolveArduinoPin(args[0]);
        const rawMode = String(args[1] ?? 'OUTPUT');
        const mode: PinMode =
          rawMode === 'INPUT' || rawMode === 'INPUT_PULLUP' || rawMode === 'OUTPUT'
            ? rawMode
            : 'OUTPUT';
        this.bridge.pinMode(pin, mode);
        return 0;
      }
      case 'digitalWrite': {
        const pin = resolveArduinoPin(args[0]);
        const val: 0 | 1 = Number(args[1]) ? 1 : 0;
        this.bridge.digitalWrite(pin, val);
        return 0;
      }
      case 'digitalRead': {
        const pin = resolveArduinoPin(args[0]);
        return this.bridge.digitalRead(pin);
      }
      case 'analogWrite': {
        const pin = resolveArduinoPin(args[0]);
        const val = Math.max(0, Math.min(255, Math.round(Number(args[1] ?? 0))));
        this.bridge.analogWrite(pin, val);
        return 0;
      }
      case 'analogRead': {
        const pin = resolveArduinoPin(args[0]);
        return this.bridge.analogRead(pin);
      }
      case 'delay': {
        const rawMs = Number(args[0] ?? 0);
        const scaledMs = rawMs / this.executionSpeed;
        const effectiveMs = this.stepping ? Math.min(scaledMs, 120) : scaledMs;
        await this.asyncSleep(effectiveMs, signal);
        return 0;
      }
      case 'delayMicroseconds': {
        const us = Number(args[0] ?? 0);
        if (us >= 1000) {
          const scaledMs = (us / 1000) / this.executionSpeed;
          const effectiveMs = this.stepping ? Math.min(scaledMs, 120) : scaledMs;
          await this.asyncSleep(effectiveMs, signal);
        }
        return 0;
      }
      case 'tone': {
        const pin = resolveArduinoPin(args[0]);
        const freq = Number(args[1] ?? 440);
        const dur = args[2] !== undefined ? Number(args[2]) : undefined;
        this.bridge.tone(pin, freq, dur);
        return 0;
      }
      case 'noTone': {
        const pin = resolveArduinoPin(args[0]);
        this.bridge.noTone(pin);
        return 0;
      }
      case 'readUltrasonic': {
        const trig = resolveArduinoPin(args[0]);
        const echo = resolveArduinoPin(args[1]);
        return this.bridge.readUltrasonic(trig, echo);
      }
      case 'displayDigit': {
        const num = Number(args[0] ?? -1);
        const dp = args.length > 1 ? Boolean(args[1]) : false;
        this.bridge.displayDigit(num, dp);
        return 0;
      }
      case 'map': {
        const x = Number(args[0] ?? 0);
        const inMin = Number(args[1] ?? 0);
        const inMax = Number(args[2] ?? 1023);
        const outMin = Number(args[3] ?? 0);
        const outMax = Number(args[4] ?? 255);
        if (inMax === inMin) return outMin;
        return Math.round(((x - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin);
      }
      case 'constrain': {
        const x = Number(args[0] ?? 0);
        const a = Number(args[1] ?? 0);
        const b = Number(args[2] ?? 255);
        return Math.max(a, Math.min(b, x));
      }
      case 'abs':
        return Math.abs(Number(args[0] ?? 0));
      case 'min':
        return Math.min(Number(args[0] ?? 0), Number(args[1] ?? 0));
      case 'max':
        return Math.max(Number(args[0] ?? 0), Number(args[1] ?? 0));
      case 'millis':
        return Math.floor(performance.now() - this.startTime);
      case 'micros':
        return Math.floor((performance.now() - this.startTime) * 1000);
      case 'random': {
        if (args.length === 1) return Math.floor(Math.random() * Number(args[0]));
        const lo = Number(args[0] ?? 0);
        const hi = Number(args[1] ?? 100);
        return Math.floor(lo + Math.random() * (hi - lo));
      }
      case 'String':
        return String(args[0] ?? '');
      case 'int':
        return Math.trunc(Number(args[0] ?? 0));
      case 'float':
        return Number(args[0] ?? 0);
    }

    // User-defined function
    const userFn = this.functions.get(fn);
    if (userFn) {
      const fnScope = new Map<string, RuntimeVal>();
      userFn.params.forEach((p, idx) => {
        fnScope.set(p, args[idx] ?? 0);
      });
      try {
        await this.execBlock(userFn.body, fnScope, signal);
      } catch (sig) {
        if (sig instanceof ReturnSignal) {
          return sig.value ?? 0;
        }
        throw sig;
      }
    }

    return 0;
  }
}

// ─── Visual Block-to-C++ Generator ──────────────────────────────────────────

function hasBlock(blocks: CodeBlock[] | undefined, predicate: (b: CodeBlock) => boolean): boolean {
  if (!blocks) return false;
  for (const b of blocks) {
    if (predicate(b)) return true;
    if (hasBlock(b.thenBlocks, predicate)) return true;
    if (hasBlock(b.elseBlocks, predicate)) return true;
    if (hasBlock(b.bodyBlocks, predicate)) return true;
  }
  return false;
}

function renderBlockLines(block: CodeBlock, indent: string, scopeVars: Set<string>): string[] {
  const p = block.params;
  switch (block.kind) {
    case 'pinMode':
      return [`${indent}pinMode(${p.pin ?? 13}, ${p.mode ?? 'OUTPUT'});`];
    case 'digitalWrite':
      return [`${indent}digitalWrite(${p.pin ?? 13}, ${p.value ?? 'HIGH'});`];
    case 'analogWrite':
      return [`${indent}analogWrite(${p.pin ?? 9}, ${p.value ?? 128});`];
    case 'delay':
      return [`${indent}delay(${p.ms ?? 500});`];
    case 'servoAttach':
      return [`${indent}servo.attach(${p.pin ?? 9});`];
    case 'servoWrite':
      return [`${indent}servo.write(${p.angle ?? 90});`];
    case 'tone':
      return [`${indent}tone(${p.pin ?? 8}, ${p.freq ?? 440});`];
    case 'noTone':
      return [`${indent}noTone(${p.pin ?? 8});`];
    case 'lcdClear':
      return [`${indent}lcd.clear();`];
    case 'lcdCursor':
      return [`${indent}lcd.setCursor(${p.col ?? 0}, ${p.row ?? 0});`];
    case 'lcdPrint': {
      const txt = String(p.text ?? 'Hello!');
      const isExpr = txt.startsWith('=') || /^[a-zA-Z_]\w*$/.test(txt);
      const arg = txt.startsWith('=') ? txt.slice(1).trim() : isExpr ? txt : `"${txt}"`;
      return [`${indent}lcd.print(${arg});`];
    }
    case 'serialBegin':
      return [`${indent}Serial.begin(${p.baud ?? 9600});`];
    case 'serialPrint': {
      const txt = String(p.text ?? 'Hello');
      const isExpr = txt.startsWith('=') || /^[a-zA-Z_]\w*$/.test(txt);
      const arg = txt.startsWith('=') ? txt.slice(1).trim() : isExpr ? txt : `"${txt}"`;
      return [`${indent}Serial.println(${arg});`];
    }
    case 'readUltrasonic': {
      const varName = String(p.varName ?? 'dist').trim() || 'dist';
      const decl = scopeVars.has(varName) ? '' : 'int ';
      scopeVars.add(varName);
      return [`${indent}${decl}${varName} = readUltrasonic(${p.trig ?? 7}, ${p.echo ?? 6});`];
    }
    case 'readAnalog': {
      const varName = String(p.varName ?? 'val').trim() || 'val';
      const decl = scopeVars.has(varName) ? '' : 'int ';
      scopeVars.add(varName);
      return [`${indent}${decl}${varName} = analogRead(${p.pin ?? 'A0'});`];
    }
    case 'readDigital': {
      const varName = String(p.varName ?? 'btn').trim() || 'btn';
      const decl = scopeVars.has(varName) ? '' : 'int ';
      scopeVars.add(varName);
      return [`${indent}${decl}${varName} = digitalRead(${p.pin ?? 2});`];
    }
    case 'mapVar': {
      const outVar = String(p.outVar ?? 'out').trim() || 'out';
      const inVar = String(p.inVar ?? 'val').trim() || 'val';
      const decl = scopeVars.has(outVar) ? '' : 'int ';
      scopeVars.add(outVar);
      return [
        `${indent}${decl}${outVar} = map(${inVar}, ${p.inMin ?? 0}, ${p.inMax ?? 1023}, ${p.outMin ?? 0}, ${p.outMax ?? 180});`,
      ];
    }
    case 'setVar': {
      const varName = String(p.varName ?? 'x').trim() || 'x';
      const val = p.value ?? 0;
      const decl = scopeVars.has(varName) ? '' : 'int ';
      scopeVars.add(varName);
      return [`${indent}${decl}${varName} = ${val};`];
    }
    case 'ifBlock': {
      const cond = String(p.condition ?? 'dist < 20');
      const lines = [`${indent}if (${cond}) {`];
      const thenVars = new Set(scopeVars);
      for (const tb of block.thenBlocks ?? []) {
        lines.push(...renderBlockLines(tb, indent + '  ', thenVars));
      }
      if (block.elseBlocks && block.elseBlocks.length > 0) {
        lines.push(`${indent}} else {`);
        const elseVars = new Set(scopeVars);
        for (const eb of block.elseBlocks) {
          lines.push(...renderBlockLines(eb, indent + '  ', elseVars));
        }
      }
      lines.push(`${indent}}`);
      return lines;
    }
    case 'forLoop': {
      const iterVar = String(p.varName ?? 'i').trim() || 'i';
      const count = p.count ?? 5;
      const lines = [`${indent}for (int ${iterVar} = 0; ${iterVar} < ${count}; ${iterVar}++) {`];
      const bodyVars = new Set(scopeVars);
      bodyVars.add(iterVar);
      for (const bb of block.bodyBlocks ?? []) {
        lines.push(...renderBlockLines(bb, indent + '  ', bodyVars));
      }
      lines.push(`${indent}}`);
      return lines;
    }
    case 'comment':
      return [`${indent}// ${p.text ?? 'Note'}`];
    default:
      return [];
  }
}

export function blocksToArduinoCode(blocks: CodeBlock[]): string {
  const usesServo = hasBlock(blocks, (b) => b.kind === 'servoAttach' || b.kind === 'servoWrite');
  const usesLcd = hasBlock(blocks, (b) => b.kind === 'lcdClear' || b.kind === 'lcdCursor' || b.kind === 'lcdPrint');

  const lines: string[] = [];
  if (usesServo) {
    lines.push('#include <Servo.h>');
    lines.push('Servo servo;');
  }
  if (usesLcd) {
    lines.push('#include <LiquidCrystal.h>');
    lines.push('LiquidCrystal lcd(12, 11, 5, 4, 3, 2);');
  }
  if (lines.length > 0) lines.push('');

  const setupBlocks = blocks.filter((b) => b.section === 'setup');
  const loopBlocks = blocks.filter((b) => b.section === 'loop');

  lines.push('void setup() {');
  if (setupBlocks.length === 0) {
    lines.push('  Serial.begin(9600);');
  } else {
    const setupVars = new Set<string>();
    for (const b of setupBlocks) {
      lines.push(...renderBlockLines(b, '  ', setupVars));
    }
  }
  lines.push('}');
  lines.push('');
  lines.push('void loop() {');
  if (loopBlocks.length === 0) {
    lines.push('  delay(100);');
  } else {
    const loopVars = new Set<string>();
    for (const b of loopBlocks) {
      lines.push(...renderBlockLines(b, '  ', loopVars));
    }
  }
  lines.push('}');

  return lines.join('\n');
}

const ULTRASONIC_INO_HELPER = `// HC-SR04 Ultrasonic Sensor Helper (auto-included for Arduino IDE)
int readUltrasonic(int trigPin, int echoPin) {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  long duration = pulseIn(echoPin, HIGH, 30000);
  if (duration == 0) return 400;
  return int(duration * 0.034 / 2.0);
}`;

/**
 * Prepares a real-hardware-ready `.ino` sketch from the current editor code.
 * Automatically injects a standard `pulseIn` implementation of `readUltrasonic(trigPin, echoPin)`
 * when `readUltrasonic(...)` is called and not already defined in the sketch.
 */
export function exportArduinoIno(code: string): string {
  const usesUltrasonic = /\breadUltrasonic\s*\(/.test(code);
  const alreadyDefined = /\b(?:int|long|float|double)\s+readUltrasonic\s*\(/.test(code);
  if (!usesUltrasonic || alreadyDefined) {
    return code;
  }

  const setupMatch = code.match(/\bvoid\s+setup\s*\(/);
  if (setupMatch && setupMatch.index !== undefined) {
    const idx = setupMatch.index;
    return `${code.slice(0, idx)}${ULTRASONIC_INO_HELPER}\n\n${code.slice(idx)}`;
  }

  return `${code.trimEnd()}\n\n${ULTRASONIC_INO_HELPER}\n`;
}
