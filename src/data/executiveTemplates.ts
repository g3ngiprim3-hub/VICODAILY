import type { LangCode, MindMapDoc, SpreadsheetDoc } from '../types';
import { generateId } from '../utils/core';

export interface ExecutiveTemplateItem {
  id: string;
  kind: 'spreadsheet' | 'mindmap';
  tier: 'community' | 'pro';
  category: Record<LangCode, string>;
  title: Record<LangCode, string>;
  description: Record<LangCode, string>;
  buildSpreadsheet?: (lang: LangCode) => SpreadsheetDoc;
  buildMindMap?: (lang: LangCode) => MindMapDoc;
}

export const EXECUTIVE_TEMPLATES: ExecutiveTemplateItem[] = [
  {
    id: 'tpl_cashflow_12m',
    kind: 'spreadsheet',
    tier: 'community',
    category: {
      es: 'Finanzas',
      en: 'Finance',
      zh: '财务',
    },
    title: {
      es: 'Flujo de Caja Ejecutivo (Q1–Q4)',
      en: 'Executive Cash Flow (Q1–Q4)',
      zh: '高管现金流预测（Q1–Q4）',
    },
    description: {
      es: 'Ingresos, gastos operativos, EBITDA y margen neto con fórmulas dinámicas.',
      en: 'Revenue, OpEx, EBITDA, and net margin with live spreadsheet formulas.',
      zh: '包含收入、运营支出、EBITDA 和净利润率的动态公式表。',
    },
    buildSpreadsheet: (lang) => {
      const now = Date.now();
      const sheetId = generateId('sheet');
      const labels =
        lang === 'zh'
          ? ['项目', 'Q1', 'Q2', 'Q3', 'Q4', '总计', '经常性收入', '咨询服务', '总收入', '云与算力成本', '团队薪酬', 'EBITDA']
          : lang === 'en'
          ? ['Line Item', 'Q1', 'Q2', 'Q3', 'Q4', 'Total', 'Recurring SaaS', 'Advisory', 'Total Revenue', 'Cloud & Infra', 'Payroll', 'EBITDA']
          : ['Concepto', 'Q1', 'Q2', 'Q3', 'Q4', 'Total', 'SaaS Recurrente', 'Consultoría', 'Ingresos Totales', 'Infra & Cloud', 'Nómina', 'EBITDA'];
      return {
        id: generateId('xls'),
        title: labels[0] === 'Concepto' ? 'Flujo de Caja Ejecutivo' : labels[0] === 'Line Item' ? 'Executive Cash Flow' : '高管现金流预测',
        activeSheetId: sheetId,
        createdAt: now,
        updatedAt: now,
        sheets: [
          {
            id: sheetId,
            name: 'CashFlow',
            rows: 24,
            cols: 8,
            freezeTopRow: true,
            cells: {
              A1: labels[0],
              B1: labels[1],
              C1: labels[2],
              D1: labels[3],
              E1: labels[4],
              F1: labels[5],
              A2: labels[6],
              B2: '28500',
              C2: '34200',
              D2: '41800',
              E2: '52000',
              F2: '=SUM(B2:E2)',
              A3: labels[7],
              B3: '9500',
              C3: '11200',
              D3: '12400',
              E3: '15000',
              F3: '=SUM(B3:E3)',
              A4: labels[8],
              B4: '=SUM(B2:B3)',
              C4: '=SUM(C2:C3)',
              D4: '=SUM(D2:D3)',
              E4: '=SUM(E2:E3)',
              F4: '=SUM(B4:E4)',
              A5: labels[9],
              B5: '4200',
              C5: '4800',
              D5: '5300',
              E5: '6100',
              F5: '=SUM(B5:E5)',
              A6: labels[10],
              B6: '14000',
              C6: '14500',
              D6: '16000',
              E6: '17500',
              F6: '=SUM(B6:E6)',
              A7: labels[11],
              B7: '=B4-B5-B6',
              C7: '=C4-C5-C6',
              D7: '=D4-D5-D6',
              E7: '=E4-E5-E6',
              F7: '=SUM(B7:E7)',
            },
            styles: {
              A1: { bold: true, align: 'left' },
              B1: { bold: true, align: 'right' },
              C1: { bold: true, align: 'right' },
              D1: { bold: true, align: 'right' },
              E1: { bold: true, align: 'right' },
              F1: { bold: true, align: 'right' },
              A4: { bold: true },
              B4: { bold: true, numberFormat: 'currency_usd' },
              C4: { bold: true, numberFormat: 'currency_usd' },
              D4: { bold: true, numberFormat: 'currency_usd' },
              E4: { bold: true, numberFormat: 'currency_usd' },
              F4: { bold: true, numberFormat: 'currency_usd' },
              A7: { bold: true },
              B7: { bold: true, numberFormat: 'currency_usd' },
              C7: { bold: true, numberFormat: 'currency_usd' },
              D7: { bold: true, numberFormat: 'currency_usd' },
              E7: { bold: true, numberFormat: 'currency_usd' },
              F7: { bold: true, numberFormat: 'currency_usd' },
            },
          },
        ],
      };
    },
  },
  {
    id: 'tpl_kpi_scorecard',
    kind: 'spreadsheet',
    tier: 'pro',
    category: {
      es: 'Dirección',
      en: 'Leadership',
      zh: '管理层',
    },
    title: {
      es: 'Tablero de Control KPIs & Runway',
      en: 'Executive KPI & Runway Scorecard',
      zh: '高管 KPI 与资金跑道看板',
    },
    description: {
      es: 'CAC, LTV, Churn, NRR y meses de runway calculados automáticamente.',
      en: 'CAC, LTV, Churn, NRR, and runway months with automated ratio formulas.',
      zh: '自动计算 CAC、LTV、流失率、NRR 与资金跑道月数。',
    },
    buildSpreadsheet: (lang) => {
      const now = Date.now();
      const sheetId = generateId('sheet');
      const title =
        lang === 'zh'
          ? 'KPI 看板'
          : lang === 'en'
          ? 'Executive KPI Scorecard'
          : 'Tablero KPIs & Runway';
      return {
        id: generateId('xls'),
        title,
        activeSheetId: sheetId,
        createdAt: now,
        updatedAt: now,
        sheets: [
          {
            id: sheetId,
            name: 'KPIs',
            rows: 20,
            cols: 6,
            freezeTopRow: true,
            cells: {
              A1: lang === 'en' ? 'Metric' : lang === 'zh' ? '指标' : 'Métrica',
              B1: lang === 'en' ? 'Current' : lang === 'zh' ? '当前' : 'Actual',
              C1: lang === 'en' ? 'Target' : lang === 'zh' ? '目标' : 'Meta',
              D1: 'Delta',
              A2: 'MRR ($)',
              B2: '48500',
              C2: '60000',
              D2: '=B2-C2',
              A3: 'Burn Rate ($/mo)',
              B3: '18200',
              C3: '16000',
              D3: '=B3-C3',
              A4: 'Cash Reserve ($)',
              B4: '320000',
              C4: '300000',
              D4: '=B4-C4',
              A5: 'Runway (Months)',
              B5: '=B4/B3',
              C5: '18',
              D5: '=B5-C5',
              A6: 'LTV / CAC Ratio',
              B6: '4.6',
              C6: '3.5',
              D6: '=B6-C6',
            },
            styles: {
              A1: { bold: true },
              B1: { bold: true, align: 'right' },
              C1: { bold: true, align: 'right' },
              D1: { bold: true, align: 'right' },
              B2: { numberFormat: 'currency_usd' },
              C2: { numberFormat: 'currency_usd' },
              D2: { numberFormat: 'currency_usd' },
              B3: { numberFormat: 'currency_usd' },
              C3: { numberFormat: 'currency_usd' },
              D3: { numberFormat: 'currency_usd' },
              B4: { numberFormat: 'currency_usd' },
              C4: { numberFormat: 'currency_usd' },
              D4: { numberFormat: 'currency_usd' },
              B5: { bold: true, numberFormat: 'thousands' },
            },
          },
        ],
      };
    },
  },
  {
    id: 'tpl_decision_tree',
    kind: 'mindmap',
    tier: 'community',
    category: {
      es: 'Estrategia',
      en: 'Strategy',
      zh: '战略',
    },
    title: {
      es: 'Árbol de Decisión Estratégica',
      en: 'Strategic Decision Tree',
      zh: '战略决策树模板',
    },
    description: {
      es: 'Evalúa escenarios, riesgos, impacto financiero y ruta recomendada.',
      en: 'Evaluate scenarios, risks, financial impact, and recommended path.',
      zh: '评估场景、风险、财务影响与推荐执行路径。',
    },
    buildMindMap: (lang) => {
      const now = Date.now();
      const rootId = generateId('node');
      const optA = generateId('node');
      const optB = generateId('node');
      const riskA = generateId('node');
      const roiB = generateId('node');
      const title =
        lang === 'zh'
          ? '战略决策树'
          : lang === 'en'
          ? 'Strategic Decision Tree'
          : 'Árbol de Decisión Estratégica';
      return {
        id: generateId('mm'),
        title,
        templateId: 'tpl_decision_tree',
        branchStyle: 'bezier',
        createdAt: now,
        updatedAt: now,
        nodes: [
          {
            id: rootId,
            parentId: null,
            text: lang === 'en' ? 'Core Decision' : lang === 'zh' ? '核心决策' : 'Decisión Central',
            x: 420,
            y: 220,
            width: 170,
            height: 54,
            rotation: 0,
            color: '#0284c7',
            shape: 'diamond',
          },
          {
            id: optA,
            parentId: rootId,
            text: lang === 'en' ? 'Scenario A: Expand' : lang === 'zh' ? '方案 A：扩张' : 'Escenario A: Expansión',
            x: 180,
            y: 120,
            width: 180,
            height: 46,
            rotation: 0,
            color: '#4f46e5',
            shape: 'card',
          },
          {
            id: optB,
            parentId: rootId,
            text: lang === 'en' ? 'Scenario B: Optimize' : lang === 'zh' ? '方案 B：优化' : 'Escenario B: Optimizar',
            x: 640,
            y: 120,
            width: 180,
            height: 46,
            rotation: 0,
            color: '#059669',
            shape: 'card',
          },
          {
            id: riskA,
            parentId: optA,
            text: lang === 'en' ? 'CapEx & Risk Check' : lang === 'zh' ? '资本支出与风险' : 'CapEx y Riesgo',
            x: 160,
            y: 280,
            width: 170,
            height: 42,
            rotation: 0,
            color: '#e11d48',
            shape: 'pill',
          },
          {
            id: roiB,
            parentId: optB,
            text: lang === 'en' ? 'Margin +14% Q2' : lang === 'zh' ? 'Q2 利润率 +14%' : 'Margen +14% Q2',
            x: 650,
            y: 280,
            width: 170,
            height: 42,
            rotation: 0,
            color: '#0d9488',
            shape: 'pill',
          },
        ],
      };
    },
  },
];

export function downloadTemplateFile(tpl: ExecutiveTemplateItem, lang: LangCode): void {
  const payload = {
    format: 'vico-template-v1',
    id: tpl.id,
    kind: tpl.kind,
    tier: tpl.tier,
    exportedAt: new Date().toISOString(),
    data: tpl.kind === 'spreadsheet' ? tpl.buildSpreadsheet?.(lang) : tpl.buildMindMap?.(lang),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${tpl.id}.vico-tpl.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
