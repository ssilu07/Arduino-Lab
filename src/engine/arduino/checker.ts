/** Compile-time checks: catches the mistakes the real Arduino compiler would reject. */

import { SyntaxErrorInfo } from '../../types/circuit';
import { arityOf, CONSTANTS, IMPLICIT_OBJECTS, METHODS, UNSUPPORTED_FUNCTIONS } from './builtins';
import { Declarator, Expr, FuncDeclStmt, Stmt } from './parser';

interface Sym {
  type: string;
  isArray: boolean;
  isConst: boolean;
}

const MAX_ERRORS = 20;

function closest(name: string, options: Iterable<string>): string {
  const target = name.toLowerCase();
  let best = '';
  let bestDistance = Math.max(1, Math.floor(name.length / 4)) + 1;
  for (const option of options) {
    if (Math.abs(option.length - name.length) >= bestDistance) continue;
    const d = editDistance(target, option.toLowerCase());
    if (d < bestDistance) {
      best = option;
      bestDistance = d;
    }
  }
  return best ? ` Did you mean '${best}'?` : '';
}

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

const COMMON_FUNCTIONS = [
  'pinMode', 'digitalWrite', 'digitalRead', 'analogWrite', 'analogRead', 'delay', 'delayMicroseconds', 'millis', 'micros',
  'tone', 'noTone', 'pulseIn', 'readUltrasonic', 'displayDigit', 'map', 'constrain', 'random', 'randomSeed',
];

export function checkSketch(program: Stmt[]): SyntaxErrorInfo[] {
  const errors: SyntaxErrorInfo[] = [];
  const functions = new Map<string, FuncDeclStmt>();
  const scopes: Map<string, Sym>[] = [new Map()];
  let loops = 0;
  let switches = 0;

  const report = (line: number, message: string): void => {
    if (errors.length < MAX_ERRORS && !errors.some((e) => e.line === line && e.message === message)) {
      errors.push({ line, message });
    }
  };

  const lookup = (name: string): Sym | undefined => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      const s = scopes[i].get(name);
      if (s) return s;
    }
    if (Object.hasOwn(IMPLICIT_OBJECTS, name)) return { type: IMPLICIT_OBJECTS[name], isArray: false, isConst: false };
    if (Object.hasOwn(CONSTANTS, name)) return { type: 'const', isArray: false, isConst: true };
    return undefined;
  };

  const declare = (name: string, sym: Sym, line: number): void => {
    const scope = scopes[scopes.length - 1];
    if (scope.has(name)) report(line, `'${name}' is already declared. Remove the type to reuse it`);
    scope.set(name, sym);
  };

  const scoped = (run: () => void): void => {
    scopes.push(new Map());
    run();
    scopes.pop();
  };

  const rootOf = (e: Expr): Expr => (e.kind === 'Index' || e.kind === 'Member' ? rootOf(e.object) : e);

  const checkWrite = (target: Expr, line: number): void => {
    const root = rootOf(target);
    if (root.kind === 'Ident' && lookup(root.name)?.isConst) {
      report(line, `'${root.name}' is constant and cannot be changed`);
    }
  };

  const expr = (e: Expr | undefined): void => {
    if (!e) return;
    switch (e.kind) {
      case 'Number':
      case 'String':
        return;
      case 'Ident':
        if (!lookup(e.name)) {
          if (functions.has(e.name) || arityOf(e.name)) {
            report(e.line, `'${e.name}' is a function. Add brackets to call it: ${e.name}()`);
            return;
          }
          const names = [...scopes.flatMap((s) => [...s.keys()]), ...Object.keys(CONSTANTS)];
          report(e.line, `'${e.name}' is not declared.${closest(e.name, names) || ` Create it first, like: int ${e.name} = 0;`}`);
        }
        return;
      case 'Unary':
        return expr(e.arg);
      case 'Update':
        expr(e.target);
        return checkWrite(e.target, e.line);
      case 'Assign':
        expr(e.target);
        expr(e.value);
        return checkWrite(e.target, e.line);
      case 'Binary':
        expr(e.left);
        return expr(e.right);
      case 'Cond':
        expr(e.test);
        expr(e.yes);
        return expr(e.no);
      case 'Index':
        expr(e.object);
        return expr(e.index);
      case 'Member':
        return expr(e.object);
      case 'Cast':
        return e.args.forEach(expr);
      case 'InitList':
      case 'Comma':
        return e.items.forEach(expr);
      case 'Sizeof':
        return expr(e.arg);
      case 'Call':
        e.args.forEach(expr);
        if (e.object) {
          expr(e.object);
          checkMethod(e.object, e.callee, e.line);
        } else {
          checkCall(e.callee, e.args, e.line);
        }
    }
  };

  const checkMethod = (object: Expr, method: string, line: number): void => {
    if (object.kind !== 'Ident') return;
    const sym = lookup(object.name);
    if (!sym) return;
    const known = Object.hasOwn(METHODS, sym.type) ? METHODS[sym.type] : undefined;
    if (sym.isArray || !known) {
      if (sym.type !== 'cstr' || sym.isArray) report(line, `'${object.name}' has no function '${method}()'`);
    } else if (!known.has(method)) {
      report(line, `'${object.name}' has no function '${method}()'.${closest(method, known)}`);
    }
  };

  const checkCall = (name: string, args: Expr[], line: number): void => {
    const user = functions.get(name);
    const range = user
      ? [user.params.filter((p) => !p.init).length, user.params.length]
      : arityOf(name);
    if (!range) {
      if (UNSUPPORTED_FUNCTIONS.has(name)) report(line, `${name}() is not supported in the simulator`);
      else report(line, `Function '${name}' does not exist.${closest(name, [...functions.keys(), ...COMMON_FUNCTIONS])}`);
      return;
    }
    const [min, max] = range;
    if (args.length < min || args.length > max) {
      const need = min === max ? `${min}` : `${min} to ${max}`;
      report(line, `${name}() needs ${need} value${need === '1' ? '' : 's'}, but got ${args.length}`);
    }
  };

  const declarators = (decls: Declarator[], isConst: boolean): void => {
    for (const d of decls) {
      d.dims.forEach((x) => x && expr(x));
      if (d.dims.includes(null) && !d.init) report(d.line, `Array '${d.name}[]' needs a size, like: ${d.name}[10]`);
      expr(d.init);
      d.ctorArgs?.forEach(expr);
      if (isConst && !d.init && !d.ctorArgs) report(d.line, `Constant '${d.name}' needs a value`);
      declare(d.name, { type: d.type, isArray: d.dims.length > 0, isConst }, d.line);
    }
  };

  const block = (body: Stmt[]): void => body.forEach(stmt);

  const loopBody = (body: Stmt): void => {
    loops++;
    scoped(() => stmt(body));
    loops--;
  };

  const stmt = (s: Stmt): void => {
    switch (s.kind) {
      case 'Block': return scoped(() => block(s.body));
      case 'VarDecl': return declarators(s.decls, s.isConst);
      case 'EnumDecl':
        for (const item of s.items) {
          expr(item.value);
          declare(s.scope ? `${s.scope}::${item.name}` : item.name, { type: 'int', isArray: false, isConst: true }, s.line);
        }
        return;
      case 'StructDecl':
        return scoped(() => declarators(s.fields, false));
      case 'ExprStmt': return expr(s.expr);
      case 'If':
        expr(s.test);
        scoped(() => stmt(s.consequent));
        if (s.alternate) scoped(() => stmt(s.alternate!));
        return;
      case 'While':
      case 'DoWhile':
        expr(s.test);
        return loopBody(s.body);
      case 'For':
        return scoped(() => {
          if (s.init) stmt(s.init);
          expr(s.test);
          expr(s.update);
          loopBody(s.body);
        });
      case 'Switch':
        expr(s.value);
        switches++;
        scoped(() => s.cases.forEach((c) => {
          expr(c.test);
          block(c.body);
        }));
        switches--;
        return;
      case 'Return': return expr(s.value);
      case 'Break':
        if (!loops && !switches) report(s.line, "'break' only works inside a loop or switch");
        return;
      case 'Continue':
        if (!loops) report(s.line, "'continue' only works inside a loop");
        return;
      case 'FuncDecl':
        return scoped(() => {
          for (const p of s.params) {
            expr(p.init);
            declare(p.name, { type: p.type, isArray: p.isArray, isConst: false }, s.line);
          }
          block(s.body);
        });
    }
  };

  for (const s of program) {
    if (s.kind !== 'FuncDecl') continue;
    if (functions.has(s.name)) report(s.line, `Function '${s.name}' is written twice`);
    functions.set(s.name, s);
  }
  program.forEach(stmt);

  for (const required of ['setup', 'loop']) {
    if (!functions.has(required)) report(1, `Missing required void ${required}() { ... } function`);
  }
  return errors.sort((a, b) => a.line - b.line);
}
