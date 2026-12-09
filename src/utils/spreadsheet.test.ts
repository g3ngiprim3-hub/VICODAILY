import test from 'node:test';
import assert from 'node:assert/strict';
import { createStarterSpreadsheet, evaluateSheetCell } from '../components/BrainSpreadsheets';
import {
  SPREADSHEET_CHART_TEMPLATES,
  buildChartSeriesFromSheet,
} from '../data/spreadsheetCharts';
import { parseLocalDateTimeMs } from './notifications';

test('createStarterSpreadsheet initializes sheets with 101 rows', () => {
  const docEs = createStarterSpreadsheet('es');
  assert.equal(docEs.sheets.length, 1);
  assert.equal(docEs.sheets[0].rows, 101);
  assert.deepEqual(docEs.sheets[0].attachedCharts, []);
  assert.deepEqual(docEs.sheets[0].attachedMindMaps, []);

  const docEn = createStarterSpreadsheet('en');
  const docZh = createStarterSpreadsheet('zh');
  assert.equal(docEn.sheets[0].rows, 101);
  assert.equal(docZh.sheets[0].rows, 101);
});

test('evaluateSheetCell evaluates SUM formulas spanning up to row 101', () => {
  const cells: Record<string, string> = {
    B2: '150',
    B50: '250',
    B101: '600',
    B102: '=SUM(B2:B101)',
    C101: '=AVERAGE(B2:B101)',
  };
  assert.equal(evaluateSheetCell(cells.B102, cells), '1000');
  assert.equal(evaluateSheetCell(cells.C101, cells), '333.33');
});

test('SPREADSHEET_CHART_TEMPLATES defines 20 distinct dynamic charts (10 productivity + 10 accounting) with ES/EN/ZH copy', () => {
  assert.equal(SPREADSHEET_CHART_TEMPLATES.length, 20);

  const ids = new Set(SPREADSHEET_CHART_TEMPLATES.map((t) => t.id));
  assert.equal(ids.size, 20);

  const prod = SPREADSHEET_CHART_TEMPLATES.filter((t) => t.category === 'productivity');
  const acct = SPREADSHEET_CHART_TEMPLATES.filter((t) => t.category === 'accounting');
  assert.equal(prod.length, 10);
  assert.equal(acct.length, 10);

  for (const tpl of SPREADSHEET_CHART_TEMPLATES) {
    for (const lang of ['es', 'en', 'zh'] as const) {
      assert.ok(tpl.name[lang].trim().length > 0, `Missing name[${lang}] for ${tpl.id}`);
      assert.ok(tpl.subtitle[lang].trim().length > 0, `Missing subtitle[${lang}] for ${tpl.id}`);
      const pts = tpl.series(lang);
      assert.ok(pts.length >= 1, `Empty series for ${tpl.id} in ${lang}`);
      assert.ok(pts.every((p) => Number.isFinite(p.value)));
    }
  }
});

test('buildChartSeriesFromSheet extracts live sheet cell ranges and falls back cleanly', () => {
  const tpl = SPREADSHEET_CHART_TEMPLATES[0];
  const cells: Record<string, string> = {
    A2: 'Producto Alpha',
    B2: '420',
    C2: '510',
    A3: 'Servicio Beta',
    B3: '310',
    C3: '=SUM(B2:B3)',
  };

  const liveSeries = buildChartSeriesFromSheet(
    tpl,
    'es',
    cells,
    (raw, c) => evaluateSheetCell(raw, c),
    true
  );
  assert.equal(liveSeries.length, 2);
  assert.equal(liveSeries[0].label, 'Producto Alpha');
  assert.equal(liveSeries[0].value, 420);
  assert.equal(liveSeries[0].secondaryValue, 510);
  assert.equal(liveSeries[1].secondaryValue, 730);

  const templateSeries = buildChartSeriesFromSheet(
    tpl,
    'es',
    cells,
    (raw, c) => evaluateSheetCell(raw, c),
    false
  );
  assert.equal(templateSeries.length, tpl.series('es').length);
});

test('parseLocalDateTimeMs parses YYYY-MM-DDTHH:mm into local timestamps accurately', () => {
  const ms = parseLocalDateTimeMs('2026-12-09T08:30');
  assert.ok(typeof ms === 'number' && Number.isFinite(ms));
  const d = new Date(ms);
  assert.equal(d.getFullYear(), 2026);
  assert.equal(d.getMonth(), 11);
  assert.equal(d.getDate(), 9);
  assert.equal(d.getHours(), 8);
  assert.equal(d.getMinutes(), 30);
  assert.equal(parseLocalDateTimeMs('invalid'), null);
});
