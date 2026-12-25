/**
 * Typed runtime values matching the Arduino Uno (AVR):
 * int is 16-bit, long is 32-bit, float and double are 32-bit.
 */

export type NumType = 'bool' | 'char' | 'int8' | 'byte' | 'int' | 'uint' | 'long' | 'ulong' | 'float';
export interface NumVal { t: NumType; v: number }
export interface TextVal { t: 'String' | 'cstr'; v: string }
export interface ArrayVal { t: 'array'; elem: string; cells: Cell[] }
export interface StructVal { t: 'struct'; name: string; fields: Map<string, Cell> }
export interface ObjVal { t: 'object'; cls: string; name: string; angle: number; attached: boolean }
export type Val = NumVal | TextVal | ArrayVal | StructVal | ObjVal;

/** A storage location. Writes are converted to the declared `type`. */
export interface Cell {
  type: string;
  v: Val;
}

const NUM_TYPES = new Set<string>(['bool', 'char', 'int8', 'byte', 'int', 'uint', 'long', 'ulong', 'float']);
const RANK: Record<string, number> = { int: 0, uint: 1, long: 2, ulong: 3, float: 4 };
export const TYPE_SIZE: Record<string, number> = {
  bool: 1, char: 1, int8: 1, byte: 1, int: 2, uint: 2, long: 4, ulong: 4, float: 4, String: 6, cstr: 2,
};
const TYPE_LABEL: Record<string, string> = {
  int8: 'int8_t', uint: 'unsigned int', ulong: 'unsigned long', cstr: 'char*',
};

export const typeLabel = (t: string): string => TYPE_LABEL[t] ?? t;
export const isNumType = (t: string): t is NumType => NUM_TYPES.has(t);
export const isNum = (v: Val): v is NumVal => NUM_TYPES.has(v.t);

export function wrap(t: NumType, x: number): number {
  switch (t) {
    case 'bool': return x !== 0 ? 1 : 0;
    case 'char':
    case 'int8': return (x << 24) >> 24;
    case 'byte': return x & 0xff;
    case 'int': return (x << 16) >> 16;
    case 'uint': return x & 0xffff;
    case 'long': return x | 0;
    case 'ulong': return x >>> 0;
    case 'float': return Math.fround(x);
  }
}

export const num = (t: NumType, x: number): NumVal => ({ t, v: wrap(t, x) });
export const int = (x: number): NumVal => num('int', x);
export const bool = (b: boolean): NumVal => ({ t: 'bool', v: b ? 1 : 0 });
export const text = (s: string): TextVal => ({ t: 'String', v: s });

export function isText(v: Val): boolean {
  return v.t === 'String' || v.t === 'cstr' || (v.t === 'array' && v.elem === 'char');
}

export function formatFloat(x: number, digits = 2): string {
  if (Number.isNaN(x)) return 'nan';
  if (!Number.isFinite(x)) return 'inf';
  if (Math.abs(x) > 4294967040) return 'ovf';
  return x.toFixed(Math.max(0, Math.min(20, digits)));
}

export function toText(v: Val): string {
  switch (v.t) {
    case 'String':
    case 'cstr': return v.v;
    case 'char': return String.fromCharCode(v.v & 0xff);
    case 'float': return formatFloat(v.v);
    case 'array': {
      if (v.elem !== 'char') throw new Error('An array cannot be printed directly. Print one item, like arr[0]');
      let s = '';
      for (const c of v.cells) {
        const code = toNum(c.v);
        if (code === 0) break;
        s += String.fromCharCode(code & 0xff);
      }
      return s;
    }
    case 'struct': throw new Error(`A '${v.name}' cannot be used as text`);
    case 'object': throw new Error(`'${v.name}' cannot be used as text`);
    default: return String(v.v);
  }
}

export function toNum(v: Val): number {
  if (isNum(v)) return v.v;
  if (v.t === 'String' || v.t === 'cstr') {
    throw new Error(`Text "${v.v}" cannot be used as a number. Use .toInt() or .toFloat()`);
  }
  if (v.t === 'object') return 1;
  throw new Error(`${v.t === 'struct' ? `A '${v.name}'` : 'An array'} cannot be used as a number`);
}

export const truthy = (v: Val): boolean => (isNum(v) ? v.v !== 0 : true);

/** Print/String formatting with the optional base or decimal-places argument. */
export function formatPrint(v: Val | undefined, fmt?: Val): string {
  if (!v) return '';
  if (!fmt || !isNum(v)) return toText(v);
  const f = toNum(fmt);
  if (v.t === 'float') return formatFloat(v.v, f);
  if (f < 2 || f > 36 || f === 10) return String(v.v);
  return (v.v < 0 ? v.v >>> 0 : v.v).toString(f).toUpperCase();
}

export function convert(type: string, v: Val): Val {
  if (type === 'auto' || type === v.t) return v;
  if (isNumType(type)) return num(type, toNum(v));
  if (type === 'String') return text(toText(v));
  if (type === 'cstr') {
    if (isNum(v) && v.v === 0) return { t: 'cstr', v: '' };
    if (!isText(v)) throw new Error('Cannot convert a number to char*');
    return { t: 'cstr', v: toText(v) };
  }
  if (v.t === 'struct' && v.name === type) return v;
  throw new Error(`Cannot convert '${typeLabel(v.t)}' to '${typeLabel(type)}'`);
}

export function copyVal(v: Val): Val {
  if (v.t !== 'struct') return v;
  return {
    t: 'struct',
    name: v.name,
    fields: new Map([...v.fields].map(([k, c]) => [k, { type: c.type, v: copyDeep(c.v) }])),
  };
}

function copyDeep(v: Val): Val {
  if (v.t === 'array') {
    return { ...v, cells: v.cells.map((c) => ({ type: c.type, v: copyDeep(c.v) })) };
  }
  return copyVal(v);
}

export function writeCell(cell: Cell, v: Val): Val {
  if (cell.v.t === 'array') throw new Error('A whole array cannot be assigned. Set its items one by one');
  if (cell.v.t === 'object') return cell.v;
  cell.v = copyVal(convert(cell.type, v));
  return cell.v;
}

const promote = (t: NumType): NumType => (t in RANK ? t : 'int');

export function commonType(a: NumType, b: NumType): NumType {
  const pa = promote(a);
  const pb = promote(b);
  return RANK[pa] >= RANK[pb] ? pa : pb;
}

export function unary(op: string, v: Val): Val {
  if (op === '!') return bool(!truthy(v));
  const x = toNum(v);
  const t = promote(isNum(v) ? v.t : 'int');
  if (op === '-') return num(t, -x);
  if (op === '~') {
    if (t === 'float') throw new Error("'~' only works on whole numbers");
    return num(t, ~x);
  }
  return num(t, x);
}

function compare(op: string, l: number | string, r: number | string): Val {
  switch (op) {
    case '==': return bool(l === r);
    case '!=': return bool(l !== r);
    case '<': return bool(l < r);
    case '<=': return bool(l <= r);
    case '>': return bool(l > r);
    default: return bool(l >= r);
  }
}

const COMPARISONS = new Set(['==', '!=', '<', '<=', '>', '>=']);

export function binary(op: string, a: Val, b: Val): Val {
  if (isText(a) || isText(b)) {
    if (op === '+') return text(toText(a) + toText(b));
    if (COMPARISONS.has(op)) return compare(op, toText(a), toText(b));
    throw new Error(`'${op}' cannot be used with text`);
  }
  const x = toNum(a);
  const y = toNum(b);
  const ta = isNum(a) ? a.t : 'int';
  const tb = isNum(b) ? b.t : 'int';

  if (op === '<<' || op === '>>') {
    const t = promote(ta);
    if (t === 'float' || tb === 'float') throw new Error(`'${op}' only works on whole numbers`);
    if (y < 0 || y > 31) return num(t, 0);
    return num(t, op === '<<' ? x << y : t === 'ulong' ? x >>> y : x >> y);
  }

  const t = commonType(ta, tb);
  const l = wrap(t, x);
  const r = wrap(t, y);
  if (COMPARISONS.has(op)) return compare(op, l, r);
  const whole = t !== 'float';
  switch (op) {
    case '+': return num(t, l + r);
    case '-': return num(t, l - r);
    case '*': return num(t, whole ? Math.imul(l, r) : l * r);
    case '/':
      if (!whole) return num(t, l / r);
      if (r === 0) throw new Error('Division by zero');
      return num(t, Math.trunc(l / r));
    case '%':
      if (!whole) throw new Error("'%' only works on whole numbers");
      if (r === 0) throw new Error('Division by zero');
      return num(t, l % r);
    case '&':
    case '|':
    case '^':
      if (!whole) throw new Error(`'${op}' only works on whole numbers`);
      return num(t, op === '&' ? l & r : op === '|' ? l | r : l ^ r);
    default:
      throw new Error(`Unsupported operator '${op}'`);
  }
}

/** Human-readable value for the debugger's Variables panel. */
export function describe(v: Val, depth = 0): string | number | boolean {
  switch (v.t) {
    case 'bool': return v.v !== 0;
    case 'char': return v.v >= 32 && v.v < 127 ? `'${String.fromCharCode(v.v)}'` : v.v;
    case 'float': return Number(v.v.toPrecision(7));
    case 'array': {
      if (v.elem === 'char' && depth === 0) return toText(v);
      const shown = v.cells.slice(0, 12).map((c) => String(describe(c.v, depth + 1)));
      return `[${shown.join(', ')}${v.cells.length > 12 ? ', …' : ''}]`;
    }
    case 'struct':
      return `{${[...v.fields].map(([k, c]) => `${k}: ${describe(c.v, depth + 1)}`).join(', ')}}`;
    case 'object': return v.name;
    default: return v.v;
  }
}
