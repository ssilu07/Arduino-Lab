/** Recursive-descent parser for the Arduino C++ subset used in typical sketches. */

import { ParseError, Token, tokenize, TokenType } from './lexer';
import { NumType, NumVal, num } from './values';
import { OBJECT_CLASSES } from './builtins';

export type Expr = { line: number } & (
  | { kind: 'Number'; value: NumVal }
  | { kind: 'String'; value: string }
  | { kind: 'Ident'; name: string }
  | { kind: 'Unary'; op: string; arg: Expr }
  | { kind: 'Update'; op: '++' | '--'; target: Expr; prefix: boolean }
  | { kind: 'Binary'; op: string; left: Expr; right: Expr }
  | { kind: 'Assign'; op: string; target: Expr; value: Expr }
  | { kind: 'Cond'; test: Expr; yes: Expr; no: Expr }
  | { kind: 'Call'; callee: string; object?: Expr; args: Expr[] }
  | { kind: 'Index'; object: Expr; index: Expr }
  | { kind: 'Member'; object: Expr; name: string }
  | { kind: 'Cast'; type: string; args: Expr[] }
  | { kind: 'InitList'; items: Expr[] }
  | { kind: 'Comma'; items: Expr[] }
  | { kind: 'Sizeof'; type?: string; arg?: Expr }
);

export interface Declarator {
  name: string;
  type: string;
  /** One entry per `[]`; null when the size is inferred. */
  dims: (Expr | null)[];
  init?: Expr;
  ctorArgs?: Expr[];
  line: number;
}

export interface Param {
  name: string;
  type: string;
  byRef: boolean;
  isArray: boolean;
  init?: Expr;
}

export type VarDeclStmt = { kind: 'VarDecl'; decls: Declarator[]; isConst: boolean; isStatic: boolean; line: number };
export type FuncDeclStmt = { kind: 'FuncDecl'; name: string; type: string; params: Param[]; body: Stmt[]; line: number };

export type Stmt =
  | { kind: 'Block'; body: Stmt[]; line: number }
  | VarDeclStmt
  | FuncDeclStmt
  | { kind: 'StructDecl'; name: string; fields: Declarator[]; line: number }
  | { kind: 'EnumDecl'; scope?: string; items: { name: string; value?: Expr }[]; line: number }
  | { kind: 'ExprStmt'; expr: Expr; line: number }
  | { kind: 'If'; test: Expr; consequent: Stmt; alternate?: Stmt; line: number }
  | { kind: 'While'; test: Expr; body: Stmt; line: number }
  | { kind: 'DoWhile'; test: Expr; body: Stmt; line: number }
  | { kind: 'For'; init?: Stmt; test?: Expr; update?: Expr; body: Stmt; line: number }
  | { kind: 'Switch'; value: Expr; cases: { test?: Expr; body: Stmt[] }[]; line: number }
  | { kind: 'Return'; value?: Expr; line: number }
  | { kind: 'Break'; line: number }
  | { kind: 'Continue'; line: number };

const SIMPLE_TYPES: Record<string, string> = {
  void: 'void', bool: 'bool', boolean: 'bool', byte: 'byte', float: 'float', double: 'float', String: 'String',
  word: 'uint', auto: 'auto', size_t: 'uint', int8_t: 'int8', uint8_t: 'byte', int16_t: 'int', uint16_t: 'uint',
  int32_t: 'long', uint32_t: 'ulong',
};
const INT_WORDS = new Set(['unsigned', 'signed', 'long', 'short', 'int', 'char']);
const QUALIFIERS = new Set(['const', 'constexpr', 'static', 'volatile', 'inline', 'extern', 'register', 'PROGMEM']);
const UNSUPPORTED = new Set(['class', 'template', 'namespace', 'goto', 'new', 'delete', 'try', 'throw', 'union']);
const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
const BINARY_LEVELS: string[][] = [
  ['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '<=', '>', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%'],
];

interface TypeSpec {
  type: string;
  isConst: boolean;
  isStatic: boolean;
}

class Parser {
  private pos = 0;
  private depth = 0;
  /** User-defined struct/enum names mapped to their runtime type. */
  private userTypes = new Map<string, string>();

  constructor(private readonly tokens: Token[]) {}

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }
  private next(): Token {
    const t = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos++;
    return t;
  }
  private at(value: string, offset = 0): boolean {
    const t = this.peek(offset);
    return t.value === value && t.type !== 'STRING' && t.type !== 'CHAR' && t.type !== 'EOF';
  }
  private match(value: string): boolean {
    if (!this.at(value)) return false;
    this.next();
    return true;
  }
  private expect(value: string): Token {
    if (this.at(value)) return this.next();
    const t = this.peek();
    const found = t.type === 'EOF' ? 'end of file' : `'${t.value}'`;
    // A missing ';' belongs to the line before the token that exposed it.
    const line = value === ';' && this.pos > 0 ? this.tokens[this.pos - 1].line : t.line;
    throw new ParseError(line, `Expected '${value}' but found ${found}`);
  }
  private expectType(type: TokenType, what: string): Token {
    const t = this.peek();
    if (t.type !== type) {
      throw new ParseError(t.line, `Expected ${what} but found '${t.value || 'end of file'}'`);
    }
    return this.next();
  }

  parseProgram(): Stmt[] {
    const stmts: Stmt[] = [];
    while (this.peek().type !== 'EOF') {
      const s = this.parseStatement();
      if (s.kind !== 'Block' && !s.kind.endsWith('Decl')) {
        throw new ParseError(s.line, 'This code must be inside setup(), loop() or another function');
      }
      stmts.push(s);
    }
    return stmts;
  }

  private isTypeStart(offset = 0): boolean {
    const t = this.peek(offset);
    if (t.type !== 'IDENT') return false;
    if (this.userTypes.has(t.value)) return !this.at('::', offset + 1);
    return (
      t.value in SIMPLE_TYPES || INT_WORDS.has(t.value) || QUALIFIERS.has(t.value) || OBJECT_CLASSES.has(t.value)
    );
  }

  private parseTypeSpec(): TypeSpec {
    const words: string[] = [];
    let type = '';
    let isConst = false;
    let isStatic = false;
    const start = this.peek();
    for (;;) {
      const t = this.peek();
      if (t.type !== 'IDENT') break;
      if (QUALIFIERS.has(t.value)) {
        if (t.value === 'const' || t.value === 'constexpr') isConst = true;
        if (t.value === 'static') isStatic = true;
      } else if (INT_WORDS.has(t.value) && !type) {
        words.push(t.value);
      } else if (!type && words.length === 0 && (t.value === 'struct' || t.value === 'enum')) {
        // `struct Point p;` — the keyword is optional in C++
      } else if (!type && words.length === 0 && this.isTypeStart()) {
        type = SIMPLE_TYPES[t.value] ?? this.userTypes.get(t.value) ?? t.value;
      } else {
        break;
      }
      this.next();
    }
    if (words.length) {
      const has = (w: string) => words.includes(w);
      if (has('char')) type = has('unsigned') ? 'byte' : has('signed') ? 'int8' : 'char';
      else if (has('long')) type = has('unsigned') ? 'ulong' : 'long';
      else type = has('unsigned') ? 'uint' : 'int';
    }
    if (!type) throw new ParseError(start.line, `Expected a type but found '${this.peek().value || 'end of file'}'`);
    return { type, isConst, isStatic };
  }

  /** Consumes `*` / `&` after a type. */
  private parsePointer(type: string): { type: string; byRef: boolean; isPtr: boolean } {
    let byRef = false;
    let isPtr = false;
    for (;;) {
      if (this.match('*')) {
        if (type === 'char') type = 'cstr';
        else isPtr = true;
      } else if (this.match('&')) byRef = true;
      else if (!this.match('const')) break;
    }
    return { type, byRef, isPtr };
  }

  private parseStatement(): Stmt {
    const t = this.peek();
    const line = t.line;
    if (this.match(';')) return { kind: 'Block', body: [], line };
    if (this.at('{')) return this.parseBlock();

    if (t.type === 'IDENT') {
      switch (t.value) {
        case 'if': {
          this.next();
          const test = this.parseParenExpr();
          const consequent = this.parseStatement();
          const alternate = this.match('else') ? this.parseStatement() : undefined;
          return { kind: 'If', test, consequent, alternate, line };
        }
        case 'else':
          throw new ParseError(line, "'else' without a matching 'if'");
        case 'while':
          this.next();
          return { kind: 'While', test: this.parseParenExpr(), body: this.parseStatement(), line };
        case 'do': {
          this.next();
          const body = this.parseStatement();
          this.expect('while');
          const test = this.parseParenExpr();
          this.expect(';');
          return { kind: 'DoWhile', test, body, line };
        }
        case 'for':
          return this.parseFor();
        case 'switch':
          return this.parseSwitch();
        case 'case':
        case 'default':
          throw new ParseError(line, `'${t.value}' must be inside a switch`);
        case 'return': {
          this.next();
          const value = this.at(';') ? undefined : this.parseExpression();
          this.expect(';');
          return { kind: 'Return', value, line };
        }
        case 'break':
        case 'continue':
          this.next();
          this.expect(';');
          return { kind: t.value === 'break' ? 'Break' : 'Continue', line };
        case 'typedef':
          this.next();
          if (!this.at('struct') && !this.at('enum')) {
            throw new ParseError(line, 'Only typedef struct and typedef enum are supported');
          }
          return this.at('struct') ? this.parseStruct(true) : this.parseEnum(true);
        case 'struct':
          if (this.at('{', 1) || this.at('{', 2)) return this.parseStruct(false);
          return this.parseDecl();
        case 'enum':
          return this.parseEnum(false);
      }
      if (UNSUPPORTED.has(t.value)) throw new ParseError(line, `'${t.value}' is not supported in the simulator`);
      if (this.isTypeStart()) {
        // `String(x).length();` style expressions start with a type name too.
        const save = this.pos;
        this.parseTypeSpec();
        const isExpr = this.at('(');
        this.pos = save;
        if (!isExpr) return this.parseDecl();
      }
    }

    const expr = this.parseExpression();
    this.expect(';');
    return { kind: 'ExprStmt', expr, line };
  }

  private parseParenExpr(): Expr {
    this.expect('(');
    const e = this.parseExpression();
    this.expect(')');
    return e;
  }

  private parseBlock(): { kind: 'Block'; body: Stmt[]; line: number } {
    const open = this.expect('{');
    const body: Stmt[] = [];
    this.depth++;
    while (!this.at('}')) {
      if (this.peek().type === 'EOF') throw new ParseError(open.line, "This '{' is never closed with '}'");
      body.push(this.parseStatement());
    }
    this.depth--;
    this.next();
    return { kind: 'Block', body, line: open.line };
  }

  private parseFor(): Stmt {
    const line = this.next().line;
    this.expect('(');
    let init: Stmt | undefined;
    if (!this.match(';')) {
      if (this.isTypeStart()) init = this.parseDecl();
      else {
        const expr = this.parseExpression();
        this.expect(';');
        init = { kind: 'ExprStmt', expr, line };
      }
    }
    const test = this.at(';') ? undefined : this.parseExpression();
    this.expect(';');
    const update = this.at(')') ? undefined : this.parseExpression();
    this.expect(')');
    return { kind: 'For', init, test, update, body: this.parseStatement(), line };
  }

  private parseSwitch(): Stmt {
    const line = this.next().line;
    const value = this.parseParenExpr();
    this.expect('{');
    this.depth++;
    const cases: { test?: Expr; body: Stmt[] }[] = [];
    while (!this.match('}')) {
      if (this.match('case')) {
        cases.push({ test: this.parseTernary(), body: [] });
        this.expect(':');
      } else if (this.match('default')) {
        cases.push({ body: [] });
        this.expect(':');
      } else if (cases.length === 0 || this.peek().type === 'EOF') {
        throw new ParseError(this.peek().line, "Expected 'case' or 'default' inside switch");
      } else {
        cases[cases.length - 1].body.push(this.parseStatement());
      }
    }
    this.depth--;
    return { kind: 'Switch', value, cases, line };
  }

  private parseStruct(isTypedef: boolean): Stmt {
    const line = this.next().line;
    let name = this.peek().type === 'IDENT' ? this.next().value : '';
    if (name) this.userTypes.set(name, name);
    this.expect('{');
    const fields: Declarator[] = [];
    while (!this.match('}')) {
      if (this.peek().type === 'EOF') throw new ParseError(line, "This '{' is never closed with '}'");
      if (!this.isTypeStart()) throw new ParseError(this.peek().line, 'Expected a field like: int x;');
      const d = this.parseDecl();
      if (d.kind !== 'VarDecl') throw new ParseError(d.line, 'Functions inside a struct are not supported');
      fields.push(...d.decls);
    }
    if (isTypedef) {
      const alias = this.expectType('IDENT', 'a type name').value;
      name = name || alias;
      this.userTypes.set(alias, name);
      this.expect(';');
      return { kind: 'StructDecl', name, fields, line };
    }
    if (!name) throw new ParseError(line, 'Give this struct a name');
    const decl: Stmt = { kind: 'StructDecl', name, fields, line };
    if (this.match(';')) return decl;
    // `struct Point { ... } p1, p2;`
    throw new ParseError(this.peek().line, `Expected ';' after struct. Declare variables separately: ${name} item;`);
  }

  private parseEnum(isTypedef: boolean): Stmt {
    const line = this.next().line;
    const scoped = this.match('class') || this.match('struct');
    const name = this.peek().type === 'IDENT' ? this.next().value : '';
    let base = 'int';
    if (this.match(':')) base = this.parseTypeSpec().type;
    if (name && !this.at('{')) {
      this.pos -= 1;
      return this.parseDecl();
    }
    this.expect('{');
    const items: { name: string; value?: Expr }[] = [];
    while (!this.match('}')) {
      const item = this.expectType('IDENT', 'a name').value;
      items.push({ name: item, value: this.match('=') ? this.parseTernary() : undefined });
      if (!this.at('}')) this.expect(',');
    }
    if (name) this.userTypes.set(name, base);
    if (isTypedef) this.userTypes.set(this.expectType('IDENT', 'a type name').value, base);
    this.expect(';');
    return { kind: 'EnumDecl', scope: scoped ? name : undefined, items, line };
  }

  private parseDecl(): Stmt {
    const line = this.peek().line;
    const spec = this.parseTypeSpec();
    const decls: Declarator[] = [];
    let constPointer = false;
    do {
      const ptr = this.parsePointer(spec.type);
      if (ptr.type === 'cstr') constPointer = true;
      const nameTok = this.expectType('IDENT', 'a name');
      if (ptr.isPtr || ptr.byRef) {
        throw new ParseError(nameTok.line, 'Pointer and reference variables are not supported. Use the variable or array directly');
      }
      const d: Declarator = { name: nameTok.value, type: ptr.type, dims: [], line: nameTok.line };

      if (this.at('(')) {
        if (OBJECT_CLASSES.has(spec.type)) {
          this.next();
          d.ctorArgs = this.parseArgs(')');
        } else if (decls.length === 0 && (this.at(')', 1) || this.isTypeStart(1))) {
          return this.parseFunction(d, line);
        } else {
          this.next();
          d.init = this.parseAssignment();
          this.expect(')');
        }
      } else {
        while (this.match('[')) {
          d.dims.push(this.at(']') ? null : this.parseExpression());
          this.expect(']');
        }
        this.match('PROGMEM');
        if (this.match('=')) d.init = this.parseInit();
        else if (this.at('{')) d.init = this.parseInit();
        if (OBJECT_CLASSES.has(spec.type) && d.init) d.init = undefined;
      }
      if (d.type === 'void') throw new ParseError(d.line, `Variable '${d.name}' cannot be void`);
      if (d.type === 'auto' && !d.init) throw new ParseError(d.line, `'auto ${d.name}' needs a starting value`);
      decls.push(d);
    } while (this.match(','));
    this.expect(';');
    return { kind: 'VarDecl', decls, isConst: spec.isConst && !constPointer, isStatic: spec.isStatic, line };
  }

  private parseInit(): Expr {
    if (!this.at('{')) return this.parseAssignment();
    const line = this.next().line;
    const items: Expr[] = [];
    while (!this.match('}')) {
      items.push(this.parseInit());
      if (!this.at('}')) this.expect(',');
    }
    return { kind: 'InitList', items, line };
  }

  private parseFunction(d: Declarator, line: number): Stmt {
    if (this.depth > 0) {
      throw new ParseError(line, `Function '${d.name}' is inside another block. Check for a missing '}' above it`);
    }
    this.expect('(');
    const params: Param[] = [];
    if (this.at('void') && this.at(')', 1)) this.next();
    while (!this.match(')')) {
      const spec = this.parseTypeSpec();
      const ptr = this.parsePointer(spec.type);
      const name = this.peek().type === 'IDENT' ? this.next().value : `arg${params.length}`;
      let isArray = ptr.isPtr;
      while (this.match('[')) {
        if (!this.at(']')) this.parseExpression();
        this.expect(']');
        isArray = true;
      }
      params.push({
        name, type: ptr.type, byRef: ptr.byRef && !spec.isConst, isArray,
        init: this.match('=') ? this.parseAssignment() : undefined,
      });
      if (!this.at(')')) this.expect(',');
    }
    if (this.match(';')) return { kind: 'Block', body: [], line }; // prototype
    return { kind: 'FuncDecl', name: d.name, type: d.type, params, body: this.parseBlock().body, line };
  }

  private parseExpression(): Expr {
    const first = this.parseAssignment();
    if (!this.at(',')) return first;
    const items = [first];
    while (this.match(',')) items.push(this.parseAssignment());
    return { kind: 'Comma', items, line: first.line };
  }

  private parseAssignment(): Expr {
    const left = this.parseTernary();
    const t = this.peek();
    if (t.type !== 'OP' || !ASSIGN_OPS.has(t.value)) return left;
    this.requireLvalue(left, t.line);
    this.next();
    const value = this.at('{') ? this.parseInit() : this.parseAssignment();
    return { kind: 'Assign', op: t.value, target: left, value, line: t.line };
  }

  private requireLvalue(e: Expr, line: number): void {
    if (e.kind !== 'Ident' && e.kind !== 'Index' && e.kind !== 'Member') {
      throw new ParseError(line, "Left side of '=' must be a variable");
    }
  }

  private parseTernary(): Expr {
    const test = this.parseBinary(0);
    if (!this.match('?')) return test;
    const yes = this.parseAssignment();
    this.expect(':');
    return { kind: 'Cond', test, yes, no: this.parseAssignment(), line: test.line };
  }

  private parseBinary(level: number): Expr {
    if (level === BINARY_LEVELS.length) return this.parseUnary();
    let left = this.parseBinary(level + 1);
    while (this.peek().type === 'OP' && BINARY_LEVELS[level].includes(this.peek().value)) {
      const op = this.next();
      left = { kind: 'Binary', op: op.value, left, right: this.parseBinary(level + 1), line: op.line };
    }
    return left;
  }

  private parseUnary(): Expr {
    const t = this.peek();
    if (t.type === 'OP') {
      if (['-', '+', '!', '~'].includes(t.value)) {
        this.next();
        return { kind: 'Unary', op: t.value, arg: this.parseUnary(), line: t.line };
      }
      if (t.value === '++' || t.value === '--') {
        this.next();
        const target = this.parseUnary();
        this.requireLvalue(target, t.line);
        return { kind: 'Update', op: t.value, target, prefix: true, line: t.line };
      }
      if (t.value === '&') {
        // Only meaningful for passing objects/arrays, e.g. `&Wire`.
        this.next();
        return this.parseUnary();
      }
      if (t.value === '*') throw new ParseError(t.line, 'Pointers (*) are not supported. Use an array index like arr[0]');
    }
    if (t.type === 'IDENT' && t.value === 'sizeof') {
      this.next();
      this.expect('(');
      if (this.isTypeStart()) {
        const type = this.parsePointer(this.parseTypeSpec().type).type;
        this.expect(')');
        return { kind: 'Sizeof', type, line: t.line };
      }
      const arg = this.parseExpression();
      this.expect(')');
      return { kind: 'Sizeof', arg, line: t.line };
    }
    if (this.at('(') && this.isTypeStart(1)) {
      const save = this.pos;
      this.next();
      const type = this.parsePointer(this.parseTypeSpec().type).type;
      if (this.match(')')) return { kind: 'Cast', type, args: [this.parseUnary()], line: t.line };
      this.pos = save;
    }
    return this.parsePostfix();
  }

  private parsePostfix(): Expr {
    let e = this.parsePrimary();
    for (;;) {
      const line = this.peek().line;
      if (this.match('[')) {
        const index = this.parseExpression();
        this.expect(']');
        e = { kind: 'Index', object: e, index, line };
      } else if (this.match('.') || this.match('->')) {
        const name = this.expectType('IDENT', 'a name').value;
        e = this.match('(')
          ? { kind: 'Call', object: e, callee: name, args: this.parseArgs(')'), line }
          : { kind: 'Member', object: e, name, line };
      } else if (this.at('++') || this.at('--')) {
        this.requireLvalue(e, line);
        e = { kind: 'Update', op: this.next().value as '++' | '--', target: e, prefix: false, line };
      } else {
        return e;
      }
    }
  }

  private parsePrimary(): Expr {
    const t = this.peek();
    const line = t.line;
    if (t.type === 'NUMBER') {
      this.next();
      return { kind: 'Number', value: parseNumber(t), line };
    }
    if (t.type === 'CHAR') {
      this.next();
      return { kind: 'Number', value: num('char', t.value.charCodeAt(0)), line };
    }
    if (t.type === 'STRING') {
      let value = '';
      while (this.peek().type === 'STRING') value += this.next().value;
      return { kind: 'String', value, line };
    }
    if (this.at('(')) return this.parseParenExpr();
    if (t.type === 'IDENT') {
      if (this.isTypeStart()) {
        const type = this.parseTypeSpec().type;
        if (this.at('{')) return { kind: 'Cast', type, args: [this.parseInit()], line };
        this.expect('(');
        return { kind: 'Cast', type, args: this.parseArgs(')'), line };
      }
      this.next();
      if (UNSUPPORTED.has(t.value)) throw new ParseError(line, `'${t.value}' is not supported in the simulator`);
      if (this.match('::')) {
        return { kind: 'Ident', name: `${t.value}::${this.expectType('IDENT', 'a name').value}`, line };
      }
      if (this.match('(')) return { kind: 'Call', callee: t.value, args: this.parseArgs(')'), line };
      return { kind: 'Ident', name: t.value, line };
    }
    throw new ParseError(line, `Unexpected '${t.value || 'end of file'}'`);
  }

  private parseArgs(close: string): Expr[] {
    const args: Expr[] = [];
    while (!this.match(close)) {
      args.push(this.parseAssignment());
      if (!this.at(close)) this.expect(',');
    }
    return args;
  }
}

function parseNumber(t: Token): NumVal {
  const m = t.value.match(/^(0[xX][0-9a-fA-F]+|0[bB][01]+|[0-9.]+(?:[eE][+-]?\d+)?)([uUlLfF]*)$/);
  if (!m) throw new ParseError(t.line, `Invalid number '${t.value}'`);
  const body = m[1];
  const suffix = m[2].toLowerCase();
  const prefixed = /^0[xXbB]/.test(body);
  if (!prefixed && /[.eE]/.test(body)) return num('float', Number(body));
  const octal = !prefixed && /^0\d+$/.test(body);
  if (octal && /[89]/.test(body)) throw new ParseError(t.line, `'${body}' starts with 0, so it is read as octal and cannot use 8 or 9`);
  const x = octal ? parseInt(body, 8) : Number(body);
  if (x > 0xffffffff) throw new ParseError(t.line, `Number ${body} is too large`);
  const unsignedOk = prefixed || octal || suffix.includes('u');
  const options: NumType[] = [];
  if (!suffix.includes('l')) {
    if (!suffix.includes('u')) options.push('int');
    if (unsignedOk) options.push('uint');
  }
  if (!suffix.includes('u')) options.push('long');
  options.push('ulong');
  const limits: Partial<Record<NumType, number>> = { int: 32767, uint: 65535, long: 2147483647, ulong: 4294967295 };
  return num(options.find((o) => x <= limits[o]!) ?? 'ulong', x);
}

export function parseSketch(code: string): Stmt[] {
  return new Parser(tokenize(code)).parseProgram();
}
