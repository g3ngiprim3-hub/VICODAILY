import type {
  LangCode,
  MindMapNode,
  SpreadsheetCellStyle,
  SpreadsheetDoc,
  SpreadsheetNumberFormat,
  SpreadsheetSheet,
} from '../types';
import {
  cellRefToCoords,
  colIndexToName,
  computeMindMapBoundingBox,
  coordsToCellRef,
  evaluateSheetCell,
  formatCellDisplayValue,
} from './spreadsheetEngine';
import {
  buildChartSeriesFromSheet,
  SPREADSHEET_CHART_TEMPLATES,
} from '../data/spreadsheetCharts';

function xmlEscape(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSheetTabName(name: string, index: number): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31);
  return cleaned || `Sheet ${index + 1}`;
}

/**
 * Translates custom VICO shortcuts (=MARGIN, =IVA, =TAX) into universally compatible
 * Excel OOXML formulas so Microsoft Excel / LibreOffice / Google Sheets compute them natively.
 */
export function toExcelCompatibleFormula(rawFormula: string): string {
  let expr = rawFormula.startsWith('=') ? rawFormula.slice(1).trim() : rawFormula.trim();
  expr = expr.replace(/\bAVERAGE\s*\(/gi, 'AVERAGE(');
  expr = expr.replace(/\bAVG\s*\(/gi, 'AVERAGE(');
  expr = expr.replace(
    /\b(?:MARGIN|MARGEN)\s*\(\s*([^,()]+)\s*,\s*([^()]+)\s*\)/gi,
    (_m, rev: string, cost: string) => `IF((${rev})=0,0,((${rev})-(${cost}))/(${rev})*100)`
  );
  expr = expr.replace(
    /\b(?:TAX|IVA)\s*\(\s*([^,()]+)\s*(?:,\s*([^()]+)\s*)?\)/gi,
    (_m, base: string, rate?: string) => {
      const r = rate && rate.trim() ? rate.trim() : '21';
      return `((${base})*IF((${r})>1,(${r})/100,(${r})))`;
    }
  );
  return expr;
}

// ============================================================================
// Pure-TS CRC32 + Uncompressed ZIP Builder (Zero Dependencies, 100% Offline)
// ============================================================================
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipArchive(files: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, dataBytes);

    // Central directory header (46 bytes + filename)
    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdHeader.set(nameBytes, 46);

    centralChunks.push(cdHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralChunks.reduce((acc, c) => acc + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let cursor = 0;
  for (const ch of localChunks) {
    out.set(ch, cursor);
    cursor += ch.length;
  }
  for (const ch of centralChunks) {
    out.set(ch, cursor);
    cursor += ch.length;
  }
  out.set(eocd, cursor);
  return out;
}

function getStyleIndex(style?: SpreadsheetCellStyle): number {
  if (!style) return 0;
  const isHeader = Boolean(style.bg && style.bold);
  if (isHeader) return 1;
  const fmt: SpreadsheetNumberFormat | undefined = style.numberFormat;
  if (fmt === 'currency_usd') return style.bold ? 7 : 2;
  if (fmt === 'currency_eur') return style.bold ? 8 : 3;
  if (fmt === 'currency_cny') return 4;
  if (fmt === 'currency_hkd') return 5;
  if (fmt === 'percent') return style.bold ? 9 : 6;
  if (fmt === 'thousands') return 10;
  if (style.bold) return 11;
  return 0;
}

function buildWorksheetXml(sheet: SpreadsheetSheet): string {
  let maxR = Math.max(10, sheet.rows - 1);
  let maxC = Math.max(4, sheet.cols - 1);
  for (const k of Object.keys(sheet.cells)) {
    const coords = cellRefToCoords(k);
    if (coords) {
      maxR = Math.max(maxR, coords.r);
      maxC = Math.max(maxC, coords.c);
    }
  }

  const rowMap = new Map<number, Array<{ ref: string; col: number; raw: string; style?: SpreadsheetCellStyle }>>();
  for (const [k, raw] of Object.entries(sheet.cells)) {
    const coords = cellRefToCoords(k);
    if (!coords) continue;
    if ((raw === undefined || raw === '') && !sheet.styles[k]) continue;
    const list = rowMap.get(coords.r) || [];
    list.push({ ref: k.toUpperCase(), col: coords.c, raw, style: sheet.styles[k] });
    rowMap.set(coords.r, list);
  }
  // Ensure styled-only cells also get exported cleanly
  for (const [k, st] of Object.entries(sheet.styles)) {
    if (sheet.cells[k] !== undefined) continue;
    const coords = cellRefToCoords(k);
    if (!coords) continue;
    const list = rowMap.get(coords.r) || [];
    list.push({ ref: k.toUpperCase(), col: coords.c, raw: '', style: st });
    rowMap.set(coords.r, list);
  }

  const sortedRows = Array.from(rowMap.keys()).sort((a, b) => a - b);
  const rowsXml = sortedRows
    .map((rIdx) => {
      const cellsList = (rowMap.get(rIdx) || []).sort((a, b) => a.col - b.col);
      const cellsXml = cellsList
        .map(({ ref, raw, style }) => {
          const sIdx = getStyleIndex(style);
          const sAttr = sIdx > 0 ? ` s="${sIdx}"` : '';
          if (raw.startsWith('=')) {
            const excelFormula = toExcelCompatibleFormula(raw);
            const evaluated = evaluateSheetCell(raw, sheet.cells);
            const num = Number(evaluated);
            if (evaluated !== '' && !evaluated.startsWith('#') && Number.isFinite(num)) {
              return `<c r="${ref}"${sAttr}><f>${xmlEscape(excelFormula)}</f><v>${num}</v></c>`;
            }
            return `<c r="${ref}"${sAttr} t="str"><f>${xmlEscape(excelFormula)}</f><v>${xmlEscape(evaluated)}</v></c>`;
          }
          const num = Number(raw);
          if (raw.trim() !== '' && Number.isFinite(num) && !/^0\d+/.test(raw.trim())) {
            return `<c r="${ref}"${sAttr}><v>${num}</v></c>`;
          }
          return `<c r="${ref}"${sAttr} t="inlineStr"><is><t>${xmlEscape(raw)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    })
    .join('');

  const sheetViewsXml = sheet.freezeTopRow
    ? `<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`;

  const merges = sheet.mergedRanges || [];
  const mergeXml =
    merges.length > 0
      ? `<mergeCells count="${merges.length}">${merges
          .map(
            (m) =>
              `<mergeCell ref="${coordsToCellRef(m.startRow, m.startCol)}:${coordsToCellRef(
                m.endRow,
                m.endCol
              )}"/>`
          )
          .join('')}</mergeCells>`
      : '';

  const dimRef = `A1:${coordsToCellRef(maxR, maxC)}`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="${dimRef}"/>
  ${sheetViewsXml}
  <sheetFormatPr defaultRowHeight="18"/>
  <sheetData>${rowsXml}</sheetData>
  ${mergeXml}
</worksheet>`;
}

function buildLinkedSummarySheet(doc: SpreadsheetDoc, lang: LangCode): SpreadsheetSheet {
  const cells: Record<string, string> = {};
  const styles: Record<string, SpreadsheetCellStyle> = {};
  let row = 1;

  const setRow = (vals: string[], isHeader = false) => {
    vals.forEach((v, cIdx) => {
      const k = `${colIndexToName(cIdx)}${row}`;
      cells[k] = v;
      if (isHeader) {
        styles[k] = { bold: true, bg: '#0284c7', color: '#ffffff', border: 'all' };
      } else {
        styles[k] = { border: 'thin' };
      }
    });
    row += 1;
  };

  setRow(
    lang === 'zh'
      ? ['类型', '所属工作表', '标题 / 对象', '项目 / 节点', '数值 / 坐标', '附加值 / 颜色']
      : lang === 'en'
      ? ['Object Type', 'Sheet', 'Title', 'Item / Node', 'Value / Coords', 'Secondary / Color']
      : ['Tipo Objeto', 'Pestaña', 'Título', 'Elemento / Nodo', 'Valor / Posición', 'Secundario / Color'],
    true
  );

  for (const sheet of doc.sheets) {
    for (const ch of sheet.attachedCharts || []) {
      const tpl =
        SPREADSHEET_CHART_TEMPLATES.find((t) => t.id === ch.templateId) ||
        SPREADSHEET_CHART_TEMPLATES[0];
      const pts = buildChartSeriesFromSheet(
        tpl,
        lang,
        sheet.cells,
        (raw, allCells) => evaluateSheetCell(raw, allCells),
        Boolean(ch.useLiveCells)
      );
      for (const pt of pts) {
        setRow([
          lang === 'zh' ? '动态图表' : lang === 'en' ? 'Dynamic Chart' : 'Gráfico Dinámico',
          sheet.name,
          ch.title || tpl.name[lang],
          pt.label,
          String(pt.value),
          pt.secondaryValue !== undefined ? String(pt.secondaryValue) : pt.color,
        ]);
      }
    }

    for (const blk of sheet.floatingBlocks || []) {
      setRow([
        lang === 'zh' ? '会计模块' : lang === 'en' ? 'Quick Block' : 'Bloque Contable',
        sheet.name,
        blk.title,
        blk.kind.toUpperCase(),
        blk.startCell,
        `${Math.round(blk.width)}x${Math.round(blk.height)}`,
      ]);
    }

    for (const mm of sheet.attachedMindMaps || []) {
      for (const node of mm.nodes) {
        setRow([
          lang === 'zh' ? '4K 思维导图' : lang === 'en' ? '4K Mind Map' : 'Mapa Mental 4K',
          sheet.name,
          mm.title,
          node.text,
          `(${Math.round(node.x)}, ${Math.round(node.y)})`,
          node.color,
        ]);
      }
    }
  }

  if (row === 2) {
    setRow([
      lang === 'zh' ? '提示' : lang === 'en' ? 'Summary' : 'Resumen',
      doc.sheets[0]?.name || 'Hoja 1',
      doc.title,
      lang === 'zh'
        ? '此工作簿暂无额外嵌入图表或思维导图'
        : lang === 'en'
        ? 'No linked charts or 4K mind maps attached yet'
        : 'Sin gráficos o mapas mentales adjuntos todavía',
      '101',
      'OK',
    ]);
  }

  return {
    id: 'linked_summary',
    name:
      lang === 'zh'
        ? '图表与脑图汇总'
        : lang === 'en'
        ? 'Charts & Maps Summary'
        : 'Resumen Gráficos y Mapas',
    rows: Math.max(20, row + 2),
    cols: 6,
    cells,
    styles,
    freezeTopRow: true,
  };
}

function buildStylesXml(): string {
  // Style IDs:
  // 0: Normal
  // 1: Bold blue header (#0284c7 white)
  // 2: USD $#,##0.00
  // 3: EUR €#,##0.00
  // 4: CNY ¥#,##0.00
  // 5: HKD "HK$"#,##0.00
  // 6: Percent 0.00% (stored as number e.g. 68 -> display formatted cleanly "0.00"% or 0.0"%"!)
  // 7: Bold USD
  // 8: Bold EUR
  // 9: Bold Percent
  // 10: Thousands #,##0.00
  // 11: Bold Normal
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="6">
    <numFmt numFmtId="164" formatCode="$#,##0.00"/>
    <numFmt numFmtId="165" formatCode="€#,##0.00"/>
    <numFmt numFmtId="166" formatCode="¥#,##0.00"/>
    <numFmt numFmtId="167" formatCode="&quot;HK$&quot;#,##0.00"/>
    <numFmt numFmtId="168" formatCode="0.00&quot;%&quot;"/>
    <numFmt numFmtId="169" formatCode="#,##0.00"/>
  </numFmts>
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0284C7"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="12">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="167" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="168" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="164" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyNumberFormat="1"/>
    <xf numFmtId="165" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyNumberFormat="1"/>
    <xf numFmtId="168" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyNumberFormat="1"/>
    <xf numFmtId="169" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1"/>
  </cellXfs>
</styleSheet>`;
}

/**
 * Generates a real multi-sheet OpenXML (.xlsx) binary containing all workbook tabs,
 * real Excel formulas, number formats, frozen panes, merged cells, and a linked
 * summary tab for every dynamic chart and embedded 4K mind map.
 */
export function buildRealXlsxBytes(doc: SpreadsheetDoc, lang: LangCode): Uint8Array {
  const summarySheet = buildLinkedSummarySheet(doc, lang);
  const allSheets = [...doc.sheets, summarySheet];

  const usedNames = new Set<string>();
  const uniqueSheetNames = allSheets.map((s, idx) => {
    let candidate = sanitizeSheetTabName(s.name, idx);
    while (usedNames.has(candidate)) {
      candidate = sanitizeSheetTabName(`${candidate.slice(0, 27)}_${idx + 1}`, idx);
    }
    usedNames.add(candidate);
    return candidate;
  });

  const files: Array<{ name: string; content: string }> = [
    {
      name: '[Content_Types].xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${allSheets
    .map(
      (_s, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`,
    },
    {
      name: '_rels/.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${uniqueSheetNames
      .map(
        (name, idx) =>
          `<sheet name="${xmlEscape(name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`
      )
      .join('\n    ')}
  </sheets>
</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${allSheets
    .map(
      (_s, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`
    )
    .join('\n  ')}
  <Relationship Id="rId${allSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    {
      name: 'xl/styles.xml',
      content: buildStylesXml(),
    },
    ...allSheets.map((s, idx) => ({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      content: buildWorksheetXml(s),
    })),
  ];

  return buildZipArchive(files);
}

/**
 * Renders the FULL Spreadsheet view (populated grid + styles + all dynamic charts +
 * all auto-fit 4K Mind Maps with zero clipping) onto a crisp 3840px wide 4K PNG Canvas.
 */
export async function renderSpreadsheetFull4KPngBlob(
  doc: SpreadsheetDoc,
  sheet: SpreadsheetSheet,
  lang: LangCode
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  // Determine populated bounds (at least 14 rows, 6 cols so output stays rich & clean)
  let maxPopRow = 8;
  let maxPopCol = Math.min(sheet.cols - 1, 6);
  for (const [k, v] of Object.entries(sheet.cells)) {
    if (!v && !sheet.styles[k]) continue;
    const coords = cellRefToCoords(k);
    if (coords) {
      maxPopRow = Math.max(maxPopRow, coords.r + 1);
      maxPopCol = Math.max(maxPopCol, coords.c);
    }
  }
  const numRows = Math.min(sheet.rows, maxPopRow + 2);
  const numCols = Math.min(sheet.cols, maxPopCol + 1);

  const W = 3840;
  const PAD = 96;
  const HEADER_H = 170;
  const ROW_H = 56;
  const GRID_H = (numRows + 1) * ROW_H + 30;

  const charts = sheet.attachedCharts || [];
  const chartRows = Math.ceil(charts.length / 2);
  const CHARTS_SECTION_H = chartRows > 0 ? chartRows * 620 + 110 : 0;

  const maps = sheet.attachedMindMaps || [];
  const MAPS_SECTION_H = maps.length > 0 ? maps.length * 880 + 110 : 0;

  const totalH = Math.max(
    2160,
    HEADER_H + GRID_H + CHARTS_SECTION_H + MAPS_SECTION_H + PAD * 2
  );

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Clean crisp background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, totalH);

  // Header Banner
  const grad = ctx.createLinearGradient(0, 0, W, HEADER_H);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, HEADER_H);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`VICO DAILY · ${doc.title}`, PAD, 88);
  ctx.fillStyle = '#bae6fd';
  ctx.font = '500 30px "JetBrains Mono", monospace';
  ctx.fillText(
    `${sheet.name} · ${numRows} rows × ${numCols} cols · ${charts.length} charts · ${maps.length} 4K maps`,
    PAD,
    136
  );

  // Draw Spreadsheet Table
  const gridY = HEADER_H + 54;
  const rowNumW = 90;
  const colW = Math.floor((W - PAD * 2 - rowNumW) / numCols);

  // Column Header Row
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(PAD, gridY, W - PAD * 2, ROW_H);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(PAD, gridY, W - PAD * 2, ROW_H);

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('#', PAD + rowNumW / 2, gridY + 36);
  for (let c = 0; c < numCols; c++) {
    const cx = PAD + rowNumW + c * colW;
    ctx.strokeRect(cx, gridY, colW, ROW_H);
    ctx.fillText(colIndexToName(c), cx + colW / 2, gridY + 36);
  }

  for (let r = 0; r < numRows; r++) {
    const ry = gridY + (r + 1) * ROW_H;
    // Row header
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(PAD, ry, rowNumW, ROW_H);
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(PAD, ry, rowNumW, ROW_H);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(r + 1), PAD + rowNumW / 2, ry + 36);

    for (let c = 0; c < numCols; c++) {
      const key = `${colIndexToName(c)}${r + 1}`;
      const cx = PAD + rowNumW + c * colW;
      const st = sheet.styles[key] || {};
      const raw = sheet.cells[key] || '';
      const evalStr = evaluateSheetCell(raw, sheet.cells);
      const display = formatCellDisplayValue(evalStr, st.numberFormat, lang);

      ctx.fillStyle = st.bg || '#ffffff';
      ctx.fillRect(cx, ry, colW, ROW_H);
      ctx.strokeStyle = st.border === 'all' ? '#64748b' : '#cbd5e1';
      ctx.strokeRect(cx, ry, colW, ROW_H);

      if (display) {
        ctx.fillStyle = st.color || '#0f172a';
        ctx.font = `${st.bold ? 'bold ' : ''}${st.italic ? 'italic ' : ''}24px "Plus Jakarta Sans", system-ui, sans-serif`;
        const align = st.align || (raw.startsWith('=') ? 'right' : 'left');
        ctx.textAlign = align;
        const tx =
          align === 'right' ? cx + colW - 16 : align === 'center' ? cx + colW / 2 : cx + 16;
        ctx.fillText(display.slice(0, 32), tx, ry + 36, colW - 24);
      }
    }
  }

  let cursorY = gridY + GRID_H + 40;

  // Draw Embedded Dynamic Charts
  if (charts.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 38px "Outfit", system-ui, sans-serif';
    ctx.fillText(
      lang === 'zh' ? '动态图表' : lang === 'en' ? 'Dynamic Charts' : 'Gráficos Dinámicos',
      PAD,
      cursorY + 36
    );
    cursorY += 76;

    const cardW = (W - PAD * 2 - 48) / 2;
    const cardH = 560;
    charts.forEach((ch, idx) => {
      const colSlot = idx % 2;
      const rowSlot = Math.floor(idx / 2);
      const x0 = PAD + colSlot * (cardW + 48);
      const y0 = cursorY + rowSlot * (cardH + 40);

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x0, y0, cardW, cardH, 28);
      ctx.fill();
      ctx.stroke();

      const tpl =
        SPREADSHEET_CHART_TEMPLATES.find((t) => t.id === ch.templateId) ||
        SPREADSHEET_CHART_TEMPLATES[0];
      const pts = buildChartSeriesFromSheet(
        tpl,
        lang,
        sheet.cells,
        (raw, allCells) => evaluateSheetCell(raw, allCells),
        Boolean(ch.useLiveCells)
      );

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 32px "Outfit", system-ui, sans-serif';
      ctx.fillText(ch.title || tpl.name[lang], x0 + 36, y0 + 58);

      const maxVal = Math.max(1, ...pts.map((p) => Math.abs(p.value)));
      const plotX = x0 + 50;
      const plotY = y0 + 110;
      const plotW = cardW - 100;
      const plotH = cardH - 190;
      const barSlot = plotW / Math.max(1, pts.length);

      pts.forEach((pt, pIdx) => {
        const bh = Math.max(18, (Math.abs(pt.value) / maxVal) * (plotH - 36));
        const bx = plotX + pIdx * barSlot + barSlot * 0.18;
        const bw = barSlot * 0.64;
        const by = plotY + plotH - bh;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 10);
        ctx.fill();

        ctx.fillStyle = '#334155';
        ctx.textAlign = 'center';
        ctx.font = 'bold 22px "JetBrains Mono", monospace';
        ctx.fillText(String(Math.round(pt.value)), bx + bw / 2, by - 12);
        ctx.fillStyle = '#475569';
        ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(pt.label.slice(0, 12), bx + bw / 2, plotY + plotH + 34);
      });
    });

    cursorY += chartRows * (cardH + 40) + 40;
  }

  // Draw Embedded 4K Mind Maps (Auto-Fit Bounding Box — ZERO CLIPPING)
  if (maps.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 38px "Outfit", system-ui, sans-serif';
    ctx.fillText(
      lang === 'zh'
        ? '4K 思维导图（完整视图）'
        : lang === 'en'
        ? '4K Mind Maps (Fit to View)'
        : 'Mapas Mentales 4K (Vista Completa Encuadrada)',
      PAD,
      cursorY + 36
    );
    cursorY += 76;

    maps.forEach((mm) => {
      const boxW = W - PAD * 2;
      const boxH = 820;
      ctx.fillStyle = '#090d1a';
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(PAD, cursorY, boxW, boxH, 32);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 34px "Outfit", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(mm.title, PAD + 40, cursorY + 58);

      const bbox = computeMindMapBoundingBox(mm.nodes, 56);
      const innerX = PAD + 36;
      const innerY = cursorY + 86;
      const innerW = boxW - 72;
      const innerH = boxH - 122;
      const scale = Math.min(innerW / bbox.width, innerH / bbox.height);
      const offsetX = innerX + (innerW - bbox.width * scale) / 2 - bbox.minX * scale;
      const offsetY = innerY + (innerH - bbox.height * scale) / 2 - bbox.minY * scale;

      const nodeMap = new Map<string, MindMapNode>();
      mm.nodes.forEach((n) => nodeMap.set(n.id, n));

      // Draw edges
      mm.nodes.forEach((n) => {
        if (!n.parentId) return;
        const p = nodeMap.get(n.parentId);
        if (!p) return;
        const px = p.x * scale + offsetX;
        const py = p.y * scale + offsetY;
        const nx = n.x * scale + offsetX;
        const ny = n.y * scale + offsetY;
        const mx = (px + nx) / 2;

        ctx.strokeStyle = n.color || '#38bdf8';
        ctx.lineWidth = Math.max(3, 4 * scale);
        ctx.beginPath();
        ctx.moveTo(px, py);
        if (mm.branchStyle === 'straight') {
          ctx.lineTo(nx, ny);
        } else if (mm.branchStyle === 'orthogonal') {
          ctx.lineTo(mx, py);
          ctx.lineTo(mx, ny);
          ctx.lineTo(nx, ny);
        } else {
          ctx.bezierCurveTo(mx, py, mx, ny, nx, ny);
        }
        ctx.stroke();
      });

      // Draw nodes
      mm.nodes.forEach((n) => {
        const cx = n.x * scale + offsetX;
        const cy = n.y * scale + offsetY;
        const nw = (n.width || 140) * scale;
        const nh = (n.height || 48) * scale;

        ctx.save();
        ctx.translate(cx, cy);
        if (n.rotation) ctx.rotate((n.rotation * Math.PI) / 180);
        ctx.fillStyle = n.color || '#0284c7';
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-nw / 2, -nh / 2, nw, nh, n.shape === 'pill' ? nh / 2 : 16 * scale);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `bold ${Math.max(16, Math.round(18 * scale))}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(n.text.slice(0, 26), 0, 0, nw - 16);
        ctx.restore();
      });

      cursorY += boxH + 44;
    });
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
  });
}
