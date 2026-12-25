/** Arduino core constants, functions and library methods known to the simulator. */

import {
  binary, bool, Cell, convert, formatPrint, int, isNum, num, NumType, commonType, text, toNum, toText, Val,
} from './values';

export const OBJECT_CLASSES = new Set([
  'Servo', 'LiquidCrystal', 'LiquidCrystal_I2C', 'DHT', 'OLED', 'SSD1306', 'Adafruit_SSD1306',
]);

/** Objects usable without a declaration (built into the lab's own projects). */
export const IMPLICIT_OBJECTS: Record<string, string> = {
  Serial: 'Serial', Wire: 'Wire', lcd: 'LiquidCrystal', oled: 'OLED', dht: 'DHT',
};

const PRINT = ['print', 'println', 'write'];
const LCD = [
  ...PRINT, 'begin', 'init', 'clear', 'home', 'setCursor', 'backlight', 'noBacklight', 'setBacklight', 'display', 'noDisplay',
  'cursor', 'noCursor', 'blink', 'noBlink', 'createChar', 'scrollDisplayLeft', 'scrollDisplayRight', 'autoscroll', 'noAutoscroll',
];
const OLED = [
  ...PRINT, 'begin', 'clear', 'clearDisplay', 'setCursor', 'setTextSize', 'setTextColor', 'setTextWrap', 'setRotation', 'display',
  'drawRect', 'fillRect', 'drawRoundRect', 'fillRoundRect', 'drawCircle', 'fillCircle', 'drawLine', 'drawFastHLine',
  'drawFastVLine', 'drawPixel', 'width', 'height', 'invertDisplay', 'dim', 'cp437',
];

export const METHODS: Record<string, Set<string>> = {
  Serial: new Set([
    ...PRINT, 'begin', 'end', 'available', 'read', 'peek', 'readString', 'readStringUntil', 'parseInt', 'parseFloat', 'flush', 'setTimeout',
  ]),
  Wire: new Set(['begin', 'setClock']),
  Servo: new Set(['attach', 'detach', 'attached', 'write', 'writeMicroseconds', 'read']),
  LiquidCrystal: new Set(LCD),
  LiquidCrystal_I2C: new Set(LCD),
  OLED: new Set(OLED),
  SSD1306: new Set(OLED),
  Adafruit_SSD1306: new Set(OLED),
  DHT: new Set(['begin', 'readTemperature', 'readHumidity', 'computeHeatIndex']),
  String: new Set([
    'trim', 'toInt', 'toFloat', 'toDouble', 'length', 'isEmpty', 'toUpperCase', 'toLowerCase', 'equals', 'equalsIgnoreCase', 'compareTo',
    'startsWith', 'endsWith', 'indexOf', 'lastIndexOf', 'substring', 'charAt', 'setCharAt', 'replace', 'remove', 'concat', 'c_str', 'reserve',
  ]),
};

export const CONSTANTS: Record<string, Val> = {
  HIGH: int(1), LOW: int(0), INPUT: int(0), OUTPUT: int(1), INPUT_PULLUP: int(2), LED_BUILTIN: int(13),
  true: bool(true), false: bool(false), NULL: int(0), nullptr: int(0),
  DHT11: int(11), DHT21: int(21), DHT22: int(22), AM2301: int(21),
  PI: num('float', Math.PI), HALF_PI: num('float', Math.PI / 2), TWO_PI: num('float', Math.PI * 2),
  DEG_TO_RAD: num('float', Math.PI / 180), RAD_TO_DEG: num('float', 180 / Math.PI), EULER: num('float', Math.E),
  M_PI: num('float', Math.PI), NAN: num('float', NaN),
  BIN: int(2), OCT: int(8), DEC: int(10), HEX: int(16), LSBFIRST: int(0), MSBFIRST: int(1),
  INT_MAX: int(32767), INT_MIN: int(-32768), UINT_MAX: num('uint', 65535),
  LONG_MAX: num('long', 2147483647), LONG_MIN: num('long', -2147483648), ULONG_MAX: num('ulong', 4294967295),
  WHITE: int(1), BLACK: int(0), INVERSE: int(2), SSD1306_WHITE: int(1), SSD1306_BLACK: int(0), SSD1306_INVERSE: int(2),
  SSD1306_SWITCHCAPVCC: int(2), SSD1306_EXTERNALVCC: int(1),
  ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`D${i}`, int(i)])),
  ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`A${i}`, int(14 + i)])),
};

const f1 = (fn: (x: number) => number) => (a: Val[]) => num('float', fn(toNum(a[0])));
const long = (v: Val) => toNum(convert('long', v));
const ctype = (re: RegExp) => (a: Val[]) => bool(re.test(String.fromCharCode(toNum(a[0]))));
const rounded = (x: number) => (x >= 0 ? Math.floor(x + 0.5) : Math.ceil(x - 0.5));

function pick(a: Val, b: Val, takeFirst: boolean): Val {
  if (!isNum(a) || !isNum(b)) throw new Error('min(), max() and constrain() need numbers');
  return convert(commonType(a.t, b.t), takeFirst ? a : b);
}

export type PureFn = { min: number; max: number; run: (args: Val[]) => Val };
const fn = (min: number, max: number, run: (args: Val[]) => Val): PureFn => ({ min, max, run });

export const PURE_FUNCTIONS: Record<string, PureFn> = {
  map: fn(5, 5, (a) => {
    const [x, inMin, inMax, outMin, outMax] = a.map(long);
    if (inMax === inMin) throw new Error('map() input range cannot be zero (fromLow equals fromHigh)');
    return num('long', Math.trunc(((x - inMin) * (outMax - outMin)) / (inMax - inMin)) + outMin);
  }),
  constrain: fn(3, 3, ([x, lo, hi]) => (toNum(x) < toNum(lo) ? pick(lo, x, true) : toNum(x) > toNum(hi) ? pick(hi, x, true) : x)),
  min: fn(2, 2, ([a, b]) => pick(a, b, toNum(a) <= toNum(b))),
  max: fn(2, 2, ([a, b]) => pick(a, b, toNum(a) >= toNum(b))),
  abs: fn(1, 1, ([a]) => (toNum(a) < 0 ? num(isNum(a) ? commonType(a.t, 'int') : 'int', -toNum(a)) : a)),
  fabs: fn(1, 1, f1(Math.abs)),
  sq: fn(1, 1, ([a]) => binary('*', a, a)),
  sqrt: fn(1, 1, f1(Math.sqrt)),
  pow: fn(2, 2, ([a, b]) => num('float', Math.pow(toNum(a), toNum(b)))),
  exp: fn(1, 1, f1(Math.exp)),
  log: fn(1, 1, f1(Math.log)),
  log10: fn(1, 1, f1(Math.log10)),
  sin: fn(1, 1, f1(Math.sin)),
  cos: fn(1, 1, f1(Math.cos)),
  tan: fn(1, 1, f1(Math.tan)),
  asin: fn(1, 1, f1(Math.asin)),
  acos: fn(1, 1, f1(Math.acos)),
  atan: fn(1, 1, f1(Math.atan)),
  atan2: fn(2, 2, ([a, b]) => num('float', Math.atan2(toNum(a), toNum(b)))),
  fmod: fn(2, 2, ([a, b]) => num('float', toNum(a) % toNum(b))),
  floor: fn(1, 1, f1(Math.floor)),
  ceil: fn(1, 1, f1(Math.ceil)),
  round: fn(1, 1, ([a]) => num('long', rounded(toNum(a)))),
  lround: fn(1, 1, ([a]) => num('long', rounded(toNum(a)))),
  radians: fn(1, 1, f1((x) => (x * Math.PI) / 180)),
  degrees: fn(1, 1, f1((x) => (x * 180) / Math.PI)),
  isnan: fn(1, 1, ([a]) => bool(Number.isNaN(toNum(a)))),
  isinf: fn(1, 1, ([a]) => bool(Math.abs(toNum(a)) === Infinity)),
  random: fn(1, 2, (a) => {
    const lo = a.length > 1 ? long(a[0]) : 0;
    const hi = long(a[a.length - 1]);
    return num('long', hi <= lo ? lo : lo + Math.floor(Math.random() * (hi - lo)));
  }),
  randomSeed: fn(1, 1, () => int(0)),
  bit: fn(1, 1, ([a]) => num('ulong', 1 << toNum(a))),
  bitRead: fn(2, 2, ([a, b]) => int((toNum(a) >> toNum(b)) & 1)),
  highByte: fn(1, 1, ([a]) => num('byte', toNum(a) >> 8)),
  lowByte: fn(1, 1, ([a]) => num('byte', toNum(a))),
  F: fn(1, 1, ([a]) => a),
  isDigit: fn(1, 1, ctype(/[0-9]/)),
  isAlpha: fn(1, 1, ctype(/[A-Za-z]/)),
  isAlphaNumeric: fn(1, 1, ctype(/[A-Za-z0-9]/)),
  isSpace: fn(1, 1, ctype(/\s/)),
  isWhitespace: fn(1, 1, ctype(/[ \t]/)),
  isUpperCase: fn(1, 1, ctype(/[A-Z]/)),
  isLowerCase: fn(1, 1, ctype(/[a-z]/)),
  isPunct: fn(1, 1, ctype(/[!-/:-@[-`{-~]/)),
  isHexadecimalDigit: fn(1, 1, ctype(/[0-9A-Fa-f]/)),
  toupper: fn(1, 1, ([a]) => int(String.fromCharCode(toNum(a)).toUpperCase().charCodeAt(0))),
  tolower: fn(1, 1, ([a]) => int(String.fromCharCode(toNum(a)).toLowerCase().charCodeAt(0))),
  strlen: fn(1, 1, ([a]) => num('uint', toText(a).length)),
  strcmp: fn(2, 2, ([a, b]) => int(toText(a) === toText(b) ? 0 : toText(a) < toText(b) ? -1 : 1)),
  atoi: fn(1, 1, ([a]) => int(parseInt(toText(a), 10) || 0)),
  atol: fn(1, 1, ([a]) => num('long', parseInt(toText(a), 10) || 0)),
  atof: fn(1, 1, ([a]) => num('float', parseFloat(toText(a)) || 0)),
};

/** Functions run by the interpreter itself: name -> [min, max] argument count. */
export const HOST_FUNCTIONS: Record<string, [number, number]> = {
  pinMode: [2, 2], digitalWrite: [2, 2], digitalRead: [1, 1], analogWrite: [2, 2], analogRead: [1, 1], analogReference: [1, 1],
  delay: [1, 1], delayMicroseconds: [1, 1], millis: [0, 0], micros: [0, 0], yield: [0, 0],
  tone: [2, 3], noTone: [1, 1], pulseIn: [2, 3], readUltrasonic: [2, 2], displayDigit: [1, 2],
  noInterrupts: [0, 0], interrupts: [0, 0],
  bitSet: [2, 2], bitClear: [2, 2], bitWrite: [3, 3],
  sprintf: [2, 20], snprintf: [3, 21], strcpy: [2, 2], strcat: [2, 2],
};

export const UNSUPPORTED_FUNCTIONS = new Set([
  'attachInterrupt', 'detachInterrupt', 'shiftOut', 'shiftIn', 'malloc', 'free', 'memcpy', 'memset',
]);

export function arityOf(name: string): [number, number] | undefined {
  if (Object.hasOwn(PURE_FUNCTIONS, name)) return [PURE_FUNCTIONS[name].min, PURE_FUNCTIONS[name].max];
  return Object.hasOwn(HOST_FUNCTIONS, name) ? HOST_FUNCTIONS[name] : undefined;
}

export function castValue(type: string, args: Val[]): Val {
  if (args.length === 0) return type === 'String' ? text('') : num(type as NumType, 0);
  if (type === 'String') return text(formatPrint(args[0], args[1]));
  return convert(type, args[0]);
}

export function formatC(format: string, args: Val[]): string {
  let i = 0;
  return format.replace(/%([-0+ ]*)(\d*)(?:\.(\d+))?l?([a-zA-Z%])/g, (all, flags: string, width: string, prec: string, conv: string) => {
    if (conv === '%') return '%';
    const a = args[i++];
    if (!a) throw new Error(`sprintf() has no value for '${all}'`);
    let s: string;
    switch (conv) {
      case 'd':
      case 'i':
      case 'u': s = String(Math.trunc(toNum(a))); break;
      case 'x': s = (toNum(a) >>> 0).toString(16); break;
      case 'X': s = (toNum(a) >>> 0).toString(16).toUpperCase(); break;
      case 'c': s = String.fromCharCode(toNum(a)); break;
      case 's': s = prec ? toText(a).slice(0, Number(prec)) : toText(a); break;
      case 'f': s = '?'; break; // the Uno's sprintf has no float support
      default: throw new Error(`sprintf() format '${all}' is not supported`);
    }
    if (flags.includes('+') && conv === 'd' && !s.startsWith('-')) s = `+${s}`;
    const w = Number(width);
    if (flags.includes('-')) return s.padEnd(w);
    if (flags.includes('0') && conv !== 's') return s.startsWith('-') ? `-${s.slice(1).padStart(w - 1, '0')}` : s.padStart(w, '0');
    return s.padStart(w);
  });
}

export function setCharArray(target: Val, s: string): void {
  if (target.t !== 'array' || target.elem !== 'char') throw new Error('The first argument must be a char array, like: char buf[20];');
  if (s.length + 1 > target.cells.length) {
    throw new Error(`Text needs ${s.length + 1} characters but the array only holds ${target.cells.length}`);
  }
  target.cells.forEach((c, i) => { c.v = num('char', i < s.length ? s.charCodeAt(i) : 0); });
}

/** String object methods. `cell` is the variable the method was called on. */
export function callStringMethod(cell: Cell, name: string, args: Val[]): Val {
  const s = toText(cell.v);
  const arg = (i: number) => toText(args[i] ?? text(''));
  const n = (i: number, d: number) => (args[i] ? toNum(args[i]) : d);
  const set = (next: string): Val => {
    if (cell.v.t === 'String') cell.v = text(next);
    return cell.v;
  };
  switch (name) {
    case 'trim': return set(s.trim());
    case 'toUpperCase': return set(s.toUpperCase());
    case 'toLowerCase': return set(s.toLowerCase());
    case 'toInt': return num('long', parseInt(s, 10) || 0);
    case 'toFloat':
    case 'toDouble': return num('float', parseFloat(s) || 0);
    case 'length': return num('uint', s.length);
    case 'isEmpty': return bool(s.length === 0);
    case 'equals': return bool(s === arg(0));
    case 'equalsIgnoreCase': return bool(s.toLowerCase() === arg(0).toLowerCase());
    case 'compareTo': return int(s === arg(0) ? 0 : s < arg(0) ? -1 : 1);
    case 'startsWith': return bool(s.startsWith(arg(0), n(1, 0)));
    case 'endsWith': return bool(s.endsWith(arg(0)));
    case 'indexOf': return int(s.indexOf(arg(0), n(1, 0)));
    case 'lastIndexOf': return int(s.lastIndexOf(arg(0), n(1, s.length)));
    case 'substring': return text(s.substring(n(0, 0), n(1, s.length)));
    case 'charAt': return num('char', s.charCodeAt(n(0, 0)) || 0);
    case 'setCharAt': {
      const i = n(0, 0);
      return i < 0 || i >= s.length ? cell.v : set(s.slice(0, i) + String.fromCharCode(n(1, 0)) + s.slice(i + 1));
    }
    case 'replace': return set(arg(0) ? s.split(arg(0)).join(arg(1)) : s);
    case 'remove': return set(s.slice(0, n(0, 0)) + (args[1] ? s.slice(n(0, 0) + n(1, 0)) : ''));
    case 'concat': set(s + arg(0)); return bool(true);
    case 'c_str': return { t: 'cstr', v: s };
    case 'reserve': return bool(true);
    default: throw new Error(`String has no function '${name}()'`);
  }
}
