/** Arduino C++ lexer with object-like #define expansion. */

export type TokenType = 'NUMBER' | 'STRING' | 'CHAR' | 'IDENT' | 'OP' | 'PUNC' | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  line: number;
}

export class ParseError extends Error {
  public line: number;
  constructor(line: number, message: string) {
    super(message);
    this.line = line;
  }
}

// Longest operators first so `<<=` wins over `<<` and `<`.
const OPERATORS = [
  '<<=', '>>=',
  '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '->', '::',
  '+', '-', '*', '/', '%', '=', '<', '>', '!', '&', '|', '^', '~', '?',
];
const PUNC_CHARS = '(){}[];,.:';
const ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', '0': '\0' };
const NUMBER_RE = /(0[xX][0-9a-fA-F]+|0[bB][01]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)([uUlLfF]*)/y;
const MAX_TOKENS = 100_000;

export function tokenize(code: string): Token[] {
  const defines = new Map<string, Token[]>();
  const tokens: Token[] = [];
  scan(code, 1, tokens, defines);
  tokens.push({ type: 'EOF', value: '', line: tokens.length ? tokens[tokens.length - 1].line : 1 });
  return tokens;
}

function scan(code: string, startLine: number, out: Token[], defines: Map<string, Token[]>): void {
  let i = 0;
  let line = startLine;
  let lineStart = true;

  const emit = (tok: Token, active: string[] = []): void => {
    const body = tok.type === 'IDENT' && !active.includes(tok.value) ? defines.get(tok.value) : undefined;
    if (body) {
      for (const b of body) emit({ ...b, line: tok.line }, [...active, tok.value]);
      return;
    }
    if (out.length > MAX_TOKENS) throw new ParseError(tok.line, 'Sketch is too large');
    out.push(tok);
  };

  while (i < code.length) {
    const ch = code[i];
    if (ch === '\n') {
      line++;
      i++;
      lineStart = true;
      continue;
    }
    if (/\s/.test(ch) || ch === '\uFEFF') {
      i++;
      continue;
    }
    if (ch === '/' && code[i + 1] === '/') {
      while (i < code.length && code[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      if (end < 0) throw new ParseError(line, "Comment '/*' is never closed with '*/'");
      line += code.slice(i, end).split('\n').length - 1;
      i = end + 2;
      continue;
    }

    if (ch === '#' && lineStart) {
      const directiveLine = line;
      let text = '';
      while (i < code.length && code[i] !== '\n') {
        if (code[i] === '\\' && /^\\\r?\n/.test(code.slice(i, i + 3))) {
          i = code.indexOf('\n', i) + 1;
          line++;
          text += ' ';
        } else {
          text += code[i++];
        }
      }
      const m = text.match(/^#\s*(\w+)\s*(.*)$/s);
      const kind = m?.[1] ?? '';
      if (kind === 'define') {
        const d = (m?.[2] ?? '').match(/^([A-Za-z_]\w*)(\(?)(.*)$/s);
        if (!d) throw new ParseError(directiveLine, '#define needs a name');
        if (d[2]) {
          throw new ParseError(directiveLine, `Macro '${d[1]}(...)' is not supported here. Write it as a function instead`);
        }
        const body: Token[] = [];
        scan(d[3], directiveLine, body, new Map());
        defines.set(d[1], body);
      } else if (kind === 'undef') {
        defines.delete((m?.[2] ?? '').trim());
      } else if (kind !== 'include' && kind !== 'pragma') {
        throw new ParseError(directiveLine, `'#${kind}' is not supported in the simulator`);
      }
      continue;
    }
    lineStart = false;

    if (ch === '"' || ch === "'") {
      let str = '';
      i++;
      while (code[i] !== ch) {
        if (i >= code.length || code[i] === '\n') {
          throw new ParseError(line, ch === '"' ? 'Text is missing its closing "' : "Character is missing its closing '");
        }
        if (code[i] === '\\') {
          const hex = code.slice(i).match(/^\\x([0-9a-fA-F]{1,2})/);
          if (hex) {
            str += String.fromCharCode(parseInt(hex[1], 16));
            i += hex[0].length;
          } else {
            str += ESCAPES[code[i + 1]] ?? code[i + 1] ?? '';
            i += 2;
          }
        } else {
          str += code[i++];
        }
      }
      i++;
      if (ch === "'" && str.length !== 1) {
        throw new ParseError(line, `'${str}' must be a single character. Use double quotes for text: "${str}"`);
      }
      emit({ type: ch === '"' ? 'STRING' : 'CHAR', value: str, line });
      continue;
    }

    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(code[i + 1] ?? ''))) {
      NUMBER_RE.lastIndex = i;
      const m = NUMBER_RE.exec(code)!;
      i += m[0].length;
      if (/\w/.test(code[i] ?? '')) throw new ParseError(line, `Invalid number '${m[0]}${code[i]}'`);
      emit({ type: 'NUMBER', value: m[0], line });
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < code.length && /\w/.test(code[i])) ident += code[i++];
      emit({ type: 'IDENT', value: ident, line });
      continue;
    }

    const op = OPERATORS.find((o) => code.startsWith(o, i));
    if (op) {
      emit({ type: 'OP', value: op, line });
      i += op.length;
      continue;
    }
    if (PUNC_CHARS.includes(ch)) {
      emit({ type: 'PUNC', value: ch, line });
      i++;
      continue;
    }
    throw new ParseError(line, `Unexpected character '${ch}'`);
  }
}
