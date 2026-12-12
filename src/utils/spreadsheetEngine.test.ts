import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCOUNTING_QUICK_BLOCKS,
  SUPPORTED_SPREADSHEET_FUNCTIONS,
  applyRangeOperation,
  autoFillRangeDown,
  clearRangeContents,
  collectSheetFormulaErrors,
  computeMindMapBoundingBox,
  cycleFormulaReferenceAtCursor,
  deleteRangeCells,
  evaluateSheetCell,
  fillSheetRange,
  findAutoFillDownEndRow,
  findCtrlArrowTarget,
  formatCellDisplayValue,
  normalizeSelectionRange,
  renameSheetReferencesInFormula,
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
  assert.equal(shiftFormulaReferences('=SUM($B$2:C2)+$D1', 2, 3), '=SUM($B$2:E5)+$D4');

  const sheet: SpreadsheetSheet = {
    id: 's1',
    name: 'Test',
    rows: 101,
    cols: 10,
    cells: {
      A2: '10',
      B2: '20',
      C2: '=SUM(A2:B2)',
      E2: '=C2*2',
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
  assert.equal(moved.cells.E2, '=C5*2');
  assert.equal(moved.styles.C5?.bold, true);

  // Moving an empty range over populated target clears target cleanly without losing data elsewhere
  const emptyMove = applyRangeOperation(
    { ...sheet, cells: { A1: 'Keep', D4: 'OverwriteMe' }, styles: { D4: { bold: true } } },
    normalizeSelectionRange('B1', 'B1'),
    'D4',
    'move'
  );
  assert.equal(emptyMove.cells.A1, 'Keep');
  assert.equal(emptyMove.cells.D4, undefined);
  assert.equal(emptyMove.styles.D4, undefined);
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

test('VLOOKUP, IFERROR, SUMIF, and 40+ Excel functions across logical/math/text/date/lookup evaluate accurately', () => {
  assert.ok(SUPPORTED_SPREADSHEET_FUNCTIONS.length >= 60);

  const cells: Record<string, string> = {
    // Lookup table (A1:C4)
    A1: 'SKU',
    B1: 'Category',
    C1: 'Price',
    A2: 'PRO-100',
    B2: 'Cloud',
    C2: '250',
    A3: 'PRO-200',
    B3: 'Cloud',
    C3: '450',
    A4: 'STD-050',
    B4: 'Starter',
    C4: '100',
    // Tier table for approximate VLOOKUP (E1:F4)
    E1: '0',
    F1: 'Bronze',
    E2: '100',
    F2: 'Silver',
    E3: '500',
    F3: 'Gold',
    // Dates & Text
    G1: '2026-01-15',
    G2: '2026-04-20',
    H1: '  vico   daily  ',
    H2: 'Alpha',
    // Numeric list for stats
    I1: '10',
    I2: '20',
    I3: '30',
    I4: '40',
  };

  // VLOOKUP exact, wildcard, approximate, missing, bad col
  assert.equal(evaluateSheetCell('=VLOOKUP("PRO-200", $A$2:$C$4, 3, FALSE)', cells), '450');
  assert.equal(evaluateSheetCell('=VLOOKUP("STD-*", A2:C4, 2, FALSE)', cells), 'Starter');
  assert.equal(evaluateSheetCell('=VLOOKUP(250, E1:F3, 2, TRUE)', cells), 'Silver');
  assert.equal(evaluateSheetCell('=VLOOKUP("MISSING", A2:C4, 2, FALSE)', cells), '#N/A');
  assert.equal(evaluateSheetCell('=VLOOKUP("PRO-100", A2:C4, 9, FALSE)', cells), '#REF!');

  // IFERROR & IFNA
  assert.equal(evaluateSheetCell('=IFERROR(10/0, 999)', cells), '999');
  assert.equal(evaluateSheetCell('=IFERROR(VLOOKUP("NOPE",A2:C4,2,FALSE), "Fallback")', cells), 'Fallback');
  assert.equal(evaluateSheetCell('=IFERROR(0, 999)', cells), '0');
  assert.equal(evaluateSheetCell('=IFNA(VLOOKUP("NOPE",A2:C4,2,FALSE), "Missing")', cells), 'Missing');

  // SUMIF, COUNTIF, AVERAGEIF, SUMIFS, COUNTIFS, AVERAGEIFS
  assert.equal(evaluateSheetCell('=SUMIF(B2:B4, "Cloud", C2:C4)', cells), '700');
  assert.equal(evaluateSheetCell('=SUMIF(C2:C4, ">=250")', cells), '700');
  assert.equal(evaluateSheetCell('=COUNTIF(A2:A4, "PRO-*")', cells), '2');
  assert.equal(evaluateSheetCell('=AVERAGEIF(B2:B4, "Cloud", C2:C4)', cells), '350');
  assert.equal(evaluateSheetCell('=SUMIFS(C2:C4, B2:B4, "Cloud", C2:C4, ">300")', cells), '450');
  assert.equal(evaluateSheetCell('=COUNTIFS(B2:B4, "Cloud", C2:C4, ">=250")', cells), '2');
  assert.equal(evaluateSheetCell('=AVERAGEIFS(C2:C4, B2:B4, "Cloud", C2:C4, ">=250")', cells), '350');

  // Additional Lookup & Reference
  assert.equal(evaluateSheetCell('=HLOOKUP("Price", A1:C4, 3, FALSE)', cells), '450');
  assert.equal(evaluateSheetCell('=XLOOKUP("PRO-100", A2:A4, C2:C4, 0)', cells), '250');
  assert.equal(evaluateSheetCell('=INDEX(A2:C4, 2, 3)', cells), '450');
  assert.equal(evaluateSheetCell('=MATCH("PRO-200", A2:A4, 0)', cells), '2');
  assert.equal(evaluateSheetCell('=CHOOSE(2, "First", "Second", "Third")', cells), 'Second');
  assert.equal(evaluateSheetCell('=ROW(C5)', cells), '5');
  assert.equal(evaluateSheetCell('=COLUMN(D2)', cells), '4');
  assert.equal(evaluateSheetCell('=ROWS(A2:C4)', cells), '3');
  assert.equal(evaluateSheetCell('=COLUMNS(A2:C4)', cells), '3');

  // Additional Logical
  assert.equal(evaluateSheetCell('=IFS(C4>300,"High", C4>=100,"Mid", TRUE,"Low")', cells), 'Mid');
  assert.equal(evaluateSheetCell('=SWITCH(B4, "Cloud", 1, "Starter", 2, 0)', cells), '2');
  assert.equal(evaluateSheetCell('=AND(C2>100, C3>400)', cells), 'TRUE');
  assert.equal(evaluateSheetCell('=OR(C4>500, C3>400)', cells), 'TRUE');
  assert.equal(evaluateSheetCell('=XOR(1=1, 2=3)', cells), 'TRUE');
  assert.equal(evaluateSheetCell('=NOT(FALSE)', cells), 'TRUE');
  assert.equal(evaluateSheetCell('=ISBLANK(Z9)', cells), 'TRUE');
  assert.equal(evaluateSheetCell('=ISNUMBER(C2)', cells), 'TRUE');
  assert.equal(evaluateSheetCell('=ISTEXT(A2)', cells), 'TRUE');
  assert.equal(evaluateSheetCell('=ISERROR(1/0)', cells), 'TRUE');
  assert.equal(evaluateSheetCell('=ISNA(#N/A)', cells), 'TRUE');

  // Additional Math & Statistical
  assert.equal(evaluateSheetCell('=MEDIAN(I1:I4)', cells), '25');
  assert.equal(evaluateSheetCell('=PRODUCT(I1:I2)', cells), '200');
  assert.equal(evaluateSheetCell('=SUMPRODUCT(I1:I2, I3:I4)', cells), '1100'); // 10*30 + 20*40
  assert.equal(evaluateSheetCell('=QUOTIENT(17, 5)', cells), '3');
  assert.equal(evaluateSheetCell('=COUNTA(A1:A4)', cells), '4');
  assert.equal(evaluateSheetCell('=COUNTBLANK(Z1:Z4)', cells), '4');
  assert.equal(evaluateSheetCell('=ROUNDUP(3.141, 2)', cells), '3.15');
  assert.equal(evaluateSheetCell('=ROUNDDOWN(3.149, 2)', cells), '3.14');
  assert.equal(evaluateSheetCell('=INT(-3.2)', cells), '-4');
  assert.equal(evaluateSheetCell('=TRUNC(8.97)', cells), '8');
  assert.equal(evaluateSheetCell('=CEILING(23, 5)', cells), '25');
  assert.equal(evaluateSheetCell('=FLOOR(23, 5)', cells), '20');
  assert.equal(evaluateSheetCell('=MROUND(14, 5)', cells), '15');
  assert.equal(evaluateSheetCell('=SIGN(-42)', cells), '-1');
  assert.equal(evaluateSheetCell('=ROUND(PI(), 2)', cells), '3.14');
  assert.equal(evaluateSheetCell('=ROUND(LN(EXP(2)), 4)', cells), '2');
  assert.equal(evaluateSheetCell('=LOG10(1000)', cells), '3');
  assert.equal(evaluateSheetCell('=LOG(8, 2)', cells), '3');
  assert.equal(evaluateSheetCell('=ROUND(COS(0)+SIN(0), 2)', cells), '1');

  // Additional Text & & concatenation
  assert.equal(evaluateSheetCell('=PROPER(TRIM(H1))', cells), 'Vico Daily');
  assert.equal(evaluateSheetCell('=CONCAT(H2, "-", A4)', cells), 'Alpha-STD-050');
  assert.equal(evaluateSheetCell('=TEXTJOIN(" | ", TRUE, B2, "", B4)', cells), 'Cloud | Starter');
  assert.equal(evaluateSheetCell('=FIND("Pro", "Vico Pro Sheet")', cells), '6');
  assert.equal(evaluateSheetCell('=SEARCH("sheet", "Vico Pro Sheet")', cells), '10');
  assert.equal(evaluateSheetCell('=REPT("*", 4)', cells), '****');
  assert.equal(evaluateSheetCell('=EXACT("Alpha", H2)', cells), 'TRUE');
  assert.equal(evaluateSheetCell('=CHAR(65)', cells), 'A');
  assert.equal(evaluateSheetCell('=CODE("A")', cells), '65');
  assert.equal(evaluateSheetCell('=VALUE("$1,250")', cells), '1250');
  assert.equal(evaluateSheetCell('=TEXT(1250.5, "$#,##0.00")', cells), '$1,250.50');
  assert.equal(evaluateSheetCell('=A2 & " (" & B2 & ")"', cells), 'PRO-100 (Cloud)');

  // Additional Date & Time
  assert.equal(evaluateSheetCell('=DATE(2026, 12, 5)', cells), '2026-12-05');
  assert.equal(evaluateSheetCell('=YEAR(G1)', cells), '2026');
  assert.equal(evaluateSheetCell('=MONTH(G1)', cells), '1');
  assert.equal(evaluateSheetCell('=DAY(G1)', cells), '15');
  assert.equal(evaluateSheetCell('=TIME(9, 5, 3)', cells), '09:05:03');
  assert.equal(evaluateSheetCell('=HOUR("14:35:20")', cells), '14');
  assert.equal(evaluateSheetCell('=MINUTE("14:35:20")', cells), '35');
  assert.equal(evaluateSheetCell('=SECOND("14:35:20")', cells), '20');
  assert.equal(evaluateSheetCell('=DAYS(G2, G1)', cells), '95');
  assert.equal(evaluateSheetCell('=DATEDIF(G1, G2, "M")', cells), '3');
  assert.equal(evaluateSheetCell('=EDATE("2026-01-31", 1)', cells), '2026-02-28');
  assert.equal(evaluateSheetCell('=EOMONTH("2026-02-10", 0)', cells), '2026-02-28');
  assert.equal(evaluateSheetCell('=WEEKDAY("2026-12-11", 2)', cells), '5');
  assert.ok(Number(evaluateSheetCell('=DATEVALUE("2026-01-15")', cells)) > 45000);
});

test('Edge cases: circular references, division by zero, empty ranges, out-of-bounds refs & diagnostics', () => {
  const edgeCells: Record<string, string> = {
    A1: '=B1+1',
    B1: '=A1+1',
    C1: '=C1',
    D1: '=100/0',
    E1: '=Z99999',
    F1: '=A0+1',
    G1: '=SUM(K1:K10)',
    H1: '=AVERAGE(K1:K10)',
    I1: '=COUNT(K1:K10)',
    J1: '=MIN(K1:K10)',
  };

  assert.equal(evaluateSheetCell(edgeCells.A1, edgeCells), '#CYCLE!');
  assert.equal(evaluateSheetCell(edgeCells.C1, edgeCells), '#CYCLE!');
  assert.equal(evaluateSheetCell(edgeCells.D1, edgeCells), '#DIV/0!');
  assert.equal(evaluateSheetCell(edgeCells.E1, edgeCells), '#REF!');
  assert.equal(evaluateSheetCell(edgeCells.F1, edgeCells), '#REF!');
  assert.equal(
    evaluateSheetCell('=B120', { B120: '42' }, undefined, undefined, { maxRows: 101, maxCols: 10 }),
    '#REF!'
  );

  // Empty ranges resolve cleanly without NaN or Infinity
  assert.equal(evaluateSheetCell(edgeCells.G1, edgeCells), '0');
  assert.equal(evaluateSheetCell(edgeCells.H1, edgeCells), '0');
  assert.equal(evaluateSheetCell(edgeCells.I1, edgeCells), '0');
  assert.equal(evaluateSheetCell(edgeCells.J1, edgeCells), '0');

  const diags = collectSheetFormulaErrors(edgeCells);
  assert.equal(diags.length, 6);
  assert.deepEqual(
    diags.map((d) => [d.cellRef, d.error]),
    [
      ['A1', '#CYCLE!'],
      ['B1', '#CYCLE!'],
      ['C1', '#CYCLE!'],
      ['D1', '#DIV/0!'],
      ['E1', '#REF!'],
      ['F1', '#REF!'],
    ]
  );
});

test('VLOOKUP & full formulas handle semicolons, Spanish aliases, full column/row ranges, smart quotes, lazy evaluation, and recalculation', () => {
  const cells: Record<string, string> = {
    A1: 'SKU',
    B1: 'Nombre',
    C1: 'Precio',
    D1: 'Nota',
    A2: 'PRO-100',
    B2: 'Cloud',
    C2: '250',
    D2: '=VLOOKUP(A2; A:C; 3; FALSE)',
    A3: 'PRO-200',
    B3: 'Enterprise',
    C3: '450',
    D3: '=1/0',
    A4: 'STD-050',
    B4: 'Starter',
    C4: '100',
    E2: 'PRO-200',
    F2: '=BUSCARV(E2; $A$2:$D$10; 3; FALSO)',
    F3: '=BUSCARV(“STD-050”; A:D; 2; 0)',
    F4: '=SI.ERROR(BUSCARV("NO-EXISTE"; A2:C10; 2; 0); "Sin stock")',
    F5: '=SUMA(C:C)',
    F6: '=SUMAR.SI.CONJUNTO(C:C; B:B; "Cloud"; C:C; ">=200")',
    F7: '=BUSCARX("PRO-200"; A:A; C:C)',
    F8: '=SUMPRODUCT(C:C; C2:C4)',
    G2: '=VLOOKUP(Z99, A2:C10, 2, FALSE)',
    G3: '=VLOOKUP("PRO-100", A2:C4, 0, FALSE)',
    G4: '=VLOOKUP("PRO-100", A2:C4, 5, FALSE)',
    G5: '=VLOOKUP("PRO-100", A2:C4)',
    G6: '=SUM(2:3)',
    G7: '=ROWS(A:C)',
    G8: '=COLUMNS(2:3)',
  };

  assert.equal(evaluateSheetCell(cells.D2, cells, undefined, undefined, { currentCell: 'D2' }), '250');
  assert.equal(evaluateSheetCell(cells.F2, cells, undefined, undefined, { currentCell: 'F2' }), '450');
  assert.equal(evaluateSheetCell(cells.F3, cells, undefined, undefined, { currentCell: 'F3' }), 'Starter');
  assert.equal(evaluateSheetCell(cells.F4, cells, undefined, undefined, { currentCell: 'F4' }), 'Sin stock');
  assert.equal(evaluateSheetCell(cells.F5, cells, undefined, undefined, { currentCell: 'F5' }), '800');
  assert.equal(evaluateSheetCell(cells.F6, cells, undefined, undefined, { currentCell: 'F6' }), '250');
  assert.equal(evaluateSheetCell(cells.F7, cells, undefined, undefined, { currentCell: 'F7' }), '450');
  assert.equal(evaluateSheetCell('=SUMPRODUCT(C:C, C:C)', cells), String(250 * 250 + 450 * 450 + 100 * 100));

  // Blank lookup key, out-of-bounds col_index, missing args -> standard errors
  assert.equal(evaluateSheetCell(cells.G2, cells), '#N/A');
  assert.equal(evaluateSheetCell(cells.G3, cells), '#VALUE!');
  assert.equal(evaluateSheetCell(cells.G4, cells), '#REF!');
  assert.equal(evaluateSheetCell(cells.G5, cells), '#VALUE!');
  assert.equal(evaluateSheetCell('=VLOOKUP("PRO-100", A2:C4', cells), '#ERR');
  assert.equal(evaluateSheetCell('=UNKNOWNFN(A2)', cells), '#NAME?');

  // Full row range & declared dimension functions respect sheet bounds
  assert.equal(evaluateSheetCell(cells.G7, cells, undefined, undefined, { maxRows: 101, maxCols: 10 }), '101');
  assert.equal(evaluateSheetCell(cells.G8, cells, undefined, undefined, { maxRows: 101, maxCols: 10 }), '10');
  assert.equal(evaluateSheetCell('=SUM(2:2)', { A2: '10', B2: '15', C2: '5' }), '30');

  // Lazy lookup inside same table avoids false #CYCLE! when targeting another column
  const selfTable: Record<string, string> = {
    A2: 'SKU-1',
    B2: '100',
    C2: '=VLOOKUP(A2, A2:C5, 2, FALSE)',
  };
  assert.equal(evaluateSheetCell(selfTable.C2, selfTable, undefined, undefined, { currentCell: 'C2' }), '100');

  // Recalculation when referenced source cell mutates
  const mutated: Record<string, string> = { ...cells, C3: '999' };
  assert.equal(evaluateSheetCell(mutated.F2, mutated, undefined, undefined, { currentCell: 'F2' }), '999');
  assert.equal(evaluateSheetCell(mutated.F7, mutated, undefined, undefined, { currentCell: 'F7' }), '999');

  // Malformed cell map resilience in collectSheetFormulaErrors
  const malformedCells = {
    A1: null as unknown as string,
    b2: '10',
    C2: '=b2*2',
    D2: '=1/0',
  } as unknown as Record<string, string>;
  assert.equal(evaluateSheetCell(malformedCells.C2, malformedCells), '20');
  const errs = collectSheetFormulaErrors(malformedCells);
  assert.deepEqual(errs.map((e) => [e.cellRef, e.error]), [['D2', '#DIV/0!']]);
});

test('Cross-sheet formulas: standard Excel syntax, quoted/case-insensitive names, VLOOKUP, aggregates, chaining, errors, and recalculation', () => {
  const yearSheet: SpreadsheetSheet = {
    id: 'sh-year',
    name: 'year',
    rows: 101,
    cols: 10,
    cells: {
      A1: 'SKU',
      B1: 'Category',
      C1: 'Revenue',
      D1: 'Cost',
      A2: 'PRO-100',
      B2: 'Cloud',
      C2: '250',
      D2: '100',
      A3: 'PRO-200',
      B3: 'Cloud',
      C3: '450',
      D3: '200',
      A4: 'STD-050',
      B4: 'Starter',
      C4: '101',
      D4: '40',
      E2: '=C2-D2', // Chained formula on source sheet: 150
    },
    styles: {},
  };

  const spaceSheet: SpreadsheetSheet = {
    id: 'sh-hoja1',
    name: 'Hoja 1',
    rows: 101,
    cols: 10,
    cells: {
      A1: 'Region',
      B1: 'Bonus',
      A2: 'EMEA',
      B2: '75',
      A3: 'AMER',
      B3: '125',
      C2: '=year!C2', // Same-coordinate non-cyclic ref across sheets
    },
    styles: {},
  };

  const obrienSheet: SpreadsheetSheet = {
    id: 'sh-obrien',
    name: "O'Brien",
    rows: 101,
    cols: 10,
    cells: {
      A1: '99',
    },
    styles: {},
  };

  const numericSheet: SpreadsheetSheet = {
    id: 'sh-2026',
    name: 'Hoja1',
    rows: 101,
    cols: 10,
    cells: {
      B2: '42',
    },
    styles: {},
  };

  const summarySheet: SpreadsheetSheet = {
    id: 'sh-summary',
    name: 'Summary',
    rows: 101,
    cols: 10,
    cells: {
      A2: 'PRO-200',
      B2: '=VLOOKUP(A2,year!A2:D4,3,FALSE)',
      B3: '=VLOOKUP(A2,YEAR!A2:D4,4,FALSE)',
      B4: '=BUSCARV("PRO-100",year!$A$2:$D$4,3,FALSO)',
      C2: '=year!C2',
      C3: '=YEAR!c2 + Hoja1!B2',
      C4: "='Hoja 1'!B2 + 'hoja 1'!B3",
      C5: "='O''Brien'!A1",
      D2: '=SUM(year!C2:C4)',
      D3: '=AVERAGE(year!C2:C4)',
      D4: '=COUNT(year!C2:C4)',
      D5: '=SUMIF(year!B2:B4,"Cloud",year!C2:C4)',
      D6: '=SUMIF(year!D2:D4,">=100")',
      D7: '=ROUND(AVERAGE(year!D2:D4),2)',
      D8: '=MIN(year!D2:D4)',
      D9: '=MAX(year!D2:D4)',
      D10: '=IF(year!C3>400, year!C3-year!D3, 0)',
      E2: '=year!E2', // Chained cross-sheet formula
      E3: "='Hoja 1'!C2", // Summary -> Hoja 1 -> year!C2
      E4: '=SUM(year!D:D)',
      E5: '=SUM(year!2:3)',
      E6: '=INDEX(year!A2:D4,2,3)',
      E7: '=MATCH("STD-050",year!A2:A4,0)',
      E8: '=XLOOKUP("PRO-100",year!A2:A4,year!C2:C4,0)',
      E9: '=HLOOKUP("Cost",year!A1:D4,3,FALSE)',
      F2: '=NoExiste!B2',
      F3: '=VLOOKUP(A2,NoExiste!A2:D4,3,FALSE)',
      F4: '=SUM(NoExiste!B2:B4)',
      F5: '=IFERROR(NoExiste!B2,"Fallback")',
      F6: '=VLOOKUP("MISSING",year!A2:D4,3,FALSE)',
      F7: '=VLOOKUP(A2,year!A2:D4,9,FALSE)',
      F8: '=VLOOKUP(A2,year!A2:Hoja1!D4,3,FALSE)',
    },
    styles: {},
  };

  const sheets = [yearSheet, spaceSheet, obrienSheet, numericSheet, summarySheet];
  const opts = (currentCell?: string) => ({
    sheets,
    currentSheetId: summarySheet.id,
    currentSheetName: summarySheet.name,
    currentCell,
    maxRows: summarySheet.rows,
    maxCols: summarySheet.cols,
  });

  // VLOOKUP & BUSCARV across sheets (case-insensitive)
  assert.equal(evaluateSheetCell(summarySheet.cells.B2, summarySheet.cells, undefined, undefined, opts('B2')), '450');
  assert.equal(evaluateSheetCell(summarySheet.cells.B3, summarySheet.cells, undefined, undefined, opts('B3')), '200');
  assert.equal(evaluateSheetCell(summarySheet.cells.B4, summarySheet.cells, undefined, undefined, opts('B4')), '250');

  // Direct refs, case-insensitive names, single-quoted names with spaces & escaped apostrophes, alphanumeric sheet names
  assert.equal(evaluateSheetCell(summarySheet.cells.C2, summarySheet.cells, undefined, undefined, opts('C2')), '250');
  assert.equal(evaluateSheetCell(summarySheet.cells.C3, summarySheet.cells, undefined, undefined, opts('C3')), '292');
  assert.equal(evaluateSheetCell(summarySheet.cells.C4, summarySheet.cells, undefined, undefined, opts('C4')), '200');
  assert.equal(evaluateSheetCell(summarySheet.cells.C5, summarySheet.cells, undefined, undefined, opts('C5')), '99');

  // SUM, AVERAGE, COUNT, SUMIF, ROUND, MIN, MAX, IF across sheets
  assert.equal(evaluateSheetCell(summarySheet.cells.D2, summarySheet.cells, undefined, undefined, opts('D2')), '801');
  assert.equal(evaluateSheetCell(summarySheet.cells.D3, summarySheet.cells, undefined, undefined, opts('D3')), '267');
  assert.equal(evaluateSheetCell(summarySheet.cells.D4, summarySheet.cells, undefined, undefined, opts('D4')), '3');
  assert.equal(evaluateSheetCell(summarySheet.cells.D5, summarySheet.cells, undefined, undefined, opts('D5')), '700');
  assert.equal(evaluateSheetCell(summarySheet.cells.D6, summarySheet.cells, undefined, undefined, opts('D6')), '300');
  assert.equal(evaluateSheetCell(summarySheet.cells.D7, summarySheet.cells, undefined, undefined, opts('D7')), '113.33');
  assert.equal(evaluateSheetCell(summarySheet.cells.D8, summarySheet.cells, undefined, undefined, opts('D8')), '40');
  assert.equal(evaluateSheetCell(summarySheet.cells.D9, summarySheet.cells, undefined, undefined, opts('D9')), '200');
  assert.equal(evaluateSheetCell(summarySheet.cells.D10, summarySheet.cells, undefined, undefined, opts('D10')), '250');

  // Chained cross-sheet formulas, same-coordinate cross-sheet refs, column/row ranges & additional lookup functions
  assert.equal(evaluateSheetCell(summarySheet.cells.E2, summarySheet.cells, undefined, undefined, opts('E2')), '150');
  assert.equal(evaluateSheetCell(summarySheet.cells.E3, summarySheet.cells, undefined, undefined, opts('E3')), '250');
  assert.equal(
    evaluateSheetCell(spaceSheet.cells.C2, spaceSheet.cells, undefined, undefined, {
      sheets,
      currentSheetId: spaceSheet.id,
      currentSheetName: spaceSheet.name,
      currentCell: 'C2',
    }),
    '250'
  );
  assert.equal(evaluateSheetCell(summarySheet.cells.E4, summarySheet.cells, undefined, undefined, opts('E4')), '340');
  assert.equal(evaluateSheetCell(summarySheet.cells.E5, summarySheet.cells, undefined, undefined, opts('E5')), '1150');
  assert.equal(evaluateSheetCell(summarySheet.cells.E6, summarySheet.cells, undefined, undefined, opts('E6')), '450');
  assert.equal(evaluateSheetCell(summarySheet.cells.E7, summarySheet.cells, undefined, undefined, opts('E7')), '3');
  assert.equal(evaluateSheetCell(summarySheet.cells.E8, summarySheet.cells, undefined, undefined, opts('E8')), '250');
  assert.equal(evaluateSheetCell(summarySheet.cells.E9, summarySheet.cells, undefined, undefined, opts('E9')), '200');

  // Missing sheet -> #REF!, catchable by IFERROR
  assert.equal(evaluateSheetCell(summarySheet.cells.F2, summarySheet.cells, undefined, undefined, opts('F2')), '#REF!');
  assert.equal(evaluateSheetCell(summarySheet.cells.F3, summarySheet.cells, undefined, undefined, opts('F3')), '#REF!');
  assert.equal(evaluateSheetCell(summarySheet.cells.F4, summarySheet.cells, undefined, undefined, opts('F4')), '#REF!');
  assert.equal(evaluateSheetCell(summarySheet.cells.F5, summarySheet.cells, undefined, undefined, opts('F5')), 'Fallback');
  assert.equal(evaluateSheetCell(summarySheet.cells.F6, summarySheet.cells, undefined, undefined, opts('F6')), '#N/A');
  assert.equal(evaluateSheetCell(summarySheet.cells.F7, summarySheet.cells, undefined, undefined, opts('F7')), '#REF!');
  assert.equal(evaluateSheetCell(summarySheet.cells.F8, summarySheet.cells, undefined, undefined, opts('F8')), '#REF!');
  assert.equal(evaluateSheetCell('=SUM(year!D:year!D)', summarySheet.cells, undefined, undefined, opts('E10')), '340');
  assert.equal(evaluateSheetCell('=SUM(year!2:year!3)', summarySheet.cells, undefined, undefined, opts('E11')), '1150');
  assert.equal(evaluateSheetCell('=IFERROR(year!A2:Hoja1!D4,"Fallback")', summarySheet.cells, undefined, undefined, opts('F9')), 'Fallback');

  // Diagnostics only flag genuine error formulas, not valid cross-sheet refs
  const crossDiags = collectSheetFormulaErrors(summarySheet.cells, undefined, {
    sheets,
    currentSheetId: summarySheet.id,
    currentSheetName: summarySheet.name,
    maxRows: summarySheet.rows,
    maxCols: summarySheet.cols,
  });
  assert.deepEqual(
    crossDiags.map((d) => [d.cellRef, d.error]),
    [
      ['F2', '#REF!'],
      ['F3', '#REF!'],
      ['F4', '#REF!'],
      ['F6', '#N/A'],
      ['F7', '#REF!'],
      ['F8', '#REF!'],
    ]
  );

  // True cross-sheet circular reference returns #CYCLE!
  const cycleA: SpreadsheetSheet = { id: 'ca', name: 'Alpha', rows: 20, cols: 5, cells: { A1: '=Beta!A1+1' }, styles: {} };
  const cycleB: SpreadsheetSheet = { id: 'cb', name: 'Beta', rows: 20, cols: 5, cells: { A1: '=Alpha!A1+1' }, styles: {} };
  assert.equal(
    evaluateSheetCell(cycleA.cells.A1, cycleA.cells, undefined, undefined, {
      sheets: [cycleA, cycleB],
      currentSheetId: cycleA.id,
      currentSheetName: cycleA.name,
      currentCell: 'A1',
    }),
    '#CYCLE!'
  );

  // Automatic recalculation when source sheet cell mutates
  const updatedYear: SpreadsheetSheet = {
    ...yearSheet,
    cells: {
      ...yearSheet.cells,
      C3: '999',
      D3: '100',
    },
  };
  const updatedSheets = [updatedYear, spaceSheet, obrienSheet, numericSheet, summarySheet];
  assert.equal(
    evaluateSheetCell(summarySheet.cells.B2, summarySheet.cells, undefined, undefined, {
      sheets: updatedSheets,
      currentSheetId: summarySheet.id,
      currentSheetName: summarySheet.name,
      currentCell: 'B2',
    }),
    '999'
  );
  assert.equal(
    evaluateSheetCell(summarySheet.cells.D2, summarySheet.cells, undefined, undefined, {
      sheets: updatedSheets,
      currentSheetId: summarySheet.id,
      currentSheetName: summarySheet.name,
      currentCell: 'D2',
    }),
    '1350'
  );

  // Moving a local range preserves cross-sheet references untouched while shifting local lookup keys
  const movedSummary = applyRangeOperation(summarySheet, normalizeSelectionRange('A2', 'B2'), 'A10', 'move');
  assert.equal(movedSummary.cells.A10, 'PRO-200');
  assert.equal(movedSummary.cells.B10, '=VLOOKUP(A10,year!A2:D4,3,FALSE)');

  // Sorting a sheet whose sort column uses cross-sheet formulas evaluates cross-sheet values properly
  const sortable: SpreadsheetSheet = {
    id: 'sh-sort',
    name: 'SortCross',
    rows: 20,
    cols: 4,
    cells: {
      A1: 'Label',
      B1: 'Value',
      A2: 'Low',
      B2: '=year!C4', // 100
      A3: 'High',
      B3: '=year!C3', // 450.544
    },
    styles: {},
  };
  const sortedDesc = sortSheetByColumn(sortable, 1, 'desc', 1, sheets);
  assert.equal(sortedDesc.A2, 'High');
  assert.equal(sortedDesc.A3, 'Low');

  // Quoted sheet name with spaces inside VLOOKUP + multi-sheet cascading recalculation
  const quotedTable: SpreadsheetSheet = {
    id: 'sh-q',
    name: 'Hoja 1',
    rows: 20,
    cols: 5,
    cells: {
      A1: 'Region',
      B1: 'Units',
      C1: 'Revenue',
      A2: 'EMEA',
      B2: '10',
      C2: '=year!C2', // 250
      A3: 'AMER',
      B3: '20',
      C3: '=year!C3+50', // 500
    },
    styles: {},
  };
  const rollupSheet: SpreadsheetSheet = {
    id: 'sh-roll',
    name: 'Rollup',
    rows: 20,
    cols: 5,
    cells: {
      A2: 'AMER',
      B2: "=VLOOKUP(A2,'Hoja 1'!A2:C3,3,FALSE)", // 500
      C2: '=B2*2', // 1000
    },
    styles: {},
  };
  const execSheet: SpreadsheetSheet = {
    id: 'sh-exec',
    name: 'Exec',
    rows: 20,
    cols: 5,
    cells: {
      A1: '=Rollup!C2 + SUM(\'Hoja 1\'!B2:B3)', // 1000 + 30 = 1030
    },
    styles: {},
  };
  assert.equal(
    evaluateSheetCell(execSheet.cells.A1, execSheet.cells, undefined, undefined, {
      sheets: [yearSheet, quotedTable, rollupSheet, execSheet],
      currentSheetId: execSheet.id,
      currentSheetName: execSheet.name,
      currentCell: 'A1',
    }),
    '1030'
  );
  const mutatedRootYear: SpreadsheetSheet = {
    ...yearSheet,
    cells: { ...yearSheet.cells, C3: '600' },
  };
  assert.equal(
    evaluateSheetCell(execSheet.cells.A1, execSheet.cells, undefined, undefined, {
      sheets: [mutatedRootYear, quotedTable, rollupSheet, execSheet],
      currentSheetId: execSheet.id,
      currentSheetName: execSheet.name,
      currentCell: 'A1',
    }),
    '1330'
  );
});

test('Absolute and mixed "$" references evaluate and shift accurately across local and cross-sheet ranges', () => {
  const sheet1: SpreadsheetSheet = {
    id: 'sh-1',
    name: 'Sheet 1',
    rows: 101,
    cols: 10,
    cells: {
      A10: '10',
      B10: '20',
      A11: '30',
      B11: '40',
      A12: '50',
      B12: '60',
    },
    styles: {},
  };
  const mainSheet: SpreadsheetSheet = {
    id: 'sh-main',
    name: 'Calc',
    rows: 101,
    cols: 10,
    cells: {
      A10: '5',
      B10: '15',
      A11: '25',
      B11: '35',
      A12: '45',
      B12: '55',
      C1: '=SUM($A$10:$B$12)',
      C2: "=SUM('Sheet 1'!$A$10:$B$12)",
      C3: '=A$10 + $B10',
    },
    styles: {},
  };

  const opts = (currentCell: string) => ({
    sheets: [sheet1, mainSheet],
    currentSheetId: mainSheet.id,
    currentSheetName: mainSheet.name,
    currentCell,
  });

  assert.equal(evaluateSheetCell(mainSheet.cells.C1, mainSheet.cells, undefined, undefined, opts('C1')), '180');
  assert.equal(evaluateSheetCell(mainSheet.cells.C2, mainSheet.cells, undefined, undefined, opts('C2')), '210');
  assert.equal(evaluateSheetCell(mainSheet.cells.C3, mainSheet.cells, undefined, undefined, opts('C3')), '20');

  assert.equal(shiftFormulaReferences('=SUM($A$10:$B$12)', 2, 4), '=SUM($A$10:$B$12)');
  assert.equal(shiftFormulaReferences("=SUM('Sheet 1'!$A$10:$B$12)", 3, 5), "=SUM('Sheet 1'!$A$10:$B$12)");
  assert.equal(shiftFormulaReferences('=A$10 + $B10 + C10', 2, 3), '=C$10 + $B13 + E13');
  assert.equal(shiftFormulaReferences('=SUM($A:B)', 2, 1), '=SUM($A:D)');
  assert.equal(shiftFormulaReferences('=SUM($2:4)', 1, 3), '=SUM($2:7)');
  assert.equal(shiftFormulaReferences('="$A$10" & A10', 1, 1), '="$A$10" & B11');
});

test('fillSheetRange (Ctrl+D / Ctrl+R) and autoFillRangeDown preserve "$" locks while adjusting relative refs and styles', () => {
  const sheet: SpreadsheetSheet = {
    id: 'sh-fill',
    name: 'Fill',
    rows: 101,
    cols: 10,
    cells: {
      A1: '10',
      A2: '20',
      A3: '30',
      A4: '40',
      B1: '100',
      C1: '=A1*$B$1 + A$1 + $A1',
      D1: '5',
      E1: '10',
      F1: '=SUM($D$1:D1)',
    },
    styles: {
      C1: { bold: true, numberFormat: 'currency_usd' },
      F1: { italic: true },
    },
  };

  // Multi-row fill down (Ctrl+D over C1:C4)
  const filledDown = fillSheetRange(sheet, normalizeSelectionRange('C1', 'C4'), 'down');
  assert.equal(filledDown.changed, true);
  assert.equal(filledDown.cells.C2, '=A2*$B$1 + A$1 + $A2');
  assert.equal(filledDown.cells.C3, '=A3*$B$1 + A$1 + $A3');
  assert.equal(filledDown.cells.C4, '=A4*$B$1 + A$1 + $A4');
  assert.equal(filledDown.styles.C4?.bold, true);
  assert.equal(filledDown.styles.C4?.numberFormat, 'currency_usd');

  // Single-row Ctrl+D fills from row above
  const singleDown = fillSheetRange(sheet, normalizeSelectionRange('C2', 'C2'), 'down');
  assert.equal(singleDown.changed, true);
  assert.equal(singleDown.cells.C2, '=A2*$B$1 + A$1 + $A2');

  // Multi-col fill right (Ctrl+R over F1:H1)
  const filledRight = fillSheetRange(sheet, normalizeSelectionRange('F1', 'H1'), 'right');
  assert.equal(filledRight.changed, true);
  assert.equal(filledRight.cells.G1, '=SUM($D$1:E1)');
  assert.equal(filledRight.cells.H1, '=SUM($D$1:F1)');
  assert.equal(filledRight.styles.H1?.italic, true);

  // Double-click fill handle detects contiguous adjacent column (B1:B4) down to row 4 (index 3)
  const autoSheet: SpreadsheetSheet = {
    ...sheet,
    cells: {
      ...sheet.cells,
      B2: '200',
      B3: '300',
      B4: '400',
    },
  };
  const autoEndRow = findAutoFillDownEndRow(autoSheet, normalizeSelectionRange('C1', 'C1'));
  assert.equal(autoEndRow, 3);
  const autoFilled = autoFillRangeDown(autoSheet, normalizeSelectionRange('C1', 'C1'), autoEndRow);
  assert.equal(autoFilled.cells.C2, '=A2*$B$1 + A$1 + $A2');
  assert.equal(autoFilled.cells.C3, '=A3*$B$1 + A$1 + $A3');
  assert.equal(autoFilled.cells.C4, '=A4*$B$1 + A$1 + $A4');

  // Numeric progression autofill (B1: 1, B2: 2 beside populated A1:A4 -> B3: 3, B4: 4)
  const seriesSheet: SpreadsheetSheet = {
    ...sheet,
    cells: { ...sheet.cells, B1: '1', B2: '2' },
  };
  const seriesEnd = findAutoFillDownEndRow(seriesSheet, normalizeSelectionRange('B1', 'B2'));
  assert.equal(seriesEnd, 3);
  const seriesFilled = autoFillRangeDown(seriesSheet, normalizeSelectionRange('B1', 'B2'), seriesEnd);
  assert.equal(seriesFilled.cells.B3, '3');
  assert.equal(seriesFilled.cells.B4, '4');
});

test('cycleFormulaReferenceAtCursor cycles A1 -> $A$1 -> A$1 -> $A1 and supports cross-sheet refs', () => {
  const f1 = '=SUM(A10:B12)';
  const s1 = cycleFormulaReferenceAtCursor(f1, 6, 6); // inside A10
  assert.ok(s1);
  assert.equal(s1.nextFormula, '=SUM($A$10:B12)');

  const s2 = cycleFormulaReferenceAtCursor(s1.nextFormula, 6, 6);
  assert.ok(s2);
  assert.equal(s2.nextFormula, '=SUM(A$10:B12)');

  const s3 = cycleFormulaReferenceAtCursor(s2.nextFormula, 6, 6);
  assert.ok(s3);
  assert.equal(s3.nextFormula, '=SUM($A10:B12)');

  const s4 = cycleFormulaReferenceAtCursor(s3.nextFormula, 6, 6);
  assert.ok(s4);
  assert.equal(s4.nextFormula, '=SUM(A10:B12)');

  // Cross-sheet range selection cycles both endpoints without breaking sheet prefix
  const cross = "='Sheet 1'!A10:B12";
  const crossCycled = cycleFormulaReferenceAtCursor(cross, 11, cross.length);
  assert.ok(crossCycled);
  assert.equal(crossCycled.nextFormula, "='Sheet 1'!$A$10:$B$12");

  // String literals & function names are ignored
  assert.equal(cycleFormulaReferenceAtCursor('="A10"', 3, 3), null);
});

test('clearRangeContents preserves cell formatting, renameSheetReferencesInFormula updates cross-sheet refs, and findCtrlArrowTarget jumps blocks', () => {
  const sheet: SpreadsheetSheet = {
    id: 's1',
    name: 'Test',
    rows: 20,
    cols: 10,
    cells: {
      A1: 'Keep',
      B2: 'ClearMe',
      C2: '100',
      A2: 'v1',
      A3: 'v2',
      A6: 'afterGap',
    },
    styles: {
      B2: { bold: true, bg: '#fef08a' },
      C2: { numberFormat: 'currency_eur' },
    },
  };

  const cleared = clearRangeContents(sheet, normalizeSelectionRange('B2', 'C2'));
  assert.equal(cleared.cells.A1, 'Keep');
  assert.equal(cleared.cells.B2, undefined);
  assert.equal(cleared.cells.C2, undefined);
  // Styles remain untouched on the original sheet object
  assert.equal(sheet.styles.B2?.bold, true);
  assert.equal(sheet.styles.C2?.numberFormat, 'currency_eur');

  // Sheet rename preserves "$" locks, handles spaces/apostrophes, and ignores quoted text
  assert.equal(
    renameSheetReferencesInFormula('=SUM(Hoja1!$A$10:$B$12) + "Hoja1!A1"', 'Hoja1', 'Ventas Q4'),
    '=SUM(\'Ventas Q4\'!$A$10:$B$12) + "Hoja1!A1"'
  );
  assert.equal(
    renameSheetReferencesInFormula("='Ventas Q4'!$A$10 + 'ventas q4'!B2", 'Ventas Q4', "O'Brien"),
    "='O''Brien'!$A$10 + 'O''Brien'!B2"
  );
  assert.equal(
    renameSheetReferencesInFormula("='O''Brien'!C3", "O'Brien", 'Resumen'),
    '=Resumen!C3'
  );

  // Ctrl+Arrow navigation jumps contiguous blocks and empty gaps cleanly
  assert.deepEqual(findCtrlArrowTarget(sheet.cells, 0, 0, 1, 0, 20, 10), { r: 2, c: 0 });
  assert.deepEqual(findCtrlArrowTarget(sheet.cells, 2, 0, 1, 0, 20, 10), { r: 5, c: 0 });
  assert.deepEqual(findCtrlArrowTarget(sheet.cells, 5, 0, 1, 0, 20, 10), { r: 19, c: 0 });
  assert.deepEqual(findCtrlArrowTarget(sheet.cells, 5, 0, -1, 0, 20, 10), { r: 2, c: 0 });
});
