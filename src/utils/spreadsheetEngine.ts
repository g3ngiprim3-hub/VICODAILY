import type {
  LangCode,
  MindMapNode,
  QuickBlockKind,
  SpreadsheetCellStyle,
  SpreadsheetMergedRange,
  SpreadsheetNumberFormat,
  SpreadsheetSheet,
} from '../types';

export function colIndexToName(idx: number): string {
  let n = idx;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function cellRefToCoords(ref: string): { r: number; c: number } | null {
  const m = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
  if (!m) return null;
  const colStr = m[1].toUpperCase();
  let c = 0;
  for (let i = 0; i < colStr.length; i++) {
    c = c * 26 + (colStr.charCodeAt(i) - 64);
  }
  const r = Number(m[2]) - 1;
  if (r < 0 || c - 1 < 0) return null;
  return { r, c: c - 1 };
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

function splitTopLevelArgs(argsStr: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inQuote = false;
  let current = '';
  for (let i = 0; i < argsStr.length; i++) {
    const ch = argsStr[i];
    if (ch === '"' && argsStr[i - 1] !== '\\') {
      inQuote = !inQuote;
      current += ch;
      continue;
    }
    if (!inQuote) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        args.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim() !== '') args.push(current.trim());
  return args;
}

function findMatchingParen(str: string, openIdx: number): number {
  let depth = 0;
  let inQuote = false;
  for (let i = openIdx; i < str.length; i++) {
    const ch = str[i];
    if (ch === '"' && str[i - 1] !== '\\') inQuote = !inQuote;
    if (inQuote) continue;
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function stripQuotes(val: string): string {
  const t = val.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return t;
}

function evaluateScalarArg(
  expr: string,
  cells: Record<string, string>,
  visited: Set<string>
): string {
  const trimmed = expr.trim();
  if (!trimmed) return '';
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return stripQuotes(trimmed);
  }
  return evaluateSheetCell(`=${trimmed}`, cells, new Set(visited));
}

function evaluateCondition(
  condRaw: string,
  cells: Record<string, string>,
  visited: Set<string>
): boolean {
  const m = /^(.+?)(>=|<=|<>|!=|=|>|<)(.+)$/.exec(condRaw.trim());
  if (!m) {
    const res = evaluateScalarArg(condRaw, cells, visited);
    return Boolean(res && res !== '0' && res.toLowerCase() !== 'false' && res !== '#ERR');
  }
  const leftRaw = evaluateScalarArg(m[1], cells, visited);
  const op = m[2];
  const rightRaw = evaluateScalarArg(m[3], cells, visited);
  const leftNum = Number(leftRaw);
  const rightNum = Number(rightRaw);
  const bothNum =
    leftRaw.trim() !== '' &&
    rightRaw.trim() !== '' &&
    Number.isFinite(leftNum) &&
    Number.isFinite(rightNum);

  if (bothNum) {
    if (op === '>') return leftNum > rightNum;
    if (op === '<') return leftNum < rightNum;
    if (op === '>=') return leftNum >= rightNum;
    if (op === '<=') return leftNum <= rightNum;
    if (op === '=') return leftNum === rightNum;
    if (op === '!=' || op === '<>') return leftNum !== rightNum;
  }

  const lStr = stripQuotes(leftRaw).toLowerCase();
  const rStr = stripQuotes(rightRaw).toLowerCase();
  if (op === '=') return lStr === rStr;
  if (op === '!=' || op === '<>') return lStr !== rStr;
  if (op === '>') return lStr > rStr;
  if (op === '<') return lStr < rStr;
  if (op === '>=') return lStr >= rStr;
  return lStr <= rStr;
}

function formatFormulaNumber(result: number): string {
  if (!Number.isFinite(result)) return '#ERR';
  if (Number.isInteger(result)) return String(result);
  const rounded = Number(result.toFixed(4));
  return Number.isInteger(rounded) ? String(rounded) : String(Number(result.toFixed(2)));
}

/**
 * Evaluates Excel formulas cleanly:
 * Supports =SUM, =AVERAGE/=AVG, =COUNT, =MIN, =MAX, =IF, =ROUND, =MARGIN, =TAX/=IVA, cell refs & math.
 */
export function evaluateSheetCell(
  raw: string | undefined,
  cells: Record<string, string>,
  visited = new Set<string>(),
  aiOverrides?: Record<string, string>
): string {
  if (!raw) return '';
  if (!raw.startsWith('=')) return raw;
  const expr = raw.slice(1).trim();
  if (!expr) return '';

  // Handle =AI("instruction", ref_or_range) formulas cleanly
  if (/^AI\s*\(/i.test(expr)) {
    if (aiOverrides && aiOverrides[raw]) {
      return aiOverrides[raw];
    }
    const open = expr.indexOf('(');
    const close = expr.lastIndexOf(')');
    if (open !== -1 && close > open) {
      const inner = expr.slice(open + 1, close).trim();
      const firstComma = splitTopLevelArgs(inner);
      const instr = stripQuotes(firstComma[0] || '');
      return instr ? `⏳ AI: ${instr.slice(0, 28)}` : '⏳ AI...';
    }
    return '⏳ AI...';
  }

  const expandRange = (startRef: string, endRef: string): number[] => {
    const s = cellRefToCoords(startRef);
    const e = cellRefToCoords(endRef);
    if (!s || !e) return [];
    const rMin = Math.min(s.r, e.r);
    const rMax = Math.max(s.r, e.r);
    const cMin = Math.min(s.c, e.c);
    const cMax = Math.max(s.c, e.c);
    const vals: number[] = [];
    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        const key = `${colIndexToName(c)}${r + 1}`;
        if (visited.has(key)) continue;
        const subVisited = new Set(visited);
        subVisited.add(key);
        const resolved = evaluateSheetCell(cells[key], cells, subVisited);
        const num = Number(resolved);
        if (Number.isFinite(num) && resolved.trim() !== '') vals.push(num);
      }
    }
    return vals;
  };

  try {
    // Handle standalone quoted literal after IF expansion
    if (/^["'][^"']*["']$/.test(expr)) {
      return stripQuotes(expr);
    }

    // Recursively resolve nested function calls from outermost
    let working = expr;
    let guard = 0;
    while (guard++ < 16) {
      const fnMatch = /\b(IF|ROUND|MARGIN|MARGEN|TAX|IVA|ABS|SQRT|POWER|MOD|LEN|UPPER|LOWER|TRIM|CONCATENATE|LEFT|RIGHT|MID|TODAY|NOW|YEAR|MONTH|DAY|AND|OR|NOT|VALUE|TEXT|PROPER|REPLACE|SUBSTITUTE|VLOOKUP|IFERROR|SUMIF|COUNTIF|AVERAGEIF)\s*\(/i.exec(working);
      if (!fnMatch) break;
      const fnName = fnMatch[1].toUpperCase();
      const openIdx = fnMatch.index + fnMatch[0].length - 1;
      const closeIdx = findMatchingParen(working, openIdx);
      if (closeIdx === -1) return '#ERR';
      const inner = working.slice(openIdx + 1, closeIdx);
      const args = splitTopLevelArgs(inner);
      let replacement = '0';

      if (fnName === 'IF') {
        const [condExpr = '0', trueExpr = '""', falseExpr = '""'] = args;
        const passed = evaluateCondition(condExpr, cells, visited);
        const chosen = passed ? trueExpr : falseExpr;
        const evaluated = evaluateScalarArg(chosen, cells, visited);
        if (
          fnMatch.index === 0 &&
          closeIdx === working.length - 1 &&
          Number.isNaN(Number(evaluated))
        ) {
          return evaluated;
        }
        replacement = Number.isFinite(Number(evaluated)) && evaluated.trim() !== ''
          ? evaluated
          : `"${evaluated}"`;
      } else if (fnName === 'ROUND') {
        const val = Number(evaluateScalarArg(args[0] || '0', cells, visited));
        const digits = Number(evaluateScalarArg(args[1] || '0', cells, visited));
        const d = Number.isFinite(digits) ? Math.max(0, Math.min(8, Math.round(digits))) : 0;
        if (!Number.isFinite(val)) return '#ERR';
        const factor = Math.pow(10, d);
        replacement = String(Math.round((val + Number.EPSILON) * factor) / factor);
      } else if (fnName === 'MARGIN' || fnName === 'MARGEN') {
        const revenue = Number(evaluateScalarArg(args[0] || '0', cells, visited));
        const cost = Number(evaluateScalarArg(args[1] || '0', cells, visited));
        if (!Number.isFinite(revenue) || revenue === 0 || !Number.isFinite(cost)) {
          replacement = '0';
        } else {
          replacement = String(((revenue - cost) / revenue) * 100);
        }
      } else if (fnName === 'TAX' || fnName === 'IVA') {
        const base = Number(evaluateScalarArg(args[0] || '0', cells, visited));
        const rawRate = args[1] ? Number(evaluateScalarArg(args[1], cells, visited)) : 21;
        const rate = rawRate > 1 ? rawRate / 100 : rawRate;
        replacement = Number.isFinite(base) && Number.isFinite(rate) ? String(base * rate) : '0';
      } else if (fnName === 'ABS') {
        const n = Number(evaluateScalarArg(args[0] || '0', cells, visited));
        replacement = Number.isFinite(n) ? String(Math.abs(n)) : '#ERR';
      } else if (fnName === 'SQRT') {
        const n = Number(evaluateScalarArg(args[0] || '0', cells, visited));
        replacement = Number.isFinite(n) && n >= 0 ? String(Math.sqrt(n)) : '#ERR';
      } else if (fnName === 'POWER') {
        const base = Number(evaluateScalarArg(args[0] || '0', cells, visited));
        const exp = Number(evaluateScalarArg(args[1] || '1', cells, visited));
        replacement = Number.isFinite(base) && Number.isFinite(exp) ? String(Math.pow(base, exp)) : '#ERR';
      } else if (fnName === 'MOD') {
        const a = Number(evaluateScalarArg(args[0] || '0', cells, visited));
        const b = Number(evaluateScalarArg(args[1] || '1', cells, visited));
        replacement = Number.isFinite(a) && Number.isFinite(b) && b !== 0 ? String(a % b) : '#ERR';
      } else if (fnName === 'LEN') {
        const s = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited));
        replacement = String(s.length);
      } else if (fnName === 'UPPER') {
        const s = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited));
        replacement = `"${s.toUpperCase()}"`;
      } else if (fnName === 'LOWER') {
        const s = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited));
        replacement = `"${s.toLowerCase()}"`;
      } else if (fnName === 'TRIM') {
        const s = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited));
        replacement = `"${s.trim()}"`;
      } else if (fnName === 'CONCATENATE') {
        const joined = args.map((a) => stripQuotes(evaluateScalarArg(a, cells, visited))).join('');
        replacement = `"${joined}"`;
      } else if (fnName === 'LEFT') {
        const s = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited));
        const n = Number(evaluateScalarArg(args[1] || '1', cells, visited));
        replacement = `"${s.slice(0, Math.max(0, n))}"`;
      } else if (fnName === 'RIGHT') {
        const s = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited));
        const n = Number(evaluateScalarArg(args[1] || '1', cells, visited));
        replacement = `"${s.slice(-Math.max(0, n))}"`;
      } else if (fnName === 'MID') {
        const s = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited));
        const start = Number(evaluateScalarArg(args[1] || '1', cells, visited)) - 1;
        const len = Number(evaluateScalarArg(args[2] || '1', cells, visited));
        replacement = `"${s.slice(Math.max(0, start), Math.max(0, start) + Math.max(0, len))}"`;
      } else if (fnName === 'TODAY') {
        replacement = `"${new Date().toISOString().slice(0, 10)}"`;
      } else if (fnName === 'NOW') {
        replacement = `"${new Date().toLocaleString()}"`;
      } else if (fnName === 'YEAR') {
        const dStr = evaluateScalarArg(args[0] || '', cells, visited);
        const yr = new Date(dStr).getFullYear();
        replacement = Number.isNaN(yr) ? '2026' : String(yr);
      } else if (fnName === 'MONTH') {
        const dStr = evaluateScalarArg(args[0] || '', cells, visited);
        const mo = new Date(dStr).getMonth() + 1;
        replacement = Number.isNaN(mo) ? '1' : String(mo);
      } else if (fnName === 'DAY') {
        const dStr = evaluateScalarArg(args[0] || '', cells, visited);
        const day = new Date(dStr).getDate();
        replacement = Number.isNaN(day) ? '1' : String(day);
      } else if (fnName === 'AND') {
        const allOk = args.every((a) => evaluateCondition(a, cells, visited));
        replacement = allOk ? '1' : '0';
      } else if (fnName === 'OR') {
        const anyOk = args.some((a) => evaluateCondition(a, cells, visited));
        replacement = anyOk ? '1' : '0';
      } else if (fnName === 'NOT') {
        const ok = evaluateCondition(args[0] || '0', cells, visited);
        replacement = ok ? '0' : '1';
      } else if (fnName === 'VALUE') {
        const n = Number(evaluateScalarArg(args[0] || '0', cells, visited));
        replacement = Number.isFinite(n) ? String(n) : '0';
      } else if (fnName === 'TEXT') {
        const val = evaluateScalarArg(args[0] || '', cells, visited);
        replacement = `"${val}"`;
      } else if (fnName === 'PROPER') {
        const s = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited));
        const prop = s.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
        replacement = `"${prop}"`;
      } else if (fnName === 'REPLACE') {
        const s = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited));
        const start = Number(evaluateScalarArg(args[1] || '1', cells, visited)) - 1;
        const num = Number(evaluateScalarArg(args[2] || '0', cells, visited));
        const rep = stripQuotes(evaluateScalarArg(args[3] || '', cells, visited));
        const res = s.slice(0, Math.max(0, start)) + rep + s.slice(Math.max(0, start) + Math.max(0, num));
        replacement = `"${res}"`;
      } else if (fnName === 'SUBSTITUTE') {
        const s = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited));
        const oldS = stripQuotes(evaluateScalarArg(args[1] || '', cells, visited));
        const newS = stripQuotes(evaluateScalarArg(args[2] || '', cells, visited));
        const res = oldS ? s.split(oldS).join(newS) : s;
        replacement = `"${res}"`;
      } else if (fnName === 'IFERROR') {
        const val = evaluateScalarArg(args[0] || '', cells, visited);
        const fallback = evaluateScalarArg(args[1] || '', cells, visited);
        const resolvedVal = !val || val === '#ERR' ? fallback : val;
        replacement = Number.isFinite(Number(resolvedVal)) && resolvedVal.trim() !== ''
          ? resolvedVal
          : `"${resolvedVal}"`;
      } else if (fnName === 'VLOOKUP') {
        const lookupVal = stripQuotes(evaluateScalarArg(args[0] || '', cells, visited)).toLowerCase();
        const rangeStr = args[1] || '';
        const colIdx = Number(evaluateScalarArg(args[2] || '2', cells, visited)) - 1;
        const parts = rangeStr.split(':');
        if (parts.length !== 2) {
          replacement = '"#ERR"';
        } else {
          const s = cellRefToCoords(parts[0]);
          const e = cellRefToCoords(parts[1]);
          let found = '';
          if (s && e) {
            for (let r = Math.min(s.r, e.r); r <= Math.max(s.r, e.r); r++) {
              const firstKey = coordsToCellRef(r, s.c);
              const cellVal = stripQuotes(evaluateSheetCell(cells[firstKey], cells, visited)).toLowerCase();
              if (cellVal === lookupVal) {
                const targetKey = coordsToCellRef(r, s.c + Math.max(0, colIdx));
                found = evaluateSheetCell(cells[targetKey], cells, visited);
                break;
              }
            }
          }
          replacement = found !== '' ? (Number.isFinite(Number(found)) ? found : `"${found}"`) : '"#N/A"';
        }
      } else if (fnName === 'SUMIF') {
        const rangeStr = args[0] || '';
        const criteria = stripQuotes(evaluateScalarArg(args[1] || '', cells, visited));
        const sumRangeStr = args[2] || rangeStr;
        const parts = rangeStr.split(':');
        if (parts.length !== 2) {
          replacement = '0';
        } else {
          const s = cellRefToCoords(parts[0]);
          const e = cellRefToCoords(parts[1]);
          const sumParts = sumRangeStr.split(':');
          const ss = cellRefToCoords(sumParts[0]) || s;
          let sum = 0;
          if (s && e && ss) {
            const rMin = Math.min(s.r, e.r);
            const rMax = Math.max(s.r, e.r);
            const cMin = Math.min(s.c, e.c);
            const cMax = Math.max(s.c, e.c);
            for (let r = rMin; r <= rMax; r++) {
              for (let c = cMin; c <= cMax; c++) {
                const key = coordsToCellRef(r, c);
                const val = evaluateSheetCell(cells[key], cells, visited);
                const offsetR = r - rMin;
                const offsetC = c - cMin;
                const sumKey = coordsToCellRef(ss.r + offsetR, ss.c + offsetC);
                const sumVal = Number(evaluateSheetCell(cells[sumKey], cells, visited));
                const match = evaluateCondition(`${JSON.stringify(val)}${criteria}`, cells, visited) || (val.toLowerCase() === criteria.toLowerCase()) || (Number(val) === Number(criteria));
                if (match && Number.isFinite(sumVal)) {
                  sum += sumVal;
                }
              }
            }
          }
          replacement = String(sum);
        }
      } else if (fnName === 'COUNTIF') {
        const rangeStr = args[0] || '';
        const criteria = stripQuotes(evaluateScalarArg(args[1] || '', cells, visited));
        const parts = rangeStr.split(':');
        if (parts.length !== 2) {
          replacement = '0';
        } else {
          const s = cellRefToCoords(parts[0]);
          const e = cellRefToCoords(parts[1]);
          let count = 0;
          if (s && e) {
            for (let r = Math.min(s.r, e.r); r <= Math.max(s.r, e.r); r++) {
              for (let c = Math.min(s.c, e.c); c <= Math.max(s.c, e.c); c++) {
                const key = coordsToCellRef(r, c);
                const val = evaluateSheetCell(cells[key], cells, visited);
                const match = (val.toLowerCase() === criteria.toLowerCase()) || (Number(val) === Number(criteria));
                if (match) count++;
              }
            }
          }
          replacement = String(count);
        }
      } else if (fnName === 'AVERAGEIF') {
        const rangeStr = args[0] || '';
        const criteria = stripQuotes(evaluateScalarArg(args[1] || '', cells, visited));
        const avgRangeStr = args[2] || rangeStr;
        const parts = rangeStr.split(':');
        if (parts.length !== 2) {
          replacement = '0';
        } else {
          const s = cellRefToCoords(parts[0]);
          const e = cellRefToCoords(parts[1]);
          const avgParts = avgRangeStr.split(':');
          const ss = cellRefToCoords(avgParts[0]) || s;
          let sum = 0;
          let count = 0;
          if (s && e && ss) {
            const rMin = Math.min(s.r, e.r);
            const rMax = Math.max(s.r, e.r);
            const cMin = Math.min(s.c, e.c);
            const cMax = Math.max(s.c, e.c);
            for (let r = rMin; r <= rMax; r++) {
              for (let c = cMin; c <= cMax; c++) {
                const key = coordsToCellRef(r, c);
                const val = evaluateSheetCell(cells[key], cells, visited);
                const offsetR = r - rMin;
                const offsetC = c - cMin;
                const avgKey = coordsToCellRef(ss.r + offsetR, ss.c + offsetC);
                const avgVal = Number(evaluateSheetCell(cells[avgKey], cells, visited));
                const match = (val.toLowerCase() === criteria.toLowerCase()) || (Number(val) === Number(criteria));
                if (match && Number.isFinite(avgVal)) {
                  sum += avgVal;
                  count++;
                }
              }
            }
          }
          replacement = count === 0 ? '0' : String(sum / count);
        }
      }

      working = working.slice(0, fnMatch.index) + replacement + working.slice(closeIdx + 1);
    }

    // If working resolved cleanly to a single quoted string
    if (/^["'][^"']*["']$/.test(working.trim())) {
      return stripQuotes(working.trim());
    }

    // Aggregate range functions
    let transformed = working.replace(
      /\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\s*\(\s*([A-Z]+\d+)\s*:\s*([A-Z]+\d+)\s*\)/gi,
      (_m, fn: string, a: string, b: string) => {
        const nums = expandRange(a, b);
        const upper = fn.toUpperCase();
        if (upper === 'COUNT') return String(nums.length);
        if (nums.length === 0) return '0';
        if (upper === 'SUM') return String(nums.reduce((acc, x) => acc + x, 0));
        if (upper === 'AVERAGE' || upper === 'AVG')
          return String(nums.reduce((acc, x) => acc + x, 0) / nums.length);
        if (upper === 'MIN') return String(Math.min(...nums));
        if (upper === 'MAX') return String(Math.max(...nums));
        return '0';
      }
    );

    // Comma-separated scalar aggregates e.g. SUM(A1,B1,C1) or MIN(10, 20)
    transformed = transformed.replace(
      /\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\s*\(([^():]+)\)/gi,
      (_m, fn: string, innerArgs: string) => {
        const nums = splitTopLevelArgs(innerArgs)
          .map((arg) => Number(evaluateScalarArg(arg, cells, visited)))
          .filter((n) => Number.isFinite(n));
        const upper = fn.toUpperCase();
        if (upper === 'COUNT') return String(nums.length);
        if (nums.length === 0) return '0';
        if (upper === 'SUM') return String(nums.reduce((acc, x) => acc + x, 0));
        if (upper === 'AVERAGE' || upper === 'AVG')
          return String(nums.reduce((acc, x) => acc + x, 0) / nums.length);
        if (upper === 'MIN') return String(Math.min(...nums));
        if (upper === 'MAX') return String(Math.max(...nums));
        return '0';
      }
    );

    transformed = transformed.replace(/\b([A-Z]+\d+)\b/gi, (_m, ref: string) => {
      const upper = ref.toUpperCase();
      if (visited.has(upper)) return '0';
      const subVisited = new Set(visited);
      subVisited.add(upper);
      const val = evaluateSheetCell(cells[upper], cells, subVisited);
      const n = Number(val);
      return Number.isFinite(n) && val.trim() !== '' ? String(n) : '0';
    });

    if (!/^[0-9+\-*/().\s]+$/.test(transformed)) {
      if (/^["'][^"']*["']$/.test(transformed.trim())) return stripQuotes(transformed.trim());
      return '#ERR';
    }
    const result = Function(`"use strict"; return (${transformed})`)();
    if (typeof result === 'number' && Number.isFinite(result)) {
      return formatFormulaNumber(result);
    }
    return '#ERR';
  } catch {
    return '#ERR';
  }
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

export function shiftFormulaReferences(raw: string, dCol: number, dRow: number): string {
  if (!raw || !raw.startsWith('=')) return raw;
  return raw.replace(/\b([A-Z]+)(\d+)\b/gi, (full, colStr: string, rowStr: string) => {
    const coords = cellRefToCoords(`${colStr}${rowStr}`);
    if (!coords) return full;
    const nextC = Math.max(0, coords.c + dCol);
    const nextR = Math.max(0, coords.r + dRow);
    return coordsToCellRef(nextR, nextC);
  });
}

export function applyRangeOperation(
  sheet: SpreadsheetSheet,
  fromRange: NormalizedRange,
  targetStartRef: string,
  mode: 'copy' | 'move'
): Pick<SpreadsheetSheet, 'cells' | 'styles'> {
  const targetStart = cellRefToCoords(targetStartRef) || { r: 0, c: 0 };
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
  }

  for (const item of snapshotEntries) {
    const destRef = coordsToCellRef(item.r + dRow, item.c + dCol);
    if (item.raw !== undefined && item.raw !== '') {
      nextCells[destRef] = shiftFormulaReferences(item.raw, dCol, dRow);
    } else if (mode === 'move') {
      delete nextCells[destRef];
    }
    if (item.style) {
      nextStyles[destRef] = { ...item.style };
    } else if (mode === 'move') {
      delete nextStyles[destRef];
    }
  }

  return { cells: nextCells, styles: nextStyles };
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

export function sortSheetByColumn(
  sheet: SpreadsheetSheet,
  colIdx: number,
  direction: 'asc' | 'desc',
  headerRowCount = 1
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
    const evaluated = evaluateSheetCell(sheet.cells[sortKeyRef], sheet.cells);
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
    // Account for rotation margin cleanly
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
