import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCOUNTING_QUICK_BLOCKS,
  SUPPORTED_SPREADSHEET_FUNCTIONS,
  applyRangeOperation,
  collectSheetFormulaErrors,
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


