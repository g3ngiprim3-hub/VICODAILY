import type { LangCode } from '../types';

export type ChartVisualKind =
  | 'bar'
  | 'stacked_bar'
  | 'horizontal_bar'
  | 'line'
  | 'area'
  | 'pie'
  | 'donut'
  | 'funnel'
  | 'radar'
  | 'gauge'
  | 'waterfall'
  | 'combo';

export interface ChartSeriesItem {
  label: string;
  value: number;
  secondaryValue?: number;
  color: string;
}

export interface SpreadsheetChartTemplateDef {
  id: string;
  category: 'productivity' | 'accounting';
  kind: ChartVisualKind;
  accent: string;
  name: Record<LangCode, string>;
  subtitle: Record<LangCode, string>;
  unitPrefix?: string;
  unitSuffix?: string;
  series: (lang: LangCode) => ChartSeriesItem[];
}

const PALETTE = [
  '#0284c7',
  '#7c3aed',
  '#059669',
  '#d97706',
  '#e11d48',
  '#0891b2',
];

export const SPREADSHEET_CHART_TEMPLATES: SpreadsheetChartTemplateDef[] = [
  // =========================================================================
  // PRODUCTIVITY (1 - 10)
  // =========================================================================
  {
    id: 'prod_sprint_kpi',
    category: 'productivity',
    kind: 'bar',
    accent: '#0284c7',
    name: {
      es: 'Rendimiento por Sprint',
      en: 'Sprint KPI Performance',
      zh: '敏捷冲刺 KPI 表现',
    },
    subtitle: {
      es: 'Puntos completados vs meta semanal',
      en: 'Completed points vs weekly goal',
      zh: '已完成点数对比周目标',
    },
    unitSuffix: ' pts',
    series: (lang) => [
      { label: lang === 'zh' ? '第1周' : lang === 'en' ? 'Wk 1' : 'Sem 1', value: 42, secondaryValue: 40, color: PALETTE[0] },
      { label: lang === 'zh' ? '第2周' : lang === 'en' ? 'Wk 2' : 'Sem 2', value: 56, secondaryValue: 50, color: PALETTE[1] },
      { label: lang === 'zh' ? '第3周' : lang === 'en' ? 'Wk 3' : 'Sem 3', value: 48, secondaryValue: 50, color: PALETTE[2] },
      { label: lang === 'zh' ? '第4周' : lang === 'en' ? 'Wk 4' : 'Sem 4', value: 64, secondaryValue: 55, color: PALETTE[3] },
      { label: lang === 'zh' ? '第5周' : lang === 'en' ? 'Wk 5' : 'Sem 5', value: 71, secondaryValue: 60, color: PALETTE[4] },
    ],
  },
  {
    id: 'prod_billable_stacked',
    category: 'productivity',
    kind: 'stacked_bar',
    accent: '#4f46e5',
    name: {
      es: 'Horas Facturables vs Internas',
      en: 'Billable vs Internal Hours',
      zh: '可计费与内部工时对比',
    },
    subtitle: {
      es: 'Distribución semanal del equipo',
      en: 'Weekly team allocation',
      zh: '团队每周工时分布',
    },
    unitSuffix: ' h',
    series: (lang) => [
      { label: lang === 'zh' ? '设计' : lang === 'en' ? 'Design' : 'Diseño', value: 28, secondaryValue: 10, color: '#4f46e5' },
      { label: lang === 'zh' ? '开发' : lang === 'en' ? 'Dev' : 'Ing.', value: 36, secondaryValue: 8, color: '#0284c7' },
      { label: lang === 'zh' ? '运营' : lang === 'en' ? 'Ops' : 'Ops', value: 22, secondaryValue: 14, color: '#059669' },
      { label: lang === 'zh' ? '测试' : lang === 'en' ? 'QA' : 'QA', value: 26, secondaryValue: 12, color: '#d97706' },
    ],
  },
  {
    id: 'prod_velocity_line',
    category: 'productivity',
    kind: 'line',
    accent: '#0891b2',
    name: {
      es: 'Tendencia de Velocidad',
      en: 'Velocity Trend Line',
      zh: '团队速度趋势线',
    },
    subtitle: {
      es: 'Evolución continua de entregas',
      en: 'Continuous delivery velocity',
      zh: '持续交付节奏曲线',
    },
    unitSuffix: '%',
    series: (lang) => [
      { label: lang === 'zh' ? '一月' : lang === 'en' ? 'Jan' : 'Ene', value: 62, color: '#0891b2' },
      { label: lang === 'zh' ? '二月' : lang === 'en' ? 'Feb' : 'Feb', value: 68, color: '#0891b2' },
      { label: lang === 'zh' ? '三月' : lang === 'en' ? 'Mar' : 'Mar', value: 75, color: '#0891b2' },
      { label: lang === 'zh' ? '四月' : lang === 'en' ? 'Apr' : 'Abr', value: 81, color: '#0891b2' },
      { label: lang === 'zh' ? '五月' : lang === 'en' ? 'May' : 'May', value: 89, color: '#0891b2' },
      { label: lang === 'zh' ? '六月' : lang === 'en' ? 'Jun' : 'Jun', value: 94, color: '#0891b2' },
    ],
  },
  {
    id: 'prod_deep_focus_area',
    category: 'productivity',
    kind: 'area',
    accent: '#7c3aed',
    name: {
      es: 'Bloques de Enfoque Profundo',
      en: 'Deep Work Focus Area',
      zh: '深度专注时长面积图',
    },
    subtitle: {
      es: 'Horas diarias sin interrupciones',
      en: 'Uninterrupted daily hours',
      zh: '每日无干扰深度专注小时',
    },
    unitSuffix: ' h',
    series: (lang) => [
      { label: lang === 'zh' ? '周一' : lang === 'en' ? 'Mon' : 'Lun', value: 4.5, color: '#7c3aed' },
      { label: lang === 'zh' ? '周二' : lang === 'en' ? 'Tue' : 'Mar', value: 5.8, color: '#7c3aed' },
      { label: lang === 'zh' ? '周三' : lang === 'en' ? 'Wed' : 'Mié', value: 6.2, color: '#7c3aed' },
      { label: lang === 'zh' ? '周四' : lang === 'en' ? 'Thu' : 'Jue', value: 5.1, color: '#7c3aed' },
      { label: lang === 'zh' ? '周五' : lang === 'en' ? 'Fri' : 'Vie', value: 6.7, color: '#7c3aed' },
    ],
  },
  {
    id: 'prod_time_pie',
    category: 'productivity',
    kind: 'pie',
    accent: '#059669',
    name: {
      es: 'Distribución por Proyecto',
      en: 'Project Time Share',
      zh: '项目工时占比饼图',
    },
    subtitle: {
      es: 'Porcentaje dedicado por iniciativa',
      en: 'Percentage per initiative',
      zh: '各项目精力分配比例',
    },
    unitSuffix: ' h',
    series: (lang) => [
      { label: lang === 'zh' ? '核心产品' : lang === 'en' ? 'Core App' : 'Producto Core', value: 44, color: PALETTE[0] },
      { label: lang === 'zh' ? '客户支持' : lang === 'en' ? 'Clients' : 'Clientes', value: 24, color: PALETTE[2] },
      { label: lang === 'zh' ? '研发实验' : lang === 'en' ? 'R&D' : 'I+D Labs', value: 18, color: PALETTE[1] },
      { label: lang === 'zh' ? '文档会议' : lang === 'en' ? 'Syncs' : 'Reuniones', value: 14, color: PALETTE[3] },
    ],
  },
  {
    id: 'prod_tasks_donut',
    category: 'productivity',
    kind: 'donut',
    accent: '#d97706',
    name: {
      es: 'Estado de Tareas (Donut)',
      en: 'Task Completion Donut',
      zh: '任务完成状态环形图',
    },
    subtitle: {
      es: 'Completadas, en revisión y pendientes',
      en: 'Done, in review and backlog',
      zh: '已完成、审核中与待处理分布',
    },
    unitSuffix: ' tasks',
    series: (lang) => [
      { label: lang === 'zh' ? '已完成' : lang === 'en' ? 'Done' : 'Completadas', value: 58, color: '#059669' },
      { label: lang === 'zh' ? '进行中' : lang === 'en' ? 'Active' : 'En curso', value: 24, color: '#0284c7' },
      { label: lang === 'zh' ? '待审核' : lang === 'en' ? 'Review' : 'Revisión', value: 11, color: '#d97706' },
      { label: lang === 'zh' ? '阻塞' : lang === 'en' ? 'Blocked' : 'Bloqueo', value: 7, color: '#e11d48' },
    ],
  },
  {
    id: 'prod_okr_hbar',
    category: 'productivity',
    kind: 'horizontal_bar',
    accent: '#0284c7',
    name: {
      es: 'Cumplimiento OKR por Área',
      en: 'Department OKR Progress',
      zh: '部门 OKR 达成率横条图',
    },
    subtitle: {
      es: 'Avance trimestral porcentual',
      en: 'Quarterly achievement rate',
      zh: '季度目标完成进度对比',
    },
    unitSuffix: '%',
    series: (lang) => [
      { label: lang === 'zh' ? '工程研发' : lang === 'en' ? 'Engineering' : 'Ingeniería', value: 91, color: PALETTE[0] },
      { label: lang === 'zh' ? '产品设计' : lang === 'en' ? 'Product' : 'Producto', value: 84, color: PALETTE[1] },
      { label: lang === 'zh' ? '增长营销' : lang === 'en' ? 'Growth' : 'Marketing', value: 77, color: PALETTE[2] },
      { label: lang === 'zh' ? '客户成功' : lang === 'en' ? 'Support' : 'Soporte', value: 95, color: PALETTE[3] },
    ],
  },
  {
    id: 'prod_pipeline_funnel',
    category: 'productivity',
    kind: 'funnel',
    accent: '#e11d48',
    name: {
      es: 'Embudo de Conversión Operativa',
      en: 'Workflow Conversion Funnel',
      zh: '业务转化漏斗图',
    },
    subtitle: {
      es: 'Desde captación hasta entrega final',
      en: 'From intake to final closure',
      zh: '从线索录入到最终交付转化',
    },
    series: (lang) => [
      { label: lang === 'zh' ? '总需求' : lang === 'en' ? 'Intake' : 'Prospectos', value: 1200, color: '#0284c7' },
      { label: lang === 'zh' ? '已评估' : lang === 'en' ? 'Qualified' : 'Calificados', value: 740, color: '#4f46e5' },
      { label: lang === 'zh' ? '提案中' : lang === 'en' ? 'Proposal' : 'Propuesta', value: 410, color: '#7c3aed' },
      { label: lang === 'zh' ? '已成交' : lang === 'en' ? 'Closed' : 'Cerrados', value: 195, color: '#059669' },
    ],
  },
  {
    id: 'prod_radar_team',
    category: 'productivity',
    kind: 'radar',
    accent: '#7c3aed',
    name: {
      es: 'Radar 360° de Productividad',
      en: '360° Productivity Radar',
      zh: '团队效率 360° 雷达图',
    },
    subtitle: {
      es: 'Calidad, rapidez, foco, orden y SLA',
      en: 'Quality, speed, focus, clarity & SLA',
      zh: '质量、速度、专注、协同与 SLA',
    },
    unitSuffix: '%',
    series: (lang) => [
      { label: lang === 'zh' ? '速度' : lang === 'en' ? 'Speed' : 'Velocidad', value: 88, color: '#0284c7' },
      { label: lang === 'zh' ? '质量' : lang === 'en' ? 'Quality' : 'Calidad', value: 93, color: '#0284c7' },
      { label: lang === 'zh' ? '专注' : lang === 'en' ? 'Focus' : 'Enfoque', value: 82, color: '#0284c7' },
      { label: 'SLA', value: 95, color: '#0284c7' },
      { label: lang === 'zh' ? '协同' : lang === 'en' ? 'Sync' : 'Equipo', value: 86, color: '#0284c7' },
    ],
  },
  {
    id: 'prod_efficiency_gauge',
    category: 'productivity',
    kind: 'gauge',
    accent: '#059669',
    name: {
      es: 'Velocímetro de Eficiencia Global',
      en: 'Global Efficiency Gauge',
      zh: '全局效率仪表盘',
    },
    subtitle: {
      es: 'Índice operativo en tiempo real',
      en: 'Live operational efficiency score',
      zh: '实时运营效率综合评分',
    },
    unitSuffix: '%',
    series: (lang) => [
      { label: lang === 'zh' ? '当前效率' : lang === 'en' ? 'Score' : 'Eficiencia', value: 87, color: '#059669' },
      { label: lang === 'zh' ? '目标基准' : lang === 'en' ? 'Target' : 'Meta', value: 90, color: '#0284c7' },
    ],
  },

  // =========================================================================
  // ACCOUNTING & FINANCE (11 - 20)
  // =========================================================================
  {
    id: 'acc_pnl_bars',
    category: 'accounting',
    kind: 'combo',
    accent: '#059669',
    name: {
      es: 'Estado de Resultados (P&L)',
      en: 'Profit & Loss (P&L) Summary',
      zh: '损益表 P&L 营收对比',
    },
    subtitle: {
      es: 'Ingresos brutos vs utilidad neta',
      en: 'Gross revenue vs net profit',
      zh: '总营收对比净利润',
    },
    unitPrefix: '$',
    series: () => [
      { label: 'Q1', value: 48500, secondaryValue: 16200, color: '#0284c7' },
      { label: 'Q2', value: 56400, secondaryValue: 20100, color: '#0284c7' },
      { label: 'Q3', value: 63800, secondaryValue: 24900, color: '#0284c7' },
      { label: 'Q4', value: 78200, secondaryValue: 31400, color: '#059669' },
    ],
  },
  {
    id: 'acc_cashflow_area',
    category: 'accounting',
    kind: 'area',
    accent: '#0284c7',
    name: {
      es: 'Flujo de Caja Mensual',
      en: 'Monthly Cash Flow',
      zh: '月度现金流趋势图',
    },
    subtitle: {
      es: 'Liquidez disponible neta por mes',
      en: 'Net available monthly liquidity',
      zh: '每月净现金流余额走势',
    },
    unitPrefix: '$',
    series: (lang) => [
      { label: lang === 'zh' ? '1月' : lang === 'en' ? 'Jan' : 'Ene', value: 18400, color: '#0284c7' },
      { label: lang === 'zh' ? '2月' : lang === 'en' ? 'Feb' : 'Feb', value: 21900, color: '#0284c7' },
      { label: lang === 'zh' ? '3月' : lang === 'en' ? 'Mar' : 'Mar', value: 19600, color: '#0284c7' },
      { label: lang === 'zh' ? '4月' : lang === 'en' ? 'Apr' : 'Abr', value: 26300, color: '#0284c7' },
      { label: lang === 'zh' ? '5月' : lang === 'en' ? 'May' : 'May', value: 32500, color: '#0284c7' },
      { label: lang === 'zh' ? '6月' : lang === 'en' ? 'Jun' : 'Jun', value: 37800, color: '#0284c7' },
    ],
  },
  {
    id: 'acc_waterfall_ebitda',
    category: 'accounting',
    kind: 'waterfall',
    accent: '#4f46e5',
    name: {
      es: 'Cascada EBITDA y Utilidad Neta',
      en: 'EBITDA & Net Profit Waterfall',
      zh: 'EBITDA 与净利润瀑布图',
    },
    subtitle: {
      es: 'De ventas totales a beneficio final',
      en: 'From top-line sales to bottom line',
      zh: '从营业收入到最终净利润拆解',
    },
    unitPrefix: '$',
    series: (lang) => [
      { label: lang === 'zh' ? '销售额' : lang === 'en' ? 'Sales' : 'Ventas', value: 80000, color: '#0284c7' },
      { label: lang === 'zh' ? '直接成本' : lang === 'en' ? 'COGS' : 'Costos', value: -28000, color: '#e11d48' },
      { label: lang === 'zh' ? '运营费' : lang === 'en' ? 'OPEX' : 'Gastos', value: -19000, color: '#d97706' },
      { label: lang === 'zh' ? '税费' : lang === 'en' ? 'Taxes' : 'Impuestos', value: -8200, color: '#e11d48' },
      { label: lang === 'zh' ? '净利润' : lang === 'en' ? 'Net' : 'Utilidad', value: 24800, color: '#059669' },
    ],
  },
  {
    id: 'acc_balance_stacked',
    category: 'accounting',
    kind: 'stacked_bar',
    accent: '#0891b2',
    name: {
      es: 'Balance General Estructural',
      en: 'Balance Sheet Structure',
      zh: '资产负债结构堆叠图',
    },
    subtitle: {
      es: 'Activos corrientes, pasivos y patrimonio',
      en: 'Assets, liabilities and equity mix',
      zh: '资产、负债与所有者权益结构',
    },
    unitPrefix: '$',
    series: (lang) => [
      { label: '2024', value: 112000, secondaryValue: 44000, color: '#0891b2' },
      { label: '2025', value: 145000, secondaryValue: 51000, color: '#0284c7' },
      { label: '2026', value: 192000, secondaryValue: 49000, color: '#059669' },
      { label: lang === 'zh' ? '预测' : lang === 'en' ? 'Proj' : 'Proy', value: 238000, secondaryValue: 52000, color: '#7c3aed' },
    ],
  },
  {
    id: 'acc_opex_donut',
    category: 'accounting',
    kind: 'donut',
    accent: '#e11d48',
    name: {
      es: 'Desglose de Gastos OPEX',
      en: 'Operating Expense Breakdown',
      zh: '运营支出 OPEX 占比环形图',
    },
    subtitle: {
      es: 'Nómina, infraestructura, marketing y legal',
      en: 'Payroll, cloud infra, marketing & legal',
      zh: '薪酬、云基础设施、营销与法务',
    },
    unitPrefix: '$',
    series: (lang) => [
      { label: lang === 'zh' ? '薪酬' : lang === 'en' ? 'Payroll' : 'Nómina', value: 21500, color: PALETTE[0] },
      { label: lang === 'zh' ? '云服务' : lang === 'en' ? 'Cloud' : 'Cloud/TI', value: 6800, color: PALETTE[1] },
      { label: lang === 'zh' ? '营销' : lang === 'en' ? 'Ads' : 'Marketing', value: 5400, color: PALETTE[3] },
      { label: lang === 'zh' ? '行政法务' : lang === 'en' ? 'Admin' : 'Legal/Adm', value: 3200, color: PALETTE[4] },
    ],
  },
  {
    id: 'acc_budget_vs_actual',
    category: 'accounting',
    kind: 'bar',
    accent: '#d97706',
    name: {
      es: 'Presupuesto vs Gasto Real',
      en: 'Budget vs Actual Spend',
      zh: '预算对比实际支出柱状图',
    },
    subtitle: {
      es: 'Control de desviación por centro de costo',
      en: 'Cost center variance tracker',
      zh: '各成本中心预算偏差监控',
    },
    unitPrefix: '$',
    series: (lang) => [
      { label: lang === 'zh' ? '软件' : lang === 'en' ? 'SaaS' : 'Software', value: 4200, secondaryValue: 4500, color: '#0284c7' },
      { label: lang === 'zh' ? '市场' : lang === 'en' ? 'Media' : 'Medios', value: 7800, secondaryValue: 7000, color: '#d97706' },
      { label: lang === 'zh' ? '物流' : lang === 'en' ? 'Logistics' : 'Logística', value: 5100, secondaryValue: 5600, color: '#059669' },
      { label: lang === 'zh' ? '差旅' : lang === 'en' ? 'Travel' : 'Viajes', value: 2900, secondaryValue: 3500, color: '#7c3aed' },
    ],
  },
  {
    id: 'acc_breakeven_line',
    category: 'accounting',
    kind: 'line',
    accent: '#059669',
    name: {
      es: 'Punto de Equilibrio (Break-Even)',
      en: 'Break-Even Revenue Curve',
      zh: '盈亏平衡点曲线图',
    },
    subtitle: {
      es: 'Ingresos acumulados frente a costos fijos',
      en: 'Cumulative revenue vs fixed cost floor',
      zh: '累计销售额跨越固定成本线',
    },
    unitPrefix: '$',
    series: (lang) => [
      { label: '100u', value: 12000, secondaryValue: 18000, color: '#e11d48' },
      { label: '250u', value: 24000, secondaryValue: 22000, color: '#d97706' },
      { label: '400u', value: 38000, secondaryValue: 27000, color: '#0284c7' },
      { label: '600u', value: 57000, secondaryValue: 34000, color: '#059669' },
      { label: '800u', value: 76000, secondaryValue: 41000, color: '#059669' },
    ],
  },
  {
    id: 'acc_ar_aging',
    category: 'accounting',
    kind: 'horizontal_bar',
    accent: '#e11d48',
    name: {
      es: 'Antigüedad Cuentas por Cobrar',
      en: 'Accounts Receivable Aging',
      zh: '应收账款账龄横条图',
    },
    subtitle: {
      es: 'Cartera vigente y vencida por días',
      en: 'Open invoices grouped by days due',
      zh: '按逾期天数统计待收款账龄',
    },
    unitPrefix: '$',
    series: (lang) => [
      { label: lang === 'zh' ? '0-30天' : '0-30 d', value: 34200, color: '#059669' },
      { label: lang === 'zh' ? '31-60天' : '31-60 d', value: 12400, color: '#0284c7' },
      { label: lang === 'zh' ? '61-90天' : '61-90 d', value: 5800, color: '#d97706' },
      { label: lang === 'zh' ? '90天+' : '+90 d', value: 2100, color: '#e11d48' },
    ],
  },
  {
    id: 'acc_margin_combo',
    category: 'accounting',
    kind: 'combo',
    accent: '#7c3aed',
    name: {
      es: 'Margen Bruto vs Margen Neto',
      en: 'Gross vs Net Margin (%)',
      zh: '毛利率与净利率对比图',
    },
    subtitle: {
      es: 'Rentabilidad porcentual por trimestre',
      en: 'Quarterly profitability ratio',
      zh: '各季度盈利比率趋势',
    },
    unitSuffix: '%',
    series: () => [
      { label: 'Q1', value: 64, secondaryValue: 28, color: '#7c3aed' },
      { label: 'Q2', value: 67, secondaryValue: 31, color: '#7c3aed' },
      { label: 'Q3', value: 70, secondaryValue: 35, color: '#7c3aed' },
      { label: 'Q4', value: 73, secondaryValue: 39, color: '#059669' },
    ],
  },
  {
    id: 'acc_roi_pie',
    category: 'accounting',
    kind: 'pie',
    accent: '#d97706',
    name: {
      es: 'Retorno de Inversión (ROI) por Canal',
      en: 'ROI Return by Capital Channel',
      zh: '各投资渠道 ROI 回报饼图',
    },
    subtitle: {
      es: 'Contribución neta por línea de capital',
      en: 'Net return share by asset bucket',
      zh: '按资产类别划分净收益贡献',
    },
    unitPrefix: '$',
    series: (lang) => [
      { label: lang === 'zh' ? 'SaaS 订阅' : lang === 'en' ? 'SaaS MRR' : 'Suscripciones', value: 46500, color: '#0284c7' },
      { label: lang === 'zh' ? '企业大单' : lang === 'en' ? 'Enterprise' : 'Empresas', value: 31200, color: '#7c3aed' },
      { label: lang === 'zh' ? '自动化' : lang === 'en' ? 'Automation' : 'Automatiz.', value: 19400, color: '#059669' },
      { label: lang === 'zh' ? '储备基金' : lang === 'en' ? 'Treasury' : 'Tesorería', value: 11800, color: '#d97706' },
    ],
  },
];

function colIndexToName(idx: number): string {
  let n = idx;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

/**
 * Extracts dynamic numerical rows from the active Spreadsheet sheet (or an explicit range like A2:C6)
 * when available, or falls back cleanly to the selected chart template's rich default dataset.
 */
export function buildChartSeriesFromSheet(
  template: SpreadsheetChartTemplateDef,
  lang: LangCode,
  cells: Record<string, string>,
  evaluateFn: (raw: string | undefined, cells: Record<string, string>) => string,
  useLiveCells: boolean,
  dataRange?: string
): ChartSeriesItem[] {
  if (!useLiveCells) return template.series(lang);

  let rStart = 1;
  let rEnd = 12;
  let cStart = 0;
  let cEnd = 5;

  if (dataRange) {
    const m = /^([A-Z]+)(\d+)\s*:\s*([A-Z]+)(\d+)$/i.exec(dataRange.trim());
    if (m) {
      const colToNum = (s: string) => {
        let c = 0;
        const u = s.toUpperCase();
        for (let i = 0; i < u.length; i++) c = c * 26 + (u.charCodeAt(i) - 64);
        return c - 1;
      };
      const c1 = colToNum(m[1]);
      const r1 = Number(m[2]) - 1;
      const c2 = colToNum(m[3]);
      const r2 = Number(m[4]) - 1;
      rStart = Math.max(0, Math.min(r1, r2));
      rEnd = Math.max(r1, r2);
      cStart = Math.max(0, Math.min(c1, c2));
      cEnd = Math.max(c1, c2);
    }
  }

  const extracted: ChartSeriesItem[] = [];
  for (let r = rStart; r <= rEnd; r++) {
    const firstColVal = evaluateFn(cells[`${colIndexToName(cStart)}${r + 1}`], cells).trim();
    const firstIsNum = firstColVal !== '' && Number.isFinite(Number(firstColVal));
    if (!firstIsNum && (!firstColVal || /^(total|subtotal|suma|periodo|period|item|concepto)$/i.test(firstColVal))) {
      continue;
    }

    const nums: number[] = [];
    const numStartCol = firstIsNum ? cStart : cStart + 1;
    for (let c = numStartCol; c <= cEnd; c++) {
      const raw = cells[`${colIndexToName(c)}${r + 1}`];
      const valStr = evaluateFn(raw, cells);
      const n = Number(valStr);
      if (valStr.trim() !== '' && Number.isFinite(n)) {
        nums.push(n);
      }
    }
    if (nums.length > 0) {
      extracted.push({
        label: (firstIsNum ? `#${r + 1}` : firstColVal).slice(0, 18),
        value: nums[0],
        secondaryValue: nums[1],
        color: PALETTE[extracted.length % PALETTE.length],
      });
    }
  }

  return extracted.length >= 1 ? extracted : template.series(lang);
}
