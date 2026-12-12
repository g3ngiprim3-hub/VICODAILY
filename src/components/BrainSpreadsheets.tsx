import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowUpZA,
  BarChart3,
  Bold,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  Columns,
  Combine,
  CopyPlus,
  Download,
  Eraser,
  FileSpreadsheet,
  Filter,
  FolderOpen,
  GitBranch,
  Image as ImageIcon,
  Italic,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  MousePointerClick,
  Move,
  Paperclip,
  Plus,
  Printer,
  Redo2,
  Rows,
  Save,
  Scissors,
  Share2,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {
  LangCode,
  LocalAiConfig,
  MindMapDoc,
  MultiApiConfig,
  QuickBlockKind,
  SpreadsheetAttachedChart,
  SpreadsheetAttachedMindMap,
  SpreadsheetBorderStyle,
  SpreadsheetCellStyle,
  SpreadsheetDoc,
  SpreadsheetFloatingBlock,
  SpreadsheetMergedRange,
  SpreadsheetNumberFormat,
  SpreadsheetSheet,
} from '../types';
import type { Translations } from '../data/i18n';
import { generateId } from '../utils/core';
import { SPREADSHEET_CHART_TEMPLATES } from '../data/spreadsheetCharts';
import { DynamicSpreadsheetChart } from './DynamicSpreadsheetChart';
import { EmbeddedMindMapEditor } from './EmbeddedMindMapEditor';
import {
  ACCOUNTING_QUICK_BLOCKS,
  MAX_SPREADSHEET_COLS,
  MAX_SPREADSHEET_ROWS,
  SUPPORTED_SPREADSHEET_FUNCTIONS,
  applyRangeOperation,
  autoFillRangeDown,
  cellRefToCoords,
  clearRangeContents,
  colIndexToName,
  collectSheetFormulaErrors,
  coordsToCellRef,
  cycleFormulaReferenceAtCursor,
  evaluateSheetCell,
  fillSheetRange,
  findAutoFillDownEndRow,
  findCtrlArrowTarget,
  findFirstEmptyRow,
  formatCellDisplayValue,
  formatRangeLabel,
  getMergedLookup,
  isCoordsInRange,
  isSpreadsheetErrorToken,
  iterateRangeRefs,
  normalizeSelectionRange,
  renameSheetReferencesInFormula,
  sortSheetByColumn,
  type NormalizedRange,
} from '../utils/spreadsheetEngine';
import {
  collectAiFormulaContext,
  executeSheetAiFormula,
  parseAiFormula,
} from '../utils/localAi';
import {
  buildRealXlsxBytes,
  renderSpreadsheetFull4KPngBlob,
} from '../utils/xlsxExport';

export { evaluateSheetCell };

interface BrainSpreadsheetsProps {
  t: Translations;
  lang: LangCode;
  docs: SpreadsheetDoc[];
  mindmaps?: MindMapDoc[];
  canEdit: boolean;
  isLoading?: boolean;
  agentOpen?: boolean;
  multiApiConfig?: MultiApiConfig;
  localAiConfig?: LocalAiConfig;
  airGap?: boolean;
  onToggleAgentDrawer?: () => void;
  onSaveDoc: (doc: SpreadsheetDoc) => void;
  onDeleteDoc: (id: string) => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

function createEmptySheet(name: string, seed = false): SpreadsheetSheet {
  const cells: Record<string, string> = seed
    ? {
        A1: 'Item',
        B1: 'Q1',
        C1: 'Q2',
        D1: 'Total',
        A2: 'VICO Cloud',
        B2: '1200',
        C2: '1650',
        D2: '=SUM(B2:C2)',
        A3: 'Team Pro',
        B3: '850',
        C3: '1120',
        D3: '=SUM(B3:C3)',
        A4: 'Total',
        B4: '=SUM(B2:B3)',
        C4: '=SUM(C2:C3)',
        D4: '=SUM(D2:D3)',
      }
    : {};
  const styles: Record<string, SpreadsheetCellStyle> = seed
    ? {
        A1: { bold: true, bg: '#0284c7', color: '#ffffff', border: 'all' },
        B1: { bold: true, bg: '#0284c7', color: '#ffffff', align: 'right', border: 'all' },
        C1: { bold: true, bg: '#0284c7', color: '#ffffff', align: 'right', border: 'all' },
        D1: { bold: true, bg: '#0284c7', color: '#ffffff', align: 'right', border: 'all' },
        B2: { numberFormat: 'currency_usd', align: 'right' },
        C2: { numberFormat: 'currency_usd', align: 'right' },
        D2: { numberFormat: 'currency_usd', align: 'right', bold: true },
        B3: { numberFormat: 'currency_usd', align: 'right' },
        C3: { numberFormat: 'currency_usd', align: 'right' },
        D3: { numberFormat: 'currency_usd', align: 'right', bold: true },
        A4: { bold: true, border: 'all' },
        B4: { bold: true, align: 'right', numberFormat: 'currency_usd', border: 'all' },
        C4: { bold: true, align: 'right', numberFormat: 'currency_usd', border: 'all' },
        D4: { bold: true, align: 'right', numberFormat: 'currency_usd', border: 'all' },
      }
    : {};
  return {
    id: generateId('sheet'),
    name,
    rows: 101,
    cols: 10,
    cells,
    styles,
    freezeTopRow: true,
    filterText: '',
    mergedRanges: [],
    attachedMindMaps: [],
    attachedCharts: [],
    floatingBlocks: [],
  };
}

export function createStarterSpreadsheet(lang: LangCode): SpreadsheetDoc {
  const now = Date.now();
  const sheetName = lang === 'zh' ? '工作表 1' : lang === 'en' ? 'Sheet 1' : 'Hoja 1';
  return {
    id: generateId('xls'),
    title:
      lang === 'zh'
        ? '财务与 KPI 表格'
        : lang === 'en'
        ? 'Financial & KPI Sheet'
        : 'Hoja Financiera y KPIs',
    sheets: [createEmptySheet(sheetName, true)],
    activeSheetId: '',
    createdAt: now,
    updatedAt: now,
  };
}

async function saveBlobWithPicker(
  blob: Blob,
  suggestedName: string,
  mimeLabel: string,
  ext: string
): Promise<'picker' | 'download' | 'cancelled'> {
  const w = window as unknown as {
    showSaveFilePicker?: (opts: {
      suggestedName: string;
      types: Array<{ description: string; accept: Record<string, string[]> }>;
    }) => Promise<{
      createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }>;
    }>;
  };
  if (typeof w.showSaveFilePicker === 'function') {
    try {
      const handle = await w.showSaveFilePicker({
        suggestedName,
        types: [{ description: mimeLabel, accept: { [blob.type || 'application/octet-stream']: [ext] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return 'picker';
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  return 'download';
}

function cloneSheetState(sheet: SpreadsheetSheet): SpreadsheetSheet {
  return JSON.parse(JSON.stringify(sheet)) as SpreadsheetSheet;
}

const FORMULA_PRIORITY_ORDER: string[] = [
  'SUM',
  'VLOOKUP',
  'IF',
  'AVERAGE',
  'COUNT',
  'SUMIF',
  'ROUND',
  'MIN',
  'MAX',
  'IFERROR',
  'HLOOKUP',
  'XLOOKUP',
  'INDEX',
  'MATCH',
  'COUNTIF',
  'AVERAGEIF',
  'SUMIFS',
  'COUNTIFS',
  'AVERAGEIFS',
  'IFS',
  'IFNA',
  'AND',
  'OR',
  'NOT',
  'COUNTA',
  'SUMPRODUCT',
  'TRIM',
  'CONCAT',
  'TEXTJOIN',
  'LEFT',
  'RIGHT',
  'MID',
  'TODAY',
  'DATE',
  'YEAR',
  'MONTH',
  'DAY',
  'MARGIN',
  'TAX',
  'AI',
];

const FORMULA_PRIORITY_RANK = new Map<string, number>(
  FORMULA_PRIORITY_ORDER.map((fn, idx) => [fn, idx])
);

const FORMULA_SIGNATURE_HINTS: Record<string, string> = {
  SUM: '(num1, [num2], ...)',
  VLOOKUP: '(valor, rango, col, [exacto])',
  HLOOKUP: '(valor, rango, fila, [exacto])',
  XLOOKUP: '(valor, buscar_en, devolver, [si_no])',
  INDEX: '(rango, fila, [col])',
  MATCH: '(valor, rango, [tipo])',
  IF: '(prueba, si_verdadero, [si_falso])',
  IFERROR: '(valor, si_error)',
  IFNA: '(valor, si_na)',
  IFS: '(prueba1, val1, ...)',
  AVERAGE: '(num1, [num2], ...)',
  AVG: '(num1, [num2], ...)',
  COUNT: '(valor1, [valor2], ...)',
  COUNTA: '(valor1, [valor2], ...)',
  COUNTIF: '(rango, criterio)',
  COUNTIFS: '(rango1, crit1, ...)',
  SUMIF: '(rango, criterio, [rango_suma])',
  SUMIFS: '(rango_suma, rango1, crit1, ...)',
  AVERAGEIF: '(rango, criterio, [rango_prom])',
  AVERAGEIFS: '(rango_prom, rango1, crit1, ...)',
  SUMPRODUCT: '(matriz1, [matriz2], ...)',
  ROUND: '(número, decimales)',
  ROUNDUP: '(número, decimales)',
  ROUNDDOWN: '(número, decimales)',
  MIN: '(num1, [num2], ...)',
  MAX: '(num1, [num2], ...)',
  ABS: '(número)',
  AND: '(lógico1, [lógico2], ...)',
  OR: '(lógico1, [lógico2], ...)',
  NOT: '(lógico)',
  TRIM: '(texto)',
  CONCAT: '(texto1, [texto2], ...)',
  TEXTJOIN: '(delim, ignorar_vacías, texto1, ...)',
  TODAY: '()',
  NOW: '()',
  DATE: '(año, mes, día)',
  YEAR: '(fecha)',
  MONTH: '(fecha)',
  DAY: '(fecha)',
  MARGIN: '(ingreso, costo)',
  TAX: '(base, tasa_%)',
  AI: '("instrucción", rango)',
};

function formatSheetPrefixForFormula(sheetName: string): string {
  const trimmed = sheetName.trim();
  if (/^[A-Za-z0-9_.\u00C0-\u024F\u3400-\u9FFF\uF900-\uFAFF]+$/.test(trimmed)) {
    return `${trimmed}!`;
  }
  return `'${trimmed.replace(/'/g, "''")}'!`;
}

function isInsideFormulaQuotes(text: string): boolean {
  let inDouble = false;
  let inSingle = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inDouble) {
      if (c === '"' && text[i + 1] === '"') {
        i++;
        continue;
      }
      if (c === '"') inDouble = false;
    } else if (inSingle) {
      if (c === "'" && text[i + 1] === "'") {
        i++;
        continue;
      }
      if (c === "'") inSingle = false;
    } else {
      if (c === '"') inDouble = true;
      else if (c === "'") inSingle = true;
    }
  }
  return inDouble || inSingle;
}

function canAcceptFormulaRefAtCaret(draft: string, caret: number): boolean {
  if (!draft.trimStart().startsWith('=')) return false;
  const safeCaret = Math.max(0, Math.min(draft.length, caret));
  const before = draft.slice(0, safeCaret);
  if (isInsideFormulaQuotes(before)) return false;
  const trimmed = before.replace(/\s+$/, '');
  if (!trimmed) return false;
  const last = trimmed[trimmed.length - 1];
  return ['=', '(', ',', ';', '+', '-', '*', '/', '^', '&', '<', '>', ':'].includes(last);
}

interface FormulaAutocompleteMatch {
  query: string;
  tokenStart: number;
  tokenEnd: number;
  suggestions: string[];
}

function getFormulaAutocompleteMatch(
  draft: string,
  caret: number
): FormulaAutocompleteMatch | null {
  if (!draft.startsWith('=')) return null;
  const safeCaret = Math.max(0, Math.min(draft.length, caret));
  const before = draft.slice(0, safeCaret);
  if (isInsideFormulaQuotes(before)) return null;
  const m = /(?:^=|[(,;+\-*/^&<>=])\s*([A-Za-z][A-Za-z.]*)$/.exec(before);
  if (!m) return null;
  const query = m[1];
  const tokenStart = safeCaret - query.length;
  let prevIdx = tokenStart - 1;
  while (prevIdx >= 0 && /\s/.test(draft[prevIdx])) prevIdx--;
  if (prevIdx >= 0 && draft[prevIdx] === '!') return null;
  let tokenEnd = safeCaret;
  while (tokenEnd < draft.length && /[A-Za-z0-9_.]/.test(draft[tokenEnd])) {
    tokenEnd++;
  }
  const fullToken = draft.slice(tokenStart, tokenEnd);
  if (/[0-9]/.test(fullToken)) return null;

  const upperQuery = query.toUpperCase();
  const candidates = SUPPORTED_SPREADSHEET_FUNCTIONS.filter((fn) =>
    fn.startsWith(upperQuery)
  ).slice();
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const exactA = a === upperQuery ? 0 : 1;
    const exactB = b === upperQuery ? 0 : 1;
    if (exactA !== exactB) return exactA - exactB;
    const rankA = FORMULA_PRIORITY_RANK.get(a) ?? 999;
    const rankB = FORMULA_PRIORITY_RANK.get(b) ?? 999;
    if (rankA !== rankB) return rankA - rankB;
    return a.localeCompare(b);
  });

  return {
    query,
    tokenStart,
    tokenEnd,
    suggestions: candidates.slice(0, 8),
  };
}

export const BrainSpreadsheets: React.FC<BrainSpreadsheetsProps> = ({
  lang,
  docs,
  mindmaps = [],
  canEdit,
  isLoading = false,
  agentOpen,
  multiApiConfig,
  localAiConfig,
  airGap = false,
  onToggleAgentDrawer,
  onSaveDoc,
  onDeleteDoc,
  onNotify,
  onHaptic,
}) => {
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const fallbackDoc = useMemo(() => {
    const d = createStarterSpreadsheet(lang);
    d.activeSheetId = d.sheets[0].id;
    return d;
  }, [lang]);

  const activeDoc = useMemo(() => {
    if (docs.length === 0) return fallbackDoc;
    return docs[0];
  }, [docs, fallbackDoc]);

  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const currentDoc = useMemo(
    () => docs.find((d) => d.id === selectedDocId) || activeDoc,
    [activeDoc, docs, selectedDocId]
  );

  const activeSheet = useMemo(
    () =>
      currentDoc.sheets.find((s) => s.id === currentDoc.activeSheetId) ||
      currentDoc.sheets[0],
    [currentDoc]
  );

  const dataBounds = useMemo(() => {
    let maxRow = 0;
    let maxCol = 0;
    for (const k of Object.keys(activeSheet.cells)) {
      if ((activeSheet.cells[k] || '') === '') continue;
      const coords = cellRefToCoords(k);
      if (coords) {
        if (coords.r > maxRow) maxRow = coords.r;
        if (coords.c > maxCol) maxCol = coords.c;
      }
    }
    return { maxRow, maxCol };
  }, [activeSheet.cells]);

  const effectiveRows = Math.min(
    MAX_SPREADSHEET_ROWS,
    Math.max(101, activeSheet.rows || 101, dataBounds.maxRow + 1)
  );
  const effectiveCols = Math.min(
    MAX_SPREADSHEET_COLS,
    Math.max(10, activeSheet.cols || 10, dataBounds.maxCol + 1)
  );

  // Selection & draft edit session state
  const [anchorCell, setAnchorCell] = useState<string>('A1');
  const [focusCell, setFocusCell] = useState<string>('A1');
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<string>('');
  const editingSessionRef = useRef<{
    cell: string;
    value: string;
    originalValue: string;
    mode: 'quick' | 'edit';
  } | null>(null);
  const [formulaBarEditing, setFormulaBarEditing] = useState(false);
  const [formulaBarDraft, setFormulaBarDraft] = useState('');
  const formulaBarSessionRef = useRef<{
    sheetId: string;
    cell: string;
    value: string;
    originalValue: string;
  } | null>(null);
  const formulaBarInputRef = useRef<HTMLInputElement | null>(null);
  const sheetContainerRef = useRef<HTMLDivElement | null>(null);
  const gridScrollRef = useRef<HTMLDivElement | null>(null);
  const [sheetLayoutHeights, setSheetLayoutHeights] = useState<{
    cardHeight: number;
    gridHeight: number;
  } | null>(null);
  const lastAutoExpandAtRef = useRef<number>(0);
  const isSelectingRef = useRef(false);
  const cellInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Formula autocomplete & Excel-style click/drag cell/range picking
  const [caretPos, setCaretPos] = useState<number>(0);
  const activeCaretRef = useRef<number>(0);
  const [autocompleteIndex, setAutocompleteIndex] = useState<number>(0);
  const [autocompleteDismissedDraft, setAutocompleteDismissedDraft] = useState<string | null>(null);
  const activeFormulaPickRef = useRef<{
    spanStart: number;
    spanEnd: number;
    anchorRef: string;
    sheetId: string;
    sheetPrefix: string;
  } | null>(null);
  const formulaPickDraggingRef = useRef(false);
  const [pickedPreviewRange, setPickedPreviewRange] = useState<{
    sheetId: string;
    range: NormalizedRange;
  } | null>(null);
  const preserveFormulaOnTabSwitchRef = useRef(false);
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [renamingSheetName, setRenamingSheetName] = useState<string>('');
  const renamingCancelledRef = useRef(false);
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  // Range border drag move state
  const [isMovingRange, setIsMovingRange] = useState(false);
  const moveRangeSourceRef = useRef<NormalizedRange | null>(null);
  const [dropTargetCell, setDropTargetCell] = useState<string | null>(null);
  const dropTargetCellRef = useRef<string | null>(null);
  dropTargetCellRef.current = dropTargetCell;

  // Loading & UI Error states
  const [busyState, setBusyState] = useState<'import' | 'export' | null>(null);
  const [uiError, setUiError] = useState<string | null>(null);

  // Internal clipboard buffer (with TSV fingerprint to detect external OS clipboard updates)
  const [clipboardRange, setClipboardRange] = useState<{
    range: NormalizedRange;
    mode: 'copy' | 'cut';
    sheetSnapshot: SpreadsheetSheet;
    tsvText: string;
  } | null>(null);

  // Secondary internal context menu (OFF by default so native browser menu handles copy/paste cleanly)
  const [internalContextMenuEnabled, setInternalContextMenuEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vico_sheet_internal_ctx_menu') === '1';
    } catch {
      return false;
    }
  });
  const [internalContextMenuPos, setInternalContextMenuPos] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const lastRightClickRef = useRef<{ time: number; x: number; y: number }>({
    time: 0,
    x: 0,
    y: 0,
  });

  const [fullscreen, setFullscreen] = useState(false);
  const [cascadeOpen, setCascadeOpen] = useState(false);
  const [cascadeGroup, setCascadeGroup] = useState<'mindmaps' | 'prod_charts' | 'acc_charts'>('mindmaps');
  const [actionsPopupOpen, setActionsPopupOpen] = useState(false);
  const [aiOverrides, setAiOverrides] = useState<Record<string, string>>({});
  const aiLastSigRef = useRef<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Infinite per-sheet Undo & Redo stacks
  const undoStacksRef = useRef<Record<string, SpreadsheetSheet[]>>({});
  const redoStacksRef = useRef<Record<string, SpreadsheetSheet[]>>({});
  const [historyTick, setHistoryTick] = useState(0);

  // Floating canvas / grid-overlay interaction state
  const [selectedFloatingId, setSelectedFloatingId] = useState<string | null>(null);
  const floatingDragRef = useRef<{
    kind: 'chart' | 'mindmap' | 'block';
    surface: 'canvas' | 'table';
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const selectionRange = useMemo(
    () => normalizeSelectionRange(anchorCell, focusCell),
    [anchorCell, focusCell]
  );
  const selectionLabel = useMemo(
    () => formatRangeLabel(selectionRange),
    [selectionRange]
  );
  const selectionRefs = useMemo(
    () => iterateRangeRefs(selectionRange),
    [selectionRange]
  );

  const mergedLookup = useMemo(
    () => getMergedLookup(activeSheet.mergedRanges || []),
    [activeSheet.mergedRanges]
  );

  const sheetHistoryKey = `${currentDoc.id}::${activeSheet.id}`;
  const undoCount = useMemo(() => {
    void historyTick;
    return undoStacksRef.current[sheetHistoryKey]?.length || 0;
  }, [historyTick, sheetHistoryKey]);
  const redoCount = useMemo(() => {
    void historyTick;
    return redoStacksRef.current[sheetHistoryKey]?.length || 0;
  }, [historyTick, sheetHistoryKey]);

  const latestDocRef = useRef<SpreadsheetDoc>(currentDoc);
  const prevPropDocRef = useRef<SpreadsheetDoc>(currentDoc);
  if (prevPropDocRef.current !== currentDoc) {
    prevPropDocRef.current = currentDoc;
    latestDocRef.current = currentDoc;
  }

  const getLatestActiveSheet = () => {
    const doc = latestDocRef.current;
    return doc.sheets.find((s) => s.id === doc.activeSheetId) || doc.sheets[0];
  };

  const commitDoc = (next: SpreadsheetDoc) => {
    const stamped = { ...next, updatedAt: Date.now() };
    latestDocRef.current = stamped;
    onSaveDoc(stamped);
  };

  const pushSheetUndoSnapshot = (sheetToSave: SpreadsheetSheet) => {
    const k = `${latestDocRef.current.id}::${sheetToSave.id}`;
    const stack = undoStacksRef.current[k] || [];
    stack.push(cloneSheetState(sheetToSave));
    undoStacksRef.current[k] = stack;
    redoStacksRef.current[k] = [];
    setHistoryTick((t) => t + 1);
  };

  const updateActiveSheet = (
    updater: (sheet: SpreadsheetSheet) => SpreadsheetSheet,
    options: { recordHistory?: boolean } = { recordHistory: true }
  ) => {
    if (!canEdit) return;
    const baseDoc = latestDocRef.current;
    const baseSheet =
      baseDoc.sheets.find((s) => s.id === baseDoc.activeSheetId) ||
      baseDoc.sheets[0];
    if (options.recordHistory !== false) {
      pushSheetUndoSnapshot(baseSheet);
    }
    const nextSheets = baseDoc.sheets.map((s) =>
      s.id === baseSheet.id ? updater(s) : s
    );
    commitDoc({ ...baseDoc, sheets: nextSheets });
  };

  const commitCellValueToSheet = (
    sheetId: string,
    key: string,
    val: string,
    switchBackToSheetId?: string
  ) => {
    if (!canEdit) return;
    setUiError(null);
    const baseDoc = latestDocRef.current;
    const targetSheet =
      baseDoc.sheets.find((s) => s.id === sheetId) || baseDoc.sheets[0];
    pushSheetUndoSnapshot(targetSheet);
    const coords = cellRefToCoords(key);
    const nextSheets = baseDoc.sheets.map((s) => {
      if (s.id !== targetSheet.id) return s;
      const nextCells = { ...s.cells };
      if (val === '') {
        delete nextCells[key];
      } else {
        nextCells[key] = val;
      }
      const nextRows =
        coords && val !== ''
          ? Math.min(MAX_SPREADSHEET_ROWS, Math.max(101, s.rows || 101, coords.r + 5))
          : s.rows;
      const nextCols =
        coords && val !== ''
          ? Math.min(MAX_SPREADSHEET_COLS, Math.max(10, s.cols || 10, coords.c + 2))
          : s.cols;
      return { ...s, rows: nextRows, cols: nextCols, cells: nextCells };
    });
    commitDoc({
      ...baseDoc,
      sheets: nextSheets,
      ...(switchBackToSheetId ? { activeSheetId: switchBackToSheetId } : {}),
    });
  };

  const handleUndoSheet = () => {
    if (!canEdit) return;
    if (editingSessionRef.current) {
      cancelCellEdit();
      return;
    }
    if (formulaBarSessionRef.current) {
      cancelFormulaBarEdit();
      return;
    }
    const undoStack = undoStacksRef.current[sheetHistoryKey];
    if (!undoStack || undoStack.length === 0) return;
    onHaptic();
    const baseDoc = latestDocRef.current;
    const baseSheet =
      baseDoc.sheets.find((s) => s.id === baseDoc.activeSheetId) ||
      baseDoc.sheets[0];
    const prevSheet = undoStack.pop()!;
    const redoStack = redoStacksRef.current[sheetHistoryKey] || [];
    redoStack.push(cloneSheetState(baseSheet));
    redoStacksRef.current[sheetHistoryKey] = redoStack;
    setHistoryTick((t) => t + 1);
    const nextSheets = baseDoc.sheets.map((s) =>
      s.id === baseSheet.id ? prevSheet : s
    );
    commitDoc({ ...baseDoc, sheets: nextSheets });
  };

  const handleRedoSheet = () => {
    if (!canEdit) return;
    commitAllPendingEdits();
    const redoStack = redoStacksRef.current[sheetHistoryKey];
    if (!redoStack || redoStack.length === 0) return;
    onHaptic();
    const baseDoc = latestDocRef.current;
    const baseSheet =
      baseDoc.sheets.find((s) => s.id === baseDoc.activeSheetId) ||
      baseDoc.sheets[0];
    const nextSheet = redoStack.pop()!;
    const undoStack = undoStacksRef.current[sheetHistoryKey] || [];
    undoStack.push(cloneSheetState(baseSheet));
    undoStacksRef.current[sheetHistoryKey] = undoStack;
    setHistoryTick((t) => t + 1);
    const nextSheets = baseDoc.sheets.map((s) =>
      s.id === baseSheet.id ? nextSheet : s
    );
    commitDoc({ ...baseDoc, sheets: nextSheets });
  };

  // Async evaluation for =AI("instruction", cell_or_range) formulas
  useEffect(() => {
    const aiEntries = Object.entries(activeSheet.cells).filter(
      ([, raw]) => typeof raw === 'string' && /^=\s*AI\s*\(/i.test(raw.trim())
    );
    if (aiEntries.length === 0) return;
    let cancelled = false;

    const runPending = async () => {
      for (const [cellKey, rawFormula] of aiEntries) {
        const parsed = parseAiFormula(rawFormula);
        if (!parsed) continue;
        const ctxVal = collectAiFormulaContext(parsed.targetRefOrRange, activeSheet.cells);
        const sig = `${rawFormula}::${ctxVal}::${localAiConfig?.activeModelId || ''}::${
          localAiConfig?.preferLocalOverApi ? 'loc' : 'auto'
        }::${airGap ? 'ag' : 'on'}::${lang}`;
        if (aiLastSigRef.current[rawFormula] === sig && aiOverrides[rawFormula]) continue;
        aiLastSigRef.current[rawFormula] = sig;

        const res = await executeSheetAiFormula({
          instruction: parsed.instruction,
          refOrRange: parsed.targetRefOrRange,
          cells: activeSheet.cells,
          multiApiConfig,
          localAiConfig,
          airGap,
          lang,
        });
        if (cancelled) return;
        setAiOverrides((prev) =>
          prev[rawFormula] === res.output ? prev : { ...prev, [rawFormula]: res.output }
        );
        void cellKey;
      }
    };

    void runPending();
    return () => {
      cancelled = true;
    };
  }, [activeSheet.cells, aiOverrides, airGap, lang, localAiConfig, multiApiConfig]);

  const syncCaretFromInput = (el: HTMLInputElement | null, fallbackPos?: number) => {
    const pos =
      el && typeof el.selectionStart === 'number'
        ? el.selectionStart
        : fallbackPos ?? 0;
    activeCaretRef.current = pos;
    setCaretPos(pos);
  };

  const beginCellEdit = (
    key: string,
    initialValue: string,
    mode: 'quick' | 'edit' = 'edit'
  ) => {
    if (editingSessionRef.current && editingSessionRef.current.cell !== key) {
      commitCellEdit();
    }
    const latestSheet = getLatestActiveSheet();
    const originalValue = latestSheet.cells[key] || '';
    editingSessionRef.current = {
      cell: key,
      value: initialValue,
      originalValue,
      mode,
    };
    activeFormulaPickRef.current = null;
    setPickedPreviewRange(null);
    setAutocompleteDismissedDraft(null);
    setAutocompleteIndex(0);
    setEditingCell(key);
    setEditDraft(initialValue);
    activeCaretRef.current = initialValue.length;
    setCaretPos(initialValue.length);
  };

  const updateCellDraft = (key: string, val: string, caretOverride?: number) => {
    if (!editingSessionRef.current || editingSessionRef.current.cell !== key) {
      const latestSheet = getLatestActiveSheet();
      editingSessionRef.current = {
        cell: key,
        value: val,
        originalValue: latestSheet.cells[key] || '',
        mode: 'quick',
      };
    } else {
      editingSessionRef.current.value = val;
    }
    activeFormulaPickRef.current = null;
    setPickedPreviewRange(null);
    setAutocompleteDismissedDraft(null);
    setAutocompleteIndex(0);
    setEditingCell(key);
    setEditDraft(val);
    const el = cellInputRefs.current[key];
    const pos =
      caretOverride ??
      (el && typeof el.selectionStart === 'number' ? el.selectionStart : val.length);
    activeCaretRef.current = pos;
    setCaretPos(pos);
  };

  const commitCellEdit = (targetKey?: string): boolean => {
    const session = editingSessionRef.current;
    if (!session) return false;
    if (targetKey && session.cell !== targetKey) return false;
    editingSessionRef.current = null;
    activeFormulaPickRef.current = null;
    formulaPickDraggingRef.current = false;
    setPickedPreviewRange(null);
    setAutocompleteDismissedDraft(null);
    setEditingCell(null);
    setEditDraft('');
    if (session.value !== session.originalValue) {
      handleCellChange(session.cell, session.value);
    }
    return true;
  };

  const cancelCellEdit = () => {
    activeFormulaPickRef.current = null;
    formulaPickDraggingRef.current = false;
    setPickedPreviewRange(null);
    setAutocompleteDismissedDraft(null);
    if (!editingSessionRef.current) {
      setEditingCell(null);
      setEditDraft('');
      return;
    }
    editingSessionRef.current = null;
    setEditingCell(null);
    setEditDraft('');
  };

  const commitFormulaBarEdit = (): { committed: boolean; returnSheetId?: string; cell?: string } => {
    const session = formulaBarSessionRef.current;
    if (!session) return { committed: false };
    formulaBarSessionRef.current = null;
    preserveFormulaOnTabSwitchRef.current = false;
    activeFormulaPickRef.current = null;
    formulaPickDraggingRef.current = false;
    setPickedPreviewRange(null);
    setAutocompleteDismissedDraft(null);
    setFormulaBarEditing(false);
    setFormulaBarDraft('');

    const currentActiveId = getLatestActiveSheet().id;
    const needsSwitchBack = session.sheetId !== currentActiveId;
    if (session.value !== session.originalValue) {
      commitCellValueToSheet(
        session.sheetId,
        session.cell,
        session.value,
        needsSwitchBack ? session.sheetId : undefined
      );
    } else if (needsSwitchBack) {
      commitDoc({ ...latestDocRef.current, activeSheetId: session.sheetId });
    }
    if (needsSwitchBack) {
      setAnchorCell(session.cell);
      setFocusCell(session.cell);
    }
    return {
      committed: true,
      returnSheetId: needsSwitchBack ? session.sheetId : undefined,
      cell: session.cell,
    };
  };

  const cancelFormulaBarEdit = () => {
    const session = formulaBarSessionRef.current;
    formulaBarSessionRef.current = null;
    preserveFormulaOnTabSwitchRef.current = false;
    activeFormulaPickRef.current = null;
    formulaPickDraggingRef.current = false;
    setPickedPreviewRange(null);
    setAutocompleteDismissedDraft(null);
    setFormulaBarEditing(false);
    setFormulaBarDraft('');
    if (session && session.sheetId !== getLatestActiveSheet().id) {
      commitDoc({ ...latestDocRef.current, activeSheetId: session.sheetId });
      setAnchorCell(session.cell);
      setFocusCell(session.cell);
    }
  };

  const commitAllPendingEdits = () => {
    commitCellEdit();
    commitFormulaBarEdit();
  };

  const updateActiveFormulaDraft = (
    nextDraft: string,
    nextCaret: number,
    options: { keepPickSpan?: boolean; caretEnd?: number } = {}
  ) => {
    if (!options.keepPickSpan) {
      activeFormulaPickRef.current = null;
      setPickedPreviewRange(null);
    }
    setAutocompleteDismissedDraft(null);
    setAutocompleteIndex(0);
    const selEnd = options.caretEnd ?? nextCaret;
    activeCaretRef.current = selEnd;
    setCaretPos(selEnd);

    if (formulaBarSessionRef.current) {
      formulaBarSessionRef.current.value = nextDraft;
      setFormulaBarEditing(true);
      setFormulaBarDraft(nextDraft);
      requestAnimationFrame(() => {
        const el = formulaBarInputRef.current;
        if (!el) return;
        el.focus({ preventScroll: false });
        try {
          el.setSelectionRange(nextCaret, selEnd);
        } catch {
          // noop
        }
      });
      return;
    }

    if (editingSessionRef.current) {
      const targetCell = editingSessionRef.current.cell;
      editingSessionRef.current.value = nextDraft;
      setEditingCell(targetCell);
      setEditDraft(nextDraft);
      requestAnimationFrame(() => {
        const el = cellInputRefs.current[targetCell];
        if (!el) return;
        el.focus({ preventScroll: false });
        try {
          el.setSelectionRange(nextCaret, selEnd);
        } catch {
          // noop
        }
      });
    }
  };

  const getActiveFormulaEditContext = () => {
    const baseDoc = latestDocRef.current;
    if (formulaBarSessionRef.current) {
      const s = formulaBarSessionRef.current;
      if (!s.value.trimStart().startsWith('=')) return null;
      const originSheet =
        baseDoc.sheets.find((sh) => sh.id === s.sheetId) || getLatestActiveSheet();
      return {
        source: 'bar' as const,
        originSheetId: originSheet.id,
        originSheetName: originSheet.name,
        originCell: s.cell,
        draft: s.value,
        originalValue: s.originalValue,
        inputEl: formulaBarInputRef.current,
      };
    }
    if (editingSessionRef.current) {
      const s = editingSessionRef.current;
      if (!s.value.trimStart().startsWith('=')) return null;
      const originSheet = getLatestActiveSheet();
      return {
        source: 'cell' as const,
        originSheetId: originSheet.id,
        originSheetName: originSheet.name,
        originCell: s.cell,
        draft: s.value,
        originalValue: s.originalValue,
        inputEl: cellInputRefs.current[s.cell] || null,
      };
    }
    return null;
  };

  const activeFormulaEditorValue = formulaBarEditing
    ? formulaBarDraft
    : editingCell !== null
    ? editDraft
    : '';
  const activeFormulaEditorSource = formulaBarEditing
    ? ('bar' as const)
    : editingCell !== null
    ? ('cell' as const)
    : null;

  const formulaAutocomplete = useMemo(() => {
    if (!activeFormulaEditorSource) return null;
    if (autocompleteDismissedDraft === activeFormulaEditorValue) return null;
    return getFormulaAutocompleteMatch(activeFormulaEditorValue, caretPos);
  }, [
    activeFormulaEditorSource,
    activeFormulaEditorValue,
    autocompleteDismissedDraft,
    caretPos,
  ]);

  const clampedAutocompleteIndex = formulaAutocomplete
    ? Math.min(autocompleteIndex, formulaAutocomplete.suggestions.length - 1)
    : 0;

  const acceptAutocompleteSuggestion = (fnName: string) => {
    const match = formulaAutocomplete;
    if (!match) return;
    const draft = activeFormulaEditorValue;
    const hasOpenParenAfter = draft.slice(match.tokenEnd).trimStart().startsWith('(');
    const insertion = hasOpenParenAfter ? fnName : `${fnName}(`;
    const nextDraft =
      draft.slice(0, match.tokenStart) + insertion + draft.slice(match.tokenEnd);
    const nextCaret = hasOpenParenAfter
      ? match.tokenStart + fnName.length + 1
      : match.tokenStart + insertion.length;
    updateActiveFormulaDraft(nextDraft, nextCaret);
  };

  const [autocompleteRect, setAutocompleteRect] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  useEffect(() => {
    if (!formulaAutocomplete) {
      setAutocompleteRect(null);
      return;
    }
    const inputEl =
      activeFormulaEditorSource === 'bar'
        ? formulaBarInputRef.current
        : editingCell
        ? cellInputRefs.current[editingCell]
        : null;
    if (!inputEl) {
      setAutocompleteRect(null);
      return;
    }
    const updateRect = () => {
      const r = inputEl.getBoundingClientRect();
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
      const boxWidth = Math.max(268, Math.min(340, r.width + 48));
      const estHeight = Math.min(260, formulaAutocomplete.suggestions.length * 36 + 32);
      const placeAbove = r.bottom + estHeight + 8 > vh && r.top - estHeight - 8 > 0;
      setAutocompleteRect({
        top: placeAbove ? r.top - estHeight - 4 : r.bottom + 4,
        left: Math.max(8, Math.min(r.left, vw - boxWidth - 8)),
        width: boxWidth,
      });
    };
    updateRect();
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);
    return () => {
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [activeFormulaEditorSource, editingCell, formulaAutocomplete]);

  const handleCycleFormulaRefAtCursor = (): boolean => {
    const fCtx = getActiveFormulaEditContext();
    if (!fCtx) return false;
    const el = fCtx.inputEl;
    const selStart =
      el && typeof el.selectionStart === 'number' ? el.selectionStart : activeCaretRef.current;
    const selEnd =
      el && typeof el.selectionEnd === 'number' ? el.selectionEnd : selStart;
    const cycled = cycleFormulaReferenceAtCursor(fCtx.draft, selStart, selEnd);
    if (!cycled) return false;
    onHaptic();
    updateActiveFormulaDraft(cycled.nextFormula, cycled.nextCaretStart, {
      keepPickSpan: Boolean(activeFormulaPickRef.current),
      caretEnd: cycled.nextCaretEnd,
    });
    return true;
  };

  useEffect(() => {
    if (!internalContextMenuPos) return;
    const close = () => setInternalContextMenuPos(null);
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setInternalContextMenuPos(null);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [internalContextMenuPos]);

  useEffect(() => {
    if (renamingSheetId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingSheetId]);

  const handleGridScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!canEdit) return;
    const el = e.currentTarget;
    const now = Date.now();
    if (now - lastAutoExpandAtRef.current < 240) return;

    const nearBottom =
      el.scrollHeight > el.clientHeight &&
      el.scrollTop + el.clientHeight >= el.scrollHeight - 96;
    const nearRight =
      el.scrollWidth > el.clientWidth &&
      el.scrollLeft + el.clientWidth >= el.scrollWidth - 96;

    const needsMoreRows = nearBottom && effectiveRows < MAX_SPREADSHEET_ROWS;
    const needsMoreCols = nearRight && effectiveCols < MAX_SPREADSHEET_COLS;
    if (!needsMoreRows && !needsMoreCols) return;

    lastAutoExpandAtRef.current = now;
    updateActiveSheet(
      (s) => ({
        ...s,
        rows: needsMoreRows
          ? Math.min(MAX_SPREADSHEET_ROWS, Math.max(101, s.rows || 101, effectiveRows) + 25)
          : s.rows,
        cols: needsMoreCols
          ? Math.min(MAX_SPREADSHEET_COLS, Math.max(10, s.cols || 10, effectiveCols) + 3)
          : s.cols,
      }),
      { recordHistory: false }
    );
  };

  const focusCellWithCaret = (
    ref: string,
    opts: {
      caretAt?: 'start' | 'end' | 'selectAll';
      enterInlineEdit?: boolean;
      editMode?: 'quick' | 'edit';
      initialDraft?: string;
      keepAnchor?: boolean;
      allowExpand?: boolean;
    } = {}
  ) => {
    const coords = cellRefToCoords(ref);
    if (!coords) return;
    const maxR = opts.allowExpand && canEdit ? MAX_SPREADSHEET_ROWS - 1 : effectiveRows - 1;
    const maxC = opts.allowExpand && canEdit ? MAX_SPREADSHEET_COLS - 1 : effectiveCols - 1;
    const targetR = Math.max(0, Math.min(maxR, coords.r));
    const targetC = Math.max(0, Math.min(maxC, coords.c));

    if (opts.allowExpand && canEdit && (targetR >= effectiveRows || targetC >= effectiveCols)) {
      updateActiveSheet(
        (s) => ({
          ...s,
          rows:
            targetR >= effectiveRows
              ? Math.min(MAX_SPREADSHEET_ROWS, targetR + 15)
              : s.rows,
          cols:
            targetC >= effectiveCols
              ? Math.min(MAX_SPREADSHEET_COLS, targetC + 3)
              : s.cols,
        }),
        { recordHistory: false }
      );
    }

    const clampedRef = coordsToCellRef(targetR, targetC);
    if (opts.keepAnchor) {
      setFocusCell(clampedRef);
    } else {
      setAnchorCell(clampedRef);
      setFocusCell(clampedRef);
    }
    if (opts.enterInlineEdit) {
      const latestSheet = getLatestActiveSheet();
      beginCellEdit(
        clampedRef,
        opts.initialDraft ?? (latestSheet.cells[clampedRef] || ''),
        opts.editMode ?? 'edit'
      );
    } else {
      editingSessionRef.current = null;
      setEditingCell(null);
      setEditDraft('');
    }
    requestAnimationFrame(() => {
      const el = cellInputRefs.current[clampedRef];
      if (!el || el.disabled) return;
      el.focus({ preventScroll: false });
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      try {
        const len = el.value.length;
        if (opts.caretAt === 'selectAll') {
          el.setSelectionRange(0, len);
        } else if (opts.caretAt === 'start') {
          el.setSelectionRange(0, 0);
        } else {
          el.setSelectionRange(len, len);
        }
      } catch {
        // Ignore if input type does not support setSelectionRange
      }
    });
  };

  // Global mouseup to end drag-select, formula range picking, or range-move cleanly
  useEffect(() => {
    const handleMouseUp = () => {
      isSelectingRef.current = false;
      if (formulaPickDraggingRef.current) {
        formulaPickDraggingRef.current = false;
        const targetCaret =
          activeFormulaPickRef.current?.spanEnd ?? activeCaretRef.current;
        const inputEl = formulaBarSessionRef.current
          ? formulaBarInputRef.current
          : editingSessionRef.current
          ? cellInputRefs.current[editingSessionRef.current.cell]
          : null;
        if (inputEl) {
          requestAnimationFrame(() => {
            inputEl.focus({ preventScroll: false });
            try {
              inputEl.setSelectionRange(targetCaret, targetCaret);
            } catch {
              // noop
            }
          });
        }
      }
      const srcRange = moveRangeSourceRef.current;
      const targetRef = dropTargetCellRef.current;
      if (srcRange && targetRef) {
        const rawCoords = cellRefToCoords(targetRef);
        const colSpan = srcRange.endCol - srcRange.startCol;
        const rowSpan = srcRange.endRow - srcRange.startRow;
        if (rawCoords) {
          const safeStartRow = Math.max(0, Math.min(MAX_SPREADSHEET_ROWS - 1 - rowSpan, rawCoords.r));
          const safeStartCol = Math.max(0, Math.min(MAX_SPREADSHEET_COLS - 1 - colSpan, rawCoords.c));
          if (safeStartRow !== srcRange.startRow || safeStartCol !== srcRange.startCol) {
            const safeTargetRef = coordsToCellRef(safeStartRow, safeStartCol);
            onHaptic();
            updateActiveSheet((s) => {
              const updated = applyRangeOperation(s, srcRange, safeTargetRef, 'move');
              return {
                ...s,
                cells: updated.cells,
                styles: updated.styles,
                mergedRanges: updated.mergedRanges ?? s.mergedRanges,
                rows: Math.max(s.rows || 101, updated.rows || 101),
                cols: Math.min(MAX_SPREADSHEET_COLS, Math.max(s.cols || 10, updated.cols || 10)),
              };
            });
            setAnchorCell(safeTargetRef);
            setFocusCell(coordsToCellRef(safeStartRow + rowSpan, safeStartCol + colSpan));
            requestAnimationFrame(() => {
              const el = cellInputRefs.current[safeTargetRef];
              if (el) {
                el.focus({ preventScroll: false });
                try {
                  el.setSelectionRange(el.value.length, el.value.length);
                } catch {
                  // noop
                }
              }
            });
            onNotify(
              L(
                `Rango movido a ${safeTargetRef} sin perder valores ni fórmulas.`,
                `Range moved to ${safeTargetRef} cleanly.`,
                `已将选区移动至 ${safeTargetRef}。`
              )
            );
          }
        }
      }
      moveRangeSourceRef.current = null;
      setIsMovingRange(false);
      setDropTargetCell(null);
    };
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSheet, currentDoc.id]);

  const handleCellChange = (key: string, val: string) => {
    commitCellValueToSheet(getLatestActiveSheet().id, key, val);
  };

  const handleDeleteSelection = () => {
    if (!canEdit) return;
    commitAllPendingEdits();
    onHaptic();
    updateActiveSheet((s) => ({
      ...s,
      ...clearRangeContents(s, selectionRange),
    }));
    onNotify(
      L(
        `Contenido limpiado en ${selectionLabel} (formato conservado).`,
        `Cleared contents in ${selectionLabel} (formatting preserved).`,
        `已清除 ${selectionLabel} 内容（保留格式）。`
      )
    );
  };

  const applyStyleToSelection = (patch: Partial<SpreadsheetCellStyle>) => {
    if (!canEdit) return;
    commitAllPendingEdits();
    onHaptic();
    updateActiveSheet((s) => {
      const nextStyles = { ...s.styles };
      for (const ref of selectionRefs) {
        const cur = nextStyles[ref] || {};
        nextStyles[ref] = { ...cur, ...patch };
      }
      return { ...s, styles: nextStyles };
    });
  };

  // Reset ephemeral edit drafts cleanly when switching sheet tabs or workbooks (unless preserving cross-sheet formula picking)
  useEffect(() => {
    editingSessionRef.current = null;
    setEditingCell(null);
    setEditDraft('');
    setRenamingSheetId(null);
    if (preserveFormulaOnTabSwitchRef.current && formulaBarSessionRef.current) {
      preserveFormulaOnTabSwitchRef.current = false;
      return;
    }
    preserveFormulaOnTabSwitchRef.current = false;
    formulaBarSessionRef.current = null;
    setFormulaBarEditing(false);
    setFormulaBarDraft('');
    activeFormulaPickRef.current = null;
    setPickedPreviewRange(null);
    setAutocompleteDismissedDraft(null);
  }, [sheetHistoryKey]);

  useEffect(() => {
    preserveFormulaOnTabSwitchRef.current = false;
    formulaBarSessionRef.current = null;
    setFormulaBarEditing(false);
    setFormulaBarDraft('');
    activeFormulaPickRef.current = null;
    setPickedPreviewRange(null);
    setAutocompleteDismissedDraft(null);
    setRenamingSheetId(null);
  }, [currentDoc.id]);

  // Clipboard helpers
  const buildSelectionTsv = (): string => {
    const tsvRows: string[] = [];
    for (let r = selectionRange.startRow; r <= selectionRange.endRow; r++) {
      const cols: string[] = [];
      for (let c = selectionRange.startCol; c <= selectionRange.endCol; c++) {
        const ref = coordsToCellRef(r, c);
        cols.push(
          evaluateSheetCell(activeSheet.cells[ref], activeSheet.cells, undefined, aiOverrides, {
            maxRows: effectiveRows,
            maxCols: effectiveCols,
            currentCell: ref,
            sheets: currentDoc.sheets,
            currentSheetId: activeSheet.id,
            currentSheetName: activeSheet.name,
          })
        );
      }
      tsvRows.push(cols.join('\t'));
    }
    return tsvRows.join('\n');
  };

  const copySelectionToClipboard = async (mode: 'copy' | 'cut') => {
    commitAllPendingEdits();
    onHaptic();
    const tsv = buildSelectionTsv();
    setClipboardRange({
      range: selectionRange,
      mode,
      sheetSnapshot: activeSheet,
      tsvText: tsv,
    });
    await navigator.clipboard?.writeText(tsv).catch(() => undefined);
    onNotify(
      mode === 'cut'
        ? L(`Cortado ${selectionLabel}`, `Cut ${selectionLabel}`, `已剪切 ${selectionLabel}`)
        : L(`Copiado ${selectionLabel}`, `Copied ${selectionLabel}`, `已复制 ${selectionLabel}`)
    );
  };

  const applyTsvOrInternalPaste = (externalTxt?: string | null): boolean => {
    if (!canEdit) return false;
    const useInternal = Boolean(
      clipboardRange &&
        (externalTxt === undefined ||
          externalTxt === null ||
          externalTxt === clipboardRange.tsvText)
    );

    if (useInternal && clipboardRange) {
      onHaptic();
      const targetCoords = cellRefToCoords(anchorCell) || { r: 0, c: 0 };
      const opMode = clipboardRange.mode === 'cut' ? 'move' : 'copy';
      updateActiveSheet((s) => {
        const source =
          clipboardRange.sheetSnapshot.id === s.id
            ? s
            : {
                ...s,
                cells: { ...clipboardRange.sheetSnapshot.cells },
                styles: { ...clipboardRange.sheetSnapshot.styles },
              };
        const res = applyRangeOperation(source, clipboardRange.range, anchorCell, opMode);
        if (clipboardRange.sheetSnapshot.id !== s.id && opMode === 'copy') {
          return {
            ...s,
            rows: Math.max(s.rows || 101, res.rows || 101),
            cols: Math.max(s.cols || 10, res.cols || 10),
            cells: { ...s.cells, ...res.cells },
            styles: { ...s.styles, ...res.styles },
          };
        }
        return { ...s, ...res };
      });
      const rSpan = clipboardRange.range.endRow - clipboardRange.range.startRow;
      const cSpan = clipboardRange.range.endCol - clipboardRange.range.startCol;
      setFocusCell(coordsToCellRef(targetCoords.r + rSpan, targetCoords.c + cSpan));
      if (clipboardRange.mode === 'cut') setClipboardRange(null);
      return true;
    }

    if (!externalTxt) return false;
    onHaptic();
    setClipboardRange(null);
    const start = cellRefToCoords(anchorCell) || { r: 0, c: 0 };
    const rawLines = externalTxt.split(/\r?\n/);
    if (rawLines.length > 1 && rawLines[rawLines.length - 1] === '') {
      rawLines.pop();
    }
    let maxColsPasted = 1;
    const parsedGrid = rawLines.map((line) => {
      const parts = line.split('\t');
      if (parts.length > maxColsPasted) maxColsPasted = parts.length;
      return parts;
    });

    updateActiveSheet((s) => {
      const nextCells = { ...s.cells };
      parsedGrid.forEach((parts, rOff) => {
        parts.forEach((cellVal, cOff) => {
          const targetR = start.r + rOff;
          const targetC = start.c + cOff;
          if (targetR < MAX_SPREADSHEET_ROWS && targetC < MAX_SPREADSHEET_COLS) {
            const ref = coordsToCellRef(targetR, targetC);
            if (cellVal === '') {
              delete nextCells[ref];
            } else {
              nextCells[ref] = cellVal;
            }
          }
        });
      });
      return {
        ...s,
        rows: Math.min(
          MAX_SPREADSHEET_ROWS,
          Math.max(101, s.rows || 101, start.r + parsedGrid.length + 4)
        ),
        cols: Math.min(
          MAX_SPREADSHEET_COLS,
          Math.max(10, s.cols || 10, start.c + maxColsPasted + 2)
        ),
        cells: nextCells,
      };
    });
    const endR = Math.min(MAX_SPREADSHEET_ROWS - 1, start.r + parsedGrid.length - 1);
    const endC = Math.min(MAX_SPREADSHEET_COLS - 1, start.c + maxColsPasted - 1);
    setFocusCell(coordsToCellRef(endR, endC));
    return true;
  };

  const pasteClipboardAtSelection = async () => {
    if (!canEdit) return;
    let clipTxt: string | null = null;
    try {
      clipTxt = await navigator.clipboard.readText();
    } catch {
      clipTxt = null;
    }
    if (clipTxt && clipTxt.length > 0) {
      applyTsvOrInternalPaste(clipTxt);
      return;
    }
    applyTsvOrInternalPaste(null);
  };

  const canFillRightInSelection = (): boolean => {
    if (selectionRange.endCol > selectionRange.startCol) return true;
    if (selectionRange.startCol === 0) return false;
    for (let r = selectionRange.startRow; r <= selectionRange.endRow; r++) {
      if ((activeSheet.cells[coordsToCellRef(r, selectionRange.startCol - 1)] || '') !== '') {
        return true;
      }
    }
    return false;
  };

  const handleFillDirection = (direction: 'down' | 'right') => {
    if (!canEdit) return;
    commitAllPendingEdits();
    const res = fillSheetRange(getLatestActiveSheet(), selectionRange, direction);
    if (!res.changed) return;
    onHaptic();
    updateActiveSheet((s) => ({
      ...s,
      cells: res.cells,
      styles: res.styles,
    }));
    onNotify(
      direction === 'down'
        ? L(
            `Rellenado hacia abajo en ${selectionLabel}.`,
            `Filled down in ${selectionLabel}.`,
            `已向下填充 ${selectionLabel}。`
          )
        : L(
            `Rellenado a la derecha en ${selectionLabel}.`,
            `Filled right in ${selectionLabel}.`,
            `已向右填充 ${selectionLabel}。`
          )
    );
  };

  const handleAutoFillDown = () => {
    if (!canEdit) return;
    commitAllPendingEdits();
    const latest = getLatestActiveSheet();
    const targetEndRow = findAutoFillDownEndRow(latest, selectionRange, MAX_SPREADSHEET_ROWS);
    if (targetEndRow <= selectionRange.endRow) {
      onNotify(
        L(
          'No hay filas adyacentes continuas debajo para autorrellenar.',
          'No contiguous adjacent rows below to auto-fill.',
          '下方相邻列没有连续数据可自动填充。'
        )
      );
      return;
    }
    onHaptic();
    const filled = autoFillRangeDown(latest, selectionRange, targetEndRow);
    updateActiveSheet((s) => ({
      ...s,
      ...filled,
    }));
    setFocusCell(coordsToCellRef(targetEndRow, selectionRange.endCol));
    onNotify(
      L(
        `Autorrellenado hasta fila ${targetEndRow + 1}.`,
        `Auto-filled down to row ${targetEndRow + 1}.`,
        `已自动向下填充至第 ${targetEndRow + 1} 行。`
      )
    );
  };

  const handleDuplicateRow = () => {
    if (!canEdit) return;
    onHaptic();
    const rowIdx = selectionRange.startRow;
    const targetRef = coordsToCellRef(rowIdx + 1, 0);
    const rowRange: NormalizedRange = {
      startRow: rowIdx,
      endRow: rowIdx,
      startCol: 0,
      endCol: effectiveCols - 1,
    };
    updateActiveSheet((s) => ({
      ...s,
      ...applyRangeOperation(s, rowRange, targetRef, 'copy'),
    }));
    onNotify(L(`Fila ${rowIdx + 1} duplicada abajo.`, `Row ${rowIdx + 1} duplicated below.`, `已向下复制第 ${rowIdx + 1} 行。`));
  };

  const handleDuplicateCol = () => {
    if (!canEdit) return;
    onHaptic();
    const colIdx = selectionRange.startCol;
    const targetCol = Math.min(MAX_SPREADSHEET_COLS - 1, colIdx + 1);
    const targetRef = coordsToCellRef(0, targetCol);
    const colRange: NormalizedRange = {
      startRow: 0,
      endRow: effectiveRows - 1,
      startCol: colIdx,
      endCol: colIdx,
    };
    updateActiveSheet((s) => ({
      ...s,
      ...applyRangeOperation(s, colRange, targetRef, 'copy'),
    }));
    onNotify(
      L(
        `Columna ${colIndexToName(colIdx)} duplicada en ${colIndexToName(targetCol)}.`,
        `Column ${colIndexToName(colIdx)} duplicated to ${colIndexToName(targetCol)}.`,
        `已复制列 ${colIndexToName(colIdx)} 到 ${colIndexToName(targetCol)}。`
      )
    );
  };

  const handleDuplicateBlock = () => {
    if (!canEdit) return;
    onHaptic();
    const targetRow = selectionRange.endRow + 1;
    const targetRef = coordsToCellRef(targetRow, selectionRange.startCol);
    updateActiveSheet((s) => ({
      ...s,
      ...applyRangeOperation(s, selectionRange, targetRef, 'copy'),
    }));
    const rowSpan = selectionRange.endRow - selectionRange.startRow;
    const colSpan = selectionRange.endCol - selectionRange.startCol;
    setAnchorCell(targetRef);
    setFocusCell(coordsToCellRef(targetRow + rowSpan, selectionRange.startCol + colSpan));
    onNotify(L(`Bloque duplicado en ${targetRef}.`, `Block duplicated at ${targetRef}.`, `选区已复制到 ${targetRef}。`));
  };

  const handleToggleMerge = () => {
    if (!canEdit) return;
    onHaptic();
    const existingIdx = (activeSheet.mergedRanges || []).findIndex(
      (mr) =>
        mr.startRow === selectionRange.startRow &&
        mr.startCol === selectionRange.startCol
    );
    if (existingIdx >= 0) {
      updateActiveSheet((s) => ({
        ...s,
        mergedRanges: (s.mergedRanges || []).filter((_, i) => i !== existingIdx),
      }));
      onNotify(L('Celdas divididas.', 'Cells unmerged.', '已取消合并单元格。'));
      return;
    }
    if (
      selectionRange.startRow === selectionRange.endRow &&
      selectionRange.startCol === selectionRange.endCol
    ) {
      onNotify(
        L(
          'Selecciona 2 o más celdas para combinar.',
          'Select 2+ cells to merge.',
          '请选择至少 2 个单元格进行合并。'
        )
      );
      return;
    }
    const newMerge: SpreadsheetMergedRange = {
      id: generateId('mrg'),
      startRow: selectionRange.startRow,
      startCol: selectionRange.startCol,
      endRow: selectionRange.endRow,
      endCol: selectionRange.endCol,
    };
    updateActiveSheet((s) => ({
      ...s,
      mergedRanges: [...(s.mergedRanges || []), newMerge],
    }));
    onNotify(L(`Celdas ${selectionLabel} combinadas.`, `Merged ${selectionLabel}.`, `已合并 ${selectionLabel}。`));
  };

  const handleSortColumn = (dir: 'asc' | 'desc') => {
    if (!canEdit) return;
    commitAllPendingEdits();
    onHaptic();
    const colIdx = selectionRange.startCol;
    updateActiveSheet((s) => ({
      ...s,
      cells: sortSheetByColumn(s, colIdx, dir, 1, latestDocRef.current.sheets),
    }));
    onNotify(
      L(
        `Columna ${colIndexToName(colIdx)} ordenada (${dir === 'asc' ? 'A-Z' : 'Z-A'}).`,
        `Column ${colIndexToName(colIdx)} sorted (${dir === 'asc' ? 'A-Z' : 'Z-A'}).`,
        `已按列 ${colIndexToName(colIdx)} 排序 (${dir === 'asc' ? '升序' : '降序'})。`
      )
    );
  };

  const handleInsertQuickBlock = (kind: QuickBlockKind) => {
    if (!canEdit) return;
    commitAllPendingEdits();
    const tpl = ACCOUNTING_QUICK_BLOCKS.find((b) => b.kind === kind);
    if (!tpl) return;
    onHaptic();
    const freeRow = findFirstEmptyRow(activeSheet.cells, 0);
    const startRow = freeRow > 0 ? freeRow + 1 : 0;
    const startCol = 0;
    const built = tpl.buildRows(lang, startRow, startCol);
    const startRef = coordsToCellRef(startRow, startCol);
    const endRef = coordsToCellRef(startRow + built.rowCount - 1, startCol + built.colCount - 1);

    const existingFloatingCount =
      (activeSheet.attachedCharts?.length || 0) +
      (activeSheet.floatingBlocks?.length || 0) +
      (activeSheet.attachedMindMaps?.length || 0);
    const colPos = existingFloatingCount % 2;
    const rowPos = Math.floor(existingFloatingCount / 2);

    const floatingBlk: SpreadsheetFloatingBlock = {
      id: generateId('fblk'),
      kind,
      title: tpl.label[lang],
      startCell: startRef,
      x: 16 + colPos * 460,
      y: 16 + rowPos * 350,
      width: 440,
      height: 290,
      zIndex: existingFloatingCount + 2,
      createdAt: Date.now(),
    };

    updateActiveSheet((s) => ({
      ...s,
      rows: Math.max(101, s.rows || 101, startRow + built.rowCount + 8),
      cols: Math.max(s.cols, built.colCount + 1),
      cells: { ...s.cells, ...built.cells },
      styles: { ...s.styles, ...built.styles },
      floatingBlocks: [...(s.floatingBlocks || []), floatingBlk],
    }));

    setAnchorCell(startRef);
    setFocusCell(endRef);
    onNotify(
      L(
        `Bloque "${tpl.label[lang]}" insertado en ${startRef} + tarjeta flotante.`,
        `Block "${tpl.label[lang]}" inserted at ${startRef} + floating card.`,
        `已在 ${startRef} 插入「${tpl.label[lang]}」模块并生成浮动看板。`
      )
    );
  };

  const handleInsertAiFormula = () => {
    if (!canEdit) return;
    commitAllPendingEdits();
    onHaptic();
    const target =
      selectionRange.endRow > selectionRange.startRow ||
      selectionRange.endCol > selectionRange.startCol
        ? selectionLabel
        : 'A1:D4';
    const hint = L('Resume los puntos clave', 'Summarize key insights', '总结关键数据');
    const formula = `=AI("${hint}", ${target})`;
    handleCellChange(anchorCell, formula);
    focusCellWithCaret(anchorCell, {
      enterInlineEdit: true,
      editMode: 'edit',
      initialDraft: formula,
      caretAt: 'end',
    });
  };

  const handleCreateDoc = () => {
    if (!canEdit) return;
    commitAllPendingEdits();
    onHaptic();
    const fresh = createStarterSpreadsheet(lang);
    fresh.activeSheetId = fresh.sheets[0].id;
    onSaveDoc(fresh);
    setSelectedDocId(fresh.id);
    onNotify(
      L(
        'Nueva hoja de cálculo creada (101 filas).',
        'New spreadsheet created (101 rows).',
        '已新建电子表格（默认 101 行）。'
      )
    );
  };

  const nextFloatingPosition = (defaultW: number, defaultH: number) => {
    const count =
      (activeSheet.attachedCharts?.length || 0) +
      (activeSheet.floatingBlocks?.length || 0) +
      (activeSheet.attachedMindMaps?.length || 0);
    const colSlot = count % 2;
    const rowSlot = Math.floor(count / 2);
    return {
      x: 16 + colSlot * (defaultW + 24),
      y: 16 + rowSlot * (defaultH + 24),
      width: defaultW,
      height: defaultH,
      zIndex: count + 5,
    };
  };

  const handleAttachMindMap = (mm: MindMapDoc) => {
    if (!canEdit) return;
    onHaptic();
    const pos = nextFloatingPosition(560, 380);
    const attached: SpreadsheetAttachedMindMap = {
      id: generateId('amm'),
      mindMapId: mm.id,
      title: mm.title,
      branchStyle: mm.branchStyle,
      nodes: mm.nodes.map((n) => ({ ...n })),
      ...pos,
      attachedAt: Date.now(),
    };
    updateActiveSheet((s) => ({
      ...s,
      attachedMindMaps: [...(s.attachedMindMaps || []), attached],
    }));
    setSelectedFloatingId(attached.id);
    setCascadeOpen(false);
    onNotify(
      L(
        `Mapa mental "${mm.title}" adjuntado como canvas 4K editable.`,
        `Mind map "${mm.title}" attached as editable 4K canvas.`,
        `已插入可编辑 4K 思维导图「${mm.title}」。`
      )
    );
  };

  const handleAttachChart = (tplId: string, useSelectionRange = false) => {
    if (!canEdit) return;
    const tpl = SPREADSHEET_CHART_TEMPLATES.find((t) => t.id === tplId) || SPREADSHEET_CHART_TEMPLATES[0];
    onHaptic();
    const pos = nextFloatingPosition(450, 310);
    const hasMulti =
      selectionRange.endRow > selectionRange.startRow ||
      selectionRange.endCol > selectionRange.startCol;
    const dataRange = useSelectionRange && hasMulti ? selectionLabel : undefined;

    const chart: SpreadsheetAttachedChart = {
      id: generateId('schart'),
      templateId: tpl.id,
      title: useSelectionRange && dataRange ? `${L('Gráfico', 'Chart', '图表')} (${dataRange})` : tpl.name[lang],
      dataRange,
      useLiveCells: useSelectionRange,
      ...pos,
      createdAt: Date.now(),
    };
    updateActiveSheet((s) => ({
      ...s,
      attachedCharts: [...(s.attachedCharts || []), chart],
    }));
    setSelectedFloatingId(chart.id);
    setCascadeOpen(false);
    onNotify(
      L(
        `Gráfico dinámico "${chart.title}" agregado al lienzo flotante.`,
        `Dynamic chart "${chart.title}" added to floating canvas.`,
        `已添加浮动动态图表「${chart.title}」。`
      )
    );
  };

  const handleDuplicateFloatingItem = (
    kind: 'chart' | 'mindmap' | 'block',
    id: string
  ) => {
    if (!canEdit) return;
    onHaptic();
    updateActiveSheet((s) => {
      if (kind === 'chart') {
        const orig = (s.attachedCharts || []).find((c) => c.id === id);
        if (!orig) return s;
        const copy: SpreadsheetAttachedChart = {
          ...orig,
          id: generateId('schart'),
          x: (orig.x ?? 16) + 28,
          y: (orig.y ?? 16) + 28,
          zIndex: (orig.zIndex ?? 10) + 1,
          createdAt: Date.now(),
        };
        return { ...s, attachedCharts: [...(s.attachedCharts || []), copy] };
      }
      if (kind === 'mindmap') {
        const orig = (s.attachedMindMaps || []).find((m) => m.id === id);
        if (!orig) return s;
        const copy: SpreadsheetAttachedMindMap = {
          ...orig,
          id: generateId('amm'),
          nodes: orig.nodes.map((n) => ({ ...n })),
          x: (orig.x ?? 16) + 28,
          y: (orig.y ?? 16) + 28,
          zIndex: (orig.zIndex ?? 10) + 1,
          attachedAt: Date.now(),
        };
        return { ...s, attachedMindMaps: [...(s.attachedMindMaps || []), copy] };
      }
      const orig = (s.floatingBlocks || []).find((b) => b.id === id);
      if (!orig) return s;
      const copy: SpreadsheetFloatingBlock = {
        ...orig,
        id: generateId('fblk'),
        x: orig.x + 28,
        y: orig.y + 28,
        zIndex: orig.zIndex + 1,
        createdAt: Date.now(),
      };
      return { ...s, floatingBlocks: [...(s.floatingBlocks || []), copy] };
    });
  };

  const handleToggleChartPlacement = (
    chartId: string,
    targetPlacement: 'table' | 'canvas'
  ) => {
    if (!canEdit) return;
    onHaptic();
    updateActiveSheet((s) => ({
      ...s,
      attachedCharts: (s.attachedCharts || []).map((c, idx) =>
        c.id === chartId
          ? {
              ...c,
              placement: targetPlacement,
              tableX: c.tableX ?? 260 + (idx % 2) * 40,
              tableY: c.tableY ?? 36 + (idx % 3) * 32,
              width: c.width ?? 420,
              height: c.height ?? 285,
              zIndex: 35 + idx,
            }
          : c
      ),
    }));
    onNotify(
      targetPlacement === 'table'
        ? L(
            'Gráfico movido dentro de la tabla. Arrástralo o redimensiónalo al estilo Excel.',
            'Chart moved onto the sheet grid. Drag or resize it Excel-style.',
            '图表已移入工作表上方，可自由拖动与调整大小。'
          )
        : L(
            'Gráfico devuelto al lienzo inferior.',
            'Chart returned to the lower floating canvas.',
            '图表已移回下方浮动区。'
          )
    );
  };

  const handleRemoveFloatingItem = (
    kind: 'chart' | 'mindmap' | 'block',
    id: string
  ) => {
    if (!canEdit) return;
    onHaptic();
    updateActiveSheet((s) => {
      if (kind === 'chart') {
        return { ...s, attachedCharts: (s.attachedCharts || []).filter((c) => c.id !== id) };
      }
      if (kind === 'mindmap') {
        return { ...s, attachedMindMaps: (s.attachedMindMaps || []).filter((m) => m.id !== id) };
      }
      return { ...s, floatingBlocks: (s.floatingBlocks || []).filter((b) => b.id !== id) };
    });
  };

  const handleAddTab = () => {
    if (!canEdit) return;
    commitAllPendingEdits();
    onHaptic();
    const baseDoc = latestDocRef.current;
    const num = baseDoc.sheets.length + 1;
    const nextTab = createEmptySheet(L(`Hoja ${num}`, `Sheet ${num}`, `工作表 ${num}`), false);
    commitDoc({
      ...baseDoc,
      sheets: [...baseDoc.sheets, nextTab],
      activeSheetId: nextTab.id,
    });
  };

  const handleExport = async (format: 'xlsx' | 'png4k' | 'csv' | 'json') => {
    commitAllPendingEdits();
    onHaptic();
    setUiError(null);
    setBusyState('export');
    const safeName = (currentDoc.title || 'vico-sheet').replace(/[^a-zA-Z0-9_-]+/g, '-');

    try {
      if (format === 'png4k') {
        const blob = await renderSpreadsheetFull4KPngBlob(currentDoc, activeSheet, lang);
        if (!blob) {
          const msg = L('No se pudo renderizar el PNG 4K.', 'Could not render 4K PNG.', '无法生成 4K PNG。');
          setUiError(msg);
          onNotify(msg);
          return;
        }
        const res = await saveBlobWithPicker(blob, `${safeName}-4K.png`, 'PNG 4K Image', '.png');
        if (res !== 'cancelled') {
          onNotify(
            L(
              `Vista completa exportada en PNG 4K (${safeName}-4K.png).`,
              `Full view exported as 4K PNG (${safeName}-4K.png).`,
              `已导出完整 4K PNG 视图 (${safeName}-4K.png)。`
            )
          );
        }
        return;
      }

      let blob: Blob;
      let ext = '.xlsx';
      let label = 'Excel Workbook (.xlsx)';

      if (format === 'json') {
        blob = new Blob([JSON.stringify(currentDoc, null, 2)], { type: 'application/json' });
        ext = '.json';
        label = 'VICO Spreadsheet JSON';
      } else if (format === 'csv') {
        const lines: string[] = [];
        for (let r = 0; r < effectiveRows; r++) {
          const rowVals: string[] = [];
          for (let c = 0; c < effectiveCols; c++) {
            const key = `${colIndexToName(c)}${r + 1}`;
            const val = evaluateSheetCell(activeSheet.cells[key], activeSheet.cells, undefined, aiOverrides, {
              maxRows: effectiveRows,
              maxCols: effectiveCols,
              currentCell: key,
              sheets: currentDoc.sheets,
              currentSheetId: activeSheet.id,
              currentSheetName: activeSheet.name,
            });
            rowVals.push(`"${val.replace(/"/g, '""')}"`);
          }
          if (rowVals.some((v) => v !== '""')) lines.push(rowVals.join(','));
        }
        blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
        ext = '.csv';
        label = 'CSV File';
      } else {
        const bytes = buildRealXlsxBytes(currentDoc, lang);
        blob = new Blob([bytes.buffer as ArrayBuffer], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        ext = '.xlsx';
        label = 'Excel Workbook (.xlsx)';
      }

      const res = await saveBlobWithPicker(blob, `${safeName}${ext}`, label, ext);
      if (res !== 'cancelled') {
        onNotify(
          L(
            `Archivo real guardado en tu dispositivo (${safeName}${ext}).`,
            `File saved to your device (${safeName}${ext}).`,
            `文件已保存到设备 (${safeName}${ext})。`
          )
        );
      }
    } catch {
      const msg = L('Error al exportar la hoja de cálculo.', 'Failed to export spreadsheet.', '导出电子表格失败。');
      setUiError(msg);
      onNotify(msg);
    } finally {
      setBusyState(null);
    }
  };

  const handleImportFile = async (file: File) => {
    setUiError(null);
    setBusyState('import');
    try {
      const text = await file.text();
      if (!text.trim()) {
        const msg = L('El archivo seleccionado está vacío.', 'Selected file is empty.', '所选文件为空。');
        setUiError(msg);
        onNotify(msg);
        return;
      }
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text) as SpreadsheetDoc;
        if (parsed && Array.isArray(parsed.sheets) && parsed.sheets.length > 0) {
          const imported: SpreadsheetDoc = {
            ...parsed,
            id: generateId('xls'),
            title: parsed.title || file.name.replace(/\.json$/i, ''),
            updatedAt: Date.now(),
          };
          onSaveDoc(imported);
          setSelectedDocId(imported.id);
          onNotify(L('Hoja JSON importada.', 'JSON spreadsheet imported.', '已导入 JSON 表格。'));
          return;
        }
      }

      const cells: Record<string, string> = {};
      let maxCols = 8;
      if (text.trim().startsWith('<')) {
        const docParsed = new DOMParser().parseFromString(text, 'text/html');
        const trs = Array.from(docParsed.querySelectorAll('tr'));
        trs.forEach((tr, rIdx) => {
          const tds = Array.from(tr.querySelectorAll('td,th'));
          maxCols = Math.max(maxCols, tds.length);
          tds.forEach((td, cIdx) => {
            const val = (td.textContent || '').trim();
            if (val && cIdx < 26) cells[`${colIndexToName(cIdx)}${rIdx + 1}`] = val;
          });
        });
      } else {
        const lines = text.split(/\r?\n/);
        lines.forEach((line, rIdx) => {
          if (!line.trim()) return;
          const cols = line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
          maxCols = Math.max(maxCols, cols.length);
          cols.forEach((rawCell, cIdx) => {
            const clean = rawCell.trim().replace(/^"|"$/g, '').replace(/""/g, '"');
            if (clean && cIdx < 26) cells[`${colIndexToName(cIdx)}${rIdx + 1}`] = clean;
          });
        });
      }

      const now = Date.now();
      const sheet: SpreadsheetSheet = {
        id: generateId('sheet'),
        name: file.name.replace(/\.[^.]+$/, ''),
        rows: Math.max(101, Object.keys(cells).length + 5),
        cols: Math.min(26, maxCols + 2),
        cells,
        styles: {},
        freezeTopRow: true,
        attachedMindMaps: [],
        attachedCharts: [],
        floatingBlocks: [],
      };
      const nextDoc: SpreadsheetDoc = {
        id: generateId('xls'),
        title: file.name.replace(/\.[^.]+$/, ''),
        sheets: [sheet],
        activeSheetId: sheet.id,
        createdAt: now,
        updatedAt: now,
      };
      onSaveDoc(nextDoc);
      setSelectedDocId(nextDoc.id);
      onNotify(
        L(
          'Hoja de cálculo / CSV importado correctamente.',
          'Spreadsheet / CSV imported.',
          '电子表格 / CSV 导入成功。'
        )
      );
    } catch {
      const msg = L('No se pudo leer el archivo importado.', 'Could not read imported file.', '无法读取导入的文件。');
      setUiError(msg);
      onNotify(msg);
    } finally {
      setBusyState(null);
    }
  };

  const handleOpenPicker = async () => {
    onHaptic();
    const w = window as unknown as {
      showOpenFilePicker?: (opts: {
        types: Array<{ description: string; accept: Record<string, string[]> }>;
      }) => Promise<Array<{ getFile: () => Promise<File> }>>;
    };
    if (typeof w.showOpenFilePicker === 'function') {
      try {
        const [handle] = await w.showOpenFilePicker({
          types: [
            {
              description: 'Spreadsheets (.csv, .xls, .json)',
              accept: {
                'text/csv': ['.csv'],
                'application/vnd.ms-excel': ['.xls'],
                'application/json': ['.json'],
              },
            },
          ],
        });
        const file = await handle.getFile();
        await handleImportFile(file);
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    fileInputRef.current?.click();
  };

  const handleShareSheet = async () => {
    onHaptic();
    const lines: string[] = [];
    for (let r = 0; r < effectiveRows; r++) {
      const row: string[] = [];
      for (let c = 0; c < effectiveCols; c++) {
        const k = `${colIndexToName(c)}${r + 1}`;
        const v = evaluateSheetCell(activeSheet.cells[k], activeSheet.cells, undefined, aiOverrides, {
          maxRows: effectiveRows,
          maxCols: effectiveCols,
          currentCell: k,
          sheets: currentDoc.sheets,
          currentSheetId: activeSheet.id,
          currentSheetName: activeSheet.name,
        });
        if (v) row.push(`${k}: ${v}`);
      }
      if (row.length > 0) lines.push(row.join(' | '));
    }
    const text = `${currentDoc.title}\n${lines.join('\n')}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: currentDoc.title, text });
        return;
      } catch {
        // fallback clipboard
      }
    }
    await navigator.clipboard?.writeText(text).catch(() => undefined);
    onNotify(
      L(
        'Contenido de la hoja copiado para compartir.',
        'Sheet copied to share.',
        '表格内容已复制，可直接分享。'
      )
    );
  };

  // Filtered row indices (always keep Row 0 header, show all rows if no filter)
  const visibleRowIndices = useMemo(() => {
    const q = (activeSheet.filterText || '').trim().toLowerCase();
    const rows: number[] = [];
    for (let r = 0; r < effectiveRows; r++) {
      if (!q || r === 0) {
        rows.push(r);
        continue;
      }
      let matches = false;
      for (let c = 0; c < effectiveCols; c++) {
        const ref = coordsToCellRef(r, c);
        const raw = activeSheet.cells[ref] || '';
        const evalStr = evaluateSheetCell(raw, activeSheet.cells, undefined, aiOverrides, {
          maxRows: effectiveRows,
          maxCols: effectiveCols,
          currentCell: ref,
          sheets: currentDoc.sheets,
          currentSheetId: activeSheet.id,
          currentSheetName: activeSheet.name,
        });
        if (
          raw.toLowerCase().includes(q) ||
          evalStr.toLowerCase().includes(q)
        ) {
          matches = true;
          break;
        }
      }
      if (matches) rows.push(r);
    }
    return rows;
  }, [activeSheet.cells, activeSheet.filterText, activeSheet.id, activeSheet.name, aiOverrides, currentDoc.sheets, effectiveCols, effectiveRows]);

  const formulaDiagnostics = useMemo(
    () =>
      collectSheetFormulaErrors(activeSheet.cells, aiOverrides, {
        maxRows: effectiveRows,
        maxCols: effectiveCols,
        sheets: currentDoc.sheets,
        currentSheetId: activeSheet.id,
        currentSheetName: activeSheet.name,
      }),
    [activeSheet.cells, activeSheet.id, activeSheet.name, aiOverrides, currentDoc.sheets, effectiveCols, effectiveRows]
  );

  const hasPopulatedCells = useMemo(
    () => Object.values(activeSheet.cells).some((v) => typeof v === 'string' && v.trim() !== ''),
    [activeSheet.cells]
  );

  const dropPreviewRange = useMemo<NormalizedRange | null>(() => {
    if (!isMovingRange || !dropTargetCell || !moveRangeSourceRef.current) return null;
    const src = moveRangeSourceRef.current;
    const rowSpan = src.endRow - src.startRow;
    const colSpan = src.endCol - src.startCol;
    const coords = cellRefToCoords(dropTargetCell);
    if (!coords) return null;
    const safeRow = Math.max(0, coords.r);
    const safeCol = Math.max(0, Math.min(25 - colSpan, coords.c));
    return {
      startRow: safeRow,
      endRow: safeRow + rowSpan,
      startCol: safeCol,
      endCol: safeCol + colSpan,
    };
  }, [dropTargetCell, isMovingRange]);

  // Compute dynamic height for the lower floating workspace (exclude charts moved into table grid)
  const canvasCharts = useMemo(
    () => (activeSheet.attachedCharts || []).filter((c) => c.placement !== 'table'),
    [activeSheet.attachedCharts]
  );
  const tableCharts = useMemo(
    () => (activeSheet.attachedCharts || []).filter((c) => c.placement === 'table'),
    [activeSheet.attachedCharts]
  );

  const floatingItemsCount =
    canvasCharts.length +
    (activeSheet.floatingBlocks?.length || 0) +
    (activeSheet.attachedMindMaps?.length || 0);

  const floatingStageHeight = useMemo(() => {
    let maxH = 380;
    canvasCharts.forEach((ch, idx) => {
      const y = ch.y ?? 16 + Math.floor(idx / 2) * 334;
      const h = ch.height ?? 310;
      maxH = Math.max(maxH, y + h + 32);
    });
    (activeSheet.floatingBlocks || []).forEach((blk) => {
      maxH = Math.max(maxH, blk.y + blk.height + 32);
    });
    (activeSheet.attachedMindMaps || []).forEach((mm, idx) => {
      const y = mm.y ?? 16 + idx * 404;
      const h = mm.height ?? 380;
      maxH = Math.max(maxH, y + h + 32);
    });
    return maxH;
  }, [activeSheet.attachedMindMaps, activeSheet.floatingBlocks, canvasCharts]);

  const beginFloatingPointer = (
    e: React.PointerEvent,
    kind: 'chart' | 'mindmap' | 'block',
    id: string,
    mode: 'move' | 'resize',
    origX: number,
    origY: number,
    origW: number,
    origH: number,
    surface: 'canvas' | 'table' = 'canvas'
  ) => {
    if (!canEdit) return;
    e.stopPropagation();
    pushSheetUndoSnapshot(activeSheet);
    setSelectedFloatingId(id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    floatingDragRef.current = {
      kind,
      surface,
      id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX,
      origY,
      origW,
      origH,
    };
  };

  const moveFloatingPointer = (e: React.PointerEvent) => {
    const drag = floatingDragRef.current;
    if (!drag || !canEdit) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const nextX = Math.max(0, Math.round(drag.origX + dx));
    const nextY = Math.max(0, Math.round(drag.origY + dy));
    const nextW = Math.max(260, Math.round(drag.origW + dx));
    const nextH = Math.max(200, Math.round(drag.origH + dy));

    updateActiveSheet(
      (s) => {
        const maxZ = Math.max(
          5,
          ...(s.attachedCharts || []).map((c) => c.zIndex || 5),
          ...(s.floatingBlocks || []).map((b) => b.zIndex || 5),
          ...(s.attachedMindMaps || []).map((m) => m.zIndex || 5)
        );
        if (drag.kind === 'chart') {
          return {
            ...s,
            attachedCharts: (s.attachedCharts || []).map((c) =>
              c.id === drag.id
                ? {
                    ...c,
                    zIndex: maxZ + 1,
                    ...(drag.mode === 'move'
                      ? drag.surface === 'table'
                        ? { tableX: nextX, tableY: nextY }
                        : { x: nextX, y: nextY }
                      : { width: nextW, height: nextH }),
                  }
                : c
            ),
          };
        }
        if (drag.kind === 'mindmap') {
          return {
            ...s,
            attachedMindMaps: (s.attachedMindMaps || []).map((m) =>
              m.id === drag.id
                ? {
                    ...m,
                    zIndex: maxZ + 1,
                    ...(drag.mode === 'move' ? { x: nextX, y: nextY } : { width: nextW, height: nextH }),
                  }
                : m
            ),
          };
        }
        return {
          ...s,
          floatingBlocks: (s.floatingBlocks || []).map((b) =>
            b.id === drag.id
              ? {
                  ...b,
                  zIndex: maxZ + 1,
                  ...(drag.mode === 'move' ? { x: nextX, y: nextY } : { width: nextW, height: nextH }),
                }
              : b
          ),
        };
      },
      { recordHistory: false }
    );
  };

  const endFloatingPointer = () => {
    floatingDragRef.current = null;
  };

  const currentCellRaw = activeSheet.cells[anchorCell] || '';
  const currentCellStyle = activeSheet.styles[anchorCell] || {};
  const isSelectedMerged = useMemo(
    () =>
      (activeSheet.mergedRanges || []).some(
        (m) => m.startRow === selectionRange.startRow && m.startCol === selectionRange.startCol
      ),
    [activeSheet.mergedRanges, selectionRange]
  );

  // Cross-platform keyboard shortcuts & Excel-style navigation + blinking caret sync
  const handleGridKeyDown = (e: React.KeyboardEvent) => {
    const isMod = e.ctrlKey || e.metaKey;
    const lowerKey = e.key.toLowerCase();

    // Never block critical browser shortcuts (Ctrl+W, Ctrl+T, Ctrl+N, Ctrl+Shift+R, F5, F12)
    if (
      e.key === 'F5' ||
      e.key === 'F12' ||
      (isMod && ['w', 't', 'n'].includes(lowerKey)) ||
      (isMod && e.shiftKey && lowerKey === 'r')
    ) {
      return;
    }

    const activeEl = document.activeElement as HTMLElement | null;
    const activeTag = activeEl?.tagName;
    const isCellInputFocused =
      activeTag === 'INPUT' && Boolean(activeEl?.getAttribute('aria-label')?.startsWith('Cell '));
    const isTextInputNotGridCell =
      (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') &&
      !isCellInputFocused;
    const selText = window.getSelection()?.toString() || '';

    if (isTextInputNotGridCell) return;

    // F4 cycles A1 -> $A$1 -> A$1 -> $A1 when editing a formula
    if (e.key === 'F4' && canEdit && handleCycleFormulaRefAtCursor()) {
      e.preventDefault();
      return;
    }

    const activeEditSession = editingSessionRef.current;
    const isInlineTextEditing = Boolean(activeEditSession && activeEditSession.cell === anchorCell);
    const isExplicitCaretEdit = Boolean(isInlineTextEditing && activeEditSession?.mode === 'edit');

    if (isMod) {
      if (lowerKey === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedoSheet();
        else handleUndoSheet();
        return;
      }
      if (lowerKey === 'y') {
        e.preventDefault();
        handleRedoSheet();
        return;
      }
      if (lowerKey === 'c' && !selText && !isInlineTextEditing) {
        const inputEl = activeEl as HTMLInputElement | null;
        const canLetNativeCopyFire = Boolean(isCellInputFocused && inputEl && !inputEl.readOnly);
        if (!canLetNativeCopyFire) {
          e.preventDefault();
          void copySelectionToClipboard('copy');
          return;
        }
      }
      if (lowerKey === 'x' && canEdit && !selText && !isInlineTextEditing) {
        const inputEl = activeEl as HTMLInputElement | null;
        const canLetNativeCutFire = Boolean(isCellInputFocused && inputEl && !inputEl.readOnly);
        if (!canLetNativeCutFire) {
          e.preventDefault();
          void copySelectionToClipboard('cut');
          return;
        }
      }
      if (lowerKey === 'v' && canEdit && !selText && !isInlineTextEditing) {
        const inputEl = activeEl as HTMLInputElement | null;
        const canLetNativePasteFire = Boolean(isCellInputFocused && inputEl && !inputEl.readOnly);
        if (!canLetNativePasteFire) {
          e.preventDefault();
          void pasteClipboardAtSelection();
          return;
        }
      }
      if (lowerKey === 'b' && canEdit) {
        e.preventDefault();
        applyStyleToSelection({ bold: !currentCellStyle.bold });
        return;
      }
      if (lowerKey === 'i' && canEdit) {
        e.preventDefault();
        applyStyleToSelection({ italic: !currentCellStyle.italic });
        return;
      }
      if (lowerKey === 'd' && canEdit && !isInlineTextEditing) {
        e.preventDefault();
        handleFillDirection('down');
        return;
      }
      if (
        lowerKey === 'r' &&
        !e.shiftKey &&
        !e.altKey &&
        canEdit &&
        isCellInputFocused &&
        !isInlineTextEditing &&
        canFillRightInSelection()
      ) {
        e.preventDefault();
        handleFillDirection('right');
        return;
      }
      if (lowerKey === 'm' && canEdit && !isInlineTextEditing) {
        e.preventDefault();
        handleToggleMerge();
        return;
      }
    }

    if (formulaAutocomplete && activeFormulaEditorSource === 'cell') {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAutocompleteIndex((idx) => (idx + 1) % formulaAutocomplete.suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAutocompleteIndex(
          (idx) =>
            (idx - 1 + formulaAutocomplete.suggestions.length) %
            formulaAutocomplete.suggestions.length
        );
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter') {
        e.preventDefault();
        acceptAutocompleteSuggestion(
          formulaAutocomplete.suggestions[clampedAutocompleteIndex]
        );
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setAutocompleteDismissedDraft(activeFormulaEditorValue);
        return;
      }
    }

    if (e.key === 'Escape') {
      if (isMovingRange) {
        moveRangeSourceRef.current = null;
        setIsMovingRange(false);
        setDropTargetCell(null);
      }
      setInternalContextMenuPos(null);
      cancelCellEdit();
      setActionsPopupOpen(false);
      focusCellWithCaret(anchorCell, { caretAt: 'end' });
      return;
    }

    if (e.key === 'F2' && canEdit && !isInlineTextEditing) {
      e.preventDefault();
      focusCellWithCaret(anchorCell, {
        enterInlineEdit: true,
        editMode: 'edit',
        caretAt: 'end',
      });
      return;
    }

    if ((e.key === 'Delete' || e.key === 'Backspace') && !isInlineTextEditing && canEdit) {
      e.preventDefault();
      handleDeleteSelection();
      focusCellWithCaret(anchorCell, { caretAt: 'end' });
      return;
    }

    // Enter / Shift+Enter / Tab / Shift+Tab always commit & move active cell + blinking caret
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      commitCellEdit(anchorCell);
      const coords = cellRefToCoords(anchorCell) || { r: 0, c: 0 };
      let nr = coords.r;
      let nc = coords.c;
      if (e.key === 'Tab') {
        nc = e.shiftKey
          ? Math.max(0, coords.c - 1)
          : Math.min(MAX_SPREADSHEET_COLS - 1, coords.c + 1);
      } else {
        const visIdx = visibleRowIndices.indexOf(coords.r);
        if (visIdx !== -1 && !e.shiftKey && visIdx === visibleRowIndices.length - 1 && !(activeSheet.filterText || '').trim()) {
          nr = Math.min(MAX_SPREADSHEET_ROWS - 1, coords.r + 1);
        } else if (visIdx !== -1) {
          const nextVisIdx = e.shiftKey
            ? Math.max(0, visIdx - 1)
            : Math.min(visibleRowIndices.length - 1, visIdx + 1);
          nr = visibleRowIndices[nextVisIdx];
        } else {
          nr = e.shiftKey
            ? Math.max(0, coords.r - 1)
            : Math.min(MAX_SPREADSHEET_ROWS - 1, coords.r + 1);
        }
      }
      const nextRef = coordsToCellRef(nr, nc);
      focusCellWithCaret(nextRef, { caretAt: 'end', allowExpand: !e.shiftKey });
      return;
    }

    // Arrow navigation: supports Arrows, Shift+Arrows, Ctrl+Arrows (jump edge), Ctrl+Shift+Arrows (extend to edge)
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      if (isExplicitCaretEdit && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        return;
      }
      e.preventDefault();
      commitCellEdit(anchorCell);
      const baseRef = e.shiftKey ? focusCell : anchorCell;
      const cur = cellRefToCoords(baseRef) || { r: 0, c: 0 };
      const dr = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
      const dc = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;

      if (isMod) {
        const jumped = findCtrlArrowTarget(
          activeSheet.cells,
          cur.r,
          cur.c,
          dr,
          dc,
          effectiveRows,
          effectiveCols
        );
        focusCellWithCaret(coordsToCellRef(jumped.r, jumped.c), {
          keepAnchor: e.shiftKey,
          caretAt: 'end',
        });
        return;
      }

      let nr = cur.r;
      let nc = cur.c;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const visIdx = visibleRowIndices.indexOf(cur.r);
        if (
          visIdx !== -1 &&
          e.key === 'ArrowDown' &&
          visIdx === visibleRowIndices.length - 1 &&
          !(activeSheet.filterText || '').trim() &&
          !e.shiftKey
        ) {
          nr = Math.min(MAX_SPREADSHEET_ROWS - 1, cur.r + 1);
        } else if (visIdx !== -1) {
          const nextVisIdx =
            e.key === 'ArrowUp'
              ? Math.max(0, visIdx - 1)
              : Math.min(visibleRowIndices.length - 1, visIdx + 1);
          nr = visibleRowIndices[nextVisIdx];
        } else {
          nr =
            e.key === 'ArrowUp'
              ? Math.max(0, cur.r - 1)
              : Math.min(MAX_SPREADSHEET_ROWS - 1, cur.r + 1);
        }
      }
      if (e.key === 'ArrowLeft') nc = Math.max(0, cur.c - 1);
      if (e.key === 'ArrowRight') {
        nc = e.shiftKey
          ? Math.min(effectiveCols - 1, cur.c + 1)
          : Math.min(MAX_SPREADSHEET_COLS - 1, cur.c + 1);
      }
      const nextRef = coordsToCellRef(nr, nc);
      focusCellWithCaret(nextRef, {
        keepAnchor: e.shiftKey,
        caretAt: 'end',
        allowExpand: !e.shiftKey,
      });
      return;
    }

    if ((e.key === 'Home' || e.key === 'End') && !isInlineTextEditing) {
      e.preventDefault();
      const cur = cellRefToCoords(anchorCell) || { r: 0, c: 0 };
      const nc = e.key === 'Home' ? 0 : effectiveCols - 1;
      focusCellWithCaret(coordsToCellRef(cur.r, nc), { caretAt: 'end' });
      return;
    }

    // Direct typing on a formula/formatted cell switches smoothly into raw inline draft editing
    if (
      canEdit &&
      !isInlineTextEditing &&
      !isMod &&
      !e.altKey &&
      e.key.length === 1 &&
      isCellInputFocused
    ) {
      const raw = activeSheet.cells[anchorCell] || '';
      if (
        raw.startsWith('=') ||
        (activeSheet.styles[anchorCell]?.numberFormat &&
          activeSheet.styles[anchorCell]?.numberFormat !== 'general')
      ) {
        e.preventDefault();
        beginCellEdit(anchorCell, e.key, 'quick');
        requestAnimationFrame(() => {
          const el = cellInputRefs.current[anchorCell];
          if (el) {
            el.focus();
            try {
              el.setSelectionRange(1, 1);
            } catch {
              // noop
            }
          }
        });
      }
    }
  };

  useLayoutEffect(() => {
    if (fullscreen) return;

    const measure = () => {
      const containerEl = sheetContainerRef.current;
      const gridEl = gridScrollRef.current;
      if (!containerEl) return;

      const vh = window.innerHeight;
      const sheetRect = containerEl.getBoundingClientRect();
      const docTop = Math.max(0, sheetRect.top + window.scrollY);
      const dockNav = document.querySelector('nav[aria-label="Primary navigation"]');
      const dockContainer = dockNav?.closest('.fixed') as HTMLElement | null;
      const dockHeight = dockContainer ? dockContainer.getBoundingClientRect().height : 74;
      const dockClearance = Math.ceil(dockHeight) + 12;

      const nextCardHeight = Math.max(460, Math.round(vh - docTop - dockClearance));

      let nextGridHeight = Math.max(320, nextCardHeight - 200);
      if (gridEl) {
        const gridRect = gridEl.getBoundingClientRect();
        const gridOffsetTop = Math.max(0, Math.round(gridRect.top - sheetRect.top));
        const sheetStyle = window.getComputedStyle(containerEl);
        const padBottom = parseFloat(sheetStyle.paddingBottom) || 16;
        nextGridHeight = Math.max(320, Math.round(nextCardHeight - gridOffsetTop - padBottom));
      }

      setSheetLayoutHeights((prev) =>
        prev && prev.cardHeight === nextCardHeight && prev.gridHeight === nextGridHeight
          ? prev
          : { cardHeight: nextCardHeight, gridHeight: nextGridHeight }
      );
    };

    measure();
    const rafId = requestAnimationFrame(measure);
    window.addEventListener('resize', measure, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(document.body);
      if (sheetContainerRef.current) ro.observe(sheetContainerRef.current);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
      ro?.disconnect();
    };
  }, [
    fullscreen,
    floatingItemsCount,
    agentOpen,
    isLoading,
    busyState,
    uiError,
    formulaDiagnostics.length,
    hasPopulatedCells,
    activeSheet.filterText,
  ]);

  const sheetEl = (
    <div
      ref={sheetContainerRef}
      onKeyDown={handleGridKeyDown}
      className={
        fullscreen
          ? `vico-sheet-root fixed inset-0 z-[105] p-3 sm:p-4 vico-glass-strong flex flex-col gap-2 ${
              floatingItemsCount > 0 ? 'overflow-y-auto' : 'overflow-hidden'
            }`
          : `vico-sheet-root vico-glass rounded-2xl p-3 sm:p-4 flex flex-col gap-2 print:h-auto print:max-h-none print:overflow-visible ${
              floatingItemsCount > 0
                ? '-mb-4 overflow-visible'
                : `-mb-7 overflow-hidden ${sheetLayoutHeights ? '' : 'h-[calc(100vh-15rem)] min-h-[460px]'}`
            }`
      }
      style={
        !fullscreen && floatingItemsCount === 0 && sheetLayoutHeights
          ? { height: `${sheetLayoutHeights.cardHeight}px` }
          : undefined
      }
    >
      {/* Top Header & Complete Exports */}
      <div className="no-print shrink-0 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <FileSpreadsheet className="w-5 h-5 text-emerald-500 shrink-0" />
          <input
            type="text"
            value={currentDoc.title}
            disabled={!canEdit}
            onChange={(e) => commitDoc({ ...latestDocRef.current, title: e.target.value })}
            aria-label={L('Título de hoja de cálculo', 'Spreadsheet title', '电子表格标题')}
            className="font-display font-bold text-base sm:text-lg bg-transparent border-b border-transparent focus:border-sky-500 px-1 py-0.5 outline-none"
          />
          {docs.length > 1 && (
            <select
              value={currentDoc.id}
              onChange={(e) => {
                commitAllPendingEdits();
                setSelectedDocId(e.target.value);
              }}
              className="px-2.5 py-1 rounded-lg text-xs border"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            >
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {onToggleAgentDrawer && (
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onToggleAgentDrawer();
              }}
              data-testid="sheet-toggle-agent-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer"
              style={
                agentOpen
                  ? { background: '#7c3aed', color: '#ffffff', borderColor: 'transparent' }
                  : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
              }
            >
              <Bot className="w-3.5 h-3.5" />
              <span>{L('Agente AI', 'AI Agent', 'AI 助手')}</span>
            </button>
          )}

          {/* Cascading Menu Button: Attach 4K Mind Maps & 20 Dynamic Productivity/Accounting Charts */}
          <div className="relative">
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => {
                onHaptic();
                setCascadeOpen((v) => !v);
              }}
              data-testid="sheet-cascade-attach-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer disabled:opacity-45"
              style={{
                background: cascadeOpen ? 'var(--vico-accent-soft)' : 'var(--vico-surface-subtle)',
                borderColor: cascadeOpen ? 'var(--vico-border-strong)' : 'var(--vico-border)',
                color: cascadeOpen ? 'var(--vico-accent)' : 'var(--vico-text)',
              }}
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span>{L('Adjuntar', 'Attach', '插入扩展')}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {cascadeOpen && (
              <div
                data-testid="sheet-cascade-menu"
                className="vico-glass-strong absolute left-0 top-full mt-1.5 z-[70] flex flex-col sm:flex-row w-[min(86vw,310px)] sm:w-auto rounded-2xl border shadow-2xl overflow-hidden max-w-[92vw]"
                style={{ borderColor: 'var(--vico-border-strong)' }}
              >
                <div
                  className="w-full sm:w-52 p-1.5 space-y-1 border-b sm:border-b-0 sm:border-r"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  <button
                    type="button"
                    onMouseEnter={() => setCascadeGroup('mindmaps')}
                    onClick={() => setCascadeGroup('mindmaps')}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      cascadeGroup === 'mindmaps' ? 'bg-violet-500/15 text-violet-500' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <GitBranch className="w-3.5 h-3.5" />
                      <span>{L('Mapas 4K guardados', 'Saved Mind Maps', '已存 4K 思维导图')}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onMouseEnter={() => setCascadeGroup('prod_charts')}
                    onClick={() => setCascadeGroup('prod_charts')}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      cascadeGroup === 'prod_charts' ? 'bg-sky-500/15 text-sky-500' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>{L('Gráficos Productividad (10)', 'Productivity Charts (10)', '效率动态图表 (10)')}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onMouseEnter={() => setCascadeGroup('acc_charts')}
                    onClick={() => setCascadeGroup('acc_charts')}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      cascadeGroup === 'acc_charts' ? 'bg-emerald-500/15 text-emerald-500' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>{L('Gráficos Contabilidad (10)', 'Accounting Charts (10)', '财务会计图表 (10)')}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>

                <div className="w-full sm:w-72 max-h-72 overflow-y-auto p-2 space-y-1">
                  {cascadeGroup === 'mindmaps' && (
                    <>
                      {mindmaps.length === 0 ? (
                        <p className="text-xs p-2 opacity-70">
                          {L(
                            'No hay mapas guardados aún en Mapas 4K.',
                            'No saved mind maps yet in 4K Mind Maps.',
                            '暂无保存的 4K 思维导图。'
                          )}
                        </p>
                      ) : (
                        mindmaps.map((mm) => (
                          <button
                            key={mm.id}
                            type="button"
                            onClick={() => handleAttachMindMap(mm)}
                            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs hover:bg-violet-500/15 cursor-pointer transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="font-bold truncate">{mm.title}</p>
                              <p className="text-[10px] opacity-65">
                                {mm.nodes.length} {L('nodos', 'nodes', '个节点')} · {mm.branchStyle}
                              </p>
                            </div>
                            <span className="text-[10px] font-bold text-violet-500 shrink-0">
                              + {L('Adjuntar', 'Attach', '插入')}
                            </span>
                          </button>
                        ))
                      )}
                    </>
                  )}

                  {cascadeGroup === 'prod_charts' &&
                    SPREADSHEET_CHART_TEMPLATES.filter((c) => c.category === 'productivity').map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleAttachChart(tpl.id, false)}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs hover:bg-sky-500/15 cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="font-bold truncate">{tpl.name[lang]}</p>
                          <p className="text-[10px] opacity-65 truncate">{tpl.subtitle[lang]}</p>
                        </div>
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: tpl.accent }} />
                      </button>
                    ))}

                  {cascadeGroup === 'acc_charts' &&
                    SPREADSHEET_CHART_TEMPLATES.filter((c) => c.category === 'accounting').map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleAttachChart(tpl.id, false)}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs hover:bg-emerald-500/15 cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="font-bold truncate">{tpl.name[lang]}</p>
                          <p className="text-[10px] opacity-65 truncate">{tpl.subtitle[lang]}</p>
                        </div>
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: tpl.accent }} />
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!canEdit}
            onClick={handleCreateDoc}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-45"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{L('Nuevo', 'New', '新建')}</span>
          </button>

          <button
            type="button"
            disabled={!canEdit}
            onClick={handleOpenPicker}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-45"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-500" />
            <span>{L('Importar', 'Import', '导入')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xls,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFile(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => void handleExport('xlsx')}
            data-testid="sheet-export-xlsx-btn"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
            style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{L('Guardar .xlsx', 'Save .xlsx', '导出 .xlsx')}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExport('png4k')}
            data-testid="sheet-export-png4k-btn"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <ImageIcon className="w-3.5 h-3.5 text-violet-500" />
            <span>PNG 4K</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExport('csv')}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={() => void handleShareSheet()}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            title={L('Compartir', 'Share', '分享')}
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onHaptic();
              window.print();
            }}
            data-testid="sheet-print-btn"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            title={L('Imprimir / Guardar PDF', 'Print / Save PDF', '打印 / 导出 PDF')}
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PDF</span>
          </button>

          {docs.length > 1 && canEdit && (
            <button
              type="button"
              onClick={() => onDeleteDoc(currentDoc.id)}
              className="p-1.5 rounded-lg text-rose-500 border cursor-pointer"
              style={{ borderColor: 'var(--vico-border)' }}
              title={L('Eliminar libro', 'Delete workbook', '删除表格')}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onHaptic();
              setFullscreen((v) => !v);
            }}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            title={fullscreen ? L('Salir pantalla completa', 'Exit fullscreen', '退出全屏') : L('Pantalla completa', 'Fullscreen', '全屏')}
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Quick Accounting & Productivity Blocks Ribbon */}
      <div
        className="no-print shrink-0 flex items-center gap-1.5 flex-wrap px-2.5 py-2 rounded-xl border"
        style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
      >
        <span className="text-[11px] font-bold uppercase tracking-wider opacity-70 mr-1">
          {L('Bloques rápidos:', 'Quick Blocks:', '快捷会计模块:')}
        </span>
        {ACCOUNTING_QUICK_BLOCKS.map((blk) => (
          <button
            key={blk.kind}
            type="button"
            disabled={!canEdit}
            onClick={() => handleInsertQuickBlock(blk.kind)}
            data-testid={`quick-block-${blk.kind}`}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer hover:opacity-90 disabled:opacity-45"
            style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
          >
            + {blk.label[lang]}
          </button>
        ))}

        <button
          type="button"
          disabled={!canEdit}
          onClick={() => handleAttachChart('acc_pnl_bars', true)}
          data-testid="chart-from-selection-btn"
          className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer disabled:opacity-45"
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>{L('Gráfico desde selección', 'Chart from Selection', '从选区生成图表')}</span>
        </button>
      </div>

      {/* Accounting & Analysis + Clipboard Formatting Bar */}
      <div
        className="no-print shrink-0 space-y-2 p-2.5 rounded-xl border"
        style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
      >
        {/* Row 1: Undo/Redo, Selection Badge, Formula Input, Clipboard, Cell Actions Popup & Structure */}
        <div className="flex items-center gap-1.5 flex-wrap relative">
          {/* Infinite Per-Sheet Undo / Redo Arrows */}
          <button
            type="button"
            disabled={!canEdit || undoCount === 0}
            onClick={handleUndoSheet}
            data-testid="sheet-undo-btn"
            title={L(
              `Deshacer (Ctrl+Z · ${undoCount})`,
              `Undo (Ctrl+Z · ${undoCount})`,
              `撤销 (Ctrl+Z · ${undoCount})`
            )}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer disabled:opacity-35"
            style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
          >
            <Undo2 className="w-3.5 h-3.5" />
            {undoCount > 0 && (
              <span className="text-[10px] font-mono-code opacity-75 tabular-nums">{undoCount}</span>
            )}
          </button>
          <button
            type="button"
            disabled={!canEdit || redoCount === 0}
            onClick={handleRedoSheet}
            data-testid="sheet-redo-btn"
            title={L(
              `Rehacer (Ctrl+Y · ${redoCount})`,
              `Redo (Ctrl+Y · ${redoCount})`,
              `重做 (Ctrl+Y · ${redoCount})`
            )}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer disabled:opacity-35"
            style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
          >
            <Redo2 className="w-3.5 h-3.5" />
            {redoCount > 0 && (
              <span className="text-[10px] font-mono-code opacity-75 tabular-nums">{redoCount}</span>
            )}
          </button>

          {(() => {
            const formulaOriginSession = formulaBarSessionRef.current;
            const isCrossSheetFormulaPick = Boolean(
              formulaBarEditing &&
                formulaOriginSession &&
                formulaOriginSession.sheetId !== activeSheet.id
            );
            const formulaOriginSheetName = formulaOriginSession
              ? currentDoc.sheets.find((sh) => sh.id === formulaOriginSession.sheetId)
                  ?.name || activeSheet.name
              : activeSheet.name;
            const badgeText =
              isCrossSheetFormulaPick && formulaOriginSession
                ? `${formulaOriginSheetName}!${formulaOriginSession.cell}`
                : selectionLabel;
            return (
              <span
                data-testid="sheet-selection-badge"
                className={`font-mono-code text-xs font-bold px-2 py-1 rounded shrink-0 ${
                  isCrossSheetFormulaPick
                    ? 'bg-amber-500/15 text-amber-500'
                    : 'bg-sky-500/15 text-sky-500'
                }`}
              >
                {badgeText}
              </span>
            );
          })()}

          {canEdit && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                moveRangeSourceRef.current = selectionRange;
                setIsMovingRange(true);
                setDropTargetCell(anchorCell);
              }}
              data-testid="range-move-handle"
              title={L(
                'Arrastra hasta otra celda para mover el rango seleccionado',
                'Drag onto another cell to move selected range',
                '拖拽到目标单元格移动当前选区'
              )}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-grab active:cursor-grabbing ${
                isMovingRange ? 'bg-amber-500 text-white border-transparent' : ''
              }`}
              style={isMovingRange ? undefined : { borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
            >
              <Move className="w-3 h-3" />
              <span>{L('Mover', 'Move', '移动')}</span>
            </button>
          )}

          <input
            ref={formulaBarInputRef}
            type="text"
            value={
              formulaBarEditing
                ? formulaBarDraft
                : editingCell === anchorCell
                ? editDraft
                : currentCellRaw
            }
            disabled={!canEdit}
            onFocus={(e) => {
              if (formulaBarSessionRef.current) {
                setFormulaBarEditing(true);
                syncCaretFromInput(
                  e.currentTarget,
                  formulaBarSessionRef.current.value.length
                );
                return;
              }
              if (
                editingSessionRef.current &&
                editingSessionRef.current.cell === anchorCell
              ) {
                const inlineSession = editingSessionRef.current;
                editingSessionRef.current = null;
                setEditingCell(null);
                setEditDraft('');
                formulaBarSessionRef.current = {
                  sheetId: activeSheet.id,
                  cell: inlineSession.cell,
                  value: inlineSession.value,
                  originalValue: inlineSession.originalValue,
                };
                setFormulaBarEditing(true);
                setFormulaBarDraft(inlineSession.value);
                syncCaretFromInput(e.currentTarget, inlineSession.value.length);
                return;
              }
              commitCellEdit();
              const latestActive = getLatestActiveSheet();
              const freshRaw = latestActive.cells[anchorCell] || '';
              formulaBarSessionRef.current = {
                sheetId: latestActive.id,
                cell: anchorCell,
                value: freshRaw,
                originalValue: freshRaw,
              };
              setFormulaBarEditing(true);
              setFormulaBarDraft(freshRaw);
              syncCaretFromInput(e.currentTarget, freshRaw.length);
            }}
            onChange={(e) => {
              const nextVal = e.target.value;
              const latestActive = getLatestActiveSheet();
              if (!formulaBarSessionRef.current) {
                formulaBarSessionRef.current = {
                  sheetId: latestActive.id,
                  cell: anchorCell,
                  value: nextVal,
                  originalValue: latestActive.cells[anchorCell] || '',
                };
              } else {
                formulaBarSessionRef.current.value = nextVal;
              }
              activeFormulaPickRef.current = null;
              setPickedPreviewRange(null);
              setAutocompleteDismissedDraft(null);
              setAutocompleteIndex(0);
              setFormulaBarEditing(true);
              setFormulaBarDraft(nextVal);
              syncCaretFromInput(e.currentTarget, nextVal.length);
            }}
            onClick={(e) => syncCaretFromInput(e.currentTarget)}
            onSelect={(e) => syncCaretFromInput(e.currentTarget)}
            onKeyUp={(e) => syncCaretFromInput(e.currentTarget)}
            onBlur={() => {
              commitFormulaBarEdit();
            }}
            onKeyDown={(e) => {
              if (e.key === 'F4' && canEdit && handleCycleFormulaRefAtCursor()) {
                e.preventDefault();
                return;
              }
              if (formulaAutocomplete && activeFormulaEditorSource === 'bar') {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setAutocompleteIndex(
                    (idx) => (idx + 1) % formulaAutocomplete.suggestions.length
                  );
                  return;
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setAutocompleteIndex(
                    (idx) =>
                      (idx - 1 + formulaAutocomplete.suggestions.length) %
                      formulaAutocomplete.suggestions.length
                  );
                  return;
                }
                if (e.key === 'Tab' || e.key === 'Enter') {
                  e.preventDefault();
                  acceptAutocompleteSuggestion(
                    formulaAutocomplete.suggestions[clampedAutocompleteIndex]
                  );
                  return;
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setAutocompleteDismissedDraft(activeFormulaEditorValue);
                  return;
                }
              }

              if (e.key === 'Enter') {
                e.preventDefault();
                const targetCell = formulaBarSessionRef.current?.cell || anchorCell;
                commitFormulaBarEdit();
                const coords = cellRefToCoords(targetCell) || { r: 0, c: 0 };
                const nr = e.shiftKey
                  ? Math.max(0, coords.r - 1)
                  : Math.min(MAX_SPREADSHEET_ROWS - 1, coords.r + 1);
                focusCellWithCaret(coordsToCellRef(nr, coords.c), {
                  caretAt: 'end',
                  allowExpand: !e.shiftKey,
                });
              } else if (e.key === 'Tab') {
                e.preventDefault();
                const targetCell = formulaBarSessionRef.current?.cell || anchorCell;
                commitFormulaBarEdit();
                const coords = cellRefToCoords(targetCell) || { r: 0, c: 0 };
                const nc = e.shiftKey
                  ? Math.max(0, coords.c - 1)
                  : Math.min(MAX_SPREADSHEET_COLS - 1, coords.c + 1);
                focusCellWithCaret(coordsToCellRef(coords.r, nc), {
                  caretAt: 'end',
                  allowExpand: !e.shiftKey,
                });
              } else if (e.key === 'Escape') {
                e.preventDefault();
                const targetCell = formulaBarSessionRef.current?.cell || anchorCell;
                cancelFormulaBarEdit();
                focusCellWithCaret(targetCell, { caretAt: 'end' });
              }
            }}
            placeholder="fx  =SUM(B2:B3)  ·  =VLOOKUP(A2,year!A2:D4,3,FALSE)  ·  =IF(B2>100,&quot;OK&quot;,&quot;LOW&quot;)"
            data-testid="sheet-formula-input"
            className="flex-1 min-w-[180px] px-3 py-1 rounded-lg text-xs font-mono-code border"
            style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
          />

          {(formulaBarEditing || editingCell !== null) && canEdit && (
            <div className="inline-flex items-center gap-1 shrink-0">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  const targetCell =
                    formulaBarSessionRef.current?.cell ||
                    editingSessionRef.current?.cell ||
                    anchorCell;
                  commitAllPendingEdits();
                  focusCellWithCaret(targetCell, { caretAt: 'end' });
                }}
                data-testid="sheet-formula-commit-btn"
                className="p-1.5 rounded border cursor-pointer text-emerald-500 hover:bg-emerald-500/15"
                style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
                title={L('Confirmar entrada (Enter)', 'Confirm entry (Enter)', '确认输入 (Enter)')}
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  const targetCell =
                    formulaBarSessionRef.current?.cell ||
                    editingSessionRef.current?.cell ||
                    anchorCell;
                  cancelCellEdit();
                  cancelFormulaBarEdit();
                  focusCellWithCaret(targetCell, { caretAt: 'end' });
                }}
                data-testid="sheet-formula-cancel-btn"
                className="p-1.5 rounded border cursor-pointer text-rose-500 hover:bg-rose-500/15"
                style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
                title={L('Cancelar edición (Esc)', 'Cancel edit (Esc)', '取消编辑 (Esc)')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void copySelectionToClipboard('copy')}
            className="p-1.5 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
            title={L('Copiar (Ctrl/Cmd+C)', 'Copy (Ctrl/Cmd+C)', '复制 (Ctrl/Cmd+C)')}
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => void copySelectionToClipboard('cut')}
            className="p-1.5 rounded border cursor-pointer disabled:opacity-45"
            style={{ borderColor: 'var(--vico-border)' }}
            title={L('Cortar (Ctrl/Cmd+X)', 'Cut (Ctrl/Cmd+X)', '剪切 (Ctrl/Cmd+X)')}
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => void pasteClipboardAtSelection()}
            className="p-1.5 rounded border cursor-pointer disabled:opacity-45"
            style={{ borderColor: 'var(--vico-border)' }}
            title={L('Pegar (Ctrl/Cmd+V)', 'Paste (Ctrl/Cmd+V)', '粘贴 (Ctrl/Cmd+V)')}
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={handleDeleteSelection}
            data-testid="sheet-delete-selection-btn"
            className="p-1.5 rounded border cursor-pointer text-rose-500 disabled:opacity-45"
            style={{ borderColor: 'var(--vico-border)' }}
            title={L('Limpiar contenido manteniendo formato (Supr)', 'Clear content keeping format (Del)', '清除内容保留格式 (Del)')}
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={!canEdit}
            onClick={handleDuplicateRow}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer disabled:opacity-45"
            style={{ borderColor: 'var(--vico-border)' }}
            title={L('Duplicar fila actual', 'Duplicate row', '复制行')}
          >
            <CopyPlus className="w-3 h-3" />
            <span>{L('Dup Fila', 'Dup Row', '复制行')}</span>
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={handleDuplicateCol}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer disabled:opacity-45"
            style={{ borderColor: 'var(--vico-border)' }}
            title={L('Duplicar columna actual', 'Duplicate column', '复制列')}
          >
            <Columns className="w-3 h-3" />
            <span>{L('Dup Col', 'Dup Col', '复制列')}</span>
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => handleFillDirection('down')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer disabled:opacity-45"
            style={{ borderColor: 'var(--vico-border)' }}
            title={L('Rellenar hacia abajo (Ctrl+D)', 'Fill down (Ctrl+D)', '向下填充 (Ctrl+D)')}
          >
            <Rows className="w-3 h-3" />
            <span>{L('Rellenar ↓', 'Fill ↓', '向下填充')}</span>
          </button>

          {/* Discrete toggle for optional secondary internal context menu (double right-click) */}
          <button
            type="button"
            onClick={() => {
              onHaptic();
              setInternalContextMenuEnabled((prev) => {
                const next = !prev;
                try {
                  localStorage.setItem('vico_sheet_internal_ctx_menu', next ? '1' : '0');
                } catch {
                  // noop
                }
                if (!next) {
                  setInternalContextMenuPos(null);
                }
                return next;
              });
            }}
            data-testid="sheet-internal-context-toggle"
            aria-pressed={internalContextMenuEnabled}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer opacity-85 hover:opacity-100"
            style={
              internalContextMenuEnabled
                ? {
                    background: 'var(--vico-accent-soft)',
                    borderColor: 'var(--vico-border-strong)',
                    color: 'var(--vico-accent)',
                  }
                : { borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }
            }
            title={L(
              'Activa o desactiva el menú contextual interno al hacer doble clic derecho. Por defecto desactivado para usar el menú nativo del navegador.',
              'Toggle optional internal context menu on double right-click. Disabled by default so native browser menu works freely.',
              '开启或关闭双击右键内部菜单（默认关闭以保持浏览器原生右键菜单畅通）。'
            )}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                internalContextMenuEnabled ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            <span>
              {L(
                `Menú contextual interno (2×Clic Der): ${internalContextMenuEnabled ? 'ON' : 'OFF'}`,
                `Internal Menu (2×Right-Click): ${internalContextMenuEnabled ? 'ON' : 'OFF'}`,
                `内置右键菜单 (双击右键): ${internalContextMenuEnabled ? '开' : '关'}`
              )}
            </span>
          </button>

          {/* Optional Top-Toolbar Cell Actions Pop-Up Menu Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                onHaptic();
                setActionsPopupOpen((v) => !v);
              }}
              data-testid="sheet-cell-actions-popup-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer"
              style={
                actionsPopupOpen
                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'transparent' }
                  : { borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }
              }
              title={L(
                'Menú emergente opcional de acciones de celda y atajos PC/Mac',
                'Optional pop-up menu for cell actions & PC/Mac shortcuts',
                '可选单元格操作菜单与快捷键'
              )}
            >
              <MousePointerClick className="w-3.5 h-3.5" />
              <span>{L('Acciones', 'Actions', '选区菜单')}</span>
            </button>

            {actionsPopupOpen && (
              <div
                data-testid="sheet-cell-actions-popup"
                className="vico-glass-strong absolute right-0 top-full mt-1.5 z-[80] w-72 rounded-2xl border shadow-2xl p-2 space-y-1 text-xs"
                style={{ borderColor: 'var(--vico-border-strong)' }}
              >
                <div className="flex items-center justify-between px-2 py-1 border-b" style={{ borderColor: 'var(--vico-border)' }}>
                  <span className="font-bold text-[11px] uppercase tracking-wider opacity-80">
                    {L('Selección', 'Selection', '当前选区')} · {selectionLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActionsPopupOpen(false)}
                    className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                    aria-label={L('Cerrar menú', 'Close menu', '关闭菜单')}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {[
                  {
                    label: L('Copiar selección', 'Copy selection', '复制选区'),
                    shortcut: 'Ctrl/Cmd+C',
                    icon: <ClipboardCopy className="w-3.5 h-3.5 text-sky-500" />,
                    onClick: () => {
                      void copySelectionToClipboard('copy');
                      setActionsPopupOpen(false);
                    },
                  },
                  {
                    label: L('Cortar selección', 'Cut selection', '剪切选区'),
                    shortcut: 'Ctrl/Cmd+X',
                    disabled: !canEdit,
                    icon: <Scissors className="w-3.5 h-3.5 text-amber-500" />,
                    onClick: () => {
                      void copySelectionToClipboard('cut');
                      setActionsPopupOpen(false);
                    },
                  },
                  {
                    label: L('Pegar en selección', 'Paste at selection', '粘贴到选区'),
                    shortcut: 'Ctrl/Cmd+V',
                    disabled: !canEdit,
                    icon: <ClipboardPaste className="w-3.5 h-3.5 text-emerald-500" />,
                    onClick: () => {
                      void pasteClipboardAtSelection();
                      setActionsPopupOpen(false);
                    },
                  },
                  {
                    label: L('Rellenar hacia abajo', 'Fill down', '向下填充'),
                    shortcut: 'Ctrl/Cmd+D',
                    disabled: !canEdit,
                    icon: <CopyPlus className="w-3.5 h-3.5 text-indigo-500" />,
                    onClick: () => {
                      handleFillDirection('down');
                      setActionsPopupOpen(false);
                    },
                  },
                  {
                    label: L('Rellenar a la derecha', 'Fill right', '向右填充'),
                    shortcut: 'Ctrl/Cmd+R',
                    disabled: !canEdit,
                    icon: <Columns className="w-3.5 h-3.5 text-sky-500" />,
                    onClick: () => {
                      handleFillDirection('right');
                      setActionsPopupOpen(false);
                    },
                  },
                  {
                    label: L('Clonar bloque debajo', 'Clone block below', '向下克隆选区'),
                    shortcut: 'Block',
                    disabled: !canEdit,
                    icon: <Rows className="w-3.5 h-3.5 text-indigo-500" />,
                    onClick: () => {
                      handleDuplicateBlock();
                      setActionsPopupOpen(false);
                    },
                  },
                  {
                    label: L('Mover selección (arrastrar borde)', 'Move selection (drag border)', '移动选区（点击后在表格选择目标）'),
                    shortcut: 'Drag',
                    disabled: !canEdit,
                    icon: <Move className="w-3.5 h-3.5 text-amber-500" />,
                    onClick: () => {
                      moveRangeSourceRef.current = selectionRange;
                      setIsMovingRange(true);
                      setDropTargetCell(anchorCell);
                      setActionsPopupOpen(false);
                    },
                  },
                  {
                    label: L('Combinar / Dividir celdas', 'Merge / Unmerge cells', '合并 / 拆分单元格'),
                    shortcut: 'Ctrl/Cmd+M',
                    disabled: !canEdit,
                    icon: <Combine className="w-3.5 h-3.5 text-sky-500" />,
                    onClick: () => {
                      handleToggleMerge();
                      setActionsPopupOpen(false);
                    },
                  },
                  {
                    label: L('Insertar fórmula =AI()', 'Insert =AI() formula', '插入 =AI() 智能公式'),
                    shortcut: '=AI()',
                    disabled: !canEdit,
                    icon: <Sparkles className="w-3.5 h-3.5 text-violet-500" />,
                    onClick: () => {
                      handleInsertAiFormula();
                      setActionsPopupOpen(false);
                    },
                  },
                  {
                    label: L('Eliminar celda o grupo', 'Delete cell or group', '清除所选单元格/组'),
                    shortcut: 'Supr / Del',
                    disabled: !canEdit,
                    danger: true,
                    icon: <Trash2 className="w-3.5 h-3.5 text-rose-500" />,
                    onClick: () => {
                      handleDeleteSelection();
                      setActionsPopupOpen(false);
                    },
                  },
                ].map((act, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={act.disabled}
                    onClick={act.onClick}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left cursor-pointer hover:bg-sky-500/12 disabled:opacity-40 ${
                      act.danger ? 'text-rose-500 hover:bg-rose-500/12' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-semibold">
                      {act.icon}
                      <span>{act.label}</span>
                    </span>
                    <span className="text-[10px] font-mono-code opacity-60">{act.shortcut}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Styles, Accounting Formats, Borders, Merge, Freeze, Sort, Filter */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => applyStyleToSelection({ bold: !currentCellStyle.bold })}
            className={`p-1.5 rounded border cursor-pointer ${currentCellStyle.bold ? 'bg-sky-500 text-white border-sky-500' : ''}`}
            style={currentCellStyle.bold ? undefined : { borderColor: 'var(--vico-border)' }}
            title="Bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => applyStyleToSelection({ italic: !currentCellStyle.italic })}
            className={`p-1.5 rounded border cursor-pointer ${currentCellStyle.italic ? 'bg-sky-500 text-white border-sky-500' : ''}`}
            style={currentCellStyle.italic ? undefined : { borderColor: 'var(--vico-border)' }}
            title="Italic"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => applyStyleToSelection({ align: 'left' })}
            className="p-1.5 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => applyStyleToSelection({ align: 'center' })}
            className="p-1.5 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => applyStyleToSelection({ align: 'right' })}
            className="p-1.5 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>

          {/* Accounting Number Format */}
          <select
            value={currentCellStyle.numberFormat || 'general'}
            disabled={!canEdit}
            onChange={(e) =>
              applyStyleToSelection({ numberFormat: e.target.value as SpreadsheetNumberFormat })
            }
            aria-label={L('Formato numérico', 'Number format', '数字格式')}
            data-testid="sheet-number-format-select"
            className="px-2 py-1 rounded-lg text-[11px] font-semibold border"
            style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
          >
            <option value="general">{L('General', 'General', '常规')}</option>
            <option value="currency_usd">$ USD</option>
            <option value="currency_eur">€ EUR</option>
            <option value="currency_cny">¥ CNY</option>
            <option value="currency_hkd">HK$ HKD</option>
            <option value="percent">% {L('Porcentaje', 'Percent', '百分比')}</option>
            <option value="thousands">1,000 {L('Miles', 'Thousands', '千分位')}</option>
            <option value="date">{L('Fecha', 'Date', '日期')}</option>
          </select>

          {/* Borders */}
          <select
            value={currentCellStyle.border || 'none'}
            disabled={!canEdit}
            onChange={(e) =>
              applyStyleToSelection({ border: e.target.value as SpreadsheetBorderStyle })
            }
            aria-label={L('Bordes de celda', 'Cell borders', '单元格边框')}
            className="px-2 py-1 rounded-lg text-[11px] font-semibold border"
            style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
          >
            <option value="none">{L('Borde normal', 'Default grid', '默认网格')}</option>
            <option value="thin">{L('Borde fino', 'Thin border', '细边框')}</option>
            <option value="bottom">{L('Borde inferior', 'Bottom border', '下边框')}</option>
            <option value="all">{L('Borde total', 'Full border', '全框线')}</option>
          </select>

          {/* Merge / Unmerge */}
          <button
            type="button"
            disabled={!canEdit}
            onClick={handleToggleMerge}
            data-testid="sheet-merge-btn"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer disabled:opacity-45 ${
              isSelectedMerged ? 'bg-sky-500 text-white border-transparent' : ''
            }`}
            style={isSelectedMerged ? undefined : { borderColor: 'var(--vico-border)' }}
          >
            {isSelectedMerged ? <SplitSquareHorizontal className="w-3 h-3" /> : <Combine className="w-3 h-3" />}
            <span>{isSelectedMerged ? L('Dividir', 'Unmerge', '拆分') : L('Combinar', 'Merge', '合并')}</span>
          </button>

          {/* Freeze Top Row */}
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => updateActiveSheet((s) => ({ ...s, freezeTopRow: !s.freezeTopRow }))}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
              activeSheet.freezeTopRow ? 'bg-indigo-600 text-white border-transparent' : ''
            }`}
            style={activeSheet.freezeTopRow ? undefined : { borderColor: 'var(--vico-border)' }}
          >
            <Lock className="w-3 h-3" />
            <span>{L('Inmovilizar fila 1', 'Freeze Row 1', '冻结首行')}</span>
          </button>

          {/* Sort A-Z / Z-A */}
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => handleSortColumn('asc')}
            className="inline-flex items-center gap-0.5 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
            title={L('Ordenar A-Z', 'Sort A-Z', '升序 A-Z')}
          >
            <ArrowDownAZ className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => handleSortColumn('desc')}
            className="inline-flex items-center gap-0.5 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
            title={L('Ordenar Z-A', 'Sort Z-A', '降序 Z-A')}
          >
            <ArrowUpZA className="w-3.5 h-3.5" />
          </button>

          {/* Fill Colors */}
          <div className="flex items-center gap-1 px-1">
            {['', '#0284c7', '#059669', '#d97706', '#7c3aed'].map((bg, idx) => (
              <button
                key={idx}
                type="button"
                disabled={!canEdit}
                onClick={() =>
                  applyStyleToSelection({
                    bg: bg || undefined,
                    color: bg ? '#ffffff' : undefined,
                  })
                }
                aria-label={`Fill swatch ${idx}`}
                className="w-4 h-4 rounded-full border cursor-pointer"
                style={{
                  background: bg || 'transparent',
                  borderColor: 'var(--vico-border)',
                }}
              />
            ))}
          </div>

          {/* Quick Filter */}
          <div className="relative flex items-center ml-auto min-w-[140px]">
            <Filter className="w-3 h-3 absolute left-2 opacity-60 pointer-events-none" />
            <input
              type="search"
              value={activeSheet.filterText || ''}
              onChange={(e) =>
                updateActiveSheet((s) => ({ ...s, filterText: e.target.value }))
              }
              placeholder={L('Filtrar filas...', 'Filter rows...', '快速筛选行...')}
              data-testid="sheet-filter-input"
              className="pl-6 pr-2 py-1 rounded-lg text-[11px] border w-full"
              style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
            />
          </div>

          <button
            type="button"
            disabled={!canEdit}
            onClick={() =>
              updateActiveSheet(
                (s) => ({
                  ...s,
                  rows: Math.min(MAX_SPREADSHEET_ROWS, Math.max(101, s.rows || 101, effectiveRows) + 10),
                }),
                { recordHistory: false }
              )
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <Rows className="w-3 h-3" /> +10
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() =>
              updateActiveSheet(
                (s) => ({
                  ...s,
                  cols: Math.min(MAX_SPREADSHEET_COLS, Math.max(10, s.cols || 10, effectiveCols) + 2),
                }),
                { recordHistory: false }
              )
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <Columns className="w-3 h-3" /> +2
          </button>
        </div>
      </div>

      {/* Loading, Error, Formula Diagnostic & Empty States */}
      {(isLoading || busyState !== null) && (
        <div
          role="status"
          data-testid="sheet-loading-state"
          className="no-print flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold"
          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border-strong)' }}
        >
          <Loader2 className="w-4 h-4 text-sky-500 animate-spin shrink-0" />
          <span>
            {busyState === 'import'
              ? L('Importando hoja de cálculo...', 'Importing spreadsheet...', '正在导入电子表格...')
              : busyState === 'export'
              ? L('Preparando exportación...', 'Preparing export...', '正在生成导出文件...')
              : L('Cargando hoja de cálculo...', 'Loading spreadsheet...', '正在加载电子表格...')}
          </span>
        </div>
      )}

      {uiError && (
        <div
          role="alert"
          data-testid="sheet-ui-error"
          className="no-print flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs font-semibold"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{uiError}</span>
          </span>
          <button
            type="button"
            onClick={() => setUiError(null)}
            className="p-0.5 rounded hover:bg-rose-500/20 cursor-pointer"
            aria-label={L('Cerrar error', 'Dismiss error', '关闭错误提示')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {formulaDiagnostics.length > 0 && (
        <div
          role="status"
          data-testid="sheet-formula-error-banner"
          className="no-print flex items-center justify-between gap-2 flex-wrap px-3 py-2 rounded-xl border border-rose-500/35 bg-rose-500/8 text-xs"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-500">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {L(
                `${formulaDiagnostics.length} error(es) de fórmula detectado(s):`,
                `${formulaDiagnostics.length} formula error(s) detected:`,
                `检测到 ${formulaDiagnostics.length} 个公式错误：`
              )}
            </span>
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {formulaDiagnostics.slice(0, 6).map((diag) => (
              <button
                key={diag.cellRef}
                type="button"
                onClick={() => focusCellWithCaret(diag.cellRef, { enterInlineEdit: true, caretAt: 'end' })}
                className="px-2 py-0.5 rounded-md font-mono-code text-[11px] font-bold bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 cursor-pointer"
                title={diag.raw}
              >
                {diag.cellRef}: {diag.error}
              </button>
            ))}
          </div>
        </div>
      )}

      {!isLoading && !hasPopulatedCells && !(activeSheet.filterText || '').trim() && (
        <div
          data-testid="sheet-empty-state"
          className="no-print flex items-center justify-between gap-3 flex-wrap px-3 py-2.5 rounded-xl border text-xs"
          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
        >
          <span className="opacity-80">
            {L(
              'Esta hoja está vacía. Haz clic en cualquier celda para escribir o inserta un bloque rápido contable.',
              'This sheet is empty. Click any cell to start typing or insert a quick accounting block.',
              '当前工作表为空。点击任意单元格开始输入，或插入下方快捷会计模块。'
            )}
          </span>
          {canEdit && (
            <button
              type="button"
              onClick={() => handleInsertQuickBlock('kpi')}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer"
              style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
            >
              + {L('Cargar KPIs de ejemplo', 'Load sample KPIs', '填充示例 KPI')}
            </button>
          )}
        </div>
      )}

      {/* Compact & Discreet Multi-Sheet Tabs Row (Always visible above grid, never overlapping cells) */}
      <div
        data-testid="sheet-tabs-bar"
        className="no-print shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar px-1.5 py-1 rounded-lg border"
        style={{
          background: 'var(--vico-surface-subtle)',
          borderColor: 'var(--vico-border)',
        }}
      >
        {currentDoc.sheets.map((s) => {
          const active = s.id === activeSheet.id;
          const isRenaming = renamingSheetId === s.id;
          if (isRenaming) {
            return (
              <input
                key={s.id}
                ref={renameInputRef}
                type="text"
                autoFocus
                data-testid={`sheet-tab-rename-input-${s.id}`}
                value={renamingSheetName}
                onChange={(e) => setRenamingSheetName(e.target.value)}
                onBlur={() => {
                  if (renamingCancelledRef.current) {
                    renamingCancelledRef.current = false;
                    setRenamingSheetId(null);
                    return;
                  }
                  const trimmed = renamingSheetName.trim();
                  if (trimmed && trimmed !== s.name) {
                    const baseDoc = latestDocRef.current;
                    const collision = baseDoc.sheets.some(
                      (sh) =>
                        sh.id !== s.id &&
                        sh.name.trim().toLowerCase() === trimmed.toLowerCase()
                    );
                    if (collision) {
                      onNotify(
                        L(
                          `Ya existe una pestaña llamada "${trimmed}".`,
                          `A sheet named "${trimmed}" already exists.`,
                          `已存在名为「${trimmed}」的工作表。`
                        )
                      );
                    } else {
                      commitDoc({
                        ...baseDoc,
                        sheets: baseDoc.sheets.map((sh) => {
                          const updatedCells: Record<string, string> = {};
                          for (const [cellKey, cellVal] of Object.entries(sh.cells || {})) {
                            updatedCells[cellKey] =
                              typeof cellVal === 'string' && cellVal.startsWith('=')
                                ? renameSheetReferencesInFormula(cellVal, s.name, trimmed)
                                : cellVal;
                          }
                          return sh.id === s.id
                            ? { ...sh, name: trimmed, cells: updatedCells }
                            : { ...sh, cells: updatedCells };
                        }),
                      });
                    }
                  }
                  setRenamingSheetId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    renamingCancelledRef.current = false;
                    e.currentTarget.blur();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    renamingCancelledRef.current = true;
                    setRenamingSheetId(null);
                  }
                }}
                aria-label={L('Renombrar pestaña', 'Rename sheet', '重命名工作表')}
                className="px-2 py-0.5 rounded-md text-[11px] font-semibold border outline-none ring-1 ring-sky-500 w-28 shrink-0"
                style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-accent)' }}
              />
            );
          }
          return (
            <button
              key={s.id}
              type="button"
              data-testid={`sheet-tab-${s.name}`}
              onMouseDown={(e) => {
                if (getActiveFormulaEditContext()) {
                  e.preventDefault();
                }
              }}
              onClick={() => {
                const fCtx = getActiveFormulaEditContext();
                if (fCtx) {
                  const caret =
                    fCtx.inputEl && typeof fCtx.inputEl.selectionStart === 'number'
                      ? fCtx.inputEl.selectionStart
                      : activeCaretRef.current;
                  const pickSpan = activeFormulaPickRef.current;
                  const onPickSpan = Boolean(
                    pickSpan && caret >= pickSpan.spanStart && caret <= pickSpan.spanEnd
                  );
                  const canKeepPicking =
                    fCtx.originSheetId !== activeSheet.id ||
                    (s.id !== fCtx.originSheetId &&
                      (canAcceptFormulaRefAtCaret(fCtx.draft, caret) || onPickSpan));
                  if (canKeepPicking) {
                    if (fCtx.source === 'cell') {
                      editingSessionRef.current = null;
                      setEditingCell(null);
                      setEditDraft('');
                      formulaBarSessionRef.current = {
                        sheetId: fCtx.originSheetId,
                        cell: fCtx.originCell,
                        value: fCtx.draft,
                        originalValue: fCtx.originalValue,
                      };
                      setFormulaBarEditing(true);
                      setFormulaBarDraft(fCtx.draft);
                    }
                    preserveFormulaOnTabSwitchRef.current = true;
                    commitDoc({ ...latestDocRef.current, activeSheetId: s.id });
                    requestAnimationFrame(() => {
                      const barEl = formulaBarInputRef.current;
                      if (!barEl) return;
                      barEl.focus({ preventScroll: false });
                      try {
                        barEl.setSelectionRange(caret, caret);
                      } catch {
                        // noop
                      }
                    });
                    return;
                  }
                }
                commitAllPendingEdits();
                commitDoc({ ...latestDocRef.current, activeSheetId: s.id });
              }}
              onDoubleClick={() => {
                if (!canEdit || getActiveFormulaEditContext()) return;
                commitAllPendingEdits();
                renamingCancelledRef.current = false;
                setRenamingSheetId(s.id);
                setRenamingSheetName(s.name);
              }}
              title={
                canEdit
                  ? L(
                      'Clic para cambiar · Doble clic para renombrar',
                      'Click to switch · Double click to rename',
                      '点击切换 · 双击重命名'
                    )
                  : s.name
              }
              className={`px-2.5 py-0.5 rounded-md text-[11px] cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
                active ? 'font-bold shadow-xs' : 'font-medium opacity-75 hover:opacity-100'
              }`}
              style={
                active
                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                  : { background: 'transparent', color: 'var(--vico-text-muted)' }
              }
            >
              <span>{s.name}</span>
            </button>
          );
        })}
        {canEdit && (
          <button
            type="button"
            data-testid="sheet-add-tab-btn"
            onMouseDown={(e) => {
              if (getActiveFormulaEditContext()) e.preventDefault();
            }}
            onClick={handleAddTab}
            className="px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer shrink-0 whitespace-nowrap opacity-80 hover:opacity-100 transition-opacity"
            style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
          >
            + {L('Pestaña', 'Tab', '工作表')}
          </button>
        )}
      </div>

      {/* PRINTABLE COMPLETE SHEET STAGE (Grid + Floating Charts + Floating Blocks + 4K Mind Maps) */}
      <div
        id="vico-printable-sheet"
        className={
          floatingItemsCount > 0
            ? 'flex flex-col gap-4 print:overflow-visible'
            : 'flex-1 min-h-0 flex flex-col print:overflow-visible'
        }
      >
        {/* Spreadsheet Grid (Default 101 Rows, auto-expanding on scroll/input) with Optional In-Grid Floating Charts Overlay */}
        <div
          ref={gridScrollRef}
          onScroll={handleGridScroll}
          data-testid="sheet-grid-scroll-container"
          onCopy={(e) => {
            const activeEdit = editingSessionRef.current;
            const selText = window.getSelection()?.toString() || '';
            if ((activeEdit && activeEdit.cell === anchorCell) || selText) return;
            e.preventDefault();
            const tsv = buildSelectionTsv();
            e.clipboardData?.setData('text/plain', tsv);
            setClipboardRange({
              range: selectionRange,
              mode: 'copy',
              sheetSnapshot: activeSheet,
              tsvText: tsv,
            });
          }}
          onCut={(e) => {
            if (!canEdit) return;
            const activeEdit = editingSessionRef.current;
            const selText = window.getSelection()?.toString() || '';
            if ((activeEdit && activeEdit.cell === anchorCell) || selText) return;
            e.preventDefault();
            const tsv = buildSelectionTsv();
            e.clipboardData?.setData('text/plain', tsv);
            setClipboardRange({
              range: selectionRange,
              mode: 'cut',
              sheetSnapshot: activeSheet,
              tsvText: tsv,
            });
          }}
          onPaste={(e) => {
            if (!canEdit) return;
            const activeEdit = editingSessionRef.current;
            if (activeEdit && activeEdit.cell === anchorCell) return;
            const txt = e.clipboardData?.getData('text/plain');
            if (txt && txt.length > 0) {
              e.preventDefault();
              applyTsvOrInternalPaste(txt);
            }
          }}
          className={`vico-sheet-grid-scroll overflow-auto rounded-xl border print:overflow-visible print:max-h-none print:h-auto ${
            floatingItemsCount > 0
              ? fullscreen
                ? 'h-[66vh] min-h-[380px] shrink-0'
                : sheetLayoutHeights
                ? 'shrink-0'
                : 'h-[calc(100vh-24rem)] min-h-[420px] shrink-0'
              : 'flex-1 min-h-0'
          }`}
          style={{
            borderColor: 'var(--vico-border)',
            background: 'var(--vico-surface-strong)',
            ...(floatingItemsCount > 0 && !fullscreen && sheetLayoutHeights
              ? { height: `${sheetLayoutHeights.gridHeight}px` }
              : {}),
          }}
        >
          <div data-testid="sheet-grid-overlay-host" className="relative min-w-full">
            <table className="border-collapse w-full text-xs">
            <thead className="sticky top-0 z-20" style={{ background: 'var(--vico-surface-subtle)' }}>
              <tr>
                <th className="w-10 border px-1.5 py-1.5 font-mono-code opacity-60" style={{ borderColor: 'var(--vico-border)' }}>
                  #
                </th>
                {Array.from({ length: effectiveCols }).map((_, c) => (
                  <th
                    key={c}
                    className="min-w-[100px] border px-2 py-1.5 font-mono-code font-bold text-center"
                    style={{ borderColor: 'var(--vico-border)' }}
                  >
                    {colIndexToName(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRowIndices.map((r) => {
                const isFrozenRow = Boolean(activeSheet.freezeTopRow && r === 0);
                return (
                  <tr
                    key={r}
                    className={isFrozenRow ? 'sticky top-[29px] z-10 shadow-sm' : undefined}
                    style={isFrozenRow ? { background: 'var(--vico-surface-strong)' } : undefined}
                  >
                    <td
                      className="border px-1.5 py-1 text-center font-mono-code opacity-60 select-none"
                      style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                    >
                      {r + 1}
                    </td>
                    {Array.from({ length: effectiveCols }).map((__, c) => {
                      const key = `${colIndexToName(c)}${r + 1}`;
                      if (mergedLookup.covered.has(key)) return null;

                      const mergeInfo = mergedLookup.anchors.get(key);
                      const inRange = isCoordsInRange(r, c, selectionRange);
                      const isPrimary = anchorCell === key;
                      const isEditing = editingCell === key;
                      const isFormulaBarSyncedCell = Boolean(
                        formulaBarEditing &&
                          formulaBarSessionRef.current &&
                          formulaBarSessionRef.current.sheetId === activeSheet.id &&
                          formulaBarSessionRef.current.cell === key
                      );
                      const isFormulaPickedCell = Boolean(
                        pickedPreviewRange &&
                          pickedPreviewRange.sheetId === activeSheet.id &&
                          isCoordsInRange(r, c, pickedPreviewRange.range)
                      );
                      const isDropFootprint = Boolean(
                        dropPreviewRange && isCoordsInRange(r, c, dropPreviewRange)
                      );
                      const raw = activeSheet.cells[key] || '';
                      const evalVal = evaluateSheetCell(raw, activeSheet.cells, undefined, aiOverrides, {
                        maxRows: effectiveRows,
                        maxCols: effectiveCols,
                        currentCell: key,
                        sheets: currentDoc.sheets,
                        currentSheetId: activeSheet.id,
                        currentSheetName: activeSheet.name,
                      });
                      const isErrorCell = isSpreadsheetErrorToken(evalVal);
                      const st = activeSheet.styles[key] || {};
                      const display = isEditing
                        ? editDraft
                        : isFormulaBarSyncedCell
                        ? formulaBarDraft
                        : formatCellDisplayValue(evalVal, st.numberFormat, lang);

                      const baseBorderColor = isPrimary
                        ? 'var(--vico-accent)'
                        : st.border === 'all'
                        ? '#475569'
                        : st.border === 'thin'
                        ? '#64748b'
                        : 'var(--vico-border)';
                      const sideWidth = st.border === 'all' ? '2px' : '1px';
                      const bottomWidth =
                        st.border === 'bottom' || st.border === 'all' ? '2px' : '1px';
                      const bottomColor =
                        st.border === 'bottom'
                          ? '#0284c7'
                          : baseBorderColor;

                      const startBorderMove = (e: React.MouseEvent) => {
                        if (!canEdit) return;
                        e.stopPropagation();
                        e.preventDefault();
                        commitAllPendingEdits();
                        moveRangeSourceRef.current = selectionRange;
                        setIsMovingRange(true);
                        setDropTargetCell(key);
                      };

                      return (
                        <td
                          key={key}
                          colSpan={mergeInfo?.colSpan}
                          rowSpan={mergeInfo?.rowSpan}
                          data-cell-ref={key}
                          onContextMenu={(e) => {
                            if (!canEdit || !internalContextMenuEnabled) return;
                            const now = Date.now();
                            const prev = lastRightClickRef.current;
                            const isDoubleRightClick =
                              now - prev.time < 480 &&
                              Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 32;
                            if (!isDoubleRightClick) {
                              lastRightClickRef.current = {
                                time: now,
                                x: e.clientX,
                                y: e.clientY,
                              };
                              return;
                            }
                            e.preventDefault();
                            e.stopPropagation();
                            lastRightClickRef.current = { time: 0, x: 0, y: 0 };
                            commitAllPendingEdits();
                            if (!inRange) {
                              focusCellWithCaret(key, { caretAt: 'end' });
                            }
                            const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
                            const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
                            setInternalContextMenuPos({
                              x: Math.max(8, Math.min(e.clientX, vw - 260)),
                              y: Math.max(8, Math.min(e.clientY, vh - 320)),
                            });
                          }}
                          onMouseDown={(e) => {
                            if (isMovingRange) return;
                            const fCtx = getActiveFormulaEditContext();
                            if (fCtx) {
                              const isCrossSheetTarget = fCtx.originSheetId !== activeSheet.id;
                              const pickSpan = activeFormulaPickRef.current;
                              const curCaret =
                                fCtx.inputEl && typeof fCtx.inputEl.selectionStart === 'number'
                                  ? fCtx.inputEl.selectionStart
                                  : activeCaretRef.current;
                              const canReplaceSpan = Boolean(
                                pickSpan &&
                                  curCaret >= pickSpan.spanStart &&
                                  curCaret <= pickSpan.spanEnd
                              );
                              const canInsertNew = canAcceptFormulaRefAtCaret(fCtx.draft, curCaret);
                              if (
                                (canReplaceSpan || canInsertNew) &&
                                !(key === fCtx.originCell && !isCrossSheetTarget)
                              ) {
                                e.preventDefault();
                                const prefix = isCrossSheetTarget
                                  ? formatSheetPrefixForFormula(activeSheet.name)
                                  : '';
                                const refText = `${prefix}${key}`;
                                let insertStart = curCaret;
                                let insertEnd = curCaret;
                                if (canReplaceSpan && pickSpan) {
                                  insertStart = pickSpan.spanStart;
                                  insertEnd = pickSpan.spanEnd;
                                } else if (
                                  fCtx.inputEl &&
                                  typeof fCtx.inputEl.selectionStart === 'number' &&
                                  typeof fCtx.inputEl.selectionEnd === 'number'
                                ) {
                                  insertStart = Math.min(
                                    fCtx.inputEl.selectionStart,
                                    fCtx.inputEl.selectionEnd
                                  );
                                  insertEnd = Math.max(
                                    fCtx.inputEl.selectionStart,
                                    fCtx.inputEl.selectionEnd
                                  );
                                }
                                const nextDraft =
                                  fCtx.draft.slice(0, insertStart) +
                                  refText +
                                  fCtx.draft.slice(insertEnd);
                                const nextEnd = insertStart + refText.length;
                                activeFormulaPickRef.current = {
                                  spanStart: insertStart,
                                  spanEnd: nextEnd,
                                  anchorRef: key,
                                  sheetId: activeSheet.id,
                                  sheetPrefix: prefix,
                                };
                                formulaPickDraggingRef.current = true;
                                setPickedPreviewRange({
                                  sheetId: activeSheet.id,
                                  range: normalizeSelectionRange(key, key),
                                });
                                updateActiveFormulaDraft(nextDraft, nextEnd, {
                                  keepPickSpan: true,
                                });
                                return;
                              }
                            }
                            if (e.shiftKey) {
                              commitAllPendingEdits();
                              focusCellWithCaret(key, { keepAnchor: true, caretAt: 'end' });
                              return;
                            }
                            if (editingSessionRef.current && editingSessionRef.current.cell !== key) {
                              commitCellEdit();
                            }
                            if (
                              formulaBarSessionRef.current &&
                              (formulaBarSessionRef.current.cell !== key ||
                                formulaBarSessionRef.current.sheetId !== activeSheet.id)
                            ) {
                              commitFormulaBarEdit();
                            }
                            isSelectingRef.current = true;
                            setAnchorCell(key);
                            setFocusCell(key);
                            if (editingSessionRef.current?.cell !== key) {
                              setEditingCell(null);
                            }
                          }}
                          onMouseEnter={() => {
                            if (isMovingRange) {
                              setDropTargetCell(key);
                              return;
                            }
                            if (formulaPickDraggingRef.current && activeFormulaPickRef.current) {
                              const pick = activeFormulaPickRef.current;
                              if (pick.sheetId === activeSheet.id) {
                                const range = normalizeSelectionRange(pick.anchorRef, key);
                                const rangeLabel = formatRangeLabel(range);
                                const refText = `${pick.sheetPrefix}${rangeLabel}`;
                                const curDraft =
                                  formulaBarSessionRef.current?.value ??
                                  editingSessionRef.current?.value ??
                                  '';
                                const nextDraft =
                                  curDraft.slice(0, pick.spanStart) +
                                  refText +
                                  curDraft.slice(pick.spanEnd);
                                const nextEnd = pick.spanStart + refText.length;
                                activeFormulaPickRef.current = {
                                  ...pick,
                                  spanEnd: nextEnd,
                                };
                                setPickedPreviewRange({
                                  sheetId: activeSheet.id,
                                  range,
                                });
                                updateActiveFormulaDraft(nextDraft, nextEnd, {
                                  keepPickSpan: true,
                                });
                              }
                              return;
                            }
                            if (isSelectingRef.current) {
                              setFocusCell(key);
                            }
                          }}
                          onDoubleClick={() => {
                            if (!canEdit) return;
                            if (getActiveFormulaEditContext()) return;
                            focusCellWithCaret(key, {
                              enterInlineEdit: true,
                              editMode: 'edit',
                              caretAt: 'end',
                            });
                          }}
                          className={`relative p-0 transition-colors ${
                            isDropFootprint
                              ? 'ring-2 ring-amber-500 bg-amber-500/20 z-10'
                              : isFormulaPickedCell
                              ? 'ring-2 ring-emerald-500 bg-emerald-500/15 z-10'
                              : isPrimary
                              ? 'ring-2 ring-sky-500 z-10'
                              : inRange
                              ? 'bg-sky-500/12'
                              : ''
                          } ${isMovingRange && inRange ? 'opacity-60' : ''}`}
                          style={{
                            borderStyle: 'solid',
                            borderTopWidth: sideWidth,
                            borderRightWidth: sideWidth,
                            borderLeftWidth: sideWidth,
                            borderBottomWidth: bottomWidth,
                            borderTopColor: baseBorderColor,
                            borderRightColor: baseBorderColor,
                            borderLeftColor: baseBorderColor,
                            borderBottomColor: bottomColor,
                            background:
                              st.bg ||
                              (isErrorCell && !isEditing && !isFormulaBarSyncedCell
                                ? 'rgba(244, 63, 94, 0.08)'
                                : isFormulaPickedCell && !st.bg
                                ? 'rgba(16, 185, 129, 0.12)'
                                : inRange && !st.bg
                                ? 'rgba(14, 165, 233, 0.10)'
                                : undefined),
                          }}
                        >
                          <input
                            ref={(el) => {
                              cellInputRefs.current[key] = el;
                            }}
                            type="text"
                            value={display}
                            readOnly={!isEditing && canEdit && selectionRefs.length > 1}
                            disabled={!canEdit}
                            onFocus={(e) => {
                              if (isEditing) {
                                syncCaretFromInput(e.currentTarget);
                                return;
                              }
                              if (!isSelectingRef.current && anchorCell !== key) {
                                setAnchorCell(key);
                                setFocusCell(key);
                              }
                            }}
                            onChange={(e) => {
                              updateCellDraft(
                                key,
                                e.target.value,
                                typeof e.target.selectionStart === 'number'
                                  ? e.target.selectionStart
                                  : undefined
                              );
                            }}
                            onClick={(e) => {
                              if (isEditing) syncCaretFromInput(e.currentTarget);
                            }}
                            onSelect={(e) => {
                              if (isEditing) syncCaretFromInput(e.currentTarget);
                            }}
                            onKeyUp={(e) => {
                              if (isEditing) syncCaretFromInput(e.currentTarget);
                            }}
                            onBlur={() => {
                              commitCellEdit(key);
                            }}
                            aria-label={`Cell ${key}`}
                            className={`w-full px-2 py-1.5 bg-transparent outline-none text-xs cursor-cell focus:cursor-text caret-sky-500 ${
                              isErrorCell && !isEditing && !isFormulaBarSyncedCell
                                ? 'font-mono-code font-bold text-rose-500'
                                : ''
                            }`}
                            style={{
                              fontWeight: st.bold ? 700 : 400,
                              fontStyle: st.italic ? 'italic' : 'normal',
                              textAlign:
                                st.align ||
                                (raw.startsWith('=') ||
                                (isEditing && editDraft.startsWith('=')) ||
                                (isFormulaBarSyncedCell && formulaBarDraft.startsWith('=')) ||
                                (st.numberFormat && st.numberFormat !== 'general')
                                  ? 'right'
                                  : 'left'),
                              color:
                                isErrorCell && !isEditing && !isFormulaBarSyncedCell
                                  ? '#f43f5e'
                                  : st.color || 'var(--vico-text)',
                            }}
                          />
                          {/* Excel-style draggable perimeter borders on active selection (works with empty or populated cells) */}
                          {canEdit && inRange && r === selectionRange.startRow && (
                            <span
                              onMouseDown={startBorderMove}
                              data-testid={`selection-drag-top-${key}`}
                              title={L('Arrastra borde para mover rango', 'Drag border to move range', '拖动边框移动选区')}
                              className="no-print absolute top-0 left-0 right-0 h-[3px] cursor-grab active:cursor-grabbing z-20"
                            />
                          )}
                          {canEdit && inRange && r === selectionRange.endRow && (
                            <span
                              onMouseDown={startBorderMove}
                              data-testid={`selection-drag-bottom-${key}`}
                              title={L('Arrastra borde para mover rango', 'Drag border to move range', '拖动边框移动选区')}
                              className="no-print absolute bottom-0 left-0 right-0 h-[3px] cursor-grab active:cursor-grabbing z-20"
                            />
                          )}
                          {canEdit && inRange && c === selectionRange.startCol && (
                            <span
                              onMouseDown={startBorderMove}
                              data-testid={`selection-drag-left-${key}`}
                              title={L('Arrastra borde para mover rango', 'Drag border to move range', '拖动边框移动选区')}
                              className="no-print absolute top-0 bottom-0 left-0 w-[3px] cursor-grab active:cursor-grabbing z-20"
                            />
                          )}
                          {canEdit && inRange && c === selectionRange.endCol && (
                            <span
                              onMouseDown={startBorderMove}
                              data-testid={`selection-drag-right-${key}`}
                              title={L('Arrastra borde para mover rango', 'Drag border to move range', '拖动边框移动选区')}
                              className="no-print absolute top-0 bottom-0 right-0 w-[3px] cursor-grab active:cursor-grabbing z-20"
                            />
                          )}
                          {canEdit &&
                            r === selectionRange.endRow &&
                            c === selectionRange.endCol && (
                              <span
                                onMouseDown={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  handleAutoFillDown();
                                }}
                                data-testid="selection-fill-handle"
                                title={L(
                                  'Doble clic para autorrellenar hacia abajo',
                                  'Double-click to auto-fill down',
                                  '双击向下自动填充'
                                )}
                                className="no-print absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-sm bg-sky-500 border border-white cursor-crosshair z-20"
                              />
                            )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {Boolean((activeSheet.filterText || '').trim()) && visibleRowIndices.length <= 1 && (
                <tr data-testid="sheet-empty-filter-state">
                  <td
                    colSpan={effectiveCols + 1}
                    className="px-4 py-6 text-center text-xs opacity-80"
                  >
                    <div className="inline-flex items-center gap-3 flex-wrap justify-center">
                      <span>
                        {L(
                          `No hay filas que coincidan con "${activeSheet.filterText}".`,
                          `No rows match "${activeSheet.filterText}".`,
                          `没有匹配「${activeSheet.filterText}」的数据行。`
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveSheet((s) => ({ ...s, filterText: '' }), { recordHistory: false })
                        }
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer"
                        style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                      >
                        {L('Limpiar filtro', 'Clear filter', '清除筛选')}
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>

            {/* Excel-Style Floating Charts Placed Inside the Table Grid */}
            {tableCharts.map((ch, idx) => {
              const x = ch.tableX ?? 260 + (idx % 2) * 40;
              const y = ch.tableY ?? 36 + (idx % 3) * 32;
              const w = ch.width ?? 420;
              const h = ch.height ?? 285;
              const isSel = selectedFloatingId === ch.id;
              return (
                <div
                  key={ch.id}
                  data-testid={`table-chart-${ch.id}`}
                  onClick={() => setSelectedFloatingId(ch.id)}
                  style={{
                    position: 'absolute',
                    left: `${x}px`,
                    top: `${y}px`,
                    width: `${w}px`,
                    height: `${h}px`,
                    zIndex: Math.max(30, ch.zIndex ?? 35),
                    background: 'var(--vico-surface-strong)',
                    borderColor: isSel ? 'var(--vico-accent)' : 'var(--vico-border-strong)',
                  }}
                  className={`rounded-2xl shadow-2xl flex flex-col overflow-hidden border ${
                    isSel ? 'ring-2 ring-sky-500' : ''
                  }`}
                >
                  <div
                    onPointerDown={(e) =>
                      beginFloatingPointer(e, 'chart', ch.id, 'move', x, y, w, h, 'table')
                    }
                    onPointerMove={moveFloatingPointer}
                    onPointerUp={endFloatingPointer}
                    data-testid={`table-chart-drag-${ch.id}`}
                    className="no-print flex items-center justify-between gap-2 px-3 py-1 bg-slate-900/90 text-white text-[10px] font-semibold cursor-move select-none"
                  >
                    <span className="inline-flex items-center gap-1 truncate">
                      <Move className="w-3 h-3 text-sky-400 shrink-0" />
                      <span className="truncate">{ch.title}</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="opacity-70">{Math.round(w)}×{Math.round(h)}</span>
                      {canEdit && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleChartPlacement(ch.id, 'canvas');
                          }}
                          data-testid={`chart-move-to-canvas-${ch.id}`}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-500/80 hover:bg-sky-500 text-white cursor-pointer"
                          title={L(
                            'Devolver gráfico abajo',
                            'Return chart below grid',
                            '移回下方浮动区'
                          )}
                        >
                          <ArrowDownLeft className="w-3 h-3" />
                          <span>{L('Abajo', 'Below', '移回')}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 min-h-0">
                    <DynamicSpreadsheetChart
                      chartId={ch.id}
                      templateId={ch.templateId}
                      customTitle={ch.title}
                      dataRange={ch.dataRange}
                      initialUseLiveCells={Boolean(ch.useLiveCells)}
                      lang={lang}
                      cells={activeSheet.cells}
                      evaluateFn={(raw, allCells) =>
                        evaluateSheetCell(raw, allCells, undefined, aiOverrides, {
                          maxRows: effectiveRows,
                          maxCols: effectiveCols,
                          sheets: currentDoc.sheets,
                          currentSheetId: activeSheet.id,
                          currentSheetName: activeSheet.name,
                        })
                      }
                      canEdit={canEdit}
                      onToggleLiveCells={(cid, useLive) =>
                        updateActiveSheet((s) => ({
                          ...s,
                          attachedCharts: (s.attachedCharts || []).map((c) =>
                            c.id === cid ? { ...c, useLiveCells: useLive } : c
                          ),
                        }))
                      }
                      onDuplicate={(cid) => handleDuplicateFloatingItem('chart', cid)}
                      onRemove={(cid) => handleRemoveFloatingItem('chart', cid)}
                    />
                  </div>

                  {canEdit && (
                    <div
                      onPointerDown={(e) =>
                        beginFloatingPointer(e, 'chart', ch.id, 'resize', x, y, w, h, 'table')
                      }
                      onPointerMove={moveFloatingPointer}
                      onPointerUp={endFloatingPointer}
                      data-testid={`table-chart-resize-${ch.id}`}
                      className="no-print absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize bg-sky-500/85 rounded-tl-md"
                      title={L('Redimensionar en tabla', 'Resize on sheet', '在表格内调整大小')}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Floating Interactive Objects Workspace (Movable & Corner-Resizable Charts, Quick Blocks, 4K Mind Maps) */}
        {floatingItemsCount > 0 && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider opacity-75">
                {L(
                  'Objetos Flotantes Interactivos (Arrastra cabecera o redimensiona desde la esquina)',
                  'Interactive Floating Objects (Drag header or resize corner)',
                  '交互式浮动看板（拖动标题栏移动，拖动右下角调整大小）'
                )}
              </p>
              <span className="text-[11px] font-mono-code opacity-65">
                {floatingItemsCount} {L('objetos', 'objects', '个对象')}
              </span>
            </div>

            <div
              data-testid="sheet-floating-canvas"
              className="relative w-full overflow-x-auto rounded-2xl border p-2"
              style={{
                borderColor: 'var(--vico-border)',
                background: 'var(--vico-surface-subtle)',
              }}
            >
              <div
                className="relative min-w-[920px]"
                style={{ height: `${floatingStageHeight}px` }}
              >
                {/* Floating Dynamic Charts (Lower Canvas) */}
                {canvasCharts.map((ch, idx) => {
                  const x = ch.x ?? 16 + (idx % 2) * 468;
                  const y = ch.y ?? 16 + Math.floor(idx / 2) * 334;
                  const w = ch.width ?? 446;
                  const h = ch.height ?? 310;
                  const isSel = selectedFloatingId === ch.id;
                  return (
                    <div
                      key={ch.id}
                      data-testid={`floating-object-${ch.id}`}
                      onClick={() => setSelectedFloatingId(ch.id)}
                      style={{
                        position: 'absolute',
                        left: `${x}px`,
                        top: `${y}px`,
                        width: `${w}px`,
                        height: `${h}px`,
                        zIndex: ch.zIndex ?? 5,
                        background: 'var(--vico-surface-strong)',
                        borderColor: isSel ? 'var(--vico-accent)' : 'var(--vico-border-strong)',
                      }}
                      className={`rounded-2xl shadow-lg flex flex-col overflow-hidden border transition-shadow ${
                        isSel ? 'ring-2 ring-sky-500 shadow-2xl' : ''
                      }`}
                    >
                      <div
                        onPointerDown={(e) =>
                          beginFloatingPointer(e, 'chart', ch.id, 'move', x, y, w, h, 'canvas')
                        }
                        onPointerMove={moveFloatingPointer}
                        onPointerUp={endFloatingPointer}
                        data-testid={`floating-drag-${ch.id}`}
                        className="no-print flex items-center justify-between gap-2 px-3 py-1 bg-slate-900/85 text-white text-[10px] font-semibold cursor-move select-none"
                      >
                        <span className="inline-flex items-center gap-1 truncate">
                          <Move className="w-3 h-3 text-sky-400 shrink-0" />
                          <span className="truncate">{ch.title}</span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="opacity-70">{Math.round(w)}×{Math.round(h)}</span>
                          {canEdit && (
                            <button
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleChartPlacement(ch.id, 'table');
                              }}
                              data-testid={`chart-move-to-grid-${ch.id}`}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-600/90 hover:bg-emerald-500 text-white cursor-pointer"
                              title={L(
                                'Mover este gráfico a la tabla (estilo Excel)',
                                'Move chart into the spreadsheet grid (Excel-style)',
                                '将图表移入上方表格自由排布'
                              )}
                            >
                              <ArrowUpRight className="w-3 h-3" />
                              <span>{L('A la tabla', 'To grid', '移入表格')}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex-1 min-h-0">
                        <DynamicSpreadsheetChart
                          chartId={ch.id}
                          templateId={ch.templateId}
                          customTitle={ch.title}
                          dataRange={ch.dataRange}
                          initialUseLiveCells={Boolean(ch.useLiveCells)}
                          lang={lang}
                          cells={activeSheet.cells}
                          evaluateFn={(raw, allCells) =>
                            evaluateSheetCell(raw, allCells, undefined, aiOverrides, {
                              maxRows: effectiveRows,
                              maxCols: effectiveCols,
                              sheets: currentDoc.sheets,
                              currentSheetId: activeSheet.id,
                              currentSheetName: activeSheet.name,
                            })
                          }
                          canEdit={canEdit}
                          onToggleLiveCells={(cid, useLive) =>
                            updateActiveSheet((s) => ({
                              ...s,
                              attachedCharts: (s.attachedCharts || []).map((c) =>
                                c.id === cid ? { ...c, useLiveCells: useLive } : c
                              ),
                            }))
                          }
                          onDuplicate={(cid) => handleDuplicateFloatingItem('chart', cid)}
                          onRemove={(cid) => handleRemoveFloatingItem('chart', cid)}
                        />
                      </div>

                      {canEdit && (
                        <div
                          onPointerDown={(e) =>
                            beginFloatingPointer(e, 'chart', ch.id, 'resize', x, y, w, h, 'canvas')
                          }
                          onPointerMove={moveFloatingPointer}
                          onPointerUp={endFloatingPointer}
                          data-testid={`floating-resize-${ch.id}`}
                          className="no-print absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize bg-sky-500/80 rounded-tl-md"
                          title={L('Redimensionar', 'Resize', '调整大小')}
                        />
                      )}
                    </div>
                  );
                })}

                {/* Floating Quick Accounting Blocks */}
                {(activeSheet.floatingBlocks || []).map((blk) => {
                  const coords = cellRefToCoords(blk.startCell) || { r: 0, c: 0 };
                  const tpl = ACCOUNTING_QUICK_BLOCKS.find((b) => b.kind === blk.kind);
                  const rowSpan = blk.kind === 'cashflow' || blk.kind === 'budget' ? 5 : 4;
                  const colSpan = blk.kind === 'cashflow' || blk.kind === 'budget' || blk.kind === 'kpi' ? 5 : 6;
                  const isSel = selectedFloatingId === blk.id;

                  return (
                    <div
                      key={blk.id}
                      data-testid={`floating-object-${blk.id}`}
                      onClick={() => setSelectedFloatingId(blk.id)}
                      style={{
                        position: 'absolute',
                        left: `${blk.x}px`,
                        top: `${blk.y}px`,
                        width: `${blk.width}px`,
                        height: `${blk.height}px`,
                        zIndex: blk.zIndex,
                        background: 'var(--vico-surface-strong)',
                        borderColor: isSel ? 'var(--vico-accent)' : 'var(--vico-border)',
                      }}
                      className={`rounded-2xl shadow-lg flex flex-col overflow-hidden border ${
                        isSel ? 'ring-2 ring-sky-500 shadow-2xl' : ''
                      }`}
                    >
                      <div
                        onPointerDown={(e) =>
                          beginFloatingPointer(
                            e,
                            'block',
                            blk.id,
                            'move',
                            blk.x,
                            blk.y,
                            blk.width,
                            blk.height
                          )
                        }
                        onPointerMove={moveFloatingPointer}
                        onPointerUp={endFloatingPointer}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 bg-emerald-700 text-white text-xs font-bold cursor-move select-none"
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <Move className="w-3.5 h-3.5" />
                          <span>{blk.title || tpl?.label[lang]} ({blk.startCell})</span>
                        </span>
                        <div className="no-print flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDuplicateFloatingItem('block', blk.id);
                            }}
                            className="px-1.5 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[10px] cursor-pointer"
                          >
                            {L('Dup', 'Dup', '复制')}
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveFloatingItem('block', blk.id);
                              }}
                              className="p-0.5 rounded bg-rose-500/80 hover:bg-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex-1 overflow-auto p-2.5">
                        <table className="w-full border-collapse text-[11px]">
                          <tbody>
                            {Array.from({ length: rowSpan }).map((_, rOff) => (
                              <tr key={rOff}>
                                {Array.from({ length: colSpan }).map((__, cOff) => {
                                  const ref = coordsToCellRef(coords.r + rOff, coords.c + cOff);
                                  const raw = activeSheet.cells[ref] || '';
                                  const st = activeSheet.styles[ref] || {};
                                  const ev = evaluateSheetCell(raw, activeSheet.cells, undefined, aiOverrides, {
                                    maxRows: effectiveRows,
                                    maxCols: effectiveCols,
                                    currentCell: ref,
                                    sheets: currentDoc.sheets,
                                    currentSheetId: activeSheet.id,
                                    currentSheetName: activeSheet.name,
                                  });
                                  const disp = formatCellDisplayValue(ev, st.numberFormat, lang);
                                  return (
                                    <td
                                      key={ref}
                                      className="border px-1.5 py-1 truncate"
                                      style={{
                                        borderColor: 'var(--vico-border)',
                                        fontWeight: st.bold ? 700 : 400,
                                        background: st.bg,
                                        color: st.color || 'var(--vico-text)',
                                        textAlign: st.align || 'left',
                                      }}
                                    >
                                      {disp}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {canEdit && (
                        <div
                          onPointerDown={(e) =>
                            beginFloatingPointer(
                              e,
                              'block',
                              blk.id,
                              'resize',
                              blk.x,
                              blk.y,
                              blk.width,
                              blk.height
                            )
                          }
                          onPointerMove={moveFloatingPointer}
                          onPointerUp={endFloatingPointer}
                          className="no-print absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize bg-emerald-500/80 rounded-tl-md"
                          title={L('Redimensionar', 'Resize', '调整大小')}
                        />
                      )}
                    </div>
                  );
                })}

                {/* Floating Interactive Editable 4K Mind Maps */}
                {(activeSheet.attachedMindMaps || []).map((amm, idx) => {
                  const x = amm.x ?? 16 + (idx % 2) * 580;
                  const y = amm.y ?? 16 + idx * 404;
                  const w = amm.width ?? 560;
                  const h = amm.height ?? 380;
                  const isSel = selectedFloatingId === amm.id;
                  return (
                    <div
                      key={amm.id}
                      data-testid={`attached-mindmap-${amm.id}`}
                      onClick={() => setSelectedFloatingId(amm.id)}
                      style={{
                        position: 'absolute',
                        left: `${x}px`,
                        top: `${y}px`,
                        width: `${w}px`,
                        height: `${h}px`,
                        zIndex: amm.zIndex ?? 6,
                        background: 'var(--vico-surface-strong)',
                        borderColor: isSel ? 'var(--vico-accent)' : 'var(--vico-border)',
                      }}
                      className={`rounded-2xl shadow-lg flex flex-col overflow-hidden border ${
                        isSel ? 'ring-2 ring-violet-500 shadow-2xl' : ''
                      }`}
                    >
                      <div
                        onPointerDown={(e) =>
                          beginFloatingPointer(e, 'mindmap', amm.id, 'move', x, y, w, h)
                        }
                        onPointerMove={moveFloatingPointer}
                        onPointerUp={endFloatingPointer}
                        className="no-print flex items-center justify-between px-3 py-1 bg-violet-700 text-white text-[11px] font-bold cursor-move select-none"
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <Move className="w-3.5 h-3.5" />
                          <span>{amm.title} · {L('Mapa Mental 4K', '4K Mind Map', '4K 思维导图')}</span>
                        </span>
                        <span className="opacity-75 font-mono-code text-[10px]">
                          {amm.nodes.length} {L('nodos', 'nodes', '节点')}
                        </span>
                      </div>

                      <div className="flex-1 min-h-0 p-2">
                        <EmbeddedMindMapEditor
                          mindMap={amm}
                          lang={lang}
                          canEdit={canEdit}
                          onChange={(updatedMap) =>
                            updateActiveSheet((s) => ({
                              ...s,
                              attachedMindMaps: (s.attachedMindMaps || []).map((m) =>
                                m.id === amm.id ? updatedMap : m
                              ),
                            }))
                          }
                          onDuplicate={() => handleDuplicateFloatingItem('mindmap', amm.id)}
                          onRemove={() => handleRemoveFloatingItem('mindmap', amm.id)}
                        />
                      </div>

                      {canEdit && (
                        <div
                          onPointerDown={(e) =>
                            beginFloatingPointer(e, 'mindmap', amm.id, 'resize', x, y, w, h)
                          }
                          onPointerMove={moveFloatingPointer}
                          onPointerUp={endFloatingPointer}
                          data-testid={`floating-resize-${amm.id}`}
                          className="no-print absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize bg-violet-500/85 rounded-tl-md"
                          title={L('Redimensionar mapa', 'Resize mind map', '调整导图大小')}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Secondary Internal Context Menu (only when toggle enabled & triggered via double right-click) */}
      {internalContextMenuEnabled &&
        internalContextMenuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-testid="sheet-internal-context-menu"
            onMouseDown={(e) => e.stopPropagation()}
            className="vico-glass-strong fixed z-[150] w-64 rounded-2xl border shadow-2xl p-1.5 space-y-0.5 text-xs"
            style={{
              top: `${internalContextMenuPos.y}px`,
              left: `${internalContextMenuPos.x}px`,
              borderColor: 'var(--vico-border-strong)',
              background: 'var(--vico-surface-strong)',
            }}
          >
            <div
              className="flex items-center justify-between px-2 py-1 border-b mb-1"
              style={{ borderColor: 'var(--vico-border)' }}
            >
              <span className="font-bold text-[10px] uppercase tracking-wider opacity-75">
                {L('Menú interno', 'Internal menu', '内部菜单')} · {selectionLabel}
              </span>
              <button
                type="button"
                onClick={() => setInternalContextMenuPos(null)}
                className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                aria-label={L('Cerrar menú', 'Close menu', '关闭菜单')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {[
              {
                label: L('Copiar', 'Copy', '复制'),
                shortcut: 'Ctrl+C',
                icon: <ClipboardCopy className="w-3.5 h-3.5 text-sky-500" />,
                onClick: () => {
                  void copySelectionToClipboard('copy');
                  setInternalContextMenuPos(null);
                },
              },
              {
                label: L('Cortar', 'Cut', '剪切'),
                shortcut: 'Ctrl+X',
                icon: <Scissors className="w-3.5 h-3.5 text-amber-500" />,
                onClick: () => {
                  void copySelectionToClipboard('cut');
                  setInternalContextMenuPos(null);
                },
              },
              {
                label: L('Pegar', 'Paste', '粘贴'),
                shortcut: 'Ctrl+V',
                icon: <ClipboardPaste className="w-3.5 h-3.5 text-emerald-500" />,
                onClick: () => {
                  void pasteClipboardAtSelection();
                  setInternalContextMenuPos(null);
                },
              },
              {
                label: L('Rellenar hacia abajo', 'Fill down', '向下填充'),
                shortcut: 'Ctrl+D',
                icon: <CopyPlus className="w-3.5 h-3.5 text-indigo-500" />,
                onClick: () => {
                  handleFillDirection('down');
                  setInternalContextMenuPos(null);
                },
              },
              {
                label: L('Rellenar a la derecha', 'Fill right', '向右填充'),
                shortcut: 'Ctrl+R',
                icon: <Columns className="w-3.5 h-3.5 text-sky-500" />,
                onClick: () => {
                  handleFillDirection('right');
                  setInternalContextMenuPos(null);
                },
              },
              {
                label: L('Combinar / Dividir', 'Merge / Unmerge', '合并 / 拆分'),
                shortcut: 'Ctrl+M',
                icon: <Combine className="w-3.5 h-3.5 text-sky-500" />,
                onClick: () => {
                  handleToggleMerge();
                  setInternalContextMenuPos(null);
                },
              },
              {
                label: L('Limpiar contenido', 'Clear content', '清除内容'),
                shortcut: 'Supr',
                danger: true,
                icon: <Eraser className="w-3.5 h-3.5 text-rose-500" />,
                onClick: () => {
                  handleDeleteSelection();
                  setInternalContextMenuPos(null);
                },
              },
            ].map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={item.onClick}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left cursor-pointer hover:bg-sky-500/12 ${
                  item.danger ? 'text-rose-500 hover:bg-rose-500/12' : ''
                }`}
              >
                <span className="inline-flex items-center gap-2 font-semibold">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                <span className="text-[10px] font-mono-code opacity-60">{item.shortcut}</span>
              </button>
            ))}
          </div>,
          document.body
        )}

      {/* Excel-style Formula Autocomplete Floating Dropdown */}
      {formulaAutocomplete &&
        autocompleteRect &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-testid="formula-autocomplete-menu"
            role="listbox"
            className="vico-glass-strong fixed z-[140] rounded-xl border shadow-2xl p-1.5 space-y-0.5 text-xs overflow-y-auto max-h-64"
            style={{
              top: `${autocompleteRect.top}px`,
              left: `${autocompleteRect.left}px`,
              width: `${autocompleteRect.width}px`,
              borderColor: 'var(--vico-border-strong)',
              background: 'var(--vico-surface-strong)',
            }}
          >
            <div
              className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider opacity-60 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--vico-border)' }}
            >
              <span>{L('Funciones de fórmula', 'Formula functions', '公式函数建议')}</span>
              <span className="font-mono-code">Tab / Enter</span>
            </div>
            {formulaAutocomplete.suggestions.map((fn, idx) => {
              const selected = idx === clampedAutocompleteIndex;
              const sig = FORMULA_SIGNATURE_HINTS[fn] || '(...)';
              return (
                <button
                  key={fn}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  data-testid={`formula-suggestion-${fn}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    acceptAutocompleteSuggestion(fn);
                  }}
                  onMouseEnter={() => setAutocompleteIndex(idx)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left cursor-pointer transition-colors ${
                    selected
                      ? 'bg-sky-500/20 text-sky-500 font-bold'
                      : 'hover:bg-sky-500/10'
                  }`}
                >
                  <span className="font-mono-code text-xs shrink-0">={fn}(</span>
                  <span className="text-[11px] opacity-65 truncate font-mono-code">
                    {fn}
                    {sig}
                  </span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );

  return fullscreen && typeof document !== 'undefined'
    ? createPortal(sheetEl, document.body)
    : sheetEl;
};
