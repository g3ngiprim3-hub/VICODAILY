import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCOUNTING_QUICK_BLOCKS,
  applyRangeOperation,
  computeMindMapBoundingBox,
  deleteRangeCells,
  evaluateSheetCell,
  formatCellDisplayValue,
  normalizeSelectionRange,
  shiftFormulaReferences,
  sortSheetByColumn,
} from './spreadsheetEngine';
import { buildRealXlsxBytes, toExcelCompatibleFormula } from './xlsxExport';
import type { MindMapNode, SpreadsheetDoc, SpreadsheetSheet } from '../types';

test('evaluateSheetCell computes IF, ROUND, MIN, MAX, COUNT, MARGIN, TAX and nested calls', () => {
  const cells: Record<string, string> = {
    B2: '1000',
    C2: '750',
    D2: '=MARGIN(B2,C2)',
    E2: '=ROUND(TAX(B2,21),2)',
    F2: '=IF(D2>=20,"HEALTHY","LOW")',
    B3: '400',
    B4: '600',
    B5: '=MIN(B2:B4)',
    B6: '=MAX(B2:B4)',
    B7: '=COUNT(B2:B4)',
  };

  assert.equal(evaluateSheetCell(cells.D2, cells), '25');
  assert.equal(evaluateSheetCell(cells.E2, cells), '210');
  assert.equal(evaluateSheetCell(cells.F2, cells), 'HEALTHY');
  assert.equal(evaluateSheetCell(cells.B5, cells), '400');
  assert.equal(evaluateSheetCell(cells.B6, cells), '1000');
  assert.equal(evaluateSheetCell(cells.B7, cells), '3');
});

test('formatCellDisplayValue formats $, €, ¥, HK$, %, thousands, and date cleanly', () => {
  assert.equal(formatCellDisplayValue('1250', 'currency_usd', 'en'), '$1,250.00');
  assert.ok(formatCellDisplayValue('1250', 'currency_eur', 'es').startsWith('€'));
  assert.ok(formatCellDisplayValue('1250', 'currency_cny', 'zh').startsWith('¥'));
  assert.ok(formatCellDisplayValue('1250', 'currency_hkd', 'en').startsWith('HK$'));
  assert.equal(formatCellDisplayValue('68.5', 'percent', 'en'), '68.5%');
  assert.equal(formatCellDisplayValue('2026-12-09', 'date', 'es'), '2026-12-09');
});

test('applyRangeOperation copies and moves ranges while shifting formula coordinates accurately', () => {
  assert.equal(shiftFormulaReferences('=SUM(B2:C2)+D1', 2, 3), '=SUM(D5:E5)+F4');

  const sheet: SpreadsheetSheet = {
    id: 's1',
    name: 'Test',
    rows: 101,
    cols: 10,
    cells: {
      A2: '10',
      B2: '20',
      C2: '=SUM(A2:B2)',
    },
    styles: {
      C2: { bold: true },
    },
  };
  const range = normalizeSelectionRange('A2', 'C2');
  const moved = applyRangeOperation(sheet, range, 'A5', 'move');
  assert.equal(moved.cells.A2, undefined);
  assert.equal(moved.cells.A5, '10');
  assert.equal(moved.cells.B5, '20');
  assert.equal(moved.cells.C5, '=SUM(A5:B5)');
  assert.equal(moved.styles.C5?.bold, true);
});

test('sortSheetByColumn sorts data rows A-Z and Z-A preserving header row 1', () => {
  const sheet: SpreadsheetSheet = {
    id: 's1',
    name: 'Sort',
    rows: 20,
    cols: 4,
    cells: {
      A1: 'Product',
      B1: 'Sales',
      A2: 'Zeta',
      B2: '100',
      A3: 'Alpha',
      B3: '300',
    },
    styles: {},
  };

  const asc = sortSheetByColumn(sheet, 1, 'asc', 1);
  assert.equal(asc.A1, 'Product');
  assert.equal(asc.A2, 'Zeta');
  assert.equal(asc.B2, '100');

  const desc = sortSheetByColumn(sheet, 1, 'desc', 1);
  assert.equal(desc.A2, 'Alpha');
  assert.equal(desc.B2, '300');
});

test('ACCOUNTING_QUICK_BLOCKS provides all 6 templates across ES/EN/ZH with valid formulas', () => {
  assert.equal(ACCOUNTING_QUICK_BLOCKS.length, 6);
  for (const blk of ACCOUNTING_QUICK_BLOCKS) {
    for (const lang of ['es', 'en', 'zh'] as const) {
      assert.ok(blk.label[lang].length > 0);
      const built = blk.buildRows(lang, 0, 0);
      assert.ok(Object.keys(built.cells).length >= 12);
      for (const [ref, val] of Object.entries(built.cells)) {
        if (val.startsWith('=')) {
          const out = evaluateSheetCell(val, built.cells);
          assert.notEqual(out, '#ERR', `Formula failed in ${blk.kind}.${ref} (${lang}): ${val}`);
        }
      }
    }
  }
});

test('computeMindMapBoundingBox covers every node edge with padding for zero-clipping Fit-to-View', () => {
  const nodes: MindMapNode[] = [
    { id: '1', parentId: null, text: 'Root', x: 100, y: 100, width: 160, height: 50, rotation: 0, color: '#0284c7', shape: 'pill' },
    { id: '2', parentId: '1', text: 'Far Right', x: 920, y: -120, width: 140, height: 44, rotation: 0, color: '#4f46e5', shape: 'card' },
  ];
  const bbox = computeMindMapBoundingBox(nodes, 40);
  assert.ok(bbox.minX <= 100 - 80 - 40);
  assert.ok(bbox.maxX >= 920 + 70 + 40);
  assert.ok(bbox.minY <= -120 - 22 - 40);
  assert.ok(bbox.maxY >= 100 + 25 + 40);
});

test('buildRealXlsxBytes generates a valid multi-sheet OpenXML .xlsx ZIP with Charts & Maps summary', () => {
  const doc: SpreadsheetDoc = {
    id: 'doc1',
    title: 'Q4 Audit',
    activeSheetId: 'sh1',
    createdAt: 1,
    updatedAt: 2,
    sheets: [
      {
        id: 'sh1',
        name: 'Contabilidad',
        rows: 101,
        cols: 6,
        freezeTopRow: true,
        cells: {
          A1: 'Concepto',
          B1: 'Importe',
          A2: 'Ingresos',
          B2: '5000',
          C2: '=IVA(B2,21)',
        },
        styles: {
          A1: { bold: true, bg: '#0284c7', color: '#ffffff' },
          B2: { numberFormat: 'currency_eur' },
        },
        attachedCharts: [
          {
            id: 'c1',
            templateId: 'acc_pnl_bars',
            title: 'P&L Summary',
            useLiveCells: false,
            createdAt: 1,
          },
        ],
        attachedMindMaps: [
          {
            id: 'm1',
            mindMapId: 'mm1',
            title: 'Estrategia 4K',
            branchStyle: 'bezier',
            nodes: [
              { id: 'n1', parentId: null, text: 'Centro', x: 200, y: 200, width: 140, height: 48, rotation: 0, color: '#0284c7', shape: 'pill' },
            ],
            attachedAt: 1,
          },
        ],
      },
    ],
  };

  assert.ok(toExcelCompatibleFormula('=MARGIN(B2,C2)').includes('IF('));
  const bytes = buildRealXlsxBytes(doc, 'es');
  // PK-ZIP magic signature: 0x50 0x4B 0x03 0x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const decoded = new TextDecoder().decode(bytes);
  assert.ok(decoded.includes('xl/workbook.xml'));
  assert.ok(decoded.includes('xl/styles.xml'));
  assert.ok(decoded.includes('Resumen Gráficos y Mapas'));
  assert.ok(decoded.includes('P&amp;L Summary'));
  assert.ok(decoded.includes('Estrategia 4K'));
});

test('deleteRangeCells removes targeted cells/styles and evaluateSheetCell evaluates =AI() with overrides cleanly', () => {
  const sheet: SpreadsheetSheet = {
    id: 's1',
    name: 'Test',
    rows: 101,
    cols: 8,
    cells: { A1: 'Keep', B2: 'EraseMe', C2: 'EraseAlso' },
    styles: { A1: { bold: true }, B2: { bold: true } },
  };
  const cleared = deleteRangeCells(sheet, normalizeSelectionRange('B2', 'C2'));
  assert.equal(cleared.cells.A1, 'Keep');
  assert.equal(cleared.cells.B2, undefined);
  assert.equal(cleared.cells.C2, undefined);
  assert.equal(cleared.styles.B2, undefined);

  const aiFormula = '=AI("Resumen", A1:A2)';
  assert.ok(evaluateSheetCell(aiFormula, { A1: '100' }).includes('AI:'));
  assert.equal(
    evaluateSheetCell(aiFormula, { A1: '100' }, undefined, { [aiFormula]: 'Margen sólido +25%' }),
    'Margen sólido +25%'
  );
});

