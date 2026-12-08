import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Columns,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Italic,
  Maximize2,
  Minimize2,
  Plus,
  Printer,
  Rows,
  Save,
  Share2,
  Trash2,
} from 'lucide-react';
import type { LangCode, SpreadsheetCellStyle, SpreadsheetDoc, SpreadsheetSheet } from '../types';
import type { Translations } from '../data/i18n';
import { generateId } from '../utils/core';

interface BrainSpreadsheetsProps {
  t: Translations;
  lang: LangCode;
  docs: SpreadsheetDoc[];
  canEdit: boolean;
  onSaveDoc: (doc: SpreadsheetDoc) => void;
  onDeleteDoc: (id: string) => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

function colIndexToName(idx: number): string {
  let n = idx;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

function cellRefToCoords(ref: string): { r: number; c: number } | null {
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
        A1: { bold: true, bg: '#0284c7', color: '#ffffff' },
        B1: { bold: true, bg: '#0284c7', color: '#ffffff', align: 'right' },
        C1: { bold: true, bg: '#0284c7', color: '#ffffff', align: 'right' },
        D1: { bold: true, bg: '#0284c7', color: '#ffffff', align: 'right' },
        A4: { bold: true },
        B4: { bold: true, align: 'right' },
        C4: { bold: true, align: 'right' },
        D4: { bold: true, align: 'right' },
      }
    : {};
  return {
    id: generateId('sheet'),
    name,
    rows: 20,
    cols: 10,
    cells,
    styles,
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

export function evaluateSheetCell(
  raw: string | undefined,
  cells: Record<string, string>,
  visited = new Set<string>()
): string {
  if (!raw) return '';
  if (!raw.startsWith('=')) return raw;
  const expr = raw.slice(1).trim();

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
        visited.add(key);
        const resolved = evaluateSheetCell(cells[key], cells, visited);
        const num = Number(resolved);
        if (Number.isFinite(num) && resolved.trim() !== '') vals.push(num);
      }
    }
    return vals;
  };

  try {
    let transformed = expr.replace(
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

    transformed = transformed.replace(/\b([A-Z]+\d+)\b/gi, (_m, ref: string) => {
      const upper = ref.toUpperCase();
      if (visited.has(upper)) return '0';
      visited.add(upper);
      const val = evaluateSheetCell(cells[upper], cells, visited);
      const n = Number(val);
      return Number.isFinite(n) && val.trim() !== '' ? String(n) : '0';
    });

    if (!/^[0-9+\-*/().\s]+$/.test(transformed)) return '#ERR';
    const result = Function(`"use strict"; return (${transformed})`)();
    if (typeof result === 'number' && Number.isFinite(result)) {
      return Number.isInteger(result) ? String(result) : result.toFixed(2);
    }
    return '#ERR';
  } catch {
    return '#ERR';
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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

export const BrainSpreadsheets: React.FC<BrainSpreadsheetsProps> = ({
  lang,
  docs,
  canEdit,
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

  const [selectedCell, setSelectedCell] = useState<string>('A1');
  const [fullscreen, setFullscreen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const commitDoc = (next: SpreadsheetDoc) => {
    onSaveDoc({ ...next, updatedAt: Date.now() });
  };

  const updateActiveSheet = (updater: (sheet: SpreadsheetSheet) => SpreadsheetSheet) => {
    if (!canEdit) return;
    const nextSheets = currentDoc.sheets.map((s) =>
      s.id === activeSheet.id ? updater(s) : s
    );
    commitDoc({ ...currentDoc, sheets: nextSheets });
  };

  const handleCellChange = (key: string, val: string) => {
    updateActiveSheet((s) => ({
      ...s,
      cells: { ...s.cells, [key]: val },
    }));
  };

  const toggleStyle = (patch: Partial<SpreadsheetCellStyle>) => {
    if (!canEdit) return;
    onHaptic();
    const cur = activeSheet.styles[selectedCell] || {};
    updateActiveSheet((s) => ({
      ...s,
      styles: { ...s.styles, [selectedCell]: { ...cur, ...patch } },
    }));
  };

  const handleCreateDoc = () => {
    if (!canEdit) return;
    onHaptic();
    const fresh = createStarterSpreadsheet(lang);
    fresh.activeSheetId = fresh.sheets[0].id;
    onSaveDoc(fresh);
    setSelectedDocId(fresh.id);
    onNotify(L('Nueva hoja Excel creada.', 'New spreadsheet created.', '已新建电子表格。'));
  };

  const handleAddTab = () => {
    if (!canEdit) return;
    onHaptic();
    const num = currentDoc.sheets.length + 1;
    const nextTab = createEmptySheet(L(`Hoja ${num}`, `Sheet ${num}`, `工作表 ${num}`), false);
    commitDoc({
      ...currentDoc,
      sheets: [...currentDoc.sheets, nextTab],
      activeSheetId: nextTab.id,
    });
  };

  const handleExport = async (format: 'xls' | 'csv' | 'json') => {
    onHaptic();
    const safeName = (currentDoc.title || 'vico-sheet').replace(/[^a-zA-Z0-9_-]+/g, '-');
    let blob: Blob;
    let ext = '.xls';
    let label = 'Excel Workbook';

    if (format === 'json') {
      blob = new Blob([JSON.stringify(currentDoc, null, 2)], { type: 'application/json' });
      ext = '.json';
      label = 'VICO Spreadsheet JSON';
    } else if (format === 'csv') {
      const lines: string[] = [];
      for (let r = 0; r < activeSheet.rows; r++) {
        const rowVals: string[] = [];
        for (let c = 0; c < activeSheet.cols; c++) {
          const key = `${colIndexToName(c)}${r + 1}`;
          const val = evaluateSheetCell(activeSheet.cells[key], activeSheet.cells);
          rowVals.push(`"${val.replace(/"/g, '""')}"`);
        }
        if (rowVals.some((v) => v !== '""')) lines.push(rowVals.join(','));
      }
      blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      ext = '.csv';
      label = 'CSV File';
    } else {
      const rowsHtml: string[] = [];
      for (let r = 0; r < activeSheet.rows; r++) {
        const tds: string[] = [];
        for (let c = 0; c < activeSheet.cols; c++) {
          const key = `${colIndexToName(c)}${r + 1}`;
          const val = evaluateSheetCell(activeSheet.cells[key], activeSheet.cells);
          const st = activeSheet.styles[key] || {};
          const css = `${st.bold ? 'font-weight:bold;' : ''}${st.italic ? 'font-style:italic;' : ''}${st.bg ? `background:${st.bg};` : ''}${st.color ? `color:${st.color};` : ''}`;
          tds.push(`<td style="${css}">${escapeHtml(val)}</td>`);
        }
        rowsHtml.push(`<tr>${tds.join('')}</tr>`);
      }
      const html = `<html><head><meta charset="utf-8" /></head><body><table border="1">${rowsHtml.join('')}</table></body></html>`;
      blob = new Blob([html], { type: 'application/vnd.ms-excel' });
      ext = '.xls';
      label = 'Microsoft Excel (.xls)';
    }

    const res = await saveBlobWithPicker(blob, `${safeName}${ext}`, label, ext);
    if (res !== 'cancelled') {
      onNotify(
        L(
          `Archivo guardado en tu dispositivo (${safeName}${ext}).`,
          `Saved to device (${safeName}${ext}).`,
          `已保存到设备 (${safeName}${ext})。`
        )
      );
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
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
            if (val) cells[`${colIndexToName(cIdx)}${rIdx + 1}`] = val;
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
            if (clean) cells[`${colIndexToName(cIdx)}${rIdx + 1}`] = clean;
          });
        });
      }

      const now = Date.now();
      const sheet: SpreadsheetSheet = {
        id: generateId('sheet'),
        name: file.name.replace(/\.[^.]+$/, ''),
        rows: Math.max(20, Object.keys(cells).length + 5),
        cols: Math.min(26, maxCols + 2),
        cells,
        styles: {},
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
      onNotify(L('Excel / CSV importado correctamente.', 'Spreadsheet imported.', '表格导入成功。'));
    } catch {
      onNotify(L('No se pudo leer el archivo.', 'Could not read file.', '无法读取文件。'));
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
    for (let r = 0; r < activeSheet.rows; r++) {
      const row: string[] = [];
      for (let c = 0; c < activeSheet.cols; c++) {
        const k = `${colIndexToName(c)}${r + 1}`;
        const v = evaluateSheetCell(activeSheet.cells[k], activeSheet.cells);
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
    onNotify(L('Contenido de la hoja copiado para compartir.', 'Sheet copied to share.', '表格内容已复制，可直接分享。'));
  };

  const currentCellRaw = activeSheet.cells[selectedCell] || '';
  const currentCellStyle = activeSheet.styles[selectedCell] || {};

  const sheetEl = (
    <div
      className={
        fullscreen
          ? 'fixed inset-0 z-[105] p-3 sm:p-5 overflow-auto vico-glass-strong flex flex-col gap-3'
          : 'vico-glass rounded-2xl p-4 sm:p-5 space-y-3'
      }
    >
      {/* Top Header & Actions */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <FileSpreadsheet className="w-5 h-5 text-emerald-500 shrink-0" />
          <input
            type="text"
            value={currentDoc.title}
            disabled={!canEdit}
            onChange={(e) => commitDoc({ ...currentDoc, title: e.target.value })}
            aria-label={L('Título del Excel', 'Spreadsheet title', '表格标题')}
            className="font-display font-bold text-base sm:text-lg bg-transparent border-b border-transparent focus:border-sky-500 px-1 py-0.5 outline-none"
          />
          {docs.length > 1 && (
            <select
              value={currentDoc.id}
              onChange={(e) => setSelectedDocId(e.target.value)}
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
            onClick={() => void handleExport('xls')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{L('Guardar .xls', 'Save .xls', '保存 .xls')}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExport('csv')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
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
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            title={L('Imprimir', 'Print', '打印')}
          >
            <Printer className="w-3.5 h-3.5" />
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

      {/* Formatting + Formula Toolbar */}
      <div className="flex items-center gap-2 flex-wrap p-2 rounded-xl border" style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}>
        <span className="font-mono-code text-xs font-bold px-2 py-1 rounded bg-sky-500/15 text-sky-500">
          {selectedCell}
        </span>

        <input
          type="text"
          value={currentCellRaw}
          disabled={!canEdit}
          onChange={(e) => handleCellChange(selectedCell, e.target.value)}
          placeholder="fx  =SUM(B2:B3)  /  =AVERAGE(B2:C2)"
          className="flex-1 min-w-[180px] px-3 py-1 rounded-lg text-xs font-mono-code border"
          style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
        />

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => toggleStyle({ bold: !currentCellStyle.bold })}
            className={`p-1.5 rounded border cursor-pointer ${currentCellStyle.bold ? 'bg-sky-500 text-white border-sky-500' : ''}`}
            style={currentCellStyle.bold ? undefined : { borderColor: 'var(--vico-border)' }}
            title="Bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => toggleStyle({ italic: !currentCellStyle.italic })}
            className={`p-1.5 rounded border cursor-pointer ${currentCellStyle.italic ? 'bg-sky-500 text-white border-sky-500' : ''}`}
            style={currentCellStyle.italic ? undefined : { borderColor: 'var(--vico-border)' }}
            title="Italic"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => toggleStyle({ align: 'left' })}
            className="p-1.5 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => toggleStyle({ align: 'center' })}
            className="p-1.5 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => toggleStyle({ align: 'right' })}
            className="p-1.5 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>

          {['', '#0284c7', '#059669', '#d97706', '#7c3aed'].map((bg, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() =>
                toggleStyle({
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

          <button
            type="button"
            disabled={!canEdit}
            onClick={() =>
              updateActiveSheet((s) => ({ ...s, rows: Math.min(100, s.rows + 5) }))
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <Rows className="w-3 h-3" /> +5
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() =>
              updateActiveSheet((s) => ({ ...s, cols: Math.min(26, s.cols + 2) }))
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <Columns className="w-3 h-3" /> +2
          </button>
        </div>
      </div>

      {/* Spreadsheet Grid */}
      <div
        id="vico-printable-sheet"
        className={`overflow-auto rounded-xl border ${fullscreen ? 'flex-1' : 'max-h-[430px]'}`}
        style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
      >
        <table className="border-collapse w-full text-xs">
          <thead className="sticky top-0 z-10" style={{ background: 'var(--vico-surface-subtle)' }}>
            <tr>
              <th className="w-10 border px-1.5 py-1.5 font-mono-code opacity-60" style={{ borderColor: 'var(--vico-border)' }}>
                #
              </th>
              {Array.from({ length: activeSheet.cols }).map((_, c) => (
                <th
                  key={c}
                  className="min-w-[96px] border px-2 py-1.5 font-mono-code font-bold text-center"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  {colIndexToName(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: activeSheet.rows }).map((_, r) => (
              <tr key={r}>
                <td
                  className="border px-1.5 py-1 text-center font-mono-code opacity-60 select-none"
                  style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                >
                  {r + 1}
                </td>
                {Array.from({ length: activeSheet.cols }).map((__, c) => {
                  const key = `${colIndexToName(c)}${r + 1}`;
                  const isSel = selectedCell === key;
                  const raw = activeSheet.cells[key] || '';
                  const display = isSel ? raw : evaluateSheetCell(raw, activeSheet.cells);
                  const st = activeSheet.styles[key] || {};
                  return (
                    <td
                      key={key}
                      className="border p-0"
                      style={{
                        borderColor: isSel ? 'var(--vico-accent)' : 'var(--vico-border)',
                        background: st.bg,
                      }}
                    >
                      <input
                        type="text"
                        value={display}
                        disabled={!canEdit}
                        onFocus={() => setSelectedCell(key)}
                        onChange={(e) => handleCellChange(key, e.target.value)}
                        aria-label={`Cell ${key}`}
                        className="w-full px-2 py-1.5 bg-transparent outline-none text-xs"
                        style={{
                          fontWeight: st.bold ? 700 : 400,
                          fontStyle: st.italic ? 'italic' : 'normal',
                          textAlign: st.align || (raw.startsWith('=') ? 'right' : 'left'),
                          color: st.color || 'var(--vico-text)',
                        }}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Multi-Sheet Tabs */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {currentDoc.sheets.map((s) => {
          const active = s.id === activeSheet.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => commitDoc({ ...currentDoc, activeSheetId: s.id })}
              className="px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
              style={
                active
                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'transparent' }
                  : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
              }
            >
              {s.name}
            </button>
          );
        })}
        {canEdit && (
          <button
            type="button"
            onClick={handleAddTab}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            + {L('Pestaña', 'Tab', '工作表')}
          </button>
        )}
      </div>
    </div>
  );

  return fullscreen && typeof document !== 'undefined'
    ? createPortal(sheetEl, document.body)
    : sheetEl;
};
