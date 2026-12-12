import type {
  LangCode,
  MindMapNode,
  QuickBlockKind,
  SpreadsheetCellStyle,
  SpreadsheetMergedRange,
  SpreadsheetNumberFormat,
  SpreadsheetSheet,
} from '../types';

export const MAX_SPREADSHEET_ROWS = 10000;
export const MAX_SPREADSHEET_COLS = 702; // A..ZZ

export type SpreadsheetErrorCode =
  | '#DIV/0!'
  | '#N/A'
  | '#VALUE!'
  | '#REF!'
  | '#CYCLE!'
  | '#NAME?'
  | '#NUM!'
  | '#ERR';

const ERROR_CODE_SET = new Set<string>([
  '#DIV/0!',
  '#N/A',
  '#VALUE!',
  '#REF!',
  '#CYCLE!',
  '#NAME?',
  '#NUM!',
  '#ERR',
]);

export function isSpreadsheetErrorToken(val: string | undefined): val is SpreadsheetErrorCode {
  if (!val) return false;
  return ERROR_CODE_SET.has(val.trim().toUpperCase());
}

export function colIndexToName(idx: number): string {
  let n = idx;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export interface ParsedCellRefParts {
  r: number;
  c: number;
  lockCol: boolean;
  lockRow: boolean;
  canonical: string;
}

export function parseCellRefParts(ref: string): ParsedCellRefParts | null {
  const m = /^(\$?)([A-Z]+)(\$?)(\d+)$/i.exec(ref.trim());
  if (!m) return null;
  const colStr = m[2].toUpperCase();
  if (colStr.length > 3) return null;
  let c = 0;
  for (let i = 0; i < colStr.length; i++) {
    c = c * 26 + (colStr.charCodeAt(i) - 64);
  }
  const colIdx = c - 1;
  const rowNum = Number(m[4]);
  const r = rowNum - 1;
  if (!Number.isFinite(r) || !Number.isFinite(colIdx) || r < 0 || colIdx < 0) return null;
  if (rowNum > MAX_SPREADSHEET_ROWS || colIdx >= MAX_SPREADSHEET_COLS) return null;
  return {
    r,
    c: colIdx,
    lockCol: m[1] === '$',
    lockRow: m[3] === '$',
    canonical: `${colStr}${rowNum}`,
  };
}

export function cellRefToCoords(ref: string): { r: number; c: number } | null {
  const parts = parseCellRefParts(ref);
  return parts ? { r: parts.r, c: parts.c } : null;
}

export function coordsToCellRef(r: number, c: number): string {
  return `${colIndexToName(Math.max(0, c))}${Math.max(1, r + 1)}`;
}

export interface NormalizedRange {
  startRow: number;
  endRow: number;
  startCol: number;
  endCol: number;
}

export function normalizeSelectionRange(anchorRef: string, focusRef: string): NormalizedRange {
  const a = cellRefToCoords(anchorRef) || { r: 0, c: 0 };
  const b = cellRefToCoords(focusRef) || a;
  return {
    startRow: Math.min(a.r, b.r),
    endRow: Math.max(a.r, b.r),
    startCol: Math.min(a.c, b.c),
    endCol: Math.max(a.c, b.c),
  };
}

export function isCoordsInRange(r: number, c: number, range: NormalizedRange): boolean {
  return r >= range.startRow && r <= range.endRow && c >= range.startCol && c <= range.endCol;
}

export function iterateRangeRefs(range: NormalizedRange): string[] {
  const out: string[] = [];
  for (let r = range.startRow; r <= range.endRow; r++) {
    for (let c = range.startCol; c <= range.endCol; c++) {
      out.push(coordsToCellRef(r, c));
    }
  }
  return out;
}

export function formatRangeLabel(range: NormalizedRange): string {
  const start = coordsToCellRef(range.startRow, range.startCol);
  const end = coordsToCellRef(range.endRow, range.endCol);
  return start === end ? start : `${start}:${end}`;
}

export const SUPPORTED_SPREADSHEET_FUNCTIONS = [
  // Lookup & Reference
  'VLOOKUP',
  'HLOOKUP',
  'XLOOKUP',
  'INDEX',
  'MATCH',
  'CHOOSE',
  'ROW',
  'COLUMN',
  'ROWS',
  'COLUMNS',
  // Logical & Info
  'IF',
  'IFERROR',
  'IFNA',
  'IFS',
  'SWITCH',
  'AND',
  'OR',
  'NOT',
  'XOR',
  'ISBLANK',
  'ISNUMBER',
  'ISTEXT',
  'ISERROR',
  'ISNA',
  'TRUE',
  'FALSE',
  // Math & Statistical
  'SUM',
  'SUMIF',
  'SUMIFS',
  'SUMPRODUCT',
  'AVERAGE',
  'AVG',
  'AVERAGEIF',
  'AVERAGEIFS',
  'COUNT',
  'COUNTA',
  'COUNTBLANK',
  'COUNTIF',
  'COUNTIFS',
  'MIN',
  'MAX',
  'MEDIAN',
  'STDEV',
  'PRODUCT',
  'QUOTIENT',
  'ABS',
  'SIGN',
  'ROUND',
  'ROUNDUP',
  'ROUNDDOWN',
  'INT',
  'TRUNC',
  'CEILING',
  'FLOOR',
  'MROUND',
  'SQRT',
  'POWER',
  'MOD',
  'PI',
  'EXP',
  'LN',
  'LOG',
  'LOG10',
  'SIN',
  'COS',
  'TAN',
  'RAND',
  'RANDBETWEEN',
  // Text
  'LEN',
  'UPPER',
  'LOWER',
  'PROPER',
  'TRIM',
  'CLEAN',
  'CONCATENATE',
  'CONCAT',
  'TEXTJOIN',
  'LEFT',
  'RIGHT',
  'MID',
  'FIND',
  'SEARCH',
  'REPLACE',
  'SUBSTITUTE',
  'REPT',
  'VALUE',
  'TEXT',
  'EXACT',
  'CHAR',
  'CODE',
  'T',
  'N',
  // Date & Time
  'TODAY',
  'NOW',
  'DATE',
  'TIME',
  'YEAR',
  'MONTH',
  'DAY',
  'HOUR',
  'MINUTE',
  'SECOND',
  'WEEKDAY',
  'DAYS',
  'DATEDIF',
  'EDATE',
  'EOMONTH',
  'DATEVALUE',
  'ISOWEEKNUM',
  // Finance / VICO Built-ins
  'MARGIN',
  'MARGEN',
  'TAX',
  'IVA',
  'AI',
] as const;

// ============================================================================
// Typed Value & AST Recursive-Descent Formula Evaluator
// ============================================================================

type CellVal =
  | { kind: 'empty' }
  | { kind: 'number'; value: number }
  | { kind: 'string'; value: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'error'; code: SpreadsheetErrorCode };

function makeError(code: SpreadsheetErrorCode): CellVal {
  return { kind: 'error', code };
}

function cellValToString(v: CellVal): string {
  switch (v.kind) {
    case 'empty':
      return '';
    case 'boolean':
      return v.value ? 'TRUE' : 'FALSE';
    case 'error':
      return v.code;
    case 'string':
      return v.value;
    case 'number':
      return formatFormulaNumber(v.value);
  }
}

function rawStringToCellVal(raw: string): CellVal {
  if (raw === '') return { kind: 'empty' };
  const trimmed = raw.trim();
  if (trimmed === '') return { kind: 'string', value: raw };
  if (isSpreadsheetErrorToken(trimmed)) {
    return makeError(trimmed.toUpperCase() as SpreadsheetErrorCode);
  }
  const upper = trimmed.toUpperCase();
  if (upper === 'TRUE') return { kind: 'boolean', value: true };
  if (upper === 'FALSE') return { kind: 'boolean', value: false };
  const num = Number(trimmed);
  if (Number.isFinite(num)) return { kind: 'number', value: num };
  return { kind: 'string', value: raw };
}

function cellValToNumber(v: CellVal): { ok: true; value: number } | { ok: false; error: SpreadsheetErrorCode } {
  if (v.kind === 'error') return { ok: false, error: v.code };
  if (v.kind === 'empty') return { ok: true, value: 0 };
  if (v.kind === 'number') return { ok: true, value: v.value };
  if (v.kind === 'boolean') return { ok: true, value: v.value ? 1 : 0 };
  const trimmed = v.value.trim();
  if (trimmed === '') return { ok: true, value: 0 };
  const n = Number(trimmed);
  if (Number.isFinite(n)) return { ok: true, value: n };
  return { ok: false, error: '#VALUE!' };
}

function cellValToBoolean(v: CellVal): { ok: true; value: boolean } | { ok: false; error: SpreadsheetErrorCode } {
  if (v.kind === 'error') return { ok: false, error: v.code };
  if (v.kind === 'empty') return { ok: true, value: false };
  if (v.kind === 'boolean') return { ok: true, value: v.value };
  if (v.kind === 'number') return { ok: true, value: v.value !== 0 };
  const lower = v.value.trim().toLowerCase();
  if (lower === 'true' || lower === '1') return { ok: true, value: true };
  if (lower === 'false' || lower === '0' || lower === '') return { ok: true, value: false };
  return { ok: true, value: true };
}

function formatFormulaNumber(result: number): string {
  if (!Number.isFinite(result)) return '#NUM!';
  if (Object.is(result, -0)) return '0';
  if (Number.isInteger(result)) return String(result);
  const rounded4 = Number(result.toFixed(4));
  if (Number.isInteger(rounded4)) return String(rounded4);
  // Keep precision cleanly while preserving 2-decimal behavior tested across VICO sheets
  const rounded2 = Number(result.toFixed(2));
  if (Math.abs(result - rounded2) < 0.0051) {
    return String(rounded2);
  }
  return String(rounded4);
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'string'; value: string }
  | { type: 'boolean'; value: boolean }
  | { type: 'error'; code: SpreadsheetErrorCode }
  | { type: 'sheetPrefix'; name: string }
  | { type: 'cell'; raw: string }
  | { type: 'colRange'; startCol: string; endCol: string }
  | { type: 'rowRange'; startRow: string; endRow: string }
  | { type: 'ident'; name: string }
  | { type: 'op'; op: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' }
  | { type: 'colon' };

function colStrToIndex(colRaw: string): number | null {
  const clean = colRaw.trim().replace(/^\$/, '').toUpperCase();
  if (!/^[A-Z]{1,3}$/.test(clean)) return null;
  let c = 0;
  for (let i = 0; i < clean.length; i++) {
    c = c * 26 + (clean.charCodeAt(i) - 64);
  }
  const idx = c - 1;
  return idx >= 0 && idx < MAX_SPREADSHEET_COLS ? idx : null;
}

function rowStrToIndex(rowRaw: string): number | null {
  const clean = rowRaw.trim().replace(/^\$/, '');
  if (!/^\d+$/.test(clean)) return null;
  const n = Number(clean);
  if (!Number.isInteger(n) || n < 1 || n > MAX_SPREADSHEET_ROWS) return null;
  return n - 1;
}

function tokenizeFormula(input: string): Token[] | SpreadsheetErrorCode {
  const tokens: Token[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // String literal "..." (Excel-style "" escaping), '...' (or quoted sheet name 'Hoja 1'!...), or smart quotes “...” / ‘...’
    if (ch === '"' || ch === "'" || ch === '“' || ch === '‘') {
      const openQuote = ch;
      const closeQuote = ch === '“' ? '”' : ch === '‘' ? '’' : ch;
      i++;
      let str = '';
      let closed = false;
      while (i < len) {
        const cur = input[i];
        if (cur === closeQuote || (openQuote === '“' && cur === '"') || (openQuote === '‘' && cur === "'")) {
          if (input[i + 1] === cur) {
            str += cur;
            i += 2;
            continue;
          }
          closed = true;
          i++;
          break;
        }
        if (cur === '\\' && i + 1 < len && (input[i + 1] === closeQuote || input[i + 1] === openQuote || input[i + 1] === '\\')) {
          str += input[i + 1];
          i += 2;
          continue;
        }
        str += input[i++];
      }
      if (!closed) return '#ERR';
      if (openQuote === "'" || openQuote === '‘') {
        let lookahead = i;
        while (lookahead < len && /\s/.test(input[lookahead])) lookahead++;
        if (lookahead < len && input[lookahead] === '!' && input[lookahead + 1] !== '=') {
          tokens.push({ type: 'sheetPrefix', name: str });
          i = lookahead + 1;
          continue;
        }
      }
      tokens.push({ type: 'string', value: str });
      continue;
    }

    // Error literal e.g. #DIV/0!, #N/A, #REF!, #VALUE!, #CYCLE!, #NAME?, #NUM!, #ERR
    if (ch === '#') {
      const slice = input.slice(i);
      const errMatch = /^#(DIV\/0!|N\/A|VALUE!|REF!|CYCLE!|NAME\?|NUM!|ERR)/i.exec(slice);
      if (errMatch) {
        tokens.push({ type: 'error', code: errMatch[0].toUpperCase() as SpreadsheetErrorCode });
        i += errMatch[0].length;
        continue;
      }
      return '#ERR';
    }

    // Two-character comparison operators
    const two = input.slice(i, i + 2);
    if (two === '>=' || two === '<=' || two === '<>' || two === '!=') {
      tokens.push({ type: 'op', op: two });
      i += 2;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',' || ch === ';') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    if (ch === ':') {
      tokens.push({ type: 'colon' });
      i++;
      continue;
    }
    if ('+-*/^&=<>%'.includes(ch)) {
      tokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }

    // Unquoted cross-sheet prefix e.g. year!B2, Hoja1!A2:D4, 2026!C3 (must not match !=)
    if (/[A-Za-z0-9_\u00C0-\u024F\u3400-\u9FFF\uF900-\uFAFF]/.test(ch)) {
      const sheetPrefixMatch = /^([A-Za-z0-9_.\u00C0-\u024F\u3400-\u9FFF\uF900-\uFAFF]+)\s*!(?!=)/.exec(
        input.slice(i)
      );
      if (sheetPrefixMatch) {
        tokens.push({ type: 'sheetPrefix', name: sheetPrefixMatch[1] });
        i += sheetPrefixMatch[0].length;
        continue;
      }
    }

    // Number literal (including .5 or 1.23e-4)
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < len && /[0-9]/.test(input[i + 1]))) {
      const slice = input.slice(i);
      const numMatch = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(slice);
      if (!numMatch) return '#ERR';
      const val = Number(numMatch[0]);
      if (!Number.isFinite(val)) return '#NUM!';
      tokens.push({ type: 'number', value: val });
      i += numMatch[0].length;
      continue;
    }

    // Row range with $ prefix ($2:$5), Cell ref ($A$1), Column range (A:C / $A:$C), or Identifier
    if (ch === '$' || /[A-Za-z_\u00C0-\u024F]/.test(ch)) {
      const slice = input.slice(i);
      const rowRangeMatch = /^(\$?\d+)\s*:\s*(\$?\d+)(?![.\dA-Za-z_\u00C0-\u024F])/.exec(slice);
      if (rowRangeMatch) {
        tokens.push({ type: 'rowRange', startRow: rowRangeMatch[1], endRow: rowRangeMatch[2] });
        i += rowRangeMatch[0].length;
        continue;
      }
      // Match cell ref first ONLY if not immediately followed by '('
      const cellMatch = /^(\$?[A-Za-z]+\$?\d+)(?!\s*\(|[A-Za-z0-9_.\u00C0-\u024F])/.exec(slice);
      if (cellMatch) {
        tokens.push({ type: 'cell', raw: cellMatch[1] });
        i += cellMatch[1].length;
        continue;
      }
      const colRangeMatch = /^(\$?[A-Za-z]{1,3})\s*:\s*(\$?[A-Za-z]{1,3})(?![A-Za-z0-9_(\u00C0-\u024F])/.exec(slice);
      if (colRangeMatch) {
        tokens.push({ type: 'colRange', startCol: colRangeMatch[1], endCol: colRangeMatch[2] });
        i += colRangeMatch[0].length;
        continue;
      }
      const idMatch = /^[A-Za-z_\u00C0-\u024F][A-Za-z0-9_.\u00C0-\u024F]*/.exec(slice);
      if (idMatch) {
        const rawId = idMatch[0];
        const upper = rawId.toUpperCase();
        const restAfter = input.slice(i + rawId.length).trimStart();
        if ((upper === 'TRUE' || upper === 'FALSE' || upper === 'VERDADERO' || upper === 'FALSO') && !restAfter.startsWith('(')) {
          tokens.push({ type: 'boolean', value: upper === 'TRUE' || upper === 'VERDADERO' });
        } else {
          tokens.push({ type: 'ident', name: upper });
        }
        i += rawId.length;
        continue;
      }
      return '#ERR';
    }

    return '#ERR';
  }

  return tokens;
}

type ExprNode =
  | { kind: 'literal'; val: CellVal }
  | { kind: 'cell'; raw: string; sheet?: string }
  | { kind: 'range'; startRaw: string; endRaw: string; sheet?: string }
  | { kind: 'colRange'; startCol: string; endCol: string; sheet?: string }
  | { kind: 'rowRange'; startRow: string; endRow: string; sheet?: string }
  | { kind: 'unary'; op: '+' | '-' | '%'; expr: ExprNode }
  | { kind: 'binary'; op: string; left: ExprNode; right: ExprNode }
  | { kind: 'call'; name: string; args: ExprNode[] };

class FormulaParser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(offset = 0): Token | undefined {
    return this.tokens[this.pos + offset];
  }

  private consume(): Token | undefined {
    return this.tokens[this.pos++];
  }

  parse(): ExprNode | SpreadsheetErrorCode {
    if (this.tokens.length === 0) return { kind: 'literal', val: { kind: 'empty' } };
    const expr = this.parseComparison();
    if (typeof expr === 'string') return expr;
    if (this.pos < this.tokens.length) return '#ERR';
    return expr;
  }

  private parseComparison(): ExprNode | SpreadsheetErrorCode {
    let left = this.parseConcat();
    if (typeof left === 'string') return left;
    while (true) {
      const tok = this.peek();
      if (tok?.type === 'op' && ['=', '<>', '!=', '<', '<=', '>', '>='].includes(tok.op)) {
        this.consume();
        const right = this.parseConcat();
        if (typeof right === 'string') return right;
        left = { kind: 'binary', op: tok.op, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseConcat(): ExprNode | SpreadsheetErrorCode {
    let left = this.parseAdditive();
    if (typeof left === 'string') return left;
    while (this.peek()?.type === 'op' && (this.peek() as { type: 'op'; op: string }).op === '&') {
      this.consume();
      const right = this.parseAdditive();
      if (typeof right === 'string') return right;
      left = { kind: 'binary', op: '&', left, right };
    }
    return left;
  }

  private parseAdditive(): ExprNode | SpreadsheetErrorCode {
    let left = this.parseMultiplicative();
    if (typeof left === 'string') return left;
    while (true) {
      const tok = this.peek();
      if (tok?.type === 'op' && (tok.op === '+' || tok.op === '-')) {
        this.consume();
        const right = this.parseMultiplicative();
        if (typeof right === 'string') return right;
        left = { kind: 'binary', op: tok.op, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseMultiplicative(): ExprNode | SpreadsheetErrorCode {
    let left = this.parsePower();
    if (typeof left === 'string') return left;
    while (true) {
      const tok = this.peek();
      if (tok?.type === 'op' && (tok.op === '*' || tok.op === '/')) {
        this.consume();
        const right = this.parsePower();
        if (typeof right === 'string') return right;
        left = { kind: 'binary', op: tok.op, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parsePower(): ExprNode | SpreadsheetErrorCode {
    const left = this.parseUnary();
    if (typeof left === 'string') return left;
    const tok = this.peek();
    if (tok?.type === 'op' && tok.op === '^') {
      this.consume();
      const right = this.parsePower();
      if (typeof right === 'string') return right;
      return { kind: 'binary', op: '^', left, right };
    }
    return left;
  }

  private parseUnary(): ExprNode | SpreadsheetErrorCode {
    const tok = this.peek();
    if (tok?.type === 'op' && (tok.op === '+' || tok.op === '-')) {
      this.consume();
      const inner = this.parseUnary();
      if (typeof inner === 'string') return inner;
      return { kind: 'unary', op: tok.op, expr: inner };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): ExprNode | SpreadsheetErrorCode {
    let node = this.parsePrimary();
    if (typeof node === 'string') return node;
    while (this.peek()?.type === 'op' && (this.peek() as { type: 'op'; op: string }).op === '%') {
      this.consume();
      node = { kind: 'unary', op: '%', expr: node };
    }
    return node;
  }

  private parsePrimary(): ExprNode | SpreadsheetErrorCode {
    const tok = this.peek();
    if (!tok) return '#ERR';

    if (tok.type === 'number') {
      this.consume();
      if (
        Number.isInteger(tok.value) &&
        tok.value >= 1 &&
        this.peek()?.type === 'colon' &&
        this.peek(1)?.type === 'number' &&
        Number.isInteger((this.peek(1) as { type: 'number'; value: number }).value)
      ) {
        this.consume(); // ':'
        const endTok = this.consume() as { type: 'number'; value: number };
        return { kind: 'rowRange', startRow: String(tok.value), endRow: String(endTok.value) };
      }
      return { kind: 'literal', val: { kind: 'number', value: tok.value } };
    }
    if (tok.type === 'string') {
      this.consume();
      return { kind: 'literal', val: { kind: 'string', value: tok.value } };
    }
    if (tok.type === 'boolean') {
      this.consume();
      return { kind: 'literal', val: { kind: 'boolean', value: tok.value } };
    }
    if (tok.type === 'error') {
      this.consume();
      return { kind: 'literal', val: { kind: 'error', code: tok.code } };
    }
    if (tok.type === 'sheetPrefix') {
      this.consume();
      const sheet = tok.name;
      const next = this.peek();
      if (!next) return { kind: 'literal', val: makeError('#REF!') };
      if (next.type === 'cell') {
        this.consume();
        if (this.peek()?.type === 'colon') {
          this.consume();
          let mismatchedSheet = false;
          if (this.peek()?.type === 'sheetPrefix') {
            const endSheet = this.consume() as { type: 'sheetPrefix'; name: string };
            if (endSheet.name.trim().toLowerCase() !== sheet.trim().toLowerCase()) {
              mismatchedSheet = true;
            }
          }
          const endTok = this.consume();
          if (!endTok || endTok.type !== 'cell' || mismatchedSheet) {
            return { kind: 'literal', val: makeError('#REF!') };
          }
          return { kind: 'range', sheet, startRaw: next.raw, endRaw: endTok.raw };
        }
        return { kind: 'cell', sheet, raw: next.raw };
      }
      if (next.type === 'colRange') {
        this.consume();
        return { kind: 'colRange', sheet, startCol: next.startCol, endCol: next.endCol };
      }
      if (next.type === 'rowRange') {
        this.consume();
        return { kind: 'rowRange', sheet, startRow: next.startRow, endRow: next.endRow };
      }
      if (
        next.type === 'ident' &&
        /^[A-Za-z]{1,3}$/.test(next.name) &&
        this.peek(1)?.type === 'colon' &&
        this.peek(2)?.type === 'sheetPrefix'
      ) {
        this.consume(); // startCol ident
        this.consume(); // ':'
        const endSheet = this.consume() as { type: 'sheetPrefix'; name: string };
        const endColTok = this.consume();
        if (
          endSheet.name.trim().toLowerCase() !== sheet.trim().toLowerCase() ||
          !endColTok ||
          endColTok.type !== 'ident' ||
          !/^[A-Za-z]{1,3}$/.test(endColTok.name)
        ) {
          return { kind: 'literal', val: makeError('#REF!') };
        }
        return { kind: 'colRange', sheet, startCol: next.name, endCol: endColTok.name };
      }
      if (
        next.type === 'number' &&
        Number.isInteger(next.value) &&
        next.value >= 1 &&
        this.peek(1)?.type === 'colon'
      ) {
        const hasEndSheet = this.peek(2)?.type === 'sheetPrefix';
        const endNumTok = this.peek(hasEndSheet ? 3 : 2);
        if (
          endNumTok?.type === 'number' &&
          Number.isInteger(endNumTok.value) &&
          endNumTok.value >= 1
        ) {
          this.consume(); // startRow
          this.consume(); // ':'
          let mismatchedSheet = false;
          if (hasEndSheet) {
            const endSheet = this.consume() as { type: 'sheetPrefix'; name: string };
            if (endSheet.name.trim().toLowerCase() !== sheet.trim().toLowerCase()) {
              mismatchedSheet = true;
            }
          }
          const endTok = this.consume() as { type: 'number'; value: number };
          if (mismatchedSheet) return { kind: 'literal', val: makeError('#REF!') };
          return { kind: 'rowRange', sheet, startRow: String(next.value), endRow: String(endTok.value) };
        }
      }
      return { kind: 'literal', val: makeError('#REF!') };
    }
    if (tok.type === 'colRange') {
      this.consume();
      return { kind: 'colRange', startCol: tok.startCol, endCol: tok.endCol };
    }
    if (tok.type === 'rowRange') {
      this.consume();
      return { kind: 'rowRange', startRow: tok.startRow, endRow: tok.endRow };
    }
    if (tok.type === 'cell') {
      this.consume();
      if (this.peek()?.type === 'colon') {
        this.consume();
        const endTok = this.consume();
        if (!endTok || endTok.type !== 'cell') return '#REF!';
        return { kind: 'range', startRaw: tok.raw, endRaw: endTok.raw };
      }
      return { kind: 'cell', raw: tok.raw };
    }
    if (tok.type === 'ident') {
      this.consume();
      if (this.peek()?.type !== 'lparen') {
        return { kind: 'literal', val: makeError('#NAME?') };
      }
      this.consume(); // '('
      const args: ExprNode[] = [];
      if (this.peek()?.type !== 'rparen') {
        while (true) {
          if (this.peek()?.type === 'comma') {
            // Omitted optional argument e.g. INDEX(A1:C3, , 2)
            args.push({ kind: 'literal', val: { kind: 'empty' } });
          } else {
            const arg = this.parseComparison();
            if (typeof arg === 'string') return arg;
            args.push(arg);
          }
          if (this.peek()?.type === 'comma') {
            this.consume();
            if (this.peek()?.type === 'rparen') {
              args.push({ kind: 'literal', val: { kind: 'empty' } });
              break;
            }
          } else {
            break;
          }
        }
      }
      if (this.peek()?.type !== 'rparen') return '#ERR';
      this.consume(); // ')'
      return { kind: 'call', name: tok.name, args };
    }
    if (tok.type === 'lparen') {
      this.consume();
      const inner = this.parseComparison();
      if (typeof inner === 'string') return inner;
      if (this.peek()?.type !== 'rparen') return '#ERR';
      this.consume();
      return inner;
    }

    return '#ERR';
  }
}

export interface EvaluateCellOptions {
  maxRows?: number;
  maxCols?: number;
  currentCell?: string;
  sheets?: SpreadsheetSheet[];
  currentSheetId?: string;
  currentSheetName?: string;
}

interface RangeMatrix {
  rows: number;
  cols: number;
  startRow: number;
  startCol: number;
  sheet?: string;
  values: CellVal[][];
}

function findSheetByName(sheets: SpreadsheetSheet[], rawName: string): SpreadsheetSheet | undefined {
  const exactLower = rawName.toLowerCase();
  const exact = sheets.find((s) => typeof s.name === 'string' && s.name.toLowerCase() === exactLower);
  if (exact) return exact;
  const trimmedLower = rawName.trim().toLowerCase();
  return sheets.find((s) => typeof s.name === 'string' && s.name.trim().toLowerCase() === trimmedLower);
}

function parseFlexibleDate(val: CellVal): Date | null {
  if (val.kind === 'error' || val.kind === 'boolean') return null;
  if (val.kind === 'number') {
    // Excel serial date (days since 1899-12-30)
    if (!Number.isFinite(val.value)) return null;
    const utcMs = Date.UTC(1899, 11, 30) + Math.round(val.value * 86400000);
    const d = new Date(utcMs);
    return Number.isNaN(d.getTime()) ? null : new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  const str = val.kind === 'empty' ? '' : val.value.trim();
  if (!str) return null;
  const isoDate = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/.exec(str);
  if (isoDate) {
    const y = Number(isoDate[1]);
    const m = Number(isoDate[2]) - 1;
    const d = Number(isoDate[3]);
    const hh = isoDate[4] ? Number(isoDate[4]) : 0;
    const mm = isoDate[5] ? Number(isoDate[5]) : 0;
    const ss = isoDate[6] ? Number(isoDate[6]) : 0;
    const dt = new Date(y, m, d, hh, mm, ss);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const timeOnly = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(str);
  if (timeOnly) {
    return new Date(2000, 0, 1, Number(timeOnly[1]), Number(timeOnly[2]), timeOnly[3] ? Number(timeOnly[3]) : 0);
  }
  const parsed = Date.parse(str);
  if (Number.isNaN(parsed)) return null;
  const d = new Date(parsed);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function wildcardToRegex(pattern: string): RegExp {
  let rx = '^';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '~' && i + 1 < pattern.length) {
      rx += pattern[i + 1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      i++;
    } else if (ch === '*') {
      rx += '.*';
    } else if (ch === '?') {
      rx += '.';
    } else {
      rx += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  rx += '$';
  return new RegExp(rx, 'i');
}

function matchesCriteria(cellVal: CellVal, criteriaVal: CellVal): boolean {
  if (cellVal.kind === 'error') return false;
  if (criteriaVal.kind === 'empty') {
    return cellVal.kind === 'empty' || (cellVal.kind === 'string' && cellVal.value === '');
  }
  if (criteriaVal.kind === 'number') {
    if (cellVal.kind === 'number') return cellVal.value === criteriaVal.value;
    if (cellVal.kind === 'string' && cellVal.value.trim() !== '') {
      const n = Number(cellVal.value.trim());
      return Number.isFinite(n) && n === criteriaVal.value;
    }
    return false;
  }
  if (criteriaVal.kind === 'boolean') {
    return cellVal.kind === 'boolean' && cellVal.value === criteriaVal.value;
  }
  if (criteriaVal.kind === 'error') return false;

  const critStr = criteriaVal.value;
  const opMatch = /^(>=|<=|<>|!=|=|>|<)(.*)$/.exec(critStr.trim());
  if (opMatch) {
    const op = opMatch[1];
    const rhsRaw = opMatch[2].trim();
    const rhsNum = Number(rhsRaw);
    const rhsIsNum = rhsRaw !== '' && Number.isFinite(rhsNum);

    if (cellVal.kind === 'empty') {
      if (op === '=' && rhsRaw === '') return true;
      if ((op === '<>' || op === '!=') && rhsRaw !== '') return true;
      return false;
    }

    const cellAsNum =
      cellVal.kind === 'number'
        ? cellVal.value
        : cellVal.kind === 'string' && cellVal.value.trim() !== '' && Number.isFinite(Number(cellVal.value.trim()))
        ? Number(cellVal.value.trim())
        : null;

    if (rhsIsNum && cellAsNum !== null) {
      if (op === '>') return cellAsNum > rhsNum;
      if (op === '<') return cellAsNum < rhsNum;
      if (op === '>=') return cellAsNum >= rhsNum;
      if (op === '<=') return cellAsNum <= rhsNum;
      if (op === '=') return cellAsNum === rhsNum;
      if (op === '<>' || op === '!=') return cellAsNum !== rhsNum;
    }

    const lStr = cellValToString(cellVal).toLowerCase();
    const rStr = rhsRaw.toLowerCase();
    if (op === '=') {
      if (rStr.includes('*') || rStr.includes('?')) return wildcardToRegex(rStr).test(cellValToString(cellVal));
      return lStr === rStr;
    }
    if (op === '<>' || op === '!=') {
      if (rStr.includes('*') || rStr.includes('?')) return !wildcardToRegex(rStr).test(cellValToString(cellVal));
      return lStr !== rStr;
    }
    if (op === '>') return lStr > rStr;
    if (op === '<') return lStr < rStr;
    if (op === '>=') return lStr >= rStr;
    if (op === '<=') return lStr <= rStr;
  }

  if (critStr.includes('*') || critStr.includes('?')) {
    return wildcardToRegex(critStr).test(cellValToString(cellVal));
  }

  const critNum = Number(critStr.trim());
  if (critStr.trim() !== '' && Number.isFinite(critNum)) {
    if (cellVal.kind === 'number') return cellVal.value === critNum;
    if (cellVal.kind === 'string' && cellVal.value.trim() !== '' && Number.isFinite(Number(cellVal.value.trim()))) {
      return Number(cellVal.value.trim()) === critNum;
    }
  }

  return cellValToString(cellVal).toLowerCase() === critStr.toLowerCase();
}

function compareScalarValues(a: CellVal, b: CellVal): number {
  const na =
    a.kind === 'number'
      ? a.value
      : a.kind === 'string' && a.value.trim() !== '' && Number.isFinite(Number(a.value.trim()))
      ? Number(a.value.trim())
      : null;
  const nb =
    b.kind === 'number'
      ? b.value
      : b.kind === 'string' && b.value.trim() !== '' && Number.isFinite(Number(b.value.trim()))
      ? Number(b.value.trim())
      : null;
  if (na !== null && nb !== null) return na - nb;
  const sa = cellValToString(a).toLowerCase();
  const sb = cellValToString(b).toLowerCase();
  if (sa === sb) return 0;
  return sa < sb ? -1 : 1;
}

function isNumericCompatible(v: CellVal): boolean {
  if (v.kind === 'number') return true;
  if (v.kind === 'string' && v.value.trim() !== '') {
    return Number.isFinite(Number(v.value.trim()));
  }
  return false;
}

const FUNCTION_ALIASES: Record<string, string> = {
  BUSCARV: 'VLOOKUP',
  BUSCARH: 'HLOOKUP',
  BUSCARX: 'XLOOKUP',
  INDICE: 'INDEX',
  COINCIDIR: 'MATCH',
  ELEGIR: 'CHOOSE',
  FILA: 'ROW',
  COLUMNA: 'COLUMN',
  FILAS: 'ROWS',
  COLUMNAS: 'COLUMNS',
  SI: 'IF',
  'SI.ERROR': 'IFERROR',
  'SI.ND': 'IFNA',
  'SI.CONJUNTO': 'IFS',
  CAMBIAR: 'SWITCH',
  Y: 'AND',
  O: 'OR',
  NO: 'NOT',
  ESBLANCO: 'ISBLANK',
  ESNUMERO: 'ISNUMBER',
  ESTEXTO: 'ISTEXT',
  ESERROR: 'ISERROR',
  ESNOD: 'ISNA',
  VERDADERO: 'TRUE',
  FALSO: 'FALSE',
  SUMA: 'SUM',
  'SUMAR.SI': 'SUMIF',
  'SUMAR.SI.CONJUNTO': 'SUMIFS',
  SUMAPRODUCTO: 'SUMPRODUCT',
  PROMEDIO: 'AVERAGE',
  'PROMEDIO.SI': 'AVERAGEIF',
  'PROMEDIO.SI.CONJUNTO': 'AVERAGEIFS',
  CONTAR: 'COUNT',
  CONTARA: 'COUNTA',
  'CONTAR.BLANCO': 'COUNTBLANK',
  'CONTAR.SI': 'COUNTIF',
  'CONTAR.SI.CONJUNTO': 'COUNTIFS',
  MEDIANA: 'MEDIAN',
  DESVEST: 'STDEV',
  PRODUCTO: 'PRODUCT',
  COCIENTE: 'QUOTIENT',
  SIGNO: 'SIGN',
  REDONDEAR: 'ROUND',
  'REDONDEAR.MAS': 'ROUNDUP',
  'REDONDEAR.MENOS': 'ROUNDDOWN',
  ENTERO: 'INT',
  TRUNCAR: 'TRUNC',
  'MULTIPLO.SUPERIOR': 'CEILING',
  'MULTIPLO.INFERIOR': 'FLOOR',
  'REDOND.MULT': 'MROUND',
  RAIZ: 'SQRT',
  POTENCIA: 'POWER',
  RESIDUO: 'MOD',
  ALEATORIO: 'RAND',
  'ALEATORIO.ENTRE': 'RANDBETWEEN',
  LARGO: 'LEN',
  MAYUSC: 'UPPER',
  MINUSC: 'LOWER',
  NOMPROPIO: 'PROPER',
  ESPACIOS: 'TRIM',
  LIMPIAR: 'CLEAN',
  CONCATENAR: 'CONCATENATE',
  UNIRCADENAS: 'TEXTJOIN',
  IZQUIERDA: 'LEFT',
  DERECHA: 'RIGHT',
  EXTRAE: 'MID',
  ENCONTRAR: 'FIND',
  HALLAR: 'SEARCH',
  REEMPLAZAR: 'REPLACE',
  SUSTITUIR: 'SUBSTITUTE',
  REPETIR: 'REPT',
  VALOR: 'VALUE',
  TEXTO: 'TEXT',
  IGUAL: 'EXACT',
  CARACTER: 'CHAR',
  CODIGO: 'CODE',
  HOY: 'TODAY',
  AHORA: 'NOW',
  FECHA: 'DATE',
  NSHORA: 'TIME',
  AÑO: 'YEAR',
  MES: 'MONTH',
  DIA: 'DAY',
  HORA: 'HOUR',
  MINUTO: 'MINUTE',
  SEGUNDO: 'SECOND',
  DIASEM: 'WEEKDAY',
  DIAS: 'DAYS',
  SIFECHA: 'DATEDIF',
  'FECHA.MES': 'EDATE',
  'FIN.MES': 'EOMONTH',
  FECHANUMERO: 'DATEVALUE',
  'NUM.DE.SEMANA.ISO': 'ISOWEEKNUM',
};

/**
 * Evaluates Excel formulas cleanly:
 * Supports =VLOOKUP, =IFERROR, =SUMIF, =INDEX, =MATCH, =XLOOKUP, =SUMIFS, =COUNTIF, =AVERAGEIF,
 * logical, math/stats, text, date/time, cell refs ($A$1), ranges (A1:D10, A:C, 2:5),
 * comma & semicolon separators, Spanish aliases, and =AI().
 */
export function evaluateSheetCell(
  raw: string | undefined,
  cells: Record<string, string>,
  visited = new Set<string>(),
  aiOverrides?: Record<string, string>,
  options?: EvaluateCellOptions
): string {
  if (raw === undefined || raw === null) return '';
  const rawStr = typeof raw === 'string' ? raw : typeof raw === 'number' ? String(raw) : '';
  if (!rawStr) return '';
  if (!rawStr.startsWith('=')) return rawStr;
  const expr = rawStr.slice(1).trim();
  if (!expr) return '';

  // Handle =AI("instruction", ref_or_range) formulas cleanly
  if (/^AI\s*\(/i.test(expr)) {
    if (aiOverrides && aiOverrides[rawStr]) {
      return aiOverrides[rawStr];
    }
    const open = expr.indexOf('(');
    const close = expr.lastIndexOf(')');
    if (open !== -1 && close > open) {
      const inner = expr.slice(open + 1, close).trim();
      const firstMatch = /^["']([^"']*)["']/.exec(inner);
      const instr = firstMatch ? firstMatch[1] : '';
      return instr ? `⏳ AI: ${instr.slice(0, 28)}` : '⏳ AI...';
    }
    return '⏳ AI...';
  }

  const safeCells: Record<string, string> = cells && typeof cells === 'object' ? cells : {};
  const maxRows = options?.maxRows ?? MAX_SPREADSHEET_ROWS;
  const maxCols = options?.maxCols ?? MAX_SPREADSHEET_COLS;
  const allSheets = Array.isArray(options?.sheets) ? options.sheets : undefined;

  const currentSheetObj = allSheets
    ? (options?.currentSheetId
        ? allSheets.find((s) => s.id === options.currentSheetId)
        : undefined) ||
      (options?.currentSheetName
        ? findSheetByName(allSheets, options.currentSheetName)
        : undefined) ||
      allSheets.find((s) => s.cells === safeCells)
    : undefined;

  const currentCtxKey = currentSheetObj
    ? currentSheetObj.id
      ? `id:${currentSheetObj.id}`
      : `name:${currentSheetObj.name.trim().toLowerCase()}`
    : options?.currentSheetId
    ? `id:${options.currentSheetId}`
    : options?.currentSheetName
    ? `name:${options.currentSheetName.trim().toLowerCase()}`
    : '';

  interface SheetEvalContext {
    key: string;
    cells: Record<string, string>;
    maxRows: number;
    maxCols: number;
    sheetObj?: SpreadsheetSheet;
  }

  const currentCtx: SheetEvalContext = {
    key: currentCtxKey,
    cells: safeCells,
    maxRows,
    maxCols,
    sheetObj: currentSheetObj,
  };

  const resolveSheetContext = (sheetName?: string): SheetEvalContext | SpreadsheetErrorCode => {
    if (!sheetName) return currentCtx;
    if (
      options?.currentSheetName &&
      sheetName.trim().toLowerCase() === options.currentSheetName.trim().toLowerCase()
    ) {
      return currentCtx;
    }
    if (!allSheets) return '#REF!';
    const target = findSheetByName(allSheets, sheetName);
    if (!target) return '#REF!';
    if ((currentSheetObj && target.id === currentSheetObj.id) || target.cells === safeCells) {
      return currentCtx;
    }
    const targetCells = target.cells && typeof target.cells === 'object' ? target.cells : {};
    const targetMaxRows =
      typeof target.rows === 'number' && target.rows > 0 ? target.rows : MAX_SPREADSHEET_ROWS;
    const targetMaxCols =
      typeof target.cols === 'number' && target.cols > 0 ? target.cols : MAX_SPREADSHEET_COLS;
    const targetKey = target.id ? `id:${target.id}` : `name:${target.name.trim().toLowerCase()}`;
    return {
      key: targetKey,
      cells: targetCells,
      maxRows: targetMaxRows,
      maxCols: targetMaxCols,
      sheetObj: target,
    };
  };

  const rootVisited = new Set(visited);
  if (options?.currentCell) {
    const curParts = parseCellRefParts(options.currentCell);
    if (curParts) {
      rootVisited.add(currentCtx.key ? `${currentCtx.key}!${curParts.canonical}` : curParts.canonical);
    }
  }

  const readRawCellFrom = (targetCells: Record<string, string>, canonicalKey: string): string => {
    const val = targetCells[canonicalKey] ?? targetCells[canonicalKey.toLowerCase()];
    if (val === undefined || val === null) return '';
    if (typeof val === 'string') return val;
    if (typeof val === 'number' || typeof val === 'boolean') return String(val);
    return '';
  };

  const resolveCellVal = (
    cellRefRaw: string,
    branchVisited: Set<string>,
    sheetName?: string
  ): CellVal => {
    const ctx = resolveSheetContext(sheetName);
    if (typeof ctx === 'string') return makeError(ctx);
    const parts = parseCellRefParts(cellRefRaw);
    if (!parts) return makeError('#REF!');
    if (parts.r >= ctx.maxRows || parts.c >= ctx.maxCols) return makeError('#REF!');
    const key = parts.canonical;
    const visitKey = ctx.key ? `${ctx.key}!${key}` : key;
    if (branchVisited.has(visitKey)) return makeError('#CYCLE!');
    const cellRaw = readRawCellFrom(ctx.cells, key);
    if (cellRaw === '') return { kind: 'empty' };
    if (!cellRaw.startsWith('=')) {
      return rawStringToCellVal(cellRaw);
    }
    const subVisited = new Set(branchVisited);
    subVisited.add(visitKey);
    const evaluated = evaluateSheetCell(cellRaw, ctx.cells, subVisited, aiOverrides, {
      maxRows: ctx.maxRows,
      maxCols: ctx.maxCols,
      currentCell: key,
      sheets: allSheets,
      currentSheetId: ctx.sheetObj?.id ?? (sheetName ? undefined : options?.currentSheetId),
      currentSheetName: ctx.sheetObj?.name ?? sheetName ?? options?.currentSheetName,
    });
    return rawStringToCellVal(evaluated);
  };

  const getPopulatedMaxRowForCols = (ctx: SheetEvalContext, cMin: number, cMax: number): number => {
    let maxR = -1;
    for (const k of Object.keys(ctx.cells)) {
      if (readRawCellFrom(ctx.cells, k.toUpperCase()) === '') continue;
      const p = parseCellRefParts(k);
      if (p && p.c >= cMin && p.c <= cMax && p.r < ctx.maxRows) {
        if (p.r > maxR) maxR = p.r;
      }
    }
    return Math.max(0, maxR);
  };

  const getPopulatedMaxColForRows = (ctx: SheetEvalContext, rMin: number, rMax: number): number => {
    let maxC = -1;
    for (const k of Object.keys(ctx.cells)) {
      if (readRawCellFrom(ctx.cells, k.toUpperCase()) === '') continue;
      const p = parseCellRefParts(k);
      if (p && p.r >= rMin && p.r <= rMax && p.c < ctx.maxCols) {
        if (p.c > maxC) maxC = p.c;
      }
    }
    return Math.max(0, maxC);
  };

  const computeSharedExtentHint = (nodes: ExprNode[]): { minColEndRow?: number; minRowEndCol?: number } => {
    let maxColEndRow: number | undefined;
    let maxRowEndCol: number | undefined;
    for (const n of nodes) {
      if (n.kind === 'colRange') {
        const ctx = resolveSheetContext(n.sheet);
        if (typeof ctx === 'string') continue;
        const c1 = colStrToIndex(n.startCol);
        const c2 = colStrToIndex(n.endCol);
        if (c1 !== null && c2 !== null && c1 < ctx.maxCols && c2 < ctx.maxCols) {
          const rMax = getPopulatedMaxRowForCols(ctx, Math.min(c1, c2), Math.max(c1, c2));
          maxColEndRow = maxColEndRow === undefined ? rMax : Math.max(maxColEndRow, rMax);
        }
      } else if (n.kind === 'rowRange') {
        const ctx = resolveSheetContext(n.sheet);
        if (typeof ctx === 'string') continue;
        const r1 = rowStrToIndex(n.startRow);
        const r2 = rowStrToIndex(n.endRow);
        if (r1 !== null && r2 !== null && r1 < ctx.maxRows && r2 < ctx.maxRows) {
          const cMax = getPopulatedMaxColForRows(ctx, Math.min(r1, r2), Math.max(r1, r2));
          maxRowEndCol = maxRowEndCol === undefined ? cMax : Math.max(maxRowEndCol, cMax);
        }
      }
    }
    return { minColEndRow: maxColEndRow, minRowEndCol: maxRowEndCol };
  };

  const resolveRangeBounds = (
    node: ExprNode,
    extentHint?: { minColEndRow?: number; minRowEndCol?: number }
  ):
    | {
        startRow: number;
        endRow: number;
        startCol: number;
        endCol: number;
        rows: number;
        cols: number;
        declaredRows: number;
        declaredCols: number;
        sheet?: string;
      }
    | SpreadsheetErrorCode => {
    if (node.kind === 'range') {
      const ctx = resolveSheetContext(node.sheet);
      if (typeof ctx === 'string') return ctx;
      const s = parseCellRefParts(node.startRaw);
      const e = parseCellRefParts(node.endRaw);
      if (!s || !e) return '#REF!';
      if (s.r >= ctx.maxRows || e.r >= ctx.maxRows || s.c >= ctx.maxCols || e.c >= ctx.maxCols) return '#REF!';
      const rMin = Math.min(s.r, e.r);
      const rMax = Math.max(s.r, e.r);
      const cMin = Math.min(s.c, e.c);
      const cMax = Math.max(s.c, e.c);
      const rows = rMax - rMin + 1;
      const cols = cMax - cMin + 1;
      return {
        startRow: rMin,
        endRow: rMax,
        startCol: cMin,
        endCol: cMax,
        rows,
        cols,
        declaredRows: rows,
        declaredCols: cols,
        sheet: node.sheet,
      };
    }
    if (node.kind === 'colRange') {
      const ctx = resolveSheetContext(node.sheet);
      if (typeof ctx === 'string') return ctx;
      const c1 = colStrToIndex(node.startCol);
      const c2 = colStrToIndex(node.endCol);
      if (c1 === null || c2 === null || c1 >= ctx.maxCols || c2 >= ctx.maxCols) return '#REF!';
      const cMin = Math.min(c1, c2);
      const cMax = Math.max(c1, c2);
      const rMax = Math.max(getPopulatedMaxRowForCols(ctx, cMin, cMax), extentHint?.minColEndRow ?? 0);
      return {
        startRow: 0,
        endRow: rMax,
        startCol: cMin,
        endCol: cMax,
        rows: rMax + 1,
        cols: cMax - cMin + 1,
        declaredRows: ctx.maxRows,
        declaredCols: cMax - cMin + 1,
        sheet: node.sheet,
      };
    }
    if (node.kind === 'rowRange') {
      const ctx = resolveSheetContext(node.sheet);
      if (typeof ctx === 'string') return ctx;
      const r1 = rowStrToIndex(node.startRow);
      const r2 = rowStrToIndex(node.endRow);
      if (r1 === null || r2 === null || r1 >= ctx.maxRows || r2 >= ctx.maxRows) return '#REF!';
      const rMin = Math.min(r1, r2);
      const rMax = Math.max(r1, r2);
      const cMax = Math.max(getPopulatedMaxColForRows(ctx, rMin, rMax), extentHint?.minRowEndCol ?? 0);
      return {
        startRow: rMin,
        endRow: rMax,
        startCol: 0,
        endCol: cMax,
        rows: rMax - rMin + 1,
        cols: cMax + 1,
        declaredRows: rMax - rMin + 1,
        declaredCols: ctx.maxCols,
        sheet: node.sheet,
      };
    }
    if (node.kind === 'cell') {
      const ctx = resolveSheetContext(node.sheet);
      if (typeof ctx === 'string') return ctx;
      const p = parseCellRefParts(node.raw);
      if (!p || p.r >= ctx.maxRows || p.c >= ctx.maxCols) return '#REF!';
      return {
        startRow: p.r,
        endRow: p.r,
        startCol: p.c,
        endCol: p.c,
        rows: 1,
        cols: 1,
        declaredRows: 1,
        declaredCols: 1,
        sheet: node.sheet,
      };
    }
    if (node.kind === 'literal' && node.val.kind === 'error') {
      return node.val.code;
    }
    return '#VALUE!';
  };

  const resolveRangeMatrix = (
    node: ExprNode,
    branchVisited: Set<string>,
    extentHint?: { minColEndRow?: number; minRowEndCol?: number }
  ): RangeMatrix | SpreadsheetErrorCode => {
    if (node.kind === 'range' || node.kind === 'colRange' || node.kind === 'rowRange') {
      const b = resolveRangeBounds(node, extentHint);
      if (typeof b === 'string') return b;
      // Cap huge malicious range loops safely
      if (b.rows * b.cols > 25000) return '#NUM!';
      const values: CellVal[][] = [];
      for (let r = b.startRow; r <= b.endRow; r++) {
        const rowArr: CellVal[] = [];
        for (let c = b.startCol; c <= b.endCol; c++) {
          const ref = coordsToCellRef(r, c);
          rowArr.push(resolveCellVal(ref, branchVisited, b.sheet));
        }
        values.push(rowArr);
      }
      return { rows: b.rows, cols: b.cols, startRow: b.startRow, startCol: b.startCol, sheet: b.sheet, values };
    }
    if (node.kind === 'cell') {
      const ctx = resolveSheetContext(node.sheet);
      if (typeof ctx === 'string') return ctx;
      const p = parseCellRefParts(node.raw);
      if (!p || p.r >= ctx.maxRows || p.c >= ctx.maxCols) return '#REF!';
      return {
        rows: 1,
        cols: 1,
        startRow: p.r,
        startCol: p.c,
        sheet: node.sheet,
        values: [[resolveCellVal(node.raw, branchVisited, node.sheet)]],
      };
    }
    const v = evalNode(node, branchVisited);
    if (v.kind === 'error') return v.code;
    return { rows: 1, cols: 1, startRow: 0, startCol: 0, values: [[v]] };
  };

  const isRangeLikeNode = (node: ExprNode): boolean =>
    node.kind === 'range' || node.kind === 'colRange' || node.kind === 'rowRange';

  const collectNumbers = (
    args: ExprNode[],
    branchVisited: Set<string>
  ): { ok: true; nums: number[] } | { ok: false; error: SpreadsheetErrorCode } => {
    const nums: number[] = [];
    for (const arg of args) {
      if (isRangeLikeNode(arg)) {
        const mat = resolveRangeMatrix(arg, branchVisited);
        if (typeof mat === 'string') return { ok: false, error: mat };
        for (const row of mat.values) {
          for (const cell of row) {
            if (cell.kind === 'error') return { ok: false, error: cell.code };
            if (cell.kind === 'number') {
              nums.push(cell.value);
            } else if (cell.kind === 'string' && cell.value.trim() !== '') {
              const n = Number(cell.value.trim());
              if (Number.isFinite(n)) nums.push(n);
            }
          }
        }
      } else if (arg.kind === 'cell') {
        const cell = resolveCellVal(arg.raw, branchVisited, arg.sheet);
        if (cell.kind === 'error') return { ok: false, error: cell.code };
        if (cell.kind === 'number') {
          nums.push(cell.value);
        } else if (cell.kind === 'string' && cell.value.trim() !== '') {
          const n = Number(cell.value.trim());
          if (Number.isFinite(n)) nums.push(n);
        }
      } else {
        const v = evalNode(arg, branchVisited);
        if (v.kind === 'error') return { ok: false, error: v.code };
        if (v.kind === 'number') nums.push(v.value);
        else if (v.kind === 'boolean') nums.push(v.value ? 1 : 0);
        else if (v.kind === 'string' && v.value.trim() !== '') {
          const n = Number(v.value.trim());
          if (Number.isFinite(n)) nums.push(n);
          else return { ok: false, error: '#VALUE!' };
        }
      }
    }
    return { ok: true, nums };
  };

  const collectFlattenedRangeValues = (
    args: ExprNode[],
    branchVisited: Set<string>
  ): { ok: true; vals: CellVal[] } | { ok: false; error: SpreadsheetErrorCode } => {
    const vals: CellVal[] = [];
    for (const arg of args) {
      if (isRangeLikeNode(arg)) {
        const mat = resolveRangeMatrix(arg, branchVisited);
        if (typeof mat === 'string') return { ok: false, error: mat };
        for (const row of mat.values) {
          for (const v of row) vals.push(v);
        }
      } else {
        vals.push(evalNode(arg, branchVisited));
      }
    }
    return { ok: true, vals };
  };

  const evalCall = (rawName: string, args: ExprNode[], branchVisited: Set<string>): CellVal => {
    const name = FUNCTION_ALIASES[rawName] || rawName;

    const reqNum = (idx: number, def?: number): { ok: true; value: number } | { ok: false; error: SpreadsheetErrorCode } => {
      if (idx >= args.length || (args[idx].kind === 'literal' && args[idx].val.kind === 'empty')) {
        return def !== undefined ? { ok: true, value: def } : { ok: false, error: '#VALUE!' };
      }
      return cellValToNumber(evalNode(args[idx], branchVisited));
    };

    const reqStr = (idx: number, def = ''): { ok: true; value: string } | { ok: false; error: SpreadsheetErrorCode } => {
      if (idx >= args.length) return { ok: true, value: def };
      const v = evalNode(args[idx], branchVisited);
      if (v.kind === 'error') return { ok: false, error: v.code };
      return { ok: true, value: cellValToString(v) };
    };

    // ------------------------------------------------------------------
    // Error-handling & Logical
    // ------------------------------------------------------------------
    if (name === 'IF') {
      if (args.length < 2) return makeError('#VALUE!');
      const cond = evalNode(args[0], branchVisited);
      const b = cellValToBoolean(cond);
      if (!b.ok) return makeError(b.error);
      if (b.value) return evalNode(args[1], branchVisited);
      return args[2] ? evalNode(args[2], branchVisited) : { kind: 'boolean', value: false };
    }
    if (name === 'IFERROR') {
      if (args.length < 2) return makeError('#VALUE!');
      const primary = evalNode(args[0], branchVisited);
      if (primary.kind === 'error') return evalNode(args[1], branchVisited);
      return primary;
    }
    if (name === 'IFNA') {
      if (args.length < 2) return makeError('#VALUE!');
      const primary = evalNode(args[0], branchVisited);
      if (primary.kind === 'error' && primary.code === '#N/A') return evalNode(args[1], branchVisited);
      return primary;
    }
    if (name === 'IFS') {
      if (args.length < 2 || args.length % 2 !== 0) return makeError('#VALUE!');
      for (let i = 0; i < args.length; i += 2) {
        const b = cellValToBoolean(evalNode(args[i], branchVisited));
        if (!b.ok) return makeError(b.error);
        if (b.value) return evalNode(args[i + 1], branchVisited);
      }
      return makeError('#N/A');
    }
    if (name === 'SWITCH') {
      if (args.length < 3) return makeError('#VALUE!');
      const target = evalNode(args[0], branchVisited);
      if (target.kind === 'error') return target;
      let i = 1;
      for (; i + 1 < args.length; i += 2) {
        const candidate = evalNode(args[i], branchVisited);
        if (candidate.kind === 'error') return candidate;
        if (compareScalarValues(target, candidate) === 0) {
          return evalNode(args[i + 1], branchVisited);
        }
      }
      if (i < args.length) return evalNode(args[i], branchVisited);
      return makeError('#N/A');
    }
    if (name === 'TRUE') return { kind: 'boolean', value: true };
    if (name === 'FALSE') return { kind: 'boolean', value: false };
    if (name === 'AND' || name === 'OR' || name === 'XOR') {
      const flat = collectFlattenedRangeValues(args, branchVisited);
      if (!flat.ok) return makeError(flat.error);
      const bools: boolean[] = [];
      for (const v of flat.vals) {
        if (v.kind === 'error') return v;
        if (v.kind === 'empty') continue;
        const b = cellValToBoolean(v);
        if (!b.ok) return makeError(b.error);
        bools.push(b.value);
      }
      if (bools.length === 0) return makeError('#VALUE!');
      if (name === 'AND') return { kind: 'boolean', value: bools.every(Boolean) };
      if (name === 'OR') return { kind: 'boolean', value: bools.some(Boolean) };
      const trueCount = bools.filter(Boolean).length;
      return { kind: 'boolean', value: trueCount % 2 === 1 };
    }
    if (name === 'NOT') {
      if (args.length === 0) return makeError('#VALUE!');
      const b = cellValToBoolean(evalNode(args[0], branchVisited));
      if (!b.ok) return makeError(b.error);
      return { kind: 'boolean', value: !b.value };
    }
    if (name === 'ISBLANK') {
      if (args.length === 0) return { kind: 'boolean', value: true };
      const v = evalNode(args[0], branchVisited);
      return { kind: 'boolean', value: v.kind === 'empty' };
    }
    if (name === 'ISNUMBER') {
      if (args.length === 0) return { kind: 'boolean', value: false };
      const v = evalNode(args[0], branchVisited);
      return { kind: 'boolean', value: v.kind === 'number' };
    }
    if (name === 'ISTEXT') {
      if (args.length === 0) return { kind: 'boolean', value: false };
      const v = evalNode(args[0], branchVisited);
      return { kind: 'boolean', value: v.kind === 'string' };
    }
    if (name === 'ISERROR') {
      if (args.length === 0) return { kind: 'boolean', value: false };
      const v = evalNode(args[0], branchVisited);
      return { kind: 'boolean', value: v.kind === 'error' };
    }
    if (name === 'ISNA') {
      if (args.length === 0) return { kind: 'boolean', value: false };
      const v = evalNode(args[0], branchVisited);
      return { kind: 'boolean', value: v.kind === 'error' && v.code === '#N/A' };
    }

    // ------------------------------------------------------------------
    // Lookup & Reference
    // ------------------------------------------------------------------
    if (name === 'VLOOKUP') {
      if (args.length < 3 || args.length > 4) return makeError('#VALUE!');
      const lookupVal = evalNode(args[0], branchVisited);
      if (lookupVal.kind === 'error') return lookupVal;

      const bounds = resolveRangeBounds(args[1]);
      if (typeof bounds === 'string') return makeError(bounds);
      if (bounds.rows * bounds.cols > 250000) return makeError('#NUM!');

      const colNumRes = reqNum(2);
      if (!colNumRes.ok) return makeError(colNumRes.error);
      const colIdx = Math.trunc(colNumRes.value);
      if (colIdx < 1) return makeError('#VALUE!');
      if (colIdx > bounds.cols) return makeError('#REF!');

      let rangeLookup = true;
      if (args.length >= 4 && !(args[3].kind === 'literal' && args[3].val.kind === 'empty')) {
        const b = cellValToBoolean(evalNode(args[3], branchVisited));
        if (!b.ok) return makeError(b.error);
        rangeLookup = b.value;
      }

      if (lookupVal.kind === 'empty') {
        return makeError('#N/A');
      }

      if (!rangeLookup) {
        // Exact match (supports wildcards when lookupVal is string); lazily resolves only lookup & target cols
        const hasWild =
          lookupVal.kind === 'string' &&
          (lookupVal.value.includes('*') || lookupVal.value.includes('?'));
        const rx = hasWild ? wildcardToRegex(lookupVal.value) : null;
        for (let r = 0; r < bounds.rows; r++) {
          const candidateRef = coordsToCellRef(bounds.startRow + r, bounds.startCol);
          const candidate = resolveCellVal(candidateRef, branchVisited, bounds.sheet);
          if (candidate.kind === 'empty' || candidate.kind === 'error') continue;
          const isMatch = rx
            ? rx.test(cellValToString(candidate))
            : compareScalarValues(candidate, lookupVal) === 0;
          if (isMatch) {
            const targetRef = coordsToCellRef(bounds.startRow + r, bounds.startCol + colIdx - 1);
            return resolveCellVal(targetRef, branchVisited, bounds.sheet);
          }
        }
        return makeError('#N/A');
      }

      // Approximate match (ascending sorted first col, largest compatible value <= lookupVal)
      const lookupIsNum = isNumericCompatible(lookupVal);
      let bestRow = -1;
      for (let r = 0; r < bounds.rows; r++) {
        const candidateRef = coordsToCellRef(bounds.startRow + r, bounds.startCol);
        const candidate = resolveCellVal(candidateRef, branchVisited, bounds.sheet);
        if (candidate.kind === 'empty' || candidate.kind === 'error') continue;
        if (isNumericCompatible(candidate) !== lookupIsNum) continue;
        if (compareScalarValues(candidate, lookupVal) <= 0) {
          bestRow = r;
        } else {
          break;
        }
      }
      if (bestRow < 0) return makeError('#N/A');
      const targetRef = coordsToCellRef(bounds.startRow + bestRow, bounds.startCol + colIdx - 1);
      return resolveCellVal(targetRef, branchVisited, bounds.sheet);
    }

    if (name === 'HLOOKUP') {
      if (args.length < 3 || args.length > 4) return makeError('#VALUE!');
      const lookupVal = evalNode(args[0], branchVisited);
      if (lookupVal.kind === 'error') return lookupVal;

      const bounds = resolveRangeBounds(args[1]);
      if (typeof bounds === 'string') return makeError(bounds);
      if (bounds.rows * bounds.cols > 250000) return makeError('#NUM!');

      const rowNumRes = reqNum(2);
      if (!rowNumRes.ok) return makeError(rowNumRes.error);
      const rowIdx = Math.trunc(rowNumRes.value);
      if (rowIdx < 1) return makeError('#VALUE!');
      if (rowIdx > bounds.rows) return makeError('#REF!');

      let rangeLookup = true;
      if (args.length >= 4 && !(args[3].kind === 'literal' && args[3].val.kind === 'empty')) {
        const b = cellValToBoolean(evalNode(args[3], branchVisited));
        if (!b.ok) return makeError(b.error);
        rangeLookup = b.value;
      }

      if (lookupVal.kind === 'empty') {
        return makeError('#N/A');
      }

      if (!rangeLookup) {
        const hasWild =
          lookupVal.kind === 'string' &&
          (lookupVal.value.includes('*') || lookupVal.value.includes('?'));
        const rx = hasWild ? wildcardToRegex(lookupVal.value) : null;
        for (let c = 0; c < bounds.cols; c++) {
          const candidateRef = coordsToCellRef(bounds.startRow, bounds.startCol + c);
          const candidate = resolveCellVal(candidateRef, branchVisited, bounds.sheet);
          if (candidate.kind === 'empty' || candidate.kind === 'error') continue;
          const isMatch = rx
            ? rx.test(cellValToString(candidate))
            : compareScalarValues(candidate, lookupVal) === 0;
          if (isMatch) {
            const targetRef = coordsToCellRef(bounds.startRow + rowIdx - 1, bounds.startCol + c);
            return resolveCellVal(targetRef, branchVisited, bounds.sheet);
          }
        }
        return makeError('#N/A');
      }

      const lookupIsNum = isNumericCompatible(lookupVal);
      let bestCol = -1;
      for (let c = 0; c < bounds.cols; c++) {
        const candidateRef = coordsToCellRef(bounds.startRow, bounds.startCol + c);
        const candidate = resolveCellVal(candidateRef, branchVisited, bounds.sheet);
        if (candidate.kind === 'empty' || candidate.kind === 'error') continue;
        if (isNumericCompatible(candidate) !== lookupIsNum) continue;
        if (compareScalarValues(candidate, lookupVal) <= 0) bestCol = c;
        else break;
      }
      if (bestCol < 0) return makeError('#N/A');
      const targetRef = coordsToCellRef(bounds.startRow + rowIdx - 1, bounds.startCol + bestCol);
      return resolveCellVal(targetRef, branchVisited, bounds.sheet);
    }

    if (name === 'XLOOKUP') {
      if (args.length < 3) return makeError('#VALUE!');
      const lookupVal = evalNode(args[0], branchVisited);
      if (lookupVal.kind === 'error') return lookupVal;

      const extentHint = computeSharedExtentHint([args[1], args[2]]);
      const lookupMat = resolveRangeMatrix(args[1], branchVisited, extentHint);
      if (typeof lookupMat === 'string') return makeError(lookupMat);

      const returnIsRef = isRangeLikeNode(args[2]) || args[2].kind === 'cell';
      const returnBounds = returnIsRef ? resolveRangeBounds(args[2], extentHint) : null;
      if (typeof returnBounds === 'string') return makeError(returnBounds);
      const returnMat = returnBounds ? null : resolveRangeMatrix(args[2], branchVisited, extentHint);
      if (typeof returnMat === 'string') return makeError(returnMat);

      const lookupFlat = lookupMat.values.flat();
      const returnLen = returnBounds
        ? returnBounds.rows * returnBounds.cols
        : (returnMat as RangeMatrix).rows * (returnMat as RangeMatrix).cols;
      if (lookupFlat.length !== returnLen) return makeError('#VALUE!');

      let matchMode = 0;
      if (args.length >= 5 && !(args[4].kind === 'literal' && args[4].val.kind === 'empty')) {
        const mm = reqNum(4);
        if (!mm.ok) return makeError(mm.error);
        matchMode = Math.trunc(mm.value);
      }

      let foundIdx = -1;
      if (matchMode === 0) {
        if (lookupVal.kind !== 'empty') {
          foundIdx = lookupFlat.findIndex(
            (c) => c.kind !== 'empty' && c.kind !== 'error' && compareScalarValues(c, lookupVal) === 0
          );
        }
      } else if (matchMode === 2 && lookupVal.kind === 'string') {
        const rx = wildcardToRegex(lookupVal.value);
        foundIdx = lookupFlat.findIndex((c) => c.kind !== 'empty' && c.kind !== 'error' && rx.test(cellValToString(c)));
      } else if (matchMode === -1) {
        const lookupIsNum = isNumericCompatible(lookupVal);
        lookupFlat.forEach((c, idx) => {
          if (c.kind === 'empty' || c.kind === 'error') return;
          if (isNumericCompatible(c) !== lookupIsNum) return;
          if (compareScalarValues(c, lookupVal) <= 0) {
            if (foundIdx === -1 || compareScalarValues(c, lookupFlat[foundIdx]) > 0) {
              foundIdx = idx;
            }
          }
        });
      } else if (matchMode === 1) {
        const lookupIsNum = isNumericCompatible(lookupVal);
        lookupFlat.forEach((c, idx) => {
          if (c.kind === 'empty' || c.kind === 'error') return;
          if (isNumericCompatible(c) !== lookupIsNum) return;
          if (compareScalarValues(c, lookupVal) >= 0) {
            if (foundIdx === -1 || compareScalarValues(c, lookupFlat[foundIdx]) < 0) {
              foundIdx = idx;
            }
          }
        });
      } else {
        return makeError('#VALUE!');
      }

      if (foundIdx >= 0) {
        if (returnBounds) {
          const rOff = Math.floor(foundIdx / returnBounds.cols);
          const cOff = foundIdx % returnBounds.cols;
          return resolveCellVal(
            coordsToCellRef(returnBounds.startRow + rOff, returnBounds.startCol + cOff),
            branchVisited,
            returnBounds.sheet
          );
        }
        return (returnMat as RangeMatrix).values.flat()[foundIdx];
      }
      if (args.length >= 4 && !(args[3].kind === 'literal' && args[3].val.kind === 'empty')) {
        return evalNode(args[3], branchVisited);
      }
      return makeError('#N/A');
    }

    if (name === 'INDEX') {
      if (args.length < 2) return makeError('#VALUE!');
      const bounds = resolveRangeBounds(args[0]);
      if (typeof bounds === 'string') return makeError(bounds);
      const rRes = reqNum(1);
      if (!rRes.ok) return makeError(rRes.error);
      const cRes = args.length >= 3 ? reqNum(2, 1) : { ok: true as const, value: 1 };
      if (!cRes.ok) return makeError(cRes.error);
      let rIdx = Math.trunc(rRes.value);
      let cIdx = Math.trunc(cRes.value);
      if (bounds.rows === 1 && bounds.cols > 1 && args.length === 2) {
        // 1D horizontal array convenience: INDEX(A1:D1, 3) -> col 3
        cIdx = rIdx;
        rIdx = 1;
      }
      if (rIdx < 1 || rIdx > bounds.rows || cIdx < 1 || cIdx > bounds.cols) return makeError('#REF!');
      const targetRef = coordsToCellRef(bounds.startRow + rIdx - 1, bounds.startCol + cIdx - 1);
      return resolveCellVal(targetRef, branchVisited, bounds.sheet);
    }

    if (name === 'MATCH') {
      if (args.length < 2) return makeError('#VALUE!');
      const lookupVal = evalNode(args[0], branchVisited);
      if (lookupVal.kind === 'error') return lookupVal;
      const mat = resolveRangeMatrix(args[1], branchVisited);
      if (typeof mat === 'string') return makeError(mat);
      if (mat.rows > 1 && mat.cols > 1) return makeError('#N/A');
      const matchTypeRes = args.length >= 3 ? reqNum(2, 1) : { ok: true as const, value: 1 };
      if (!matchTypeRes.ok) return makeError(matchTypeRes.error);
      const matchType = Math.trunc(matchTypeRes.value);
      const flat = mat.values.flat();
      if (matchType === 0) {
        const hasWild =
          lookupVal.kind === 'string' &&
          (lookupVal.value.includes('*') || lookupVal.value.includes('?'));
        const rx = hasWild ? wildcardToRegex(lookupVal.value) : null;
        for (let i = 0; i < flat.length; i++) {
          if (flat[i].kind === 'empty' || flat[i].kind === 'error') continue;
          const hit = rx ? rx.test(cellValToString(flat[i])) : compareScalarValues(flat[i], lookupVal) === 0;
          if (hit) return { kind: 'number', value: i + 1 };
        }
        return makeError('#N/A');
      }
      if (matchType > 0) {
        let best = -1;
        for (let i = 0; i < flat.length; i++) {
          if (flat[i].kind === 'empty' || flat[i].kind === 'error') continue;
          if (compareScalarValues(flat[i], lookupVal) <= 0) best = i;
          else break;
        }
        return best >= 0 ? { kind: 'number', value: best + 1 } : makeError('#N/A');
      }
      let best = -1;
      for (let i = 0; i < flat.length; i++) {
        if (flat[i].kind === 'empty' || flat[i].kind === 'error') continue;
        if (compareScalarValues(flat[i], lookupVal) >= 0) best = i;
        else break;
      }
      return best >= 0 ? { kind: 'number', value: best + 1 } : makeError('#N/A');
    }

    if (name === 'CHOOSE') {
      if (args.length < 2) return makeError('#VALUE!');
      const idxRes = reqNum(0);
      if (!idxRes.ok) return makeError(idxRes.error);
      const idx = Math.trunc(idxRes.value);
      if (idx < 1 || idx >= args.length) return makeError('#VALUE!');
      return evalNode(args[idx], branchVisited);
    }

    if (name === 'ROW') {
      if (args.length === 0) {
        const cur = options?.currentCell ? parseCellRefParts(options.currentCell) : null;
        return { kind: 'number', value: cur ? cur.r + 1 : 1 };
      }
      const target = args[0];
      if (target.kind === 'cell') {
        const ctx = resolveSheetContext(target.sheet);
        if (typeof ctx === 'string') return makeError(ctx);
        const p = parseCellRefParts(target.raw);
        return p && p.r < ctx.maxRows && p.c < ctx.maxCols ? { kind: 'number', value: p.r + 1 } : makeError('#REF!');
      }
      if (target.kind === 'range' || target.kind === 'colRange' || target.kind === 'rowRange') {
        const b = resolveRangeBounds(target);
        if (typeof b === 'string') return makeError(b);
        return { kind: 'number', value: b.startRow + 1 };
      }
      return makeError('#VALUE!');
    }

    if (name === 'COLUMN') {
      if (args.length === 0) {
        const cur = options?.currentCell ? parseCellRefParts(options.currentCell) : null;
        return { kind: 'number', value: cur ? cur.c + 1 : 1 };
      }
      const target = args[0];
      if (target.kind === 'cell') {
        const ctx = resolveSheetContext(target.sheet);
        if (typeof ctx === 'string') return makeError(ctx);
        const p = parseCellRefParts(target.raw);
        return p && p.r < ctx.maxRows && p.c < ctx.maxCols ? { kind: 'number', value: p.c + 1 } : makeError('#REF!');
      }
      if (target.kind === 'range' || target.kind === 'colRange' || target.kind === 'rowRange') {
        const b = resolveRangeBounds(target);
        if (typeof b === 'string') return makeError(b);
        return { kind: 'number', value: b.startCol + 1 };
      }
      return makeError('#VALUE!');
    }

    if (name === 'ROWS') {
      if (args.length === 0) return makeError('#VALUE!');
      const b = resolveRangeBounds(args[0]);
      if (typeof b === 'string') return makeError(b);
      return { kind: 'number', value: b.declaredRows };
    }

    if (name === 'COLUMNS') {
      if (args.length === 0) return makeError('#VALUE!');
      const b = resolveRangeBounds(args[0]);
      if (typeof b === 'string') return makeError(b);
      return { kind: 'number', value: b.declaredCols };
    }

    // ------------------------------------------------------------------
    // Conditional Aggregates: SUMIF, COUNTIF, AVERAGEIF, SUMIFS, COUNTIFS, AVERAGEIFS
    // ------------------------------------------------------------------
    if (name === 'SUMIF' || name === 'AVERAGEIF' || name === 'COUNTIF') {
      if (args.length < 2) return makeError('#VALUE!');
      const extentHint = computeSharedExtentHint(args.length >= 3 ? [args[0], args[2]] : [args[0]]);
      const critMat = resolveRangeMatrix(args[0], branchVisited, extentHint);
      if (typeof critMat === 'string') return makeError(critMat);
      const criteria = evalNode(args[1], branchVisited);
      if (criteria.kind === 'error') return criteria;
      const sumBounds =
        name === 'COUNTIF' || args.length < 3
          ? { startRow: critMat.startRow, startCol: critMat.startCol, sheet: critMat.sheet }
          : resolveRangeBounds(args[2], extentHint);
      if (typeof sumBounds === 'string') return makeError(sumBounds);

      let sum = 0;
      let count = 0;
      for (let r = 0; r < critMat.rows; r++) {
        for (let c = 0; c < critMat.cols; c++) {
          const val = critMat.values[r][c];
          if (val.kind === 'error') return val;
          if (!matchesCriteria(val, criteria)) continue;
          if (name === 'COUNTIF') {
            count++;
            continue;
          }
          // Excel aligns target range from top-left of sum_range using offset (r, c)
          const targetCoords = coordsToCellRef(sumBounds.startRow + r, sumBounds.startCol + c);
          const targetCell = resolveCellVal(targetCoords, branchVisited, sumBounds.sheet);
          if (targetCell.kind === 'error') return targetCell;
          if (targetCell.kind === 'number') {
            sum += targetCell.value;
            count++;
          } else if (targetCell.kind === 'string' && targetCell.value.trim() !== '') {
            const n = Number(targetCell.value.trim());
            if (Number.isFinite(n)) {
              sum += n;
              count++;
            }
          }
        }
      }
      if (name === 'COUNTIF') return { kind: 'number', value: count };
      if (name === 'AVERAGEIF') return { kind: 'number', value: count === 0 ? 0 : sum / count };
      return { kind: 'number', value: sum };
    }

    if (name === 'SUMIFS' || name === 'AVERAGEIFS' || name === 'COUNTIFS') {
      const isCount = name === 'COUNTIFS';
      const minArgs = isCount ? 2 : 3;
      if (args.length < minArgs || (isCount ? args.length % 2 !== 0 : (args.length - 1) % 2 !== 0)) {
        return makeError('#VALUE!');
      }
      const pairStart = isCount ? 0 : 1;
      const rangeNodes: ExprNode[] = isCount ? [] : [args[0]];
      for (let i = pairStart; i < args.length; i += 2) {
        rangeNodes.push(args[i]);
      }
      const extentHint = computeSharedExtentHint(rangeNodes);
      const targetMat = isCount ? null : resolveRangeMatrix(args[0], branchVisited, extentHint);
      if (typeof targetMat === 'string') return makeError(targetMat);
      const pairs: Array<{ mat: RangeMatrix; crit: CellVal }> = [];
      for (let i = pairStart; i < args.length; i += 2) {
        const m = resolveRangeMatrix(args[i], branchVisited, extentHint);
        if (typeof m === 'string') return makeError(m);
        const cr = evalNode(args[i + 1], branchVisited);
        if (cr.kind === 'error') return cr;
        if (targetMat && (m.rows !== targetMat.rows || m.cols !== targetMat.cols)) {
          return makeError('#VALUE!');
        }
        if (pairs.length > 0 && (m.rows !== pairs[0].mat.rows || m.cols !== pairs[0].mat.cols)) {
          return makeError('#VALUE!');
        }
        pairs.push({ mat: m, crit: cr });
      }

      const refMat = targetMat || pairs[0].mat;
      let sum = 0;
      let count = 0;
      for (let r = 0; r < refMat.rows; r++) {
        for (let c = 0; c < refMat.cols; c++) {
          let allOk = true;
          for (const p of pairs) {
            const v = p.mat.values[r][c];
            if (v.kind === 'error') return v;
            if (!matchesCriteria(v, p.crit)) {
              allOk = false;
              break;
            }
          }
          if (!allOk) continue;
          if (isCount) {
            count++;
          } else if (targetMat) {
            const tv = targetMat.values[r][c];
            if (tv.kind === 'error') return tv;
            if (tv.kind === 'number') {
              sum += tv.value;
              count++;
            } else if (tv.kind === 'string' && tv.value.trim() !== '') {
              const n = Number(tv.value.trim());
              if (Number.isFinite(n)) {
                sum += n;
                count++;
              }
            }
          }
        }
      }
      if (isCount) return { kind: 'number', value: count };
      if (name === 'AVERAGEIFS') return { kind: 'number', value: count === 0 ? 0 : sum / count };
      return { kind: 'number', value: sum };
    }

    // ------------------------------------------------------------------
    // Math & Statistical Aggregates
    // ------------------------------------------------------------------
    if (name === 'SUM' || name === 'AVERAGE' || name === 'AVG' || name === 'MIN' || name === 'MAX' || name === 'COUNT' || name === 'MEDIAN' || name === 'PRODUCT' || name === 'STDEV' || name === 'STDEV.S') {
      const res = collectNumbers(args, branchVisited);
      if (!res.ok) return makeError(res.error);
      const nums = res.nums;
      if (name === 'COUNT') return { kind: 'number', value: nums.length };
      if (nums.length === 0) return { kind: 'number', value: 0 };
      if (name === 'SUM') return { kind: 'number', value: nums.reduce((a, b) => a + b, 0) };
      if (name === 'AVERAGE' || name === 'AVG') {
        return { kind: 'number', value: nums.reduce((a, b) => a + b, 0) / nums.length };
      }
      if (name === 'MIN') return { kind: 'number', value: Math.min(...nums) };
      if (name === 'MAX') return { kind: 'number', value: Math.max(...nums) };
      if (name === 'PRODUCT') return { kind: 'number', value: nums.reduce((a, b) => a * b, 1) };
      if (name === 'MEDIAN') {
        const sorted = [...nums].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        const med = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
        return { kind: 'number', value: med };
      }
      if (name === 'STDEV' || name === 'STDEV.S') {
        if (nums.length < 2) return makeError('#DIV/0!');
        const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
        const variance = nums.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (nums.length - 1);
        return { kind: 'number', value: Math.sqrt(variance) };
      }
    }

    if (name === 'COUNTA') {
      const flat = collectFlattenedRangeValues(args, branchVisited);
      if (!flat.ok) return makeError(flat.error);
      let cnt = 0;
      for (const v of flat.vals) {
        if (v.kind === 'error') return v;
        if (v.kind !== 'empty' && !(v.kind === 'string' && v.value === '')) cnt++;
      }
      return { kind: 'number', value: cnt };
    }

    if (name === 'COUNTBLANK') {
      if (args.length === 0) return makeError('#VALUE!');
      const flat = collectFlattenedRangeValues(args, branchVisited);
      if (!flat.ok) return makeError(flat.error);
      let cnt = 0;
      for (const v of flat.vals) {
        if (v.kind === 'error') return v;
        if (v.kind === 'empty' || (v.kind === 'string' && v.value === '')) cnt++;
      }
      return { kind: 'number', value: cnt };
    }

    if (name === 'SUMPRODUCT') {
      if (args.length === 0) return makeError('#VALUE!');
      const extentHint = computeSharedExtentHint(args);
      const matrices: RangeMatrix[] = [];
      for (const arg of args) {
        const m = resolveRangeMatrix(arg, branchVisited, extentHint);
        if (typeof m === 'string') return makeError(m);
        if (matrices.length > 0 && (m.rows !== matrices[0].rows || m.cols !== matrices[0].cols)) {
          return makeError('#VALUE!');
        }
        matrices.push(m);
      }
      let total = 0;
      const base = matrices[0];
      for (let r = 0; r < base.rows; r++) {
        for (let c = 0; c < base.cols; c++) {
          let prod = 1;
          for (const m of matrices) {
            const cell = m.values[r][c];
            if (cell.kind === 'error') return cell;
            const n = cell.kind === 'number' ? cell.value : cell.kind === 'string' && cell.value.trim() !== '' && Number.isFinite(Number(cell.value)) ? Number(cell.value) : 0;
            prod *= n;
          }
          total += prod;
        }
      }
      return { kind: 'number', value: total };
    }

    // ------------------------------------------------------------------
    // Scalar Math & VICO Financial Helpers
    // ------------------------------------------------------------------
    if (name === 'MARGIN' || name === 'MARGEN') {
      const rev = reqNum(0, 0);
      const cost = reqNum(1, 0);
      if (!rev.ok) return makeError(rev.error);
      if (!cost.ok) return makeError(cost.error);
      if (rev.value === 0) return { kind: 'number', value: 0 };
      return { kind: 'number', value: ((rev.value - cost.value) / rev.value) * 100 };
    }
    if (name === 'TAX' || name === 'IVA') {
      const base = reqNum(0, 0);
      const rateRes = args.length >= 2 ? reqNum(1, 21) : { ok: true as const, value: 21 };
      if (!base.ok) return makeError(base.error);
      if (!rateRes.ok) return makeError(rateRes.error);
      const rate = rateRes.value > 1 ? rateRes.value / 100 : rateRes.value;
      return { kind: 'number', value: base.value * rate };
    }
    if (name === 'ROUND' || name === 'ROUNDUP' || name === 'ROUNDDOWN' || name === 'TRUNC') {
      const val = reqNum(0);
      const digits = reqNum(1, 0);
      if (!val.ok) return makeError(val.error);
      if (!digits.ok) return makeError(digits.error);
      const d = Math.max(-8, Math.min(8, Math.trunc(digits.value)));
      const factor = Math.pow(10, d);
      if (name === 'ROUND') {
        const sign = val.value < 0 ? -1 : 1;
        return { kind: 'number', value: (sign * Math.round((Math.abs(val.value) + Number.EPSILON) * factor)) / factor };
      }
      if (name === 'ROUNDUP') {
        const sign = val.value < 0 ? -1 : 1;
        return { kind: 'number', value: (sign * Math.ceil(Math.abs(val.value) * factor - 1e-12)) / factor };
      }
      // ROUNDDOWN & TRUNC
      return { kind: 'number', value: Math.trunc(val.value * factor) / factor };
    }
    if (name === 'INT') {
      const n = reqNum(0);
      return n.ok ? { kind: 'number', value: Math.floor(n.value) } : makeError(n.error);
    }
    if (name === 'CEILING') {
      const n = reqNum(0);
      const sig = reqNum(1, 1);
      if (!n.ok) return makeError(n.error);
      if (!sig.ok) return makeError(sig.error);
      if (sig.value === 0) return { kind: 'number', value: 0 };
      return { kind: 'number', value: Math.ceil(n.value / sig.value) * sig.value };
    }
    if (name === 'FLOOR') {
      const n = reqNum(0);
      const sig = reqNum(1, 1);
      if (!n.ok) return makeError(n.error);
      if (!sig.ok) return makeError(sig.error);
      if (sig.value === 0) return makeError('#DIV/0!');
      return { kind: 'number', value: Math.floor(n.value / sig.value) * sig.value };
    }
    if (name === 'MROUND') {
      const n = reqNum(0);
      const mult = reqNum(1);
      if (!n.ok) return makeError(n.error);
      if (!mult.ok) return makeError(mult.error);
      if (mult.value === 0) return { kind: 'number', value: 0 };
      return { kind: 'number', value: Math.round(n.value / mult.value) * mult.value };
    }
    if (name === 'ABS') {
      const n = reqNum(0);
      return n.ok ? { kind: 'number', value: Math.abs(n.value) } : makeError(n.error);
    }
    if (name === 'SIGN') {
      const n = reqNum(0);
      return n.ok ? { kind: 'number', value: Math.sign(n.value) } : makeError(n.error);
    }
    if (name === 'SQRT') {
      const n = reqNum(0);
      if (!n.ok) return makeError(n.error);
      if (n.value < 0) return makeError('#NUM!');
      return { kind: 'number', value: Math.sqrt(n.value) };
    }
    if (name === 'POWER') {
      const b = reqNum(0);
      const e = reqNum(1);
      if (!b.ok) return makeError(b.error);
      if (!e.ok) return makeError(e.error);
      const res = Math.pow(b.value, e.value);
      return Number.isFinite(res) ? { kind: 'number', value: res } : makeError('#NUM!');
    }
    if (name === 'MOD') {
      const a = reqNum(0);
      const b = reqNum(1);
      if (!a.ok) return makeError(a.error);
      if (!b.ok) return makeError(b.error);
      if (b.value === 0) return makeError('#DIV/0!');
      // Excel MOD keeps sign of divisor
      const res = a.value - b.value * Math.floor(a.value / b.value);
      return { kind: 'number', value: res };
    }
    if (name === 'QUOTIENT') {
      const a = reqNum(0);
      const b = reqNum(1);
      if (!a.ok) return makeError(a.error);
      if (!b.ok) return makeError(b.error);
      if (b.value === 0) return makeError('#DIV/0!');
      return { kind: 'number', value: Math.trunc(a.value / b.value) };
    }
    if (name === 'PI') return { kind: 'number', value: Math.PI };
    if (name === 'EXP') {
      const n = reqNum(0);
      if (!n.ok) return makeError(n.error);
      const res = Math.exp(n.value);
      return Number.isFinite(res) ? { kind: 'number', value: res } : makeError('#NUM!');
    }
    if (name === 'LN') {
      const n = reqNum(0);
      if (!n.ok) return makeError(n.error);
      if (n.value <= 0) return makeError('#NUM!');
      return { kind: 'number', value: Math.log(n.value) };
    }
    if (name === 'LOG') {
      const n = reqNum(0);
      const base = reqNum(1, 10);
      if (!n.ok) return makeError(n.error);
      if (!base.ok) return makeError(base.error);
      if (n.value <= 0 || base.value <= 0 || base.value === 1) return makeError('#NUM!');
      return { kind: 'number', value: Math.log(n.value) / Math.log(base.value) };
    }
    if (name === 'LOG10') {
      const n = reqNum(0);
      if (!n.ok) return makeError(n.error);
      if (n.value <= 0) return makeError('#NUM!');
      return { kind: 'number', value: Math.log10(n.value) };
    }
    if (name === 'SIN') {
      const n = reqNum(0);
      return n.ok ? { kind: 'number', value: Math.sin(n.value) } : makeError(n.error);
    }
    if (name === 'COS') {
      const n = reqNum(0);
      return n.ok ? { kind: 'number', value: Math.cos(n.value) } : makeError(n.error);
    }
    if (name === 'TAN') {
      const n = reqNum(0);
      return n.ok ? { kind: 'number', value: Math.tan(n.value) } : makeError(n.error);
    }
    if (name === 'RAND') return { kind: 'number', value: Math.random() };
    if (name === 'RANDBETWEEN') {
      const lo = reqNum(0);
      const hi = reqNum(1);
      if (!lo.ok) return makeError(lo.error);
      if (!hi.ok) return makeError(hi.error);
      const min = Math.ceil(lo.value);
      const max = Math.floor(hi.value);
      if (min > max) return makeError('#NUM!');
      return { kind: 'number', value: Math.floor(Math.random() * (max - min + 1)) + min };
    }

    // ------------------------------------------------------------------
    // Text Functions
    // ------------------------------------------------------------------
    if (name === 'LEN') {
      const s = reqStr(0, '');
      return s.ok ? { kind: 'number', value: s.value.length } : makeError(s.error);
    }
    if (name === 'UPPER') {
      const s = reqStr(0, '');
      return s.ok ? { kind: 'string', value: s.value.toUpperCase() } : makeError(s.error);
    }
    if (name === 'LOWER') {
      const s = reqStr(0, '');
      return s.ok ? { kind: 'string', value: s.value.toLowerCase() } : makeError(s.error);
    }
    if (name === 'PROPER') {
      const s = reqStr(0, '');
      if (!s.ok) return makeError(s.error);
      const prop = s.value.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase());
      return { kind: 'string', value: prop };
    }
    if (name === 'TRIM') {
      const s = reqStr(0, '');
      if (!s.ok) return makeError(s.error);
      return { kind: 'string', value: s.value.trim().replace(/\s+/g, ' ') };
    }
    if (name === 'CLEAN') {
      const s = reqStr(0, '');
      if (!s.ok) return makeError(s.error);
      // eslint-disable-next-line no-control-regex
      return { kind: 'string', value: s.value.replace(/[\x00-\x1F]/g, '') };
    }
    if (name === 'CONCATENATE' || name === 'CONCAT') {
      const flat = collectFlattenedRangeValues(args, branchVisited);
      if (!flat.ok) return makeError(flat.error);
      const parts: string[] = [];
      for (const v of flat.vals) {
        if (v.kind === 'error') return v;
        parts.push(cellValToString(v));
      }
      return { kind: 'string', value: parts.join('') };
    }
    if (name === 'TEXTJOIN') {
      if (args.length < 3) return makeError('#VALUE!');
      const delim = reqStr(0, '');
      if (!delim.ok) return makeError(delim.error);
      const ign = cellValToBoolean(evalNode(args[1], branchVisited));
      if (!ign.ok) return makeError(ign.error);
      const flat = collectFlattenedRangeValues(args.slice(2), branchVisited);
      if (!flat.ok) return makeError(flat.error);
      const parts: string[] = [];
      for (const v of flat.vals) {
        if (v.kind === 'error') return v;
        const s = cellValToString(v);
        if (ign.value && s === '') continue;
        parts.push(s);
      }
      return { kind: 'string', value: parts.join(delim.value) };
    }
    if (name === 'LEFT') {
      const s = reqStr(0, '');
      const n = reqNum(1, 1);
      if (!s.ok) return makeError(s.error);
      if (!n.ok) return makeError(n.error);
      if (n.value < 0) return makeError('#VALUE!');
      return { kind: 'string', value: s.value.slice(0, Math.trunc(n.value)) };
    }
    if (name === 'RIGHT') {
      const s = reqStr(0, '');
      const n = reqNum(1, 1);
      if (!s.ok) return makeError(s.error);
      if (!n.ok) return makeError(n.error);
      if (n.value < 0) return makeError('#VALUE!');
      const count = Math.trunc(n.value);
      return { kind: 'string', value: count === 0 ? '' : s.value.slice(-count) };
    }
    if (name === 'MID') {
      const s = reqStr(0, '');
      const start = reqNum(1);
      const len = reqNum(2);
      if (!s.ok) return makeError(s.error);
      if (!start.ok) return makeError(start.error);
      if (!len.ok) return makeError(len.error);
      if (start.value < 1 || len.value < 0) return makeError('#VALUE!');
      const st = Math.trunc(start.value) - 1;
      return { kind: 'string', value: s.value.slice(st, st + Math.trunc(len.value)) };
    }
    if (name === 'FIND' || name === 'SEARCH') {
      if (args.length < 2) return makeError('#VALUE!');
      const needle = reqStr(0);
      const haystack = reqStr(1);
      const startRes = reqNum(2, 1);
      if (!needle.ok) return makeError(needle.error);
      if (!haystack.ok) return makeError(haystack.error);
      if (!startRes.ok) return makeError(startRes.error);
      const startIdx = Math.trunc(startRes.value) - 1;
      if (startIdx < 0 || startIdx > haystack.value.length) return makeError('#VALUE!');
      if (name === 'FIND') {
        const pos = haystack.value.indexOf(needle.value, startIdx);
        return pos >= 0 ? { kind: 'number', value: pos + 1 } : makeError('#VALUE!');
      }
      const sub = haystack.value.slice(startIdx);
      if (needle.value.includes('*') || needle.value.includes('?')) {
        const pat = needle.value.replace(/([.+^${}()|[\]\\])/g, '\\$1').replace(/\*/g, '.*').replace(/\?/g, '.');
        const m = new RegExp(pat, 'i').exec(sub);
        return m ? { kind: 'number', value: startIdx + m.index + 1 } : makeError('#VALUE!');
      }
      const pos = sub.toLowerCase().indexOf(needle.value.toLowerCase());
      return pos >= 0 ? { kind: 'number', value: startIdx + pos + 1 } : makeError('#VALUE!');
    }
    if (name === 'REPLACE') {
      if (args.length < 4) return makeError('#VALUE!');
      const s = reqStr(0);
      const start = reqNum(1);
      const num = reqNum(2);
      const rep = reqStr(3);
      if (!s.ok) return makeError(s.error);
      if (!start.ok) return makeError(start.error);
      if (!num.ok) return makeError(num.error);
      if (!rep.ok) return makeError(rep.error);
      if (start.value < 1 || num.value < 0) return makeError('#VALUE!');
      const st = Math.trunc(start.value) - 1;
      const cnt = Math.trunc(num.value);
      return { kind: 'string', value: s.value.slice(0, st) + rep.value + s.value.slice(st + cnt) };
    }
    if (name === 'SUBSTITUTE') {
      if (args.length < 3) return makeError('#VALUE!');
      const s = reqStr(0);
      const oldS = reqStr(1);
      const newS = reqStr(2);
      if (!s.ok) return makeError(s.error);
      if (!oldS.ok) return makeError(oldS.error);
      if (!newS.ok) return makeError(newS.error);
      if (!oldS.value) return { kind: 'string', value: s.value };
      if (args.length >= 4) {
        const instRes = reqNum(3);
        if (!instRes.ok) return makeError(instRes.error);
        const inst = Math.trunc(instRes.value);
        if (inst < 1) return makeError('#VALUE!');
        let idx = -1;
        let count = 0;
        let from = 0;
        while ((idx = s.value.indexOf(oldS.value, from)) !== -1) {
          count++;
          if (count === inst) {
            return {
              kind: 'string',
              value: s.value.slice(0, idx) + newS.value + s.value.slice(idx + oldS.value.length),
            };
          }
          from = idx + oldS.value.length;
        }
        return { kind: 'string', value: s.value };
      }
      return { kind: 'string', value: s.value.split(oldS.value).join(newS.value) };
    }
    if (name === 'REPT') {
      if (args.length < 2) return makeError('#VALUE!');
      const s = reqStr(0);
      const n = reqNum(1);
      if (!s.ok) return makeError(s.error);
      if (!n.ok) return makeError(n.error);
      if (n.value < 0 || n.value > 5000) return makeError('#VALUE!');
      return { kind: 'string', value: s.value.repeat(Math.trunc(n.value)) };
    }
    if (name === 'EXACT') {
      if (args.length < 2) return makeError('#VALUE!');
      const a = reqStr(0);
      const b = reqStr(1);
      if (!a.ok) return makeError(a.error);
      if (!b.ok) return makeError(b.error);
      return { kind: 'boolean', value: a.value === b.value };
    }
    if (name === 'CHAR') {
      const n = reqNum(0);
      if (!n.ok) return makeError(n.error);
      const code = Math.trunc(n.value);
      if (code < 1 || code > 65535) return makeError('#VALUE!');
      return { kind: 'string', value: String.fromCharCode(code) };
    }
    if (name === 'CODE') {
      const s = reqStr(0);
      if (!s.ok) return makeError(s.error);
      if (!s.value) return makeError('#VALUE!');
      return { kind: 'number', value: s.value.charCodeAt(0) };
    }
    if (name === 'VALUE') {
      const s = reqStr(0, '');
      if (!s.ok) return makeError(s.error);
      const cleaned = s.value.trim().replace(/[$€¥,\s]/g, '');
      if (cleaned.endsWith('%')) {
        const pct = Number(cleaned.slice(0, -1));
        return Number.isFinite(pct) ? { kind: 'number', value: pct / 100 } : makeError('#VALUE!');
      }
      const num = Number(cleaned);
      return Number.isFinite(num) && cleaned !== '' ? { kind: 'number', value: num } : makeError('#VALUE!');
    }
    if (name === 'TEXT') {
      if (args.length === 0) return makeError('#VALUE!');
      const v = evalNode(args[0], branchVisited);
      if (v.kind === 'error') return v;
      const fmt = args.length >= 2 ? reqStr(1, '') : { ok: true as const, value: '' };
      if (!fmt.ok) return makeError(fmt.error);
      const f = fmt.value;
      if (!f) return { kind: 'string', value: cellValToString(v) };
      if (/y|m|d/i.test(f) && !f.includes('#') && !f.includes('0')) {
        const dt = parseFlexibleDate(v);
        if (dt) {
          const yyyy = String(dt.getFullYear());
          const mm = String(dt.getMonth() + 1).padStart(2, '0');
          const dd = String(dt.getDate()).padStart(2, '0');
          return {
            kind: 'string',
            value: f
              .replace(/yyyy/gi, yyyy)
              .replace(/yy/gi, yyyy.slice(-2))
              .replace(/mm/gi, mm)
              .replace(/dd/gi, dd),
          };
        }
      }
      const numRes = cellValToNumber(v);
      if (!numRes.ok) return { kind: 'string', value: cellValToString(v) };
      const num = numRes.value;
      if (f.includes('%')) {
        const decMatch = /\.([0#]+)/.exec(f);
        const decimals = decMatch ? decMatch[1].length : 0;
        return { kind: 'string', value: `${(num * 100).toFixed(decimals)}%` };
      }
      if (/^0+$/.test(f)) {
        return { kind: 'string', value: String(Math.round(num)).padStart(f.length, '0') };
      }
      const decMatch = /\.([0#]+)/.exec(f);
      const decimals = decMatch ? decMatch[1].length : 0;
      const prefixMatch = /^([^0#.,-]+)/.exec(f);
      const prefix = prefixMatch ? prefixMatch[1] : '';
      const formatted = f.includes(',')
        ? num.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        : num.toFixed(decimals);
      return { kind: 'string', value: `${prefix}${formatted}` };
    }
    if (name === 'T') {
      if (args.length === 0) return { kind: 'string', value: '' };
      const v = evalNode(args[0], branchVisited);
      if (v.kind === 'error') return v;
      return { kind: 'string', value: v.kind === 'string' ? v.value : '' };
    }
    if (name === 'N') {
      if (args.length === 0) return { kind: 'number', value: 0 };
      const v = evalNode(args[0], branchVisited);
      if (v.kind === 'error') return v;
      if (v.kind === 'number') return v;
      if (v.kind === 'boolean') return { kind: 'number', value: v.value ? 1 : 0 };
      return { kind: 'number', value: 0 };
    }

    // ------------------------------------------------------------------
    // Date & Time Functions
    // ------------------------------------------------------------------
    if (name === 'TODAY') {
      return { kind: 'string', value: formatIsoDateLocal(new Date()) };
    }
    if (name === 'NOW') {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      return { kind: 'string', value: `${formatIsoDateLocal(now)} ${hh}:${mm}` };
    }
    if (name === 'DATE') {
      const y = reqNum(0);
      const m = reqNum(1);
      const d = reqNum(2);
      if (!y.ok) return makeError(y.error);
      if (!m.ok) return makeError(m.error);
      if (!d.ok) return makeError(d.error);
      const dt = new Date(Math.trunc(y.value), Math.trunc(m.value) - 1, Math.trunc(d.value));
      return { kind: 'string', value: formatIsoDateLocal(dt) };
    }
    if (name === 'TIME') {
      const h = reqNum(0, 0);
      const m = reqNum(1, 0);
      const s = reqNum(2, 0);
      if (!h.ok) return makeError(h.error);
      if (!m.ok) return makeError(m.error);
      if (!s.ok) return makeError(s.error);
      const total = Math.trunc(h.value) * 3600 + Math.trunc(m.value) * 60 + Math.trunc(s.value);
      const norm = ((total % 86400) + 86400) % 86400;
      const hh = String(Math.floor(norm / 3600)).padStart(2, '0');
      const mm = String(Math.floor((norm % 3600) / 60)).padStart(2, '0');
      const ss = String(norm % 60).padStart(2, '0');
      return { kind: 'string', value: `${hh}:${mm}:${ss}` };
    }
    if (name === 'YEAR' || name === 'MONTH' || name === 'DAY' || name === 'HOUR' || name === 'MINUTE' || name === 'SECOND' || name === 'WEEKDAY' || name === 'ISOWEEKNUM' || name === 'DATEVALUE') {
      if (args.length === 0) return makeError('#VALUE!');
      const v = evalNode(args[0], branchVisited);
      if (v.kind === 'error') return v;
      const dt = parseFlexibleDate(v);
      if (!dt) return makeError('#VALUE!');
      if (name === 'YEAR') return { kind: 'number', value: dt.getFullYear() };
      if (name === 'MONTH') return { kind: 'number', value: dt.getMonth() + 1 };
      if (name === 'DAY') return { kind: 'number', value: dt.getDate() };
      if (name === 'HOUR') return { kind: 'number', value: dt.getHours() };
      if (name === 'MINUTE') return { kind: 'number', value: dt.getMinutes() };
      if (name === 'SECOND') return { kind: 'number', value: dt.getSeconds() };
      if (name === 'WEEKDAY') {
        const retTypeRes = reqNum(1, 1);
        if (!retTypeRes.ok) return makeError(retTypeRes.error);
        const dow = dt.getDay(); // 0=Sun..6=Sat
        const rt = Math.trunc(retTypeRes.value);
        if (rt === 2) return { kind: 'number', value: dow === 0 ? 7 : dow };
        if (rt === 3) return { kind: 'number', value: dow === 0 ? 6 : dow - 1 };
        return { kind: 'number', value: dow + 1 };
      }
      if (name === 'ISOWEEKNUM') {
        const tmp = new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()));
        const dayNum = tmp.getUTCDay() || 7;
        tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
        return { kind: 'number', value: Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7) };
      }
      if (name === 'DATEVALUE') {
        const utc = Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate());
        const epoch = Date.UTC(1899, 11, 30);
        return { kind: 'number', value: Math.round((utc - epoch) / 86400000) };
      }
    }
    if (name === 'DAYS') {
      if (args.length < 2) return makeError('#VALUE!');
      const endV = evalNode(args[0], branchVisited);
      const startV = evalNode(args[1], branchVisited);
      if (endV.kind === 'error') return endV;
      if (startV.kind === 'error') return startV;
      const dEnd = parseFlexibleDate(endV);
      const dStart = parseFlexibleDate(startV);
      if (!dEnd || !dStart) return makeError('#VALUE!');
      const utcEnd = Date.UTC(dEnd.getFullYear(), dEnd.getMonth(), dEnd.getDate());
      const utcStart = Date.UTC(dStart.getFullYear(), dStart.getMonth(), dStart.getDate());
      return { kind: 'number', value: Math.round((utcEnd - utcStart) / 86400000) };
    }
    if (name === 'DATEDIF') {
      if (args.length < 3) return makeError('#VALUE!');
      const startV = evalNode(args[0], branchVisited);
      const endV = evalNode(args[1], branchVisited);
      const unitRes = reqStr(2);
      if (startV.kind === 'error') return startV;
      if (endV.kind === 'error') return endV;
      if (!unitRes.ok) return makeError(unitRes.error);
      const dStart = parseFlexibleDate(startV);
      const dEnd = parseFlexibleDate(endV);
      if (!dStart || !dEnd) return makeError('#VALUE!');
      if (dStart.getTime() > dEnd.getTime()) return makeError('#NUM!');
      const u = unitRes.value.toUpperCase();
      if (u === 'D') {
        const utcEnd = Date.UTC(dEnd.getFullYear(), dEnd.getMonth(), dEnd.getDate());
        const utcStart = Date.UTC(dStart.getFullYear(), dStart.getMonth(), dStart.getDate());
        return { kind: 'number', value: Math.round((utcEnd - utcStart) / 86400000) };
      }
      if (u === 'M') {
        let months = (dEnd.getFullYear() - dStart.getFullYear()) * 12 + (dEnd.getMonth() - dStart.getMonth());
        if (dEnd.getDate() < dStart.getDate()) months--;
        return { kind: 'number', value: Math.max(0, months) };
      }
      if (u === 'Y') {
        let years = dEnd.getFullYear() - dStart.getFullYear();
        if (
          dEnd.getMonth() < dStart.getMonth() ||
          (dEnd.getMonth() === dStart.getMonth() && dEnd.getDate() < dStart.getDate())
        ) {
          years--;
        }
        return { kind: 'number', value: Math.max(0, years) };
      }
      return makeError('#NUM!');
    }
    if (name === 'EDATE' || name === 'EOMONTH') {
      if (args.length < 2) return makeError('#VALUE!');
      const startV = evalNode(args[0], branchVisited);
      const mRes = reqNum(1);
      if (startV.kind === 'error') return startV;
      if (!mRes.ok) return makeError(mRes.error);
      const dStart = parseFlexibleDate(startV);
      if (!dStart) return makeError('#VALUE!');
      const months = Math.trunc(mRes.value);
      if (name === 'EOMONTH') {
        const dt = new Date(dStart.getFullYear(), dStart.getMonth() + months + 1, 0);
        return { kind: 'string', value: formatIsoDateLocal(dt) };
      }
      const targetMonth = dStart.getMonth() + months;
      const dt = new Date(dStart.getFullYear(), targetMonth, dStart.getDate());
      // Clamp end-of-month overflow cleanly
      const expectedMonth = ((targetMonth % 12) + 12) % 12;
      if (dt.getMonth() !== expectedMonth) {
        dt.setDate(0);
      }
      return { kind: 'string', value: formatIsoDateLocal(dt) };
    }

    return makeError('#NAME?');
  };

  const evalNode = (node: ExprNode, branchVisited: Set<string>): CellVal => {
    switch (node.kind) {
      case 'literal':
        return node.val;
      case 'cell':
        return resolveCellVal(node.raw, branchVisited, node.sheet);
      case 'range':
      case 'colRange':
      case 'rowRange':
        // Standalone range evaluated as scalar -> #VALUE!
        return makeError('#VALUE!');
      case 'unary': {
        const inner = evalNode(node.expr, branchVisited);
        const numRes = cellValToNumber(inner);
        if (!numRes.ok) return makeError(numRes.error);
        if (node.op === '-') return { kind: 'number', value: -numRes.value };
        if (node.op === '%') return { kind: 'number', value: numRes.value / 100 };
        return { kind: 'number', value: numRes.value };
      }
      case 'binary': {
        const left = evalNode(node.left, branchVisited);
        if (left.kind === 'error') return left;
        const right = evalNode(node.right, branchVisited);
        if (right.kind === 'error') return right;

        if (node.op === '&') {
          return { kind: 'string', value: cellValToString(left) + cellValToString(right) };
        }
        if (['=', '<>', '!=', '<', '<=', '>', '>='].includes(node.op)) {
          const cmp = compareScalarValues(left, right);
          if (node.op === '=') return { kind: 'boolean', value: cmp === 0 };
          if (node.op === '<>' || node.op === '!=') return { kind: 'boolean', value: cmp !== 0 };
          if (node.op === '<') return { kind: 'boolean', value: cmp < 0 };
          if (node.op === '<=') return { kind: 'boolean', value: cmp <= 0 };
          if (node.op === '>') return { kind: 'boolean', value: cmp > 0 };
          return { kind: 'boolean', value: cmp >= 0 };
        }

        const ln = cellValToNumber(left);
        if (!ln.ok) return makeError(ln.error);
        const rn = cellValToNumber(right);
        if (!rn.ok) return makeError(rn.error);
        if (node.op === '+') return { kind: 'number', value: ln.value + rn.value };
        if (node.op === '-') return { kind: 'number', value: ln.value - rn.value };
        if (node.op === '*') return { kind: 'number', value: ln.value * rn.value };
        if (node.op === '/') {
          if (rn.value === 0) return makeError('#DIV/0!');
          return { kind: 'number', value: ln.value / rn.value };
        }
        if (node.op === '^') {
          const res = Math.pow(ln.value, rn.value);
          return Number.isFinite(res) ? { kind: 'number', value: res } : makeError('#NUM!');
        }
        return makeError('#ERR');
      }
      case 'call':
        return evalCall(node.name, node.args, branchVisited);
    }
  };

  try {
    const tokens = tokenizeFormula(expr);
    if (typeof tokens === 'string') return tokens;
    const parser = new FormulaParser(tokens);
    const ast = parser.parse();
    if (typeof ast === 'string') return ast;
    const result = evalNode(ast, rootVisited);
    return cellValToString(result);
  } catch {
    return '#ERR';
  }
}

export interface SheetFormulaDiagnostic {
  cellRef: string;
  raw: string;
  error: SpreadsheetErrorCode;
}

export function collectSheetFormulaErrors(
  cells: Record<string, string>,
  aiOverrides?: Record<string, string>,
  options?: Pick<EvaluateCellOptions, 'maxRows' | 'maxCols' | 'sheets' | 'currentSheetId' | 'currentSheetName'>
): SheetFormulaDiagnostic[] {
  if (!cells || typeof cells !== 'object') return [];
  const diagnostics: SheetFormulaDiagnostic[] = [];
  for (const [ref, raw] of Object.entries(cells)) {
    if (typeof raw !== 'string' || !raw.startsWith('=')) continue;
    const evaluated = evaluateSheetCell(raw, cells, undefined, aiOverrides, {
      ...options,
      currentCell: ref,
    });
    if (isSpreadsheetErrorToken(evaluated)) {
      diagnostics.push({ cellRef: ref, raw, error: evaluated });
    }
  }
  diagnostics.sort((a, b) => {
    const ca = cellRefToCoords(a.cellRef) || { r: 0, c: 0 };
    const cb = cellRefToCoords(b.cellRef) || { r: 0, c: 0 };
    return ca.r !== cb.r ? ca.r - cb.r : ca.c - cb.c;
  });
  return diagnostics;
}

export function formatCellDisplayValue(
  evaluated: string,
  numberFormat: SpreadsheetNumberFormat | undefined,
  lang: LangCode
): string {
  if (!evaluated || !numberFormat || numberFormat === 'general') return evaluated;
  if (evaluated.startsWith('#')) return evaluated;

  if (numberFormat === 'date') {
    if (/^\d{4}-\d{2}-\d{2}/.test(evaluated)) return evaluated;
    const parsed = Date.parse(evaluated);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString().slice(0, 10);
    }
    return evaluated;
  }

  const num = Number(evaluated);
  if (!Number.isFinite(num) || evaluated.trim() === '') return evaluated;

  const locale = lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'es-ES';

  if (numberFormat === 'currency_usd') {
    return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (numberFormat === 'currency_eur') {
    return `€${num.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (numberFormat === 'currency_cny') {
    return `¥${num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (numberFormat === 'currency_hkd') {
    return `HK$${num.toLocaleString('en-HK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (numberFormat === 'percent') {
    return `${num.toLocaleString(locale, { maximumFractionDigits: 2 })}%`;
  }
  if (numberFormat === 'thousands') {
    return num.toLocaleString(locale, { maximumFractionDigits: 2 });
  }
  return evaluated;
}

/**
 * Replaces cell references inside a formula string while leaving quoted string literals intact.
 */
function mapFormulaCellTokens(
  raw: string,
  mapper: (
    token: string,
    parts: ParsedCellRefParts,
    rangePeerParts?: ParsedCellRefParts | null,
    sheetName?: string
  ) => string
): string {
  if (!raw || !raw.startsWith('=')) return raw;
  const mapTargetAfterSheet = (
    slice: string,
    sheetName?: string
  ): { text: string; consumed: number } | null => {
    const rangeMatch = /^(\$?[A-Za-z]+\$?\d+)\s*:\s*(\$?[A-Za-z]+\$?\d+)(?!\s*\(|[A-Za-z0-9_])/.exec(slice);
    if (rangeMatch) {
      const p1 = parseCellRefParts(rangeMatch[1]);
      const p2 = parseCellRefParts(rangeMatch[2]);
      if (p1 && p2) {
        return {
          text: `${mapper(rangeMatch[1], p1, p2, sheetName)}:${mapper(rangeMatch[2], p2, p1, sheetName)}`,
          consumed: rangeMatch[0].length,
        };
      }
    }
    const cellMatch = /^(\$?[A-Za-z]+\$?\d+)(?!\s*\(|[A-Za-z0-9_])/.exec(slice);
    if (cellMatch) {
      const p = parseCellRefParts(cellMatch[1]);
      if (p) {
        return {
          text: mapper(cellMatch[1], p, null, sheetName),
          consumed: cellMatch[1].length,
        };
      }
    }
    return null;
  };

  let out = '';
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '"' || ch === "'" || ch === '“' || ch === '‘') {
      const closeQ = ch === '“' ? '”' : ch === '‘' ? '’' : ch;
      let j = i + 1;
      let inner = '';
      while (j < raw.length) {
        if (raw[j] === closeQ || (ch === '“' && raw[j] === '"') || (ch === '‘' && raw[j] === "'")) {
          if (raw[j + 1] === raw[j]) {
            inner += raw[j];
            j += 2;
            continue;
          }
          j++;
          break;
        }
        inner += raw[j];
        j++;
      }
      if (ch === "'" || ch === '‘') {
        let k = j;
        while (k < raw.length && /\s/.test(raw[k])) k++;
        if (k < raw.length && raw[k] === '!' && raw[k + 1] !== '=') {
          const prefix = raw.slice(i, k + 1);
          const mapped = mapTargetAfterSheet(raw.slice(k + 1), inner);
          if (mapped) {
            out += prefix + mapped.text;
            i = k + 1 + mapped.consumed;
            continue;
          }
          out += prefix;
          i = k + 1;
          continue;
        }
      }
      out += raw.slice(i, j);
      i = j;
      continue;
    }
    if (/[A-Za-z0-9_\u00C0-\u024F\u3400-\u9FFF\uF900-\uFAFF]/.test(ch)) {
      const prev = i > 0 ? raw[i - 1] : '';
      if (!/[A-Za-z0-9_.]/.test(prev)) {
        const sheetMatch = /^([A-Za-z0-9_.\u00C0-\u024F\u3400-\u9FFF\uF900-\uFAFF]+)\s*!(?!=)/.exec(raw.slice(i));
        if (sheetMatch) {
          const afterIdx = i + sheetMatch[0].length;
          const mapped = mapTargetAfterSheet(raw.slice(afterIdx), sheetMatch[1]);
          if (mapped) {
            out += sheetMatch[0] + mapped.text;
            i = afterIdx + mapped.consumed;
            continue;
          }
          out += sheetMatch[0];
          i = afterIdx;
          continue;
        }
      }
    }
    if (ch === '$' || /[A-Za-z]/.test(ch)) {
      const slice = raw.slice(i);
      const prev = i > 0 ? raw[i - 1] : '';
      if (!/[A-Za-z0-9_.]/.test(prev)) {
        const mapped = mapTargetAfterSheet(slice, undefined);
        if (mapped) {
          out += mapped.text;
          i += mapped.consumed;
          continue;
        }
      }
    }
    out += ch;
    i++;
  }
  return out;
}

export function shiftFormulaReferences(raw: string, dCol: number, dRow: number): string {
  if (!raw || !raw.startsWith('=')) return raw;

  const shiftColPart = (tok: string): string => {
    const lock = tok.startsWith('$');
    const c = colStrToIndex(tok);
    if (c === null) return tok;
    const nextC = lock ? c : Math.max(0, Math.min(MAX_SPREADSHEET_COLS - 1, c + dCol));
    return `${lock ? '$' : ''}${colIndexToName(nextC)}`;
  };

  const shiftRowPart = (tok: string): string => {
    const lock = tok.startsWith('$');
    const r = rowStrToIndex(tok);
    if (r === null) return tok;
    const nextR = lock ? r : Math.max(0, Math.min(MAX_SPREADSHEET_ROWS - 1, r + dRow));
    return `${lock ? '$' : ''}${nextR + 1}`;
  };

  const shiftedCells = mapFormulaCellTokens(raw, (_tok, parts) => {
    const nextC = parts.lockCol
      ? parts.c
      : Math.max(0, Math.min(MAX_SPREADSHEET_COLS - 1, parts.c + dCol));
    const nextR = parts.lockRow
      ? parts.r
      : Math.max(0, Math.min(MAX_SPREADSHEET_ROWS - 1, parts.r + dRow));
    return `${parts.lockCol ? '$' : ''}${colIndexToName(nextC)}${parts.lockRow ? '$' : ''}${nextR + 1}`;
  });

  if (dCol === 0 && dRow === 0) return shiftedCells;

  // Also shift whole-column ($A:$C) and whole-row ($2:$5) ranges outside string literals
  let out = '';
  let i = 0;
  while (i < shiftedCells.length) {
    const ch = shiftedCells[i];
    if (ch === '"' || ch === "'" || ch === '“' || ch === '‘') {
      const closeQ = ch === '“' ? '”' : ch === '‘' ? '’' : ch;
      let j = i + 1;
      while (j < shiftedCells.length) {
        if (
          shiftedCells[j] === closeQ ||
          (ch === '“' && shiftedCells[j] === '"') ||
          (ch === '‘' && shiftedCells[j] === "'")
        ) {
          if (shiftedCells[j + 1] === shiftedCells[j]) {
            j += 2;
            continue;
          }
          j++;
          break;
        }
        j++;
      }
      out += shiftedCells.slice(i, j);
      i = j;
      continue;
    }

    const prev = i > 0 ? shiftedCells[i - 1] : '';
    if (!/[A-Za-z0-9_.]/.test(prev) && (ch === '$' || /[A-Za-z0-9]/.test(ch))) {
      const slice = shiftedCells.slice(i);
      const colRangeMatch = /^(\$?[A-Za-z]{1,3})\s*:\s*(\$?[A-Za-z]{1,3})(?![A-Za-z0-9_(\u00C0-\u024F])/.exec(slice);
      if (colRangeMatch && colStrToIndex(colRangeMatch[1]) !== null && colStrToIndex(colRangeMatch[2]) !== null) {
        out += `${shiftColPart(colRangeMatch[1])}:${shiftColPart(colRangeMatch[2])}`;
        i += colRangeMatch[0].length;
        continue;
      }
      const rowRangeMatch = /^(\$?\d+)\s*:\s*(\$?\d+)(?![.\dA-Za-z_\u00C0-\u024F])/.exec(slice);
      if (rowRangeMatch && rowStrToIndex(rowRangeMatch[1]) !== null && rowStrToIndex(rowRangeMatch[2]) !== null) {
        out += `${shiftRowPart(rowRangeMatch[1])}:${shiftRowPart(rowRangeMatch[2])}`;
        i += rowRangeMatch[0].length;
        continue;
      }
    }

    out += ch;
    i++;
  }
  return out;
}

export function cycleFormulaReferenceAtCursor(
  formula: string,
  caretStart: number,
  caretEnd: number = caretStart
): { nextFormula: string; nextCaretStart: number; nextCaretEnd: number } | null {
  if (!formula || !formula.trimStart().startsWith('=')) return null;

  const selLo = Math.max(0, Math.min(caretStart, caretEnd));
  const selHi = Math.max(selLo, Math.max(caretStart, caretEnd));

  interface RefTokenSpan {
    start: number;
    end: number;
    raw: string;
  }

  const tokens: RefTokenSpan[] = [];
  let i = 0;
  while (i < formula.length) {
    const ch = formula[i];
    if (ch === '"' || ch === "'" || ch === '“' || ch === '‘') {
      const closeQ = ch === '“' ? '”' : ch === '‘' ? '’' : ch;
      let j = i + 1;
      while (j < formula.length) {
        if (
          formula[j] === closeQ ||
          (ch === '“' && formula[j] === '"') ||
          (ch === '‘' && formula[j] === "'")
        ) {
          if (formula[j + 1] === formula[j]) {
            j += 2;
            continue;
          }
          j++;
          break;
        }
        j++;
      }
      if (ch === "'" || ch === '‘') {
        let k = j;
        while (k < formula.length && /\s/.test(formula[k])) k++;
        if (k < formula.length && formula[k] === '!' && formula[k + 1] !== '=') {
          i = k + 1;
          continue;
        }
      }
      i = j;
      continue;
    }

    const prev = i > 0 ? formula[i - 1] : '';
    if (
      /[A-Za-z0-9_\u00C0-\u024F\u3400-\u9FFF\uF900-\uFAFF]/.test(ch) &&
      !/[A-Za-z0-9_.]/.test(prev)
    ) {
      const sheetMatch = /^([A-Za-z0-9_.\u00C0-\u024F\u3400-\u9FFF\uF900-\uFAFF]+)\s*!(?!=)/.exec(
        formula.slice(i)
      );
      if (sheetMatch) {
        i += sheetMatch[0].length;
        continue;
      }
    }

    if ((ch === '$' || /[A-Za-z]/.test(ch)) && !/[A-Za-z0-9_.]/.test(prev)) {
      const cellMatch = /^(\$?[A-Za-z]+\$?\d+)(?!\s*\(|[A-Za-z0-9_.\u00C0-\u024F])/.exec(
        formula.slice(i)
      );
      if (cellMatch && parseCellRefParts(cellMatch[1])) {
        tokens.push({
          start: i,
          end: i + cellMatch[1].length,
          raw: cellMatch[1],
        });
        i += cellMatch[1].length;
        continue;
      }
    }
    i++;
  }

  if (tokens.length === 0) return null;

  const matched =
    selLo === selHi
      ? tokens.filter((t) => selLo >= t.start && selLo <= t.end).slice(0, 1)
      : tokens.filter((t) => selLo <= t.end && selHi >= t.start);

  if (matched.length === 0) return null;

  const cycleSingle = (raw: string): string => {
    const p = parseCellRefParts(raw);
    if (!p) return raw;
    const col = colIndexToName(p.c);
    const row = String(p.r + 1);
    if (!p.lockCol && !p.lockRow) return `$${col}$${row}`;
    if (p.lockCol && p.lockRow) return `${col}$${row}`;
    if (!p.lockCol && p.lockRow) return `$${col}${row}`;
    return `${col}${row}`;
  };

  let out = '';
  let cursor = 0;
  let firstNewStart = 0;
  let lastNewEnd = 0;

  matched.forEach((tok, idx) => {
    out += formula.slice(cursor, tok.start);
    const replaced = cycleSingle(tok.raw);
    if (idx === 0) firstNewStart = out.length;
    out += replaced;
    lastNewEnd = out.length;
    cursor = tok.end;
  });
  out += formula.slice(cursor);

  return {
    nextFormula: out,
    nextCaretStart: matched.length === 1 && selLo === selHi ? lastNewEnd : firstNewStart,
    nextCaretEnd: lastNewEnd,
  };
}

export function renameSheetReferencesInFormula(
  raw: string,
  oldSheetName: string,
  newSheetName: string
): string {
  if (!raw || !raw.startsWith('=')) return raw;
  const oldNorm = oldSheetName.trim().toLowerCase();
  const newTrim = newSheetName.trim();
  if (!oldNorm || !newTrim || oldNorm === newTrim.toLowerCase()) return raw;

  const formattedPrefix = /^[A-Za-z0-9_.\u00C0-\u024F\u3400-\u9FFF\uF900-\uFAFF]+$/.test(newTrim)
    ? `${newTrim}!`
    : `'${newTrim.replace(/'/g, "''")}'!`;

  let out = '';
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '"' || ch === "'" || ch === '“' || ch === '‘') {
      const closeQ = ch === '“' ? '”' : ch === '‘' ? '’' : ch;
      let j = i + 1;
      let inner = '';
      while (j < raw.length) {
        if (
          raw[j] === closeQ ||
          (ch === '“' && raw[j] === '"') ||
          (ch === '‘' && raw[j] === "'")
        ) {
          if (raw[j + 1] === raw[j]) {
            inner += raw[j];
            j += 2;
            continue;
          }
          j++;
          break;
        }
        inner += raw[j];
        j++;
      }
      if (ch === "'" || ch === '‘') {
        let k = j;
        while (k < raw.length && /\s/.test(raw[k])) k++;
        if (k < raw.length && raw[k] === '!' && raw[k + 1] !== '=') {
          if (inner.trim().toLowerCase() === oldNorm) {
            out += formattedPrefix;
          } else {
            out += raw.slice(i, k + 1);
          }
          i = k + 1;
          continue;
        }
      }
      out += raw.slice(i, j);
      i = j;
      continue;
    }

    const prev = i > 0 ? raw[i - 1] : '';
    if (
      /[A-Za-z0-9_\u00C0-\u024F\u3400-\u9FFF\uF900-\uFAFF]/.test(ch) &&
      !/[A-Za-z0-9_.]/.test(prev)
    ) {
      const sheetMatch = /^([A-Za-z0-9_.\u00C0-\u024F\u3400-\u9FFF\uF900-\uFAFF]+)\s*!(?!=)/.exec(
        raw.slice(i)
      );
      if (sheetMatch) {
        if (sheetMatch[1].trim().toLowerCase() === oldNorm) {
          out += formattedPrefix;
        } else {
          out += sheetMatch[0];
        }
        i += sheetMatch[0].length;
        continue;
      }
    }

    out += ch;
    i++;
  }
  return out;
}

function relocateFormulaReferencesForMove(
  raw: string,
  fromRange: NormalizedRange,
  dCol: number,
  dRow: number
): string {
  if (!raw || !raw.startsWith('=')) return raw;
  return mapFormulaCellTokens(raw, (tok, parts, rangePeerParts, sheetName) => {
    if (sheetName) return tok;
    const selfInside = isCoordsInRange(parts.r, parts.c, fromRange);
    if (rangePeerParts) {
      const peerInside = isCoordsInRange(rangePeerParts.r, rangePeerParts.c, fromRange);
      if (!(selfInside && peerInside)) return tok;
    } else if (!selfInside) {
      return tok;
    }
    const nextC = Math.max(0, parts.c + dCol);
    const nextR = Math.max(0, parts.r + dRow);
    return `${parts.lockCol ? '$' : ''}${colIndexToName(nextC)}${parts.lockRow ? '$' : ''}${nextR + 1}`;
  });
}

export function applyRangeOperation(
  sheet: SpreadsheetSheet,
  fromRange: NormalizedRange,
  targetStartRef: string,
  mode: 'copy' | 'move'
): Pick<SpreadsheetSheet, 'cells' | 'styles' | 'mergedRanges'> & {
  rows?: number;
  cols?: number;
} {
  const rowSpan = fromRange.endRow - fromRange.startRow;
  const colSpan = fromRange.endCol - fromRange.startCol;
  const rawTarget = cellRefToCoords(targetStartRef) || { r: 0, c: 0 };
  const targetStart = {
    r: Math.max(0, Math.min(MAX_SPREADSHEET_ROWS - 1 - rowSpan, rawTarget.r)),
    c: Math.max(0, Math.min(MAX_SPREADSHEET_COLS - 1 - colSpan, rawTarget.c)),
  };
  const dRow = targetStart.r - fromRange.startRow;
  const dCol = targetStart.c - fromRange.startCol;

  const nextCells = { ...sheet.cells };
  const nextStyles = { ...sheet.styles };

  const snapshotEntries: Array<{
    r: number;
    c: number;
    raw?: string;
    style?: SpreadsheetCellStyle;
  }> = [];

  for (let r = fromRange.startRow; r <= fromRange.endRow; r++) {
    for (let c = fromRange.startCol; c <= fromRange.endCol; c++) {
      const ref = coordsToCellRef(r, c);
      snapshotEntries.push({
        r,
        c,
        raw: sheet.cells[ref],
        style: sheet.styles[ref] ? { ...sheet.styles[ref] } : undefined,
      });
    }
  }

  if (mode === 'move') {
    for (const item of snapshotEntries) {
      const oldRef = coordsToCellRef(item.r, item.c);
      delete nextCells[oldRef];
      delete nextStyles[oldRef];
    }

    // Realign formulas outside the moved range that point inside the moved range
    for (const [cellKey, cellRaw] of Object.entries(nextCells)) {
      if (cellRaw && cellRaw.startsWith('=')) {
        nextCells[cellKey] = relocateFormulaReferencesForMove(cellRaw, fromRange, dCol, dRow);
      }
    }
  }

  for (const item of snapshotEntries) {
    const destRef = coordsToCellRef(item.r + dRow, item.c + dCol);
    if (item.raw !== undefined && item.raw !== '') {
      nextCells[destRef] =
        mode === 'move'
          ? relocateFormulaReferencesForMove(item.raw, fromRange, dCol, dRow)
          : shiftFormulaReferences(item.raw, dCol, dRow);
    } else if (mode === 'move') {
      delete nextCells[destRef];
    }
    if (item.style) {
      nextStyles[destRef] = { ...item.style };
    } else if (mode === 'move') {
      delete nextStyles[destRef];
    }
  }

  // Keep merged ranges aligned when moving/copying
  let nextMerged = sheet.mergedRanges ? sheet.mergedRanges.map((mr) => ({ ...mr })) : [];
  if (mode === 'move' && nextMerged.length > 0) {
    const destRange: NormalizedRange = {
      startRow: targetStart.r,
      endRow: targetStart.r + rowSpan,
      startCol: targetStart.c,
      endCol: targetStart.c + colSpan,
    };
    nextMerged = nextMerged
      .map((mr) => {
        const insideSource =
          mr.startRow >= fromRange.startRow &&
          mr.endRow <= fromRange.endRow &&
          mr.startCol >= fromRange.startCol &&
          mr.endCol <= fromRange.endCol;
        if (insideSource) {
          return {
            ...mr,
            startRow: mr.startRow + dRow,
            endRow: mr.endRow + dRow,
            startCol: mr.startCol + dCol,
            endCol: mr.endCol + dCol,
          };
        }
        return mr;
      })
      .filter((mr, idx, arr) => {
        // Drop overwritten non-moved merges overlapping destination
        const overlapsDest =
          !(
            mr.endRow < destRange.startRow ||
            mr.startRow > destRange.endRow ||
            mr.endCol < destRange.startCol ||
            mr.startCol > destRange.endCol
          );
        if (!overlapsDest) return true;
        return arr.findIndex((x) => x.id === mr.id) === idx;
      });
  }

  const requiredRows = Math.min(
    MAX_SPREADSHEET_ROWS,
    Math.max(sheet.rows || 101, targetStart.r + rowSpan + 1)
  );
  const requiredCols = Math.min(
    MAX_SPREADSHEET_COLS,
    Math.max(sheet.cols || 10, targetStart.c + colSpan + 1)
  );

  return {
    cells: nextCells,
    styles: nextStyles,
    mergedRanges: nextMerged,
    rows: requiredRows,
    cols: requiredCols,
  };
}

export function deleteRangeCells(
  sheet: SpreadsheetSheet,
  range: NormalizedRange
): Pick<SpreadsheetSheet, 'cells' | 'styles' | 'mergedRanges'> {
  const nextCells = { ...sheet.cells };
  const nextStyles = { ...sheet.styles };
  for (let r = range.startRow; r <= range.endRow; r++) {
    for (let c = range.startCol; c <= range.endCol; c++) {
      const ref = coordsToCellRef(r, c);
      delete nextCells[ref];
      delete nextStyles[ref];
    }
  }
  const nextMerged = (sheet.mergedRanges || []).filter(
    (mr) =>
      mr.endRow < range.startRow ||
      mr.startRow > range.endRow ||
      mr.endCol < range.startCol ||
      mr.startCol > range.endCol
  );
  return { cells: nextCells, styles: nextStyles, mergedRanges: nextMerged };
}

export function clearRangeContents(
  sheet: SpreadsheetSheet,
  range: NormalizedRange
): Pick<SpreadsheetSheet, 'cells'> {
  const nextCells = { ...sheet.cells };
  for (let r = range.startRow; r <= range.endRow; r++) {
    for (let c = range.startCol; c <= range.endCol; c++) {
      delete nextCells[coordsToCellRef(r, c)];
    }
  }
  return { cells: nextCells };
}

export function fillSheetRange(
  sheet: SpreadsheetSheet,
  range: NormalizedRange,
  direction: 'down' | 'right'
): { cells: Record<string, string>; styles: Record<string, SpreadsheetCellStyle>; changed: boolean } {
  const nextCells = { ...sheet.cells };
  const nextStyles = { ...sheet.styles };
  let changed = false;

  if (direction === 'down') {
    let srcRow = range.startRow;
    let destStartRow = range.startRow + 1;
    let destEndRow = range.endRow;

    if (range.startRow === range.endRow) {
      if (range.startRow === 0) return { cells: nextCells, styles: nextStyles, changed: false };
      let hasAbove = false;
      for (let c = range.startCol; c <= range.endCol; c++) {
        if ((sheet.cells[coordsToCellRef(range.startRow - 1, c)] || '') !== '') {
          hasAbove = true;
          break;
        }
      }
      if (!hasAbove) return { cells: nextCells, styles: nextStyles, changed: false };
      srcRow = range.startRow - 1;
      destStartRow = range.startRow;
      destEndRow = range.startRow;
    }

    for (let c = range.startCol; c <= range.endCol; c++) {
      const srcRef = coordsToCellRef(srcRow, c);
      const srcVal = sheet.cells[srcRef];
      const srcStyle = sheet.styles[srcRef];
      for (let r = destStartRow; r <= destEndRow; r++) {
        const dstRef = coordsToCellRef(r, c);
        const dRow = r - srcRow;
        if (srcVal !== undefined && srcVal !== '') {
          nextCells[dstRef] = srcVal.startsWith('=')
            ? shiftFormulaReferences(srcVal, 0, dRow)
            : srcVal;
        } else {
          delete nextCells[dstRef];
        }
        if (srcStyle) {
          nextStyles[dstRef] = { ...srcStyle };
        } else {
          delete nextStyles[dstRef];
        }
        changed = true;
      }
    }
    return { cells: nextCells, styles: nextStyles, changed };
  }

  let srcCol = range.startCol;
  let destStartCol = range.startCol + 1;
  let destEndCol = range.endCol;

  if (range.startCol === range.endCol) {
    if (range.startCol === 0) return { cells: nextCells, styles: nextStyles, changed: false };
    let hasLeft = false;
    for (let r = range.startRow; r <= range.endRow; r++) {
      if ((sheet.cells[coordsToCellRef(r, range.startCol - 1)] || '') !== '') {
        hasLeft = true;
        break;
      }
    }
    if (!hasLeft) return { cells: nextCells, styles: nextStyles, changed: false };
    srcCol = range.startCol - 1;
    destStartCol = range.startCol;
    destEndCol = range.startCol;
  }

  for (let r = range.startRow; r <= range.endRow; r++) {
    const srcRef = coordsToCellRef(r, srcCol);
    const srcVal = sheet.cells[srcRef];
    const srcStyle = sheet.styles[srcRef];
    for (let c = destStartCol; c <= destEndCol; c++) {
      const dstRef = coordsToCellRef(r, c);
      const dCol = c - srcCol;
      if (srcVal !== undefined && srcVal !== '') {
        nextCells[dstRef] = srcVal.startsWith('=')
          ? shiftFormulaReferences(srcVal, dCol, 0)
          : srcVal;
      } else {
        delete nextCells[dstRef];
      }
      if (srcStyle) {
        nextStyles[dstRef] = { ...srcStyle };
      } else {
        delete nextStyles[dstRef];
      }
      changed = true;
    }
  }
  return { cells: nextCells, styles: nextStyles, changed };
}

export function findAutoFillDownEndRow(
  sheet: SpreadsheetSheet,
  range: NormalizedRange,
  maxRows = MAX_SPREADSHEET_ROWS
): number {
  const limit = Math.min(maxRows, Math.max(sheet.rows || 101, maxRows));
  const scanAdjacentCol = (colIdx: number): number => {
    if (colIdx < 0) return range.endRow;
    let lastRow = range.endRow;
    for (let r = range.endRow + 1; r < limit; r++) {
      const val = sheet.cells[coordsToCellRef(r, colIdx)];
      if (val !== undefined && val.trim() !== '') {
        lastRow = r;
      } else {
        break;
      }
    }
    return lastRow;
  };

  const leftEnd = scanAdjacentCol(range.startCol - 1);
  if (leftEnd > range.endRow) return leftEnd;
  const rightEnd = scanAdjacentCol(range.endCol + 1);
  if (rightEnd > range.endRow) return rightEnd;
  return range.endRow;
}

export function autoFillRangeDown(
  sheet: SpreadsheetSheet,
  range: NormalizedRange,
  targetEndRow: number
): Pick<SpreadsheetSheet, 'cells' | 'styles' | 'rows'> {
  const nextCells = { ...sheet.cells };
  const nextStyles = { ...sheet.styles };
  if (targetEndRow <= range.endRow) {
    return { cells: nextCells, styles: nextStyles, rows: sheet.rows };
  }

  const srcHeight = Math.max(1, range.endRow - range.startRow + 1);
  for (let c = range.startCol; c <= range.endCol; c++) {
    // Check if source column is a pure numeric progression of >= 2 cells
    let numericStep: number | null = null;
    let lastNumericVal = 0;
    if (srcHeight >= 2) {
      const nums: number[] = [];
      let allNumeric = true;
      for (let sr = range.startRow; sr <= range.endRow; sr++) {
        const raw = (sheet.cells[coordsToCellRef(sr, c)] || '').trim();
        if (!raw || raw.startsWith('=')) {
          allNumeric = false;
          break;
        }
        const n = Number(raw);
        if (!Number.isFinite(n)) {
          allNumeric = false;
          break;
        }
        nums.push(n);
      }
      if (allNumeric && nums.length >= 2) {
        const step = nums[1] - nums[0];
        const isLinear = nums.every((v, idx) => idx === 0 || Math.abs(v - nums[idx - 1] - step) < 1e-9);
        if (isLinear) {
          numericStep = step;
          lastNumericVal = nums[nums.length - 1];
        }
      }
    }

    for (let r = range.endRow + 1; r <= targetEndRow; r++) {
      const srcRow = range.startRow + ((r - range.startRow) % srcHeight);
      const srcRef = coordsToCellRef(srcRow, c);
      const dstRef = coordsToCellRef(r, c);
      const srcVal = sheet.cells[srcRef];
      const srcStyle = sheet.styles[srcRef];

      if (numericStep !== null) {
        const offsetFromEnd = r - range.endRow;
        const nextNum = Number((lastNumericVal + numericStep * offsetFromEnd).toFixed(6));
        nextCells[dstRef] = String(nextNum);
      } else if (srcVal !== undefined && srcVal !== '') {
        nextCells[dstRef] = srcVal.startsWith('=')
          ? shiftFormulaReferences(srcVal, 0, r - srcRow)
          : srcVal;
      } else {
        delete nextCells[dstRef];
      }

      if (srcStyle) {
        nextStyles[dstRef] = { ...srcStyle };
      } else {
        delete nextStyles[dstRef];
      }
    }
  }

  return {
    cells: nextCells,
    styles: nextStyles,
    rows: Math.min(MAX_SPREADSHEET_ROWS, Math.max(sheet.rows || 101, targetEndRow + 1)),
  };
}

export function findCtrlArrowTarget(
  cells: Record<string, string>,
  startRow: number,
  startCol: number,
  dRow: number,
  dCol: number,
  maxRows: number,
  maxCols: number
): { r: number; c: number } {
  const isPopulated = (r: number, c: number) => {
    const v = cells[coordsToCellRef(r, c)];
    return typeof v === 'string' && v.trim() !== '';
  };
  const inBounds = (r: number, c: number) => r >= 0 && r < maxRows && c >= 0 && c < maxCols;

  let r = Math.max(0, Math.min(maxRows - 1, startRow));
  let c = Math.max(0, Math.min(maxCols - 1, startCol));
  const nr = r + dRow;
  const nc = c + dCol;
  if (!inBounds(nr, nc)) return { r, c };

  if (isPopulated(r, c) && isPopulated(nr, nc)) {
    while (inBounds(r + dRow, c + dCol) && isPopulated(r + dRow, c + dCol)) {
      r += dRow;
      c += dCol;
    }
    return { r, c };
  }

  r = nr;
  c = nc;
  while (!isPopulated(r, c) && inBounds(r + dRow, c + dCol)) {
    r += dRow;
    c += dCol;
  }
  return { r, c };
}

export function sortSheetByColumn(
  sheet: SpreadsheetSheet,
  colIdx: number,
  direction: 'asc' | 'desc',
  headerRowCount = 1,
  sheets?: SpreadsheetSheet[]
): Record<string, string> {
  const rowIndices = new Set<number>();
  for (const key of Object.keys(sheet.cells)) {
    const coords = cellRefToCoords(key);
    if (coords && coords.r >= headerRowCount && (sheet.cells[key] || '').trim() !== '') {
      rowIndices.add(coords.r);
    }
  }

  const sortedRowNumbers = Array.from(rowIndices).sort((a, b) => a - b);
  if (sortedRowNumbers.length <= 1) return sheet.cells;

  const rowsData = sortedRowNumbers.map((r) => {
    const rowMap: Record<number, string> = {};
    for (let c = 0; c < sheet.cols; c++) {
      const v = sheet.cells[coordsToCellRef(r, c)];
      if (v !== undefined) rowMap[c] = v;
    }
    const sortKeyRef = coordsToCellRef(r, colIdx);
    const evaluated = evaluateSheetCell(sheet.cells[sortKeyRef], sheet.cells, undefined, undefined, {
      maxRows: sheet.rows,
      maxCols: sheet.cols,
      currentCell: sortKeyRef,
      sheets,
      currentSheetId: sheet.id,
      currentSheetName: sheet.name,
    });
    return { rowMap, evaluated };
  });

  rowsData.sort((a, b) => {
    const na = Number(a.evaluated);
    const nb = Number(b.evaluated);
    const cmp =
      a.evaluated.trim() !== '' &&
      b.evaluated.trim() !== '' &&
      Number.isFinite(na) &&
      Number.isFinite(nb)
        ? na - nb
        : a.evaluated.localeCompare(b.evaluated, undefined, { numeric: true, sensitivity: 'base' });
    return direction === 'asc' ? cmp : -cmp;
  });

  const nextCells = { ...sheet.cells };
  for (const r of sortedRowNumbers) {
    for (let c = 0; c < sheet.cols; c++) {
      delete nextCells[coordsToCellRef(r, c)];
    }
  }
  rowsData.forEach((entry, idx) => {
    const targetRow = sortedRowNumbers[idx];
    Object.entries(entry.rowMap).forEach(([cStr, val]) => {
      nextCells[coordsToCellRef(targetRow, Number(cStr))] = val;
    });
  });

  return nextCells;
}

export function getMergedLookup(mergedRanges: SpreadsheetMergedRange[] = []): {
  anchors: Map<string, { colSpan: number; rowSpan: number; range: SpreadsheetMergedRange }>;
  covered: Set<string>;
} {
  const anchors = new Map<string, { colSpan: number; rowSpan: number; range: SpreadsheetMergedRange }>();
  const covered = new Set<string>();
  for (const mr of mergedRanges) {
    const anchorRef = coordsToCellRef(mr.startRow, mr.startCol);
    anchors.set(anchorRef, {
      colSpan: Math.max(1, mr.endCol - mr.startCol + 1),
      rowSpan: Math.max(1, mr.endRow - mr.startRow + 1),
      range: mr,
    });
    for (let r = mr.startRow; r <= mr.endRow; r++) {
      for (let c = mr.startCol; c <= mr.endCol; c++) {
        const ref = coordsToCellRef(r, c);
        if (ref !== anchorRef) covered.add(ref);
      }
    }
  }
  return { anchors, covered };
}

export interface AccountingBlockTemplate {
  kind: QuickBlockKind;
  label: Record<LangCode, string>;
  buildRows: (lang: LangCode, startRow: number, startCol: number) => {
    cells: Record<string, string>;
    styles: Record<string, SpreadsheetCellStyle>;
    rowCount: number;
    colCount: number;
  };
}

export const ACCOUNTING_QUICK_BLOCKS: AccountingBlockTemplate[] = [
  {
    kind: 'cashflow',
    label: { es: 'Flujo de caja', en: 'Cash Flow', zh: '现金流表' },
    buildRows: (lang, sr, sc) => {
      const ref = (rOff: number, cOff: number) => coordsToCellRef(sr + rOff, sc + cOff);
      const rows: string[][] =
        lang === 'zh'
          ? [
              ['月份', '流入', '流出', '净现金流', '状态'],
              ['一月', '18500', '11200', `=${ref(1, 1)}-${ref(1, 2)}`, `=IF(${ref(1, 3)}>0,"正盈余","预警")`],
              ['二月', '21400', '12800', `=${ref(2, 1)}-${ref(2, 2)}`, `=IF(${ref(2, 3)}>0,"正盈余","预警")`],
              ['三月', '24900', '13100', `=${ref(3, 1)}-${ref(3, 2)}`, `=IF(${ref(3, 3)}>0,"正盈余","预警")`],
              ['合计', `=SUM(${ref(1, 1)}:${ref(3, 1)})`, `=SUM(${ref(1, 2)}:${ref(3, 2)})`, `=SUM(${ref(1, 3)}:${ref(3, 3)})`, `=MARGIN(${ref(4, 1)},${ref(4, 2)})`],
            ]
          : lang === 'en'
          ? [
              ['Period', 'Inflow', 'Outflow', 'Net Flow', 'Status / Margin %'],
              ['January', '18500', '11200', `=${ref(1, 1)}-${ref(1, 2)}`, `=IF(${ref(1, 3)}>0,"POSITIVE","DEFICIT")`],
              ['February', '21400', '12800', `=${ref(2, 1)}-${ref(2, 2)}`, `=IF(${ref(2, 3)}>0,"POSITIVE","DEFICIT")`],
              ['March', '24900', '13100', `=${ref(3, 1)}-${ref(3, 2)}`, `=IF(${ref(3, 3)}>0,"POSITIVE","DEFICIT")`],
              ['Total', `=SUM(${ref(1, 1)}:${ref(3, 1)})`, `=SUM(${ref(1, 2)}:${ref(3, 2)})`, `=SUM(${ref(1, 3)}:${ref(3, 3)})`, `=MARGIN(${ref(4, 1)},${ref(4, 2)})`],
            ]
          : [
              ['Periodo', 'Ingresos', 'Egresos', 'Flujo Neto', 'Estado / Margen %'],
              ['Enero', '18500', '11200', `=${ref(1, 1)}-${ref(1, 2)}`, `=IF(${ref(1, 3)}>0,"POSITIVO","DÉFICIT")`],
              ['Febrero', '21400', '12800', `=${ref(2, 1)}-${ref(2, 2)}`, `=IF(${ref(2, 3)}>0,"POSITIVO","DÉFICIT")`],
              ['Marzo', '24900', '13100', `=${ref(3, 1)}-${ref(3, 2)}`, `=IF(${ref(3, 3)}>0,"POSITIVO","DÉFICIT")`],
              ['Total', `=SUM(${ref(1, 1)}:${ref(3, 1)})`, `=SUM(${ref(1, 2)}:${ref(3, 2)})`, `=SUM(${ref(1, 3)}:${ref(3, 3)})`, `=MARGIN(${ref(4, 1)},${ref(4, 2)})`],
            ];
      const cells: Record<string, string> = {};
      const styles: Record<string, SpreadsheetCellStyle> = {};
      rows.forEach((rVals, rOff) => {
        rVals.forEach((val, cOff) => {
          const k = ref(rOff, cOff);
          cells[k] = val;
          if (rOff === 0) {
            styles[k] = { bold: true, bg: '#0284c7', color: '#ffffff', align: cOff > 0 ? 'right' : 'left', border: 'all' };
          } else if (rOff === rows.length - 1) {
            styles[k] = {
              bold: true,
              border: 'all',
              align: cOff > 0 ? 'right' : 'left',
              numberFormat: cOff >= 1 && cOff <= 3 ? 'currency_usd' : cOff === 4 ? 'percent' : 'general',
            };
          } else {
            styles[k] = {
              border: 'thin',
              align: cOff >= 1 && cOff <= 3 ? 'right' : 'center',
              numberFormat: cOff >= 1 && cOff <= 3 ? 'currency_usd' : 'general',
            };
          }
        });
      });
      return { cells, styles, rowCount: rows.length, colCount: 5 };
    },
  },
  {
    kind: 'budget',
    label: { es: 'Presupuesto mensual', en: 'Monthly Budget', zh: '月度预算' },
    buildRows: (lang, sr, sc) => {
      const ref = (rOff: number, cOff: number) => coordsToCellRef(sr + rOff, sc + cOff);
      const rows: string[][] =
        lang === 'zh'
          ? [
              ['预算项目', '预算额', '实际支出', '结余差额', '执行率 %'],
              ['云基础设施', '2400', '2180', `=${ref(1, 1)}-${ref(1, 2)}`, `=ROUND(${ref(1, 2)}/${ref(1, 1)}*100,1)`],
              ['市场营销', '4000', '3650', `=${ref(2, 1)}-${ref(2, 2)}`, `=ROUND(${ref(2, 2)}/${ref(2, 1)}*100,1)`],
              ['研发人力', '9500', '9400', `=${ref(3, 1)}-${ref(3, 2)}`, `=ROUND(${ref(3, 2)}/${ref(3, 1)}*100,1)`],
              ['总预算', `=SUM(${ref(1, 1)}:${ref(3, 1)})`, `=SUM(${ref(1, 2)}:${ref(3, 2)})`, `=SUM(${ref(1, 3)}:${ref(3, 3)})`, `=ROUND(${ref(4, 2)}/${ref(4, 1)}*100,1)`],
            ]
          : lang === 'en'
          ? [
              ['Category', 'Planned', 'Actual', 'Variance', 'Used %'],
              ['Cloud Infra', '2400', '2180', `=${ref(1, 1)}-${ref(1, 2)}`, `=ROUND(${ref(1, 2)}/${ref(1, 1)}*100,1)`],
              ['Growth & Ads', '4000', '3650', `=${ref(2, 1)}-${ref(2, 2)}`, `=ROUND(${ref(2, 2)}/${ref(2, 1)}*100,1)`],
              ['Product & Ops', '9500', '9400', `=${ref(3, 1)}-${ref(3, 2)}`, `=ROUND(${ref(3, 2)}/${ref(3, 1)}*100,1)`],
              ['Total', `=SUM(${ref(1, 1)}:${ref(3, 1)})`, `=SUM(${ref(1, 2)}:${ref(3, 2)})`, `=SUM(${ref(1, 3)}:${ref(3, 3)})`, `=ROUND(${ref(4, 2)}/${ref(4, 1)}*100,1)`],
            ]
          : [
              ['Partida', 'Presupuesto', 'Real', 'Diferencia', '% Uso'],
              ['Infra Cloud', '2400', '2180', `=${ref(1, 1)}-${ref(1, 2)}`, `=ROUND(${ref(1, 2)}/${ref(1, 1)}*100,1)`],
              ['Marketing', '4000', '3650', `=${ref(2, 1)}-${ref(2, 2)}`, `=ROUND(${ref(2, 2)}/${ref(2, 1)}*100,1)`],
              ['Operaciones', '9500', '9400', `=${ref(3, 1)}-${ref(3, 2)}`, `=ROUND(${ref(3, 2)}/${ref(3, 1)}*100,1)`],
              ['Total Mes', `=SUM(${ref(1, 1)}:${ref(3, 1)})`, `=SUM(${ref(1, 2)}:${ref(3, 2)})`, `=SUM(${ref(1, 3)}:${ref(3, 3)})`, `=ROUND(${ref(4, 2)}/${ref(4, 1)}*100,1)`],
            ];
      const cells: Record<string, string> = {};
      const styles: Record<string, SpreadsheetCellStyle> = {};
      rows.forEach((rVals, rOff) => {
        rVals.forEach((val, cOff) => {
          const k = ref(rOff, cOff);
          cells[k] = val;
          styles[k] =
            rOff === 0
              ? { bold: true, bg: '#4f46e5', color: '#ffffff', align: cOff > 0 ? 'right' : 'left', border: 'all' }
              : {
                  bold: rOff === rows.length - 1,
                  border: rOff === rows.length - 1 ? 'all' : 'thin',
                  align: cOff > 0 ? 'right' : 'left',
                  numberFormat: cOff >= 1 && cOff <= 3 ? 'currency_eur' : cOff === 4 ? 'percent' : 'general',
                };
        });
      });
      return { cells, styles, rowCount: rows.length, colCount: 5 };
    },
  },
  {
    kind: 'invoice',
    label: { es: 'Factura con IVA', en: 'Tax Invoice', zh: '含税发票明细' },
    buildRows: (lang, sr, sc) => {
      const ref = (rOff: number, cOff: number) => coordsToCellRef(sr + rOff, sc + cOff);
      const rows: string[][] =
        lang === 'zh'
          ? [
              ['项目描述', '数量', '单价', '小计', '税额 (21%)', '含税总额'],
              ['年度企业授权', '5', '390', `=${ref(1, 1)}*${ref(1, 2)}`, `=ROUND(TAX(${ref(1, 3)},21),2)`, `=${ref(1, 3)}+${ref(1, 4)}`],
              ['架构实施服务', '12', '120', `=${ref(2, 1)}*${ref(2, 2)}`, `=ROUND(TAX(${ref(2, 3)},21),2)`, `=${ref(2, 3)}+${ref(2, 4)}`],
              ['应付总计', '', '', `=SUM(${ref(1, 3)}:${ref(2, 3)})`, `=SUM(${ref(1, 4)}:${ref(2, 4)})`, `=SUM(${ref(1, 5)}:${ref(2, 5)})`],
            ]
          : lang === 'en'
          ? [
              ['Description', 'Qty', 'Unit Price', 'Subtotal', 'Tax (21%)', 'Total'],
              ['Enterprise Suite', '5', '390', `=${ref(1, 1)}*${ref(1, 2)}`, `=ROUND(TAX(${ref(1, 3)},21),2)`, `=${ref(1, 3)}+${ref(1, 4)}`],
              ['Advisory Hours', '12', '120', `=${ref(2, 1)}*${ref(2, 2)}`, `=ROUND(TAX(${ref(2, 3)},21),2)`, `=${ref(2, 3)}+${ref(2, 4)}`],
              ['Invoice Total', '', '', `=SUM(${ref(1, 3)}:${ref(2, 3)})`, `=SUM(${ref(1, 4)}:${ref(2, 4)})`, `=SUM(${ref(1, 5)}:${ref(2, 5)})`],
            ]
          : [
              ['Concepto', 'Cant.', 'Precio Unit.', 'Base Imponible', 'IVA (21%)', 'Total'],
              ['Licencia Pro Team', '5', '390', `=${ref(1, 1)}*${ref(1, 2)}`, `=ROUND(IVA(${ref(1, 3)},21),2)`, `=${ref(1, 3)}+${ref(1, 4)}`],
              ['Consultoría Setup', '12', '120', `=${ref(2, 1)}*${ref(2, 2)}`, `=ROUND(IVA(${ref(2, 3)},21),2)`, `=${ref(2, 3)}+${ref(2, 4)}`],
              ['TOTAL FACTURA', '', '', `=SUM(${ref(1, 3)}:${ref(2, 3)})`, `=SUM(${ref(1, 4)}:${ref(2, 4)})`, `=SUM(${ref(1, 5)}:${ref(2, 5)})`],
            ];
      const cells: Record<string, string> = {};
      const styles: Record<string, SpreadsheetCellStyle> = {};
      rows.forEach((rVals, rOff) => {
        rVals.forEach((val, cOff) => {
          const k = ref(rOff, cOff);
          cells[k] = val;
          styles[k] =
            rOff === 0
              ? { bold: true, bg: '#059669', color: '#ffffff', align: cOff > 0 ? 'right' : 'left', border: 'all' }
              : {
                  bold: rOff === rows.length - 1,
                  border: rOff === rows.length - 1 ? 'all' : 'thin',
                  align: cOff > 0 ? 'right' : 'left',
                  numberFormat: cOff >= 2 ? 'currency_eur' : cOff === 1 ? 'thousands' : 'general',
                };
        });
      });
      return { cells, styles, rowCount: rows.length, colCount: 6 };
    },
  },
  {
    kind: 'inventory',
    label: { es: 'Inventario', en: 'Inventory', zh: '库存台账' },
    buildRows: (lang, sr, sc) => {
      const ref = (rOff: number, cOff: number) => coordsToCellRef(sr + rOff, sc + cOff);
      const rows: string[][] =
        lang === 'zh'
          ? [
              ['SKU / 商品', '期初', '入库', '出库', '当前库存', '补货状态'],
              ['VICO-HUB-01', '45', '20', '18', `=${ref(1, 1)}+${ref(1, 2)}-${ref(1, 3)}`, `=IF(${ref(1, 4)}<15,"需补货","正常")`],
              ['VICO-PAD-02', '18', '5', '14', `=${ref(2, 1)}+${ref(2, 2)}-${ref(2, 3)}`, `=IF(${ref(2, 4)}<15,"需补货","正常")`],
              ['VICO-DOCK-03', '60', '30', '22', `=${ref(3, 1)}+${ref(3, 2)}-${ref(3, 3)}`, `=IF(${ref(3, 4)}<15,"需补货","正常")`],
            ]
          : lang === 'en'
          ? [
              ['SKU / Item', 'Opening', 'In', 'Out', 'On Hand', 'Alert'],
              ['VICO-HUB-01', '45', '20', '18', `=${ref(1, 1)}+${ref(1, 2)}-${ref(1, 3)}`, `=IF(${ref(1, 4)}<15,"REORDER","OK")`],
              ['VICO-PAD-02', '18', '5', '14', `=${ref(2, 1)}+${ref(2, 2)}-${ref(2, 3)}`, `=IF(${ref(2, 4)}<15,"REORDER","OK")`],
              ['VICO-DOCK-03', '60', '30', '22', `=${ref(3, 1)}+${ref(3, 2)}-${ref(3, 3)}`, `=IF(${ref(3, 4)}<15,"REORDER","OK")`],
            ]
          : [
              ['SKU / Producto', 'Inicial', 'Entradas', 'Salidas', 'Stock Actual', 'Alerta'],
              ['VICO-HUB-01', '45', '20', '18', `=${ref(1, 1)}+${ref(1, 2)}-${ref(1, 3)}`, `=IF(${ref(1, 4)}<15,"REPONER","OK")`],
              ['VICO-PAD-02', '18', '5', '14', `=${ref(2, 1)}+${ref(2, 2)}-${ref(2, 3)}`, `=IF(${ref(2, 4)}<15,"REPONER","OK")`],
              ['VICO-DOCK-03', '60', '30', '22', `=${ref(3, 1)}+${ref(3, 2)}-${ref(3, 3)}`, `=IF(${ref(3, 4)}<15,"REPONER","OK")`],
            ];
      const cells: Record<string, string> = {};
      const styles: Record<string, SpreadsheetCellStyle> = {};
      rows.forEach((rVals, rOff) => {
        rVals.forEach((val, cOff) => {
          const k = ref(rOff, cOff);
          cells[k] = val;
          styles[k] =
            rOff === 0
              ? { bold: true, bg: '#d97706', color: '#ffffff', align: cOff > 0 ? 'right' : 'left', border: 'all' }
              : {
                  bold: cOff === 4 || cOff === 5,
                  border: 'thin',
                  align: cOff >= 1 && cOff <= 4 ? 'right' : cOff === 5 ? 'center' : 'left',
                  numberFormat: cOff >= 1 && cOff <= 4 ? 'thousands' : 'general',
                };
        });
      });
      return { cells, styles, rowCount: rows.length, colCount: 6 };
    },
  },
  {
    kind: 'amortization',
    label: { es: 'Amortización', en: 'Amortization', zh: '摊销计划' },
    buildRows: (lang, sr, sc) => {
      const ref = (rOff: number, cOff: number) => coordsToCellRef(sr + rOff, sc + cOff);
      const rows: string[][] =
        lang === 'zh'
          ? [
              ['期数', '期初本金', '每期还款', '利息', '本金偿还', '期末余额'],
              ['第1期', '12000', '2100', `=ROUND(${ref(1, 1)}*0.006,2)`, `=${ref(1, 2)}-${ref(1, 3)}`, `=${ref(1, 1)}-${ref(1, 4)}`],
              ['第2期', `=${ref(1, 5)}`, '2100', `=ROUND(${ref(2, 1)}*0.006,2)`, `=${ref(2, 2)}-${ref(2, 3)}`, `=${ref(2, 1)}-${ref(2, 4)}`],
              ['第3期', `=${ref(2, 5)}`, '2100', `=ROUND(${ref(3, 1)}*0.006,2)`, `=${ref(3, 2)}-${ref(3, 3)}`, `=${ref(3, 1)}-${ref(3, 4)}`],
            ]
          : lang === 'en'
          ? [
              ['Period', 'Start Balance', 'Payment', 'Interest', 'Principal', 'End Balance'],
              ['Month 1', '12000', '2100', `=ROUND(${ref(1, 1)}*0.006,2)`, `=${ref(1, 2)}-${ref(1, 3)}`, `=${ref(1, 1)}-${ref(1, 4)}`],
              ['Month 2', `=${ref(1, 5)}`, '2100', `=ROUND(${ref(2, 1)}*0.006,2)`, `=${ref(2, 2)}-${ref(2, 3)}`, `=${ref(2, 1)}-${ref(2, 4)}`],
              ['Month 3', `=${ref(2, 5)}`, '2100', `=ROUND(${ref(3, 1)}*0.006,2)`, `=${ref(3, 2)}-${ref(3, 3)}`, `=${ref(3, 1)}-${ref(3, 4)}`],
            ]
          : [
              ['Periodo', 'Saldo Inicial', 'Cuota', 'Interés', 'Amort. Capital', 'Saldo Final'],
              ['Mes 1', '12000', '2100', `=ROUND(${ref(1, 1)}*0.006,2)`, `=${ref(1, 2)}-${ref(1, 3)}`, `=${ref(1, 1)}-${ref(1, 4)}`],
              ['Mes 2', `=${ref(1, 5)}`, '2100', `=ROUND(${ref(2, 1)}*0.006,2)`, `=${ref(2, 2)}-${ref(2, 3)}`, `=${ref(2, 1)}-${ref(2, 4)}`],
              ['Mes 3', `=${ref(2, 5)}`, '2100', `=ROUND(${ref(3, 1)}*0.006,2)`, `=${ref(3, 2)}-${ref(3, 3)}`, `=${ref(3, 1)}-${ref(3, 4)}`],
            ];
      const cells: Record<string, string> = {};
      const styles: Record<string, SpreadsheetCellStyle> = {};
      rows.forEach((rVals, rOff) => {
        rVals.forEach((val, cOff) => {
          const k = ref(rOff, cOff);
          cells[k] = val;
          styles[k] =
            rOff === 0
              ? { bold: true, bg: '#7c3aed', color: '#ffffff', align: cOff > 0 ? 'right' : 'left', border: 'all' }
              : {
                  border: 'thin',
                  align: cOff > 0 ? 'right' : 'left',
                  numberFormat: cOff >= 1 ? 'currency_usd' : 'general',
                };
        });
      });
      return { cells, styles, rowCount: rows.length, colCount: 6 };
    },
  },
  {
    kind: 'kpi',
    label: { es: 'Tabla de KPIs', en: 'KPI Scorecard', zh: 'KPI 指标表' },
    buildRows: (lang, sr, sc) => {
      const ref = (rOff: number, cOff: number) => coordsToCellRef(sr + rOff, sc + cOff);
      const rows: string[][] =
        lang === 'zh'
          ? [
              ['关键指标 (KPI)', '目标值', '实际值', '达成率 %', '评估'],
              ['月度活跃用户', '1500', '1680', `=ROUND(${ref(1, 2)}/${ref(1, 1)}*100,1)`, `=IF(${ref(1, 3)}>=100,"超额达成","追赶中")`],
              ['客户留存率 %', '92', '94.5', `=ROUND(${ref(2, 2)}/${ref(2, 1)}*100,1)`, `=IF(${ref(2, 3)}>=100,"超额达成","追赶中")`],
              ['平均毛利率 %', '65', '68', `=ROUND(${ref(3, 2)}/${ref(3, 1)}*100,1)`, `=IF(${ref(3, 3)}>=100,"超额达成","追赶中")`],
            ]
          : lang === 'en'
          ? [
              ['KPI Metric', 'Target', 'Actual', 'Attainment %', 'Rating'],
              ['Monthly Active Users', '1500', '1680', `=ROUND(${ref(1, 2)}/${ref(1, 1)}*100,1)`, `=IF(${ref(1, 3)}>=100,"ON TRACK","BELOW")`],
              ['Retention Rate', '92', '94.5', `=ROUND(${ref(2, 2)}/${ref(2, 1)}*100,1)`, `=IF(${ref(2, 3)}>=100,"ON TRACK","BELOW")`],
              ['Gross Margin', '65', '68', `=ROUND(${ref(3, 2)}/${ref(3, 1)}*100,1)`, `=IF(${ref(3, 3)}>=100,"ON TRACK","BELOW")`],
            ]
          : [
              ['Indicador KPI', 'Meta', 'Actual', '% Logro', 'Estado'],
              ['Usuarios Activos', '1500', '1680', `=ROUND(${ref(1, 2)}/${ref(1, 1)}*100,1)`, `=IF(${ref(1, 3)}>=100,"CUMPLIDO","MEJORAR")`],
              ['Retención Clientes', '92', '94.5', `=ROUND(${ref(2, 2)}/${ref(2, 1)}*100,1)`, `=IF(${ref(2, 3)}>=100,"CUMPLIDO","MEJORAR")`],
              ['Margen Bruto', '65', '68', `=ROUND(${ref(3, 2)}/${ref(3, 1)}*100,1)`, `=IF(${ref(3, 3)}>=100,"CUMPLIDO","MEJORAR")`],
            ];
      const cells: Record<string, string> = {};
      const styles: Record<string, SpreadsheetCellStyle> = {};
      rows.forEach((rVals, rOff) => {
        rVals.forEach((val, cOff) => {
          const k = ref(rOff, cOff);
          cells[k] = val;
          styles[k] =
            rOff === 0
              ? { bold: true, bg: '#0891b2', color: '#ffffff', align: cOff > 0 ? 'right' : 'left', border: 'all' }
              : {
                  bold: cOff === 4,
                  border: 'thin',
                  align: cOff >= 1 && cOff <= 3 ? 'right' : cOff === 4 ? 'center' : 'left',
                  numberFormat: cOff === 3 ? 'percent' : cOff >= 1 && cOff <= 2 ? 'thousands' : 'general',
                };
        });
      });
      return { cells, styles, rowCount: rows.length, colCount: 5 };
    },
  },
];

export function findFirstEmptyRow(cells: Record<string, string>, minStartRow = 0): number {
  let maxRow = minStartRow - 1;
  for (const key of Object.keys(cells)) {
    const val = (cells[key] || '').trim();
    if (!val) continue;
    const coords = cellRefToCoords(key);
    if (coords && coords.r > maxRow) maxRow = coords.r;
  }
  return maxRow + 1;
}

export interface MindMapBoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

/**
 * Computes exact bounding box around all MindMap nodes so Fit-to-View & PNG/PDF export
 * never crop nodes on any side (top, bottom, left, right).
 */
export function computeMindMapBoundingBox(
  nodes: MindMapNode[],
  padding = 48
): MindMapBoundingBox {
  if (!nodes || nodes.length === 0) {
    return {
      minX: 0,
      minY: 0,
      maxX: 960,
      maxY: 560,
      width: 960,
      height: 560,
      cx: 480,
      cy: 280,
    };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    const hw = Math.max(40, (n.width || 140) / 2);
    const hh = Math.max(20, (n.height || 48) / 2);
    const margin = Math.abs(n.rotation || 0) > 1 ? Math.max(hw, hh) * 0.25 : 0;
    minX = Math.min(minX, n.x - hw - margin);
    maxX = Math.max(maxX, n.x + hw + margin);
    minY = Math.min(minY, n.y - hh - margin);
    maxY = Math.max(maxY, n.y + hh + margin);
  }

  const pMinX = Math.floor(minX - padding);
  const pMinY = Math.floor(minY - padding);
  const pMaxX = Math.ceil(maxX + padding);
  const pMaxY = Math.ceil(maxY + padding);
  const width = Math.max(260, pMaxX - pMinX);
  const height = Math.max(180, pMaxY - pMinY);
  return {
    minX: pMinX,
    minY: pMinY,
    maxX: pMaxX,
    maxY: pMaxY,
    width,
    height,
    cx: pMinX + width / 2,
    cy: pMinY + height / 2,
  };
}
