import type { LangCode, MindMapBranchStyle, MindMapNode, MindMapNodeShape } from '../types';

export interface MindMapTemplateDef {
  id: string;
  name: string;
  category: string;
  branchStyle: MindMapBranchStyle;
  accent: string;
  buildNodes: () => MindMapNode[];
}

interface BranchSpec {
  label: string;
  color: string;
  shape?: MindMapNodeShape;
  children: string[];
}

function makeRadialNodes(
  rootTitle: string,
  rootColor: string,
  branches: BranchSpec[],
  prefix: string
): MindMapNode[] {
  const nodes: MindMapNode[] = [
    {
      id: `${prefix}_root`,
      parentId: null,
      text: rootTitle,
      x: 520,
      y: 340,
      width: 196,
      height: 68,
      rotation: 0,
      color: rootColor,
      shape: 'card',
      fontSize: 16,
    },
  ];

  const total = Math.max(1, branches.length);
  branches.forEach((b, idx) => {
    const angle = (idx / total) * Math.PI * 2 - Math.PI / 2;
    const rx = 250;
    const ry = 190;
    const bx = Math.round(520 + Math.cos(angle) * rx);
    const by = Math.round(340 + Math.sin(angle) * ry);
    const bId = `${prefix}_b_${idx}`;

    nodes.push({
      id: bId,
      parentId: `${prefix}_root`,
      text: b.label,
      x: bx,
      y: by,
      width: 158,
      height: 52,
      rotation: 0,
      color: b.color,
      shape: b.shape || 'pill',
      fontSize: 13,
    });

    b.children.forEach((ch, cIdx) => {
      const spread = (cIdx - (b.children.length - 1) / 2) * 0.42;
      const cAngle = angle + spread;
      const cx = Math.round(bx + Math.cos(cAngle) * 185);
      const cy = Math.round(by + Math.sin(cAngle) * 115);
      nodes.push({
        id: `${bId}_c_${cIdx}`,
        parentId: bId,
        text: ch,
        x: cx,
        y: cy,
        width: 140,
        height: 44,
        rotation: 0,
        color: b.color,
        shape: 'card',
        fontSize: 12,
      });
    });
  });

  return nodes;
}

export function getMindMapTemplates(lang: LangCode): MindMapTemplateDef[] {
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const specs: Array<{
    id: string;
    name: string;
    category: string;
    branchStyle: MindMapBranchStyle;
    rootColor: string;
    rootTitle: string;
    branches: BranchSpec[];
  }> = [
    {
      id: 'strategy_2026',
      name: L('Plan Estratégico 2026', '2026 Strategic Roadmap', '2026 战略规划'),
      category: L('Negocios', 'Business', '商业'),
      branchStyle: 'bezier',
      rootColor: '#0284c7',
      rootTitle: L('Estrategia 2026', 'Strategy 2026', '2026 战略中心'),
      branches: [
        { label: L('Visión y Metas', 'Vision & Goals', '愿景与目标'), color: '#0284c7', children: [L('Cuota +35%', 'Share +35%', '份额 +35%'), L('Expansión LatAm', 'Global Launch', '全球拓展')] },
        { label: L('Producto Core', 'Core Product', '核心产品'), color: '#7c3aed', children: [L('VICO Sync', 'Cloud Sync', '云同步'), L('IA Offline', 'Offline AI', '离线 AI')] },
        { label: L('Operaciones', 'Operations', '运营'), color: '#059669', children: [L('Automatización', 'Automation', '自动化'), L('SLA 99.9%', '99.9% SLA', '99.9% 可用性')] },
        { label: L('Finanzas', 'Finance', '财务'), color: '#d97706', children: [L('Margen Neto', 'Net Margin', '净利润'), L('Flujo Caja', 'Cashflow', '现金流')] },
      ],
    },
    {
      id: 'product_launch',
      name: L('Lanzamiento de Producto', 'Product Launch', '产品发布'),
      category: L('Producto', 'Product', '产品'),
      branchStyle: 'bezier',
      rootColor: '#7c3aed',
      rootTitle: L('Lanzamiento v2.0', 'Launch v2.0', 'v2.0 发布'),
      branches: [
        { label: L('Pre-Lanzamiento', 'Pre-Launch', '预热准备'), color: '#7c3aed', children: [L('Beta Cerrada', 'Closed Beta', '内测'), L('Press Kit', 'Press Kit', '媒体包')] },
        { label: L('Día D', 'Launch Day', '上线日'), color: '#e11d48', children: [L('Keynote', 'Live Demo', '发布会'), L('Product Hunt', 'Store Drop', '应用上架')] },
        { label: L('Retención', 'Retention', '留存'), color: '#0284c7', children: [L('Onboarding', 'Onboarding', '引导流程'), L('Webhooks', 'Feedback Loop', '反馈闭环')] },
      ],
    },
    {
      id: 'saas_arch',
      name: L('Arquitectura Software', 'System Architecture', '系统架构'),
      category: L('Tech', 'Tech', '技术'),
      branchStyle: 'orthogonal',
      rootColor: '#0f766e',
      rootTitle: L('Arquitectura App', 'App Architecture', '应用架构'),
      branches: [
        { label: 'Frontend PWA', color: '#0284c7', shape: 'hexagon', children: ['React + Vite', 'IndexedDB Vault', 'Service Worker'] },
        { label: 'Cloud & Auth', color: '#4f46e5', shape: 'hexagon', children: ['Google OAuth', 'Firestore Rules', 'WebRTC P2P'] },
        { label: L('Seguridad', 'Security', '安全'), color: '#059669', shape: 'diamond', children: ['Air-Gap 0%', 'RBAC Roles', 'Backups x5'] },
      ],
    },
    {
      id: 'study_master',
      name: L('Mapa de Estudio y Exámenes', 'Study & Exam Map', '学习考试地图'),
      category: L('Educación', 'Education', '教育'),
      branchStyle: 'bezier',
      rootColor: '#2563eb',
      rootTitle: L('Tema Principal', 'Core Subject', '核心学科'),
      branches: [
        { label: L('Conceptos Clave', 'Key Concepts', '核心概念'), color: '#2563eb', children: [L('Definición A', 'Concept A', '概念 A'), L('Fórmulas', 'Formulas', '关键公式')] },
        { label: L('Casos Prácticos', 'Case Studies', '实战案例'), color: '#10b981', children: [L('Ejemplo 1', 'Case 1', '案例 1'), L('Ejemplo 2', 'Case 2', '案例 2')] },
        { label: L('Repaso Activo', 'Active Recall', '主动复习'), color: '#f59e0b', children: ['Flashcards', L('Simulacro', 'Mock Test', '模拟测试')] },
      ],
    },
    {
      id: 'weekly_sprint',
      name: L('Sprint Semanal Ágil', 'Weekly Agile Sprint', '每周敏捷冲刺'),
      category: L('Agile', 'Agile', '敏捷'),
      branchStyle: 'orthogonal',
      rootColor: '#059669',
      rootTitle: L('Sprint #14', 'Sprint #14', '第 14 周冲刺'),
      branches: [
        { label: 'Backlog', color: '#64748b', children: [L('Historia #1', 'Story #1', '需求 #1'), L('Historia #2', 'Story #2', '需求 #2')] },
        { label: L('En Progreso', 'In Progress', '进行中'), color: '#0284c7', children: [L('UI Móvil', 'Mobile UI', '移动端界面'), L('Tests E2E', 'E2E Tests', '端到端测试')] },
        { label: L('Completado', 'Done', '已完成'), color: '#16a34a', children: [L('Deploy Verde', 'Green Build', '构建通过')] },
      ],
    },
    {
      id: 'ai_workflow',
      name: L('Flujo de Trabajo AI', 'AI Workflow Engine', 'AI 工作流'),
      category: 'AI',
      branchStyle: 'bezier',
      rootColor: '#9333ea',
      rootTitle: L('Motor Brain AI', 'Brain AI Hub', 'Brain AI 引擎'),
      branches: [
        { label: L('Entrada Voz/Texto', 'Multimodal Input', '语音/文本输入'), color: '#9333ea', children: [L('ES / EN / ZH', 'Voice NLP', '三语识别'), L('Adjuntos 4K', 'Files & PNG', '文件附件')] },
        { label: L('Procesamiento', 'Reasoning', '智能处理'), color: '#2563eb', children: [L('Extractores', 'NLP Parsers', '意图解析'), L('Hojas Excel', 'Spreadsheets', '电子表格')] },
        { label: L('Salida', 'Outputs', '多端输出'), color: '#0d9488', children: [L('Alarmas', 'Alarms', '闹钟'), L('Mapas 4K', '4K Mind Maps', '4K 脑图')] },
      ],
    },
    {
      id: 'finance_budget',
      name: L('Presupuesto Financiero', 'Financial Budget', '财务预算'),
      category: L('Finanzas', 'Finance', '财务'),
      branchStyle: 'straight',
      rootColor: '#16a34a',
      rootTitle: L('Finanzas Mensuales', 'Monthly Finance', '月度财务'),
      branches: [
        { label: L('Ingresos', 'Income', '收入'), color: '#16a34a', children: [L('Principal', 'Primary', '主业'), L('Inversiones', 'Dividends', '投资')] },
        { label: L('Gastos Fijos', 'Fixed Costs', '固定支出'), color: '#ea580c', children: [L('Vivienda', 'Housing', '住房'), L('Servicios', 'Utilities', '水电网')] },
        { label: L('Ahorro e Inversión', 'Savings', '储蓄投资'), color: '#0284c7', children: [L('Fondo Emergencia', 'Emergency Fund', '应急基金'), L('Índice Global', 'Index ETF', '指数基金')] },
      ],
    },
    {
      id: 'content_calendar',
      name: L('Calendario de Contenido', 'Content Strategy Map', '内容创作矩阵'),
      category: 'Marketing',
      branchStyle: 'bezier',
      rootColor: '#e11d48',
      rootTitle: L('Ecosistema Media', 'Media Hub', '内容矩阵'),
      branches: [
        { label: 'YouTube / Video', color: '#e11d48', children: [L('Tutoriales', 'Tutorials', '教程'), 'Shorts'] },
        { label: 'Newsletter / RSS', color: '#2563eb', children: [L('Resumen Semanal', 'Weekly Digest', '每周精选'), L('Casos Reales', 'Case Deep-Dives', '深度案例')] },
        { label: L('Comunidad', 'Community', '社群'), color: '#7c3aed', children: [L('Salas en Vivo', 'Live Rooms', '直播讨论')] },
      ],
    },
    {
      id: 'health_habits',
      name: L('Salud, Sueño y Fitness', 'Health & Habits', '健康与习惯'),
      category: L('Personal', 'Wellness', '健康'),
      branchStyle: 'bezier',
      rootColor: '#0d9488',
      rootTitle: L('Bienestar Integral', 'Daily Wellness', '全面健康'),
      branches: [
        { label: L('Energía & Sueño', 'Sleep Cycle', '睡眠周期'), color: '#4f46e5', children: [L('Dormir 23:00', 'Sleep 11PM', '23:00 入睡'), L('Sin pantallas', 'No Screens', '睡前无屏幕')] },
        { label: L('Entrenamiento', 'Training', '运动锻炼'), color: '#059669', children: [L('Fuerza 3x', 'Strength 3x', '力量训练'), L('Cardio 8k pasos', '8k Steps', '8000 步')] },
        { label: L('Nutrición', 'Nutrition', '饮食营养'), color: '#d97706', children: [L('2.5L Agua', '2.5L Water', '2.5L 饮水'), L('Proteína', 'High Protein', '高蛋白')] },
      ],
    },
    {
      id: 'okr_goals',
      name: L('Objetivos Trimestrales OKR', 'Quarterly OKRs', '季度 OKR 目标'),
      category: L('Negocios', 'Business', '管理'),
      branchStyle: 'orthogonal',
      rootColor: '#4f46e5',
      rootTitle: 'OKRs Q1-Q4',
      branches: [
        { label: 'Objetivo 1', color: '#4f46e5', children: ['KR1: NPS > 70', 'KR2: Churn < 2%'] },
        { label: 'Objetivo 2', color: '#0284c7', children: ['KR1: +40% DAU', 'KR2: Sync < 200ms'] },
        { label: 'Objetivo 3', color: '#059669', children: ['KR1: Zero Downtime', 'KR2: Audit 100%'] },
      ],
    },
    {
      id: 'book_summary',
      name: L('Resumen de Libro', 'Book Notes Map', '读书笔记'),
      category: L('Educación', 'Reading', '阅读'),
      branchStyle: 'bezier',
      rootColor: '#b45309',
      rootTitle: L('Título del Libro', 'Book Title', '书籍标题'),
      branches: [
        { label: L('Tesis Central', 'Core Thesis', '核心论点'), color: '#b45309', children: [L('Capítulo 1-3', 'Chapters 1-3', '第 1-3 章'), L('Cita Favorita', 'Key Quote', '金句摘录')] },
        { label: L('Modelos Mentales', 'Mental Models', '思维模型'), color: '#0284c7', children: [L('Principio 80/20', '80/20 Rule', '二八法则')] },
        { label: L('Acciones', 'Action Items', '行动清单'), color: '#16a34a', children: [L('Aplicar Hoy', 'Apply Today', '今日实践')] },
      ],
    },
    {
      id: 'project_risk',
      name: L('Matriz de Riesgos', 'Risk & Decision Matrix', '风险评估矩阵'),
      category: L('Gestión', 'PMO', '管理'),
      branchStyle: 'straight',
      rootColor: '#dc2626',
      rootTitle: L('Análisis de Riesgos', 'Risk Matrix', '风险控制中心'),
      branches: [
        { label: L('Impacto Alto', 'High Impact', '高影响'), color: '#dc2626', shape: 'diamond', children: [L('Plan Contingencia', 'Mitigation Plan', '应急预案'), L('Responsable', 'Owner', '第一责任人')] },
        { label: L('Técnico', 'Technical', '技术风险'), color: '#d97706', children: [L('Latencia Red', 'Network Loss', '断网容灾'), L('Backups', 'Restore x5', '5点恢复')] },
        { label: L('Seguridad', 'Security', '安全合规'), color: '#0284c7', children: [L('Acceso Google', 'Auth Gate', 'Google 鉴权')] },
      ],
    },
    {
      id: 'startup_pitch',
      name: L('Pitch Deck Startup', 'Startup Pitch Map', '创业路演'),
      category: L('Negocios', 'Startup', '创业'),
      branchStyle: 'bezier',
      rootColor: '#0284c7',
      rootTitle: 'Startup Pitch',
      branches: [
        { label: L('Problema', 'Problem', '痛点问题'), color: '#e11d48', children: [L('Fricción actual', 'Market Gap', '行业空白')] },
        { label: L('Solución', 'Solution', '解决方案'), color: '#0284c7', children: [L('Producto 10x', '10x Faster', '十倍效率')] },
        { label: L('Tracción', 'Traction', '增长数据'), color: '#16a34a', children: ['MRR +22%', 'LTV / CAC 5x'] },
        { label: L('Equipo & Ronda', 'Team & Ask', '团队与融资'), color: '#7c3aed', children: ['Seed Round'] },
      ],
    },
    {
      id: 'meeting_notes',
      name: L('Acta de Reunión Ejecutiva', 'Executive Meeting', '会议纪要'),
      category: L('Equipo', 'Team', '协作'),
      branchStyle: 'orthogonal',
      rootColor: '#334155',
      rootTitle: L('Reunión Equipo', 'Team Sync', '团队周会'),
      branches: [
        { label: L('Agenda', 'Agenda', '议程'), color: '#0284c7', children: [L('Revisión KPIs', 'KPI Review', 'KPI 回顾'), L('Bloqueos', 'Blockers', '阻塞问题')] },
        { label: L('Decisiones', 'Decisions', '决议'), color: '#059669', children: [L('Aprobar Diseño', 'Approve Spec', '方案通过')] },
        { label: L('Próximos Pasos', 'Next Steps', '下一步'), color: '#d97706', children: [L('Fecha Límite: Viernes', 'Due Friday', '周五截止')] },
      ],
    },
    {
      id: 'marketing_funnel',
      name: L('Embudo Growth & SEO', 'Growth & SEO Funnel', '增长与 SEO 漏斗'),
      category: 'Marketing',
      branchStyle: 'bezier',
      rootColor: '#db2777',
      rootTitle: L('Embudo Growth', 'Growth Funnel', '增长漏斗'),
      branches: [
        { label: L('Atracción (TOFU)', 'Awareness', '拉新引流'), color: '#db2777', children: ['SEO Orgánico', 'Social Clips'] },
        { label: L('Activación (MOFU)', 'Activation', '激活转化'), color: '#7c3aed', children: ['Lead Magnet', 'Demo Interactiva'] },
        { label: L('Conversión (BOFU)', 'Revenue', '付费变现'), color: '#059669', children: ['Plan Pro', 'Referidos'] },
      ],
    },
    {
      id: 'event_planner',
      name: L('Planificador de Evento', 'Event & Conference', '活动策划'),
      category: L('Eventos', 'Events', '活动'),
      branchStyle: 'bezier',
      rootColor: '#0891b2',
      rootTitle: L('Evento Anual', 'Annual Summit', '年度峰会'),
      branches: [
        { label: L('Logística', 'Logistics', '场地物料'), color: '#0891b2', children: [L('Recinto & Audio', 'Venue & AV', '场馆视听'), 'Catering'] },
        { label: L('Ponentes', 'Speakers', '嘉宾'), color: '#7c3aed', children: ['Keynote #1', L('Panel Q&A', 'Q&A Panel', '圆桌问答')] },
        { label: L('Registro', 'Ticketing', '报名签到'), color: '#16a34a', children: ['QR Check-in'] },
      ],
    },
    {
      id: 'bug_triage',
      name: L('Análisis Causa Raíz', 'Root Cause Debug', '根因排查'),
      category: L('Tech', 'Engineering', '研发'),
      branchStyle: 'orthogonal',
      rootColor: '#b91c1c',
      rootTitle: L('Causa Raíz', 'Root Cause', '故障根因'),
      branches: [
        { label: L('Síntomas', 'Symptoms', '现象'), color: '#dc2626', children: ['Logs & Trace', L('Reproducción', 'Repro Steps', '复现步骤')] },
        { label: L('Hipótesis', 'Hypotheses', '假设'), color: '#d97706', children: ['Cache Stale', 'Auth Token'] },
        { label: L('Fix & Prevención', 'Fix & Guard', '修复预防'), color: '#16a34a', children: ['Unit Test', 'Hotfix Deploy'] },
      ],
    },
    {
      id: 'career_growth',
      name: L('Árbol de Habilidades', 'Career Skill Tree', '职业技能树'),
      category: L('Personal', 'Career', '成长'),
      branchStyle: 'bezier',
      rootColor: '#6d28d9',
      rootTitle: L('Plan Carrera', 'Skill Tree', '职业发展'),
      branches: [
        { label: L('Hard Skills', 'Core Craft', '专业硬实力'), color: '#6d28d9', children: ['TypeScript', 'System Design', 'AI Engineering'] },
        { label: L('Soft Skills', 'Leadership', '软实力'), color: '#0284c7', children: [L('Comunicación', 'Storytelling', '沟通表达'), L('Mentoría', 'Mentorship', '团队指导')] },
        { label: L('Portafolio', 'Portfolio', '作品集'), color: '#059669', children: ['Open Source'] },
      ],
    },
    {
      id: 'travel_itinerary',
      name: L('Itinerario de Viaje', 'Travel Planner', '旅行规划'),
      category: L('Viajes', 'Travel', '旅行'),
      branchStyle: 'bezier',
      rootColor: '#0284c7',
      rootTitle: L('Viaje 2026', 'Trip 2026', '2026 行程'),
      branches: [
        { label: L('Vuelos & Hotel', 'Flights & Stay', '交通住宿'), color: '#0284c7', children: [L('Boarding Pass', 'Check-in', '登机牌'), L('Hotel Centro', 'Downtown Hotel', '市中心酒店')] },
        { label: L('Ruta Diaria', 'Daily Route', '每日路线'), color: '#059669', children: [L('Día 1: Centro', 'Day 1: Old Town', '第1天 市区'), L('Día 2: Museo', 'Day 2: Museum', '第2天 博物馆')] },
        { label: L('Equipaje', 'Packing List', '行李清单'), color: '#d97706', children: [L('Pasaporte', 'Passport', '护照'), L('Adaptador', 'Power Adapter', '转换插头')] },
      ],
    },
    {
      id: 'blank_canvas',
      name: L('Lienzo Radial Libre', 'Blank Radial Canvas', '自由空白脑图'),
      category: L('Libre', 'Custom', '自由'),
      branchStyle: 'bezier',
      rootColor: '#4f46e5',
      rootTitle: L('Idea Central', 'Central Idea', '核心主题'),
      branches: [
        { label: L('Rama 1', 'Branch 1', '分支 1'), color: '#0284c7', children: [L('Subtema 1', 'Subtopic 1', '子主题 1')] },
        { label: L('Rama 2', 'Branch 2', '分支 2'), color: '#10b981', children: [L('Subtema 2', 'Subtopic 2', '子主题 2')] },
        { label: L('Rama 3', 'Branch 3', '分支 3'), color: '#f59e0b', children: [] },
      ],
    },
  ];

  return specs.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category,
    branchStyle: s.branchStyle,
    accent: s.rootColor,
    buildNodes: () => makeRadialNodes(s.rootTitle, s.rootColor, s.branches, s.id),
  }));
}
