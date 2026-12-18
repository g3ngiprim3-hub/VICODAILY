import type {
  BrainAgentCheckpoint,
  BrainAgentMessage,
  BrainAgentSkill,
  LangCode,
  LocalAiConfig,
  MindMapBranchStyle,
  MindMapDoc,
  MindMapNode,
  MultiApiConfig,
  QuickBlockKind,
  SpreadsheetAttachedChart,
  SpreadsheetCellStyle,
  SpreadsheetDoc,
  SpreadsheetFloatingBlock,
  SpreadsheetNumberFormat,
} from '../types';
import { generateId } from './core';
import {
  ACCOUNTING_QUICK_BLOCKS,
  coordsToCellRef,
  findFirstEmptyRow,
} from './spreadsheetEngine';
import { SPREADSHEET_CHART_TEMPLATES } from '../data/spreadsheetCharts';
import {
  normalizeMultiApiConfig,
  runMultiApiCompletion,
  selectFusionExecutionOrder,
  type FusionTaskType,
} from './multiApi';
import {
  detectDeviceEnvironment,
  getActiveDownloadedLocalModel,
  normalizeLocalAiConfig,
  runLocalModelInference,
} from './localAi';

export interface AgentExecutionInput {
  prompt: string;
  lang: LangCode;
  multiApiConfig?: MultiApiConfig;
  localAiConfig?: LocalAiConfig;
  activeSpreadsheet?: SpreadsheetDoc;
  activeMindMap?: MindMapDoc;
  allSpreadsheets: SpreadsheetDoc[];
  allMindMaps: MindMapDoc[];
  airGap: boolean;
  preferredContext?: 'spreadsheet' | 'mindmap' | 'auto';
  activeSkills?: BrainAgentSkill[];
}

export interface AgentExecutionOutput {
  assistantMessage: BrainAgentMessage;
  checkpoint?: BrainAgentCheckpoint;
  updatedSpreadsheet?: SpreadsheetDoc;
  updatedMindMap?: MindMapDoc;
  updatedMultiApiConfig?: MultiApiConfig;
}

interface ParsedAiActionPayload {
  explanation?: string;
  sheetActions?: {
    title?: string;
    freezeTopRow?: boolean;
    quickBlock?: QuickBlockKind;
    chartTemplateId?: string;
    cells?: Record<string, string>;
    styles?: Record<string, SpreadsheetCellStyle>;
  };
  mindMapActions?: {
    title?: string;
    branchStyle?: MindMapBranchStyle;
    addNodes?: Array<{ text: string; parentText?: string; color?: string }>;
  };
}

const NODE_COLORS = ['#0284c7', '#4f46e5', '#059669', '#d97706', '#e11d48', '#7c3aed'];

function cloneSpreadsheets(list: SpreadsheetDoc[]): SpreadsheetDoc[] {
  return JSON.parse(JSON.stringify(list)) as SpreadsheetDoc[];
}

function cloneMindMaps(list: MindMapDoc[]): MindMapDoc[] {
  return JSON.parse(JSON.stringify(list)) as MindMapDoc[];
}

function inferTaskType(prompt: string, ctx?: 'spreadsheet' | 'mindmap' | 'auto'): FusionTaskType {
  const low = prompt.toLowerCase();
  if (ctx === 'mindmap' || /(mapa|nodo|rama|mind ?map|node|branch|脑图|思维导图|分支)/i.test(low)) {
    return 'mindmap';
  }
  if (
    ctx === 'spreadsheet' ||
    /(hoja|excel|tabla|celda|f[oó]rmula|suma|iva|margen|caja|presupuesto|factura|kpi|inventario|amortiz|gr[aá]fico|sheet|chart|spreadsheet|表格|预算|发票|图表)/i.test(
      low
    )
  ) {
    return 'spreadsheet';
  }
  return 'reasoning';
}

function applyQuickBlockToDoc(
  doc: SpreadsheetDoc,
  kind: QuickBlockKind,
  lang: LangCode
): { nextDoc: SpreadsheetDoc; startRef: string; label: string } {
  const tpl = ACCOUNTING_QUICK_BLOCKS.find((b) => b.kind === kind) || ACCOUNTING_QUICK_BLOCKS[0];
  const activeSheet =
    doc.sheets.find((s) => s.id === doc.activeSheetId) || doc.sheets[0];
  const freeRow = findFirstEmptyRow(activeSheet.cells, 0);
  const startRow = freeRow > 0 ? freeRow + 1 : 0;
  const built = tpl.buildRows(lang, startRow, 0);
  const startRef = coordsToCellRef(startRow, 0);

  const count =
    (activeSheet.attachedCharts?.length || 0) +
    (activeSheet.floatingBlocks?.length || 0) +
    (activeSheet.attachedMindMaps?.length || 0);

  const blk: SpreadsheetFloatingBlock = {
    id: generateId('fblk'),
    kind: tpl.kind,
    title: tpl.label[lang],
    startCell: startRef,
    x: 16 + (count % 2) * 460,
    y: 16 + Math.floor(count / 2) * 340,
    width: 440,
    height: 290,
    zIndex: count + 4,
    createdAt: Date.now(),
  };

  const nextDoc: SpreadsheetDoc = {
    ...doc,
    updatedAt: Date.now(),
    sheets: doc.sheets.map((s) =>
      s.id !== activeSheet.id
        ? s
        : {
            ...s,
            rows: Math.max(101, s.rows || 101, startRow + built.rowCount + 8),
            cols: Math.max(s.cols, built.colCount + 1),
            cells: { ...s.cells, ...built.cells },
            styles: { ...s.styles, ...built.styles },
            floatingBlocks: [...(s.floatingBlocks || []), blk],
          }
    ),
  };
  return { nextDoc, startRef, label: tpl.label[lang] };
}

function attachChartToDoc(
  doc: SpreadsheetDoc,
  templateId: string,
  lang: LangCode
): { nextDoc: SpreadsheetDoc; chartTitle: string } {
  const tpl =
    SPREADSHEET_CHART_TEMPLATES.find((t) => t.id === templateId) ||
    SPREADSHEET_CHART_TEMPLATES[0];
  const activeSheet =
    doc.sheets.find((s) => s.id === doc.activeSheetId) || doc.sheets[0];
  const count =
    (activeSheet.attachedCharts?.length || 0) +
    (activeSheet.floatingBlocks?.length || 0) +
    (activeSheet.attachedMindMaps?.length || 0);

  const chart: SpreadsheetAttachedChart = {
    id: generateId('schart'),
    templateId: tpl.id,
    title: tpl.name[lang],
    useLiveCells: true,
    x: 16 + (count % 2) * 460,
    y: 16 + Math.floor(count / 2) * 334,
    width: 446,
    height: 310,
    zIndex: count + 5,
    createdAt: Date.now(),
  };

  return {
    nextDoc: {
      ...doc,
      updatedAt: Date.now(),
      sheets: doc.sheets.map((s) =>
        s.id !== activeSheet.id
          ? s
          : { ...s, attachedCharts: [...(s.attachedCharts || []), chart] }
      ),
    },
    chartTitle: tpl.name[lang],
  };
}

function addMindMapBranches(
  map: MindMapDoc,
  branches: Array<{ text: string; parentText?: string; color?: string }>
): MindMapDoc {
  const nodes = map.nodes.map((n) => ({ ...n }));
  const root = nodes.find((n) => n.parentId === null) || nodes[0];
  if (!root) return map;

  for (const b of branches) {
    const parent =
      (b.parentText &&
        nodes.find((n) => n.text.toLowerCase().includes(b.parentText!.toLowerCase()))) ||
      root;
    const siblingCount = nodes.filter((n) => n.parentId === parent.id).length;
    const side = siblingCount % 2 === 0 ? 1 : -1;
    const rowStep = Math.floor(siblingCount / 2) - 1;
    const newNode: MindMapNode = {
      id: generateId('mmn'),
      parentId: parent.id,
      text: b.text.slice(0, 48),
      x: Math.round(parent.x + side * 235),
      y: Math.round(parent.y + rowStep * 92 + (siblingCount % 2 === 0 ? 20 : -20)),
      width: 158,
      height: 46,
      rotation: 0,
      color: b.color || NODE_COLORS[nodes.length % NODE_COLORS.length],
      shape: 'pill',
    };
    nodes.push(newNode);
  }

  return {
    ...map,
    nodes,
    updatedAt: Date.now(),
  };
}

function executeDeterministicLocalAction(
  input: AgentExecutionInput
): {
  explanation: string;
  actionsApplied: string[];
  updatedSpreadsheet?: SpreadsheetDoc;
  updatedMindMap?: MindMapDoc;
} {
  const { prompt, lang, activeSpreadsheet, activeMindMap, preferredContext } = input;
  const low = prompt.toLowerCase();
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const actionsApplied: string[] = [];
  let nextSheetDoc = activeSpreadsheet ? (JSON.parse(JSON.stringify(activeSpreadsheet)) as SpreadsheetDoc) : undefined;
  let nextMapDoc = activeMindMap ? (JSON.parse(JSON.stringify(activeMindMap)) as MindMapDoc) : undefined;

  const wantsMindMap =
    preferredContext === 'mindmap' ||
    /(mapa|nodo|rama|mind ?map|branch|node|脑图|思维导图|分支)/i.test(low);

  if (wantsMindMap && nextMapDoc) {
    // Extract custom topic or branch names from prompt if present
    const quoted = Array.from(prompt.matchAll(/["“«]([^"”»]+)["”»]/g)).map((m) => m[1].trim());
    let branches: Array<{ text: string }> = quoted.map((q) => ({ text: q }));
    if (branches.length === 0) {
      if (/(finanz|contab|venta|sales|finance|budget|财务)/i.test(low)) {
        branches = [
          { text: L('Ingresos Recurrentes', 'Recurring Revenue', '经常性收入') },
          { text: L('Control de Costes', 'Cost Control', '成本控制') },
          { text: L('Flujo de Caja Neto', 'Net Cash Flow', '净现金流') },
          { text: L('Margen & KPIs', 'Margin & KPIs', '利润率与 KPI') },
        ];
      } else {
        branches = [
          { text: L('Objetivos Clave', 'Key Objectives', '核心目标') },
          { text: L('Plan de Acción', 'Action Plan', '行动计划') },
          { text: L('Métricas de Éxito', 'Success Metrics', '成功指标') },
        ];
      }
    }
    nextMapDoc = addMindMapBranches(nextMapDoc, branches);
    actionsApplied.push(
      L(
        `+${branches.length} nodos añadidos en Mapa 4K "${nextMapDoc.title}"`,
        `+${branches.length} nodes added in 4K Map "${nextMapDoc.title}"`,
        `已向 4K 思维导图「${nextMapDoc.title}」添加 ${branches.length} 个分支`
      )
    );
  }

  const wantsSpreadsheet =
    !wantsMindMap ||
    preferredContext === 'spreadsheet' ||
    /(hoja|excel|tabla|caja|presupuesto|factura|iva|tax|inventario|amortiz|kpi|gr[aá]fic[oa]|chart|moneda|euro|d[oó]lar|margin|margen|spreadsheet|sheet|表格|现金流|预算|发票)/i.test(
      low
    );

  if (wantsSpreadsheet && nextSheetDoc) {
    let quickKind: QuickBlockKind | null = null;
    if (/(caja|cash ?flow|liquidez|现金流)/i.test(low)) quickKind = 'cashflow';
    else if (/(presupuesto|budget|gasto|预算)/i.test(low)) quickKind = 'budget';
    else if (/(factura|iva|tax|invoice|impuesto|发票)/i.test(low)) quickKind = 'invoice';
    else if (/(inventario|stock|almac[eé]n|inventory|库存)/i.test(low)) quickKind = 'inventory';
    else if (/(amortiz|pr[eé]stamo|loan|cuota|摊销)/i.test(low)) quickKind = 'amortization';
    else if (/(kpi|m[eé]trica|indicador|scorecard|指标)/i.test(low)) quickKind = 'kpi';

    if (quickKind) {
      const res = applyQuickBlockToDoc(nextSheetDoc, quickKind, lang);
      nextSheetDoc = res.nextDoc;
      actionsApplied.push(
        L(
          `Bloque "${res.label}" insertado en ${res.startRef}`,
          `Block "${res.label}" inserted at ${res.startRef}`,
          `已在 ${res.startRef} 插入「${res.label}」`
        )
      );
    }

    if (/(gr[aá]fic[oa]|chart|visual|dashboard|图表)/i.test(low)) {
      const tplId =
        quickKind === 'cashflow'
          ? 'acc_cashflow_area'
          : quickKind === 'budget'
          ? 'acc_budget_vs_actual'
          : quickKind === 'kpi'
          ? 'prod_okr_hbar'
          : 'acc_pnl_bars';
      const chRes = attachChartToDoc(nextSheetDoc, tplId, lang);
      nextSheetDoc = chRes.nextDoc;
      actionsApplied.push(
        L(
          `Gráfico flotante "${chRes.chartTitle}" agregado`,
          `Floating chart "${chRes.chartTitle}" attached`,
          `已添加浮动图表「${chRes.chartTitle}」`
        )
      );
    }

    // Currency switch request
    let reqFmt: SpreadsheetNumberFormat | null = null;
    if (/(euro|eur|€)/i.test(low)) reqFmt = 'currency_eur';
    else if (/(d[oó]lar|usd|\$)/i.test(low)) reqFmt = 'currency_usd';
    else if (/(hkd|hong kong)/i.test(low)) reqFmt = 'currency_hkd';
    else if (/(yuan|cny|rmb|¥)/i.test(low)) reqFmt = 'currency_cny';

    if (reqFmt) {
      const activeSheet =
        nextSheetDoc.sheets.find((s) => s.id === nextSheetDoc!.activeSheetId) ||
        nextSheetDoc.sheets[0];
      const nextStyles = { ...activeSheet.styles };
      for (const [k, raw] of Object.entries(activeSheet.cells)) {
        if (raw && (raw.startsWith('=') || Number.isFinite(Number(raw)))) {
          nextStyles[k] = { ...(nextStyles[k] || {}), numberFormat: reqFmt };
        }
      }
      nextSheetDoc = {
        ...nextSheetDoc,
        updatedAt: Date.now(),
        sheets: nextSheetDoc.sheets.map((s) =>
          s.id === activeSheet.id ? { ...s, styles: nextStyles } : s
        ),
      };
      actionsApplied.push(
        L(
          `Formato numérico actualizado a ${reqFmt}`,
          `Number format updated to ${reqFmt}`,
          `已更新货币格式 (${reqFmt})`
        )
      );
    }

    // Fallback: if user gave a general spreadsheet creation prompt without specific keyword
    if (actionsApplied.length === 0) {
      const res = applyQuickBlockToDoc(nextSheetDoc, 'kpi', lang);
      nextSheetDoc = res.nextDoc;
      const chRes = attachChartToDoc(nextSheetDoc, 'acc_pnl_bars', lang);
      nextSheetDoc = chRes.nextDoc;
      actionsApplied.push(
        L(
          `Tabla "${res.label}" (${res.startRef}) + gráfico "${chRes.chartTitle}" creados`,
          `Table "${res.label}" (${res.startRef}) + chart "${chRes.chartTitle}" built`,
          `已生成「${res.label}」(${res.startRef}) 与动态图表「${chRes.chartTitle}」`
        )
      );
    }
  }

  const explanation =
    actionsApplied.length > 0
      ? L(
          `Listo. He aplicado ${actionsApplied.length} acción(es) directamente sobre tu espacio de trabajo. Puedes revertir todo en 1 clic con el checkpoint.`,
          `Done. Applied ${actionsApplied.length} action(s) directly to your workspace. You can revert in 1 click using the checkpoint button.`,
          `已完成，已在工作区直接应用 ${actionsApplied.length} 项操作，可点击检查点一键撤销。`
        )
      : L(
          'Indícame qué bloque contable (flujo de caja, factura con IVA, presupuesto, KPIs), fórmulas o ramas de Mapa 4K deseas construir.',
          'Tell me which accounting block (cash flow, tax invoice, budget, KPIs), formulas, or 4K Mind Map branches you want to build.',
          '请告诉我需要生成的表格模块（现金流、含税发票、预算、KPI）或 4K 思维导图分支。'
        );

  return {
    explanation,
    actionsApplied,
    updatedSpreadsheet: nextSheetDoc,
    updatedMindMap: nextMapDoc,
  };
}

export async function runBrainAgentPrompt(
  input: AgentExecutionInput
): Promise<AgentExecutionOutput> {
  const {
    prompt,
    lang,
    multiApiConfig,
    localAiConfig,
    activeSpreadsheet,
    activeMindMap,
    allSpreadsheets,
    allMindMaps,
    airGap,
    preferredContext = 'auto',
    activeSkills = [],
  } = input;

  const enabledSkills = activeSkills.filter((s) => s.enabled && s.content.trim().length > 0);
  const buildSkillsPromptBlock = (skills: BrainAgentSkill[]): string => {
    if (skills.length === 0) return '';
    const maxTotalChars = 12000;
    const perSkillMax = Math.max(220, Math.floor(maxTotalChars / Math.max(1, skills.length)));
    const lines: string[] = [];
    let used = 0;
    for (const sk of skills) {
      const snippet = sk.content.trim().slice(0, perSkillMax);
      const block = `[Skill: ${sk.name} (.${sk.format})]${sk.description ? ` — ${sk.description}` : ''}\n${snippet}`;
      if (used + block.length > maxTotalChars) break;
      lines.push(block);
      used += block.length;
    }
    return lines.length > 0
      ? `\n\nActive User Skills (${lines.length}/${skills.length} applied — follow these instructions when relevant):\n${lines.join('\n\n')}`
      : '';
  };
  const activeSkillsNames = enabledSkills.map((s) => s.name);

  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const cfg = normalizeMultiApiConfig(multiApiConfig);
  const safeLocal = normalizeLocalAiConfig(localAiConfig);
  const downloadedLocal = getActiveDownloadedLocalModel(safeLocal);
  const deviceEnv = detectDeviceEnvironment();
  const taskType = inferTaskType(prompt, preferredContext);
  const hasLiveKeys = !airGap && selectFusionExecutionOrder(cfg, taskType).length > 0;
  const shouldUseRemoteApi = hasLiveKeys && !(safeLocal.preferLocalOverApi && downloadedLocal);

  // Always capture safety undo checkpoint BEFORE applying mutations
  const checkpoint: BrainAgentCheckpoint = {
    id: generateId('agcp'),
    label: prompt.slice(0, 46),
    target:
      activeSpreadsheet && activeMindMap
        ? 'both'
        : activeSpreadsheet
        ? 'spreadsheet'
        : 'mindmap',
    spreadsheetsSnapshot: cloneSpreadsheets(allSpreadsheets),
    mindmapsSnapshot: cloneMindMaps(allMindMaps),
    createdAt: Date.now(),
  };

  if (shouldUseRemoteApi) {
    const activeSheet =
      activeSpreadsheet?.sheets.find((s) => s.id === activeSpreadsheet.activeSheetId) ||
      activeSpreadsheet?.sheets[0];

    const systemPrompt = `You are VICO Brain Specialist AI Constructor for Spreadsheets (Accounting/Productivity/Formulas) and 4K Mind Maps.
Respond ONLY with valid JSON matching this schema (no markdown fences):
{
  "explanation": "Short clear confirmation in ${lang}",
  "sheetActions": {
    "title": "optional workbook title",
    "freezeTopRow": true,
    "quickBlock": "cashflow|budget|invoice|inventory|amortization|kpi (optional)",
    "chartTemplateId": "optional chart id from: acc_pnl_bars, acc_cashflow_area, prod_okr_hbar, acc_budget_vs_actual, acc_opex_donut",
    "cells": { "A1": "value or =SUM(B2:B4)" },
    "styles": { "A1": { "bold": true, "numberFormat": "currency_usd|currency_eur|percent|thousands" } }
  },
  "mindMapActions": {
    "branchStyle": "bezier|orthogonal|straight",
    "addNodes": [{ "text": "Branch label", "parentText": "optional parent match", "color": "#0284c7" }]
  }
}
Current sheet cells sample: ${JSON.stringify(activeSheet?.cells || {}).slice(0, 900)}
Current mindmap title: ${activeMindMap?.title || 'none'} (${activeMindMap?.nodes.length || 0} nodes)${buildSkillsPromptBlock(enabledSkills)}`;

    const completion = await runMultiApiCompletion(cfg, systemPrompt, prompt, taskType, airGap);
    if (completion.ok && completion.text.trim()) {
      try {
        const cleaned = completion.text
          .trim()
          .replace(/^```json\s*/i, '')
          .replace(/^```/, '')
          .replace(/```$/, '')
          .trim();
        const parsed = JSON.parse(cleaned) as ParsedAiActionPayload;
        const actionsApplied: string[] = [];
        let nextSheetDoc = activeSpreadsheet
          ? (JSON.parse(JSON.stringify(activeSpreadsheet)) as SpreadsheetDoc)
          : undefined;
        let nextMapDoc = activeMindMap
          ? (JSON.parse(JSON.stringify(activeMindMap)) as MindMapDoc)
          : undefined;

        if (parsed.sheetActions && nextSheetDoc) {
          const sa = parsed.sheetActions;
          if (sa.title) nextSheetDoc.title = sa.title;
          if (sa.quickBlock) {
            const qRes = applyQuickBlockToDoc(nextSheetDoc, sa.quickBlock, lang);
            nextSheetDoc = qRes.nextDoc;
            actionsApplied.push(`${qRes.label} (${qRes.startRef})`);
          }
          if (sa.cells || sa.styles || sa.freezeTopRow !== undefined) {
            const targetSheet =
              nextSheetDoc.sheets.find((s) => s.id === nextSheetDoc!.activeSheetId) ||
              nextSheetDoc.sheets[0];
            nextSheetDoc = {
              ...nextSheetDoc,
              updatedAt: Date.now(),
              sheets: nextSheetDoc.sheets.map((s) =>
                s.id !== targetSheet.id
                  ? s
                  : {
                      ...s,
                      freezeTopRow: sa.freezeTopRow ?? s.freezeTopRow,
                      cells: { ...s.cells, ...(sa.cells || {}) },
                      styles: { ...s.styles, ...(sa.styles || {}) },
                    }
              ),
            };
            const cellCount = Object.keys(sa.cells || {}).length;
            if (cellCount > 0) actionsApplied.push(`${cellCount} ${L('celdas', 'cells', '个单元格')}`);
          }
          if (sa.chartTemplateId) {
            const chRes = attachChartToDoc(nextSheetDoc, sa.chartTemplateId, lang);
            nextSheetDoc = chRes.nextDoc;
            actionsApplied.push(chRes.chartTitle);
          }
        }

        if (parsed.mindMapActions && nextMapDoc) {
          const ma = parsed.mindMapActions;
          if (ma.branchStyle) nextMapDoc.branchStyle = ma.branchStyle;
          if (ma.addNodes && ma.addNodes.length > 0) {
            nextMapDoc = addMindMapBranches(nextMapDoc, ma.addNodes);
            actionsApplied.push(`+${ma.addNodes.length} ${L('nodos', 'nodes', '个节点')}`);
          }
        }

        const didMutate = actionsApplied.length > 0;
        return {
          assistantMessage: {
            id: generateId('agmsg'),
            role: 'assistant',
            text:
              parsed.explanation ||
              L('Acciones aplicadas correctamente.', 'Actions applied cleanly.', '操作已成功应用。'),
            providerUsed: completion.providerName,
            modelVersionUsed: completion.modelVersion,
            failoverTrace:
              activeSkillsNames.length > 0
                ? [
                    ...(completion.failoverTrace || []),
                    `${L('Skills', 'Skills', '技能')}: ${activeSkillsNames.slice(0, 8).join(', ')}${activeSkillsNames.length > 8 ? ` (+${activeSkillsNames.length - 8})` : ''}`,
                  ]
                : completion.failoverTrace,
            actionsApplied,
            checkpointId: didMutate ? checkpoint.id : undefined,
            createdAt: Date.now(),
          },
          checkpoint: didMutate ? checkpoint : undefined,
          updatedSpreadsheet: nextSheetDoc,
          updatedMindMap: nextMapDoc,
          updatedMultiApiConfig: completion.updatedConfig,
        };
      } catch {
        // If remote response wasn't JSON, surface text cleanly alongside local fallback notice
        const local = executeDeterministicLocalAction(input);
        const didMutate = local.actionsApplied.length > 0;
        return {
          assistantMessage: {
            id: generateId('agmsg'),
            role: 'assistant',
            text: completion.text.slice(0, 600),
            providerUsed: completion.providerName,
            modelVersionUsed: completion.modelVersion,
            failoverTrace: completion.failoverTrace,
            actionsApplied: local.actionsApplied,
            checkpointId: didMutate ? checkpoint.id : undefined,
            createdAt: Date.now(),
          },
          checkpoint: didMutate ? checkpoint : undefined,
          updatedSpreadsheet: didMutate ? local.updatedSpreadsheet : undefined,
          updatedMindMap: didMutate ? local.updatedMindMap : undefined,
          updatedMultiApiConfig: completion.updatedConfig,
        };
      }
    }
  }

  // Local Model / Deterministic Local Specialist Engine (100% offline or Local-first)
  const local = executeDeterministicLocalAction(input);
  const didMutate = local.actionsApplied.length > 0;

  let localInsightSuffix = '';
  if (downloadedLocal && deviceEnv.supportsLocalExecution) {
    const activeSheet =
      activeSpreadsheet?.sheets.find((s) => s.id === activeSpreadsheet.activeSheetId) ||
      activeSpreadsheet?.sheets[0];
    const sampleValues = Object.values(activeSheet?.cells || {})
      .slice(0, 12)
      .join(' ');
    const modelNote = runLocalModelInference({
      instruction: prompt,
      contextText: sampleValues,
      spec: downloadedLocal.spec,
      lang,
    });
    localInsightSuffix = `\n${modelNote}`;
  }

  const usingDownloaded = Boolean(downloadedLocal && deviceEnv.supportsLocalExecution);
  const providerLabel = usingDownloaded
    ? `${downloadedLocal!.spec.name} (Local · ${downloadedLocal!.spec.profile === 'desktop' ? 'PC' : 'Mobile'})`
    : L('Motor Especialista VICO', 'VICO Local Specialist', 'VICO 本地专家引擎');
  const modelVersionLabel = usingDownloaded
    ? downloadedLocal!.spec.version
    : 'specialist-builder-v1';

  const trace: string[] = [];
  if (usingDownloaded) {
    trace.push(
      L(
        `Ejecutando en dispositivo (${deviceEnv.deviceKindLabel.es}) · Sin envío a la nube`,
        `Running on-device (${deviceEnv.deviceKindLabel.en}) · Zero cloud transfer`,
        `设备本地运行 (${deviceEnv.deviceKindLabel.zh}) · 零云端上传`
      )
    );
  } else if (airGap) {
    trace.push(
      L(
        'Modo Air-Gap activo (ejecución local)',
        'Air-Gap active (local mode)',
        '离线气隙模式（本地执行）'
      )
    );
  } else if (!hasLiveKeys) {
    trace.push(
      L(
        'Sin claves Multi-API activas · Usando motor constructor local (puedes descargar un modelo en Ajustes)',
        'No active Multi-API key · Using local constructor engine (download a model in Settings)',
        '未配置外部 Multi-API 密钥 · 使用本地引擎（可在设置中下载本地模型）'
      )
    );
  }
  if (activeSkillsNames.length > 0) {
    trace.push(
      `${L('Skills aplicadas', 'Skills applied', '已应用技能')} (${activeSkillsNames.length}): ${activeSkillsNames.slice(0, 8).join(', ')}${activeSkillsNames.length > 8 ? ` (+${activeSkillsNames.length - 8})` : ''}`
    );
  }

  return {
    assistantMessage: {
      id: generateId('agmsg'),
      role: 'assistant',
      text: `${local.explanation}${localInsightSuffix}`,
      providerUsed: providerLabel,
      modelVersionUsed: modelVersionLabel,
      failoverTrace: trace,
      actionsApplied: local.actionsApplied,
      checkpointId: didMutate ? checkpoint.id : undefined,
      createdAt: Date.now(),
    },
    checkpoint: didMutate ? checkpoint : undefined,
    updatedSpreadsheet: didMutate ? local.updatedSpreadsheet : undefined,
    updatedMindMap: didMutate ? local.updatedMindMap : undefined,
  };
}
