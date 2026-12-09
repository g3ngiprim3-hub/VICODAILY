import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  RotateCcw,
  Send,
  Settings2,
  Sparkles,
} from 'lucide-react';
import type {
  BrainAgentCheckpoint,
  BrainAgentMessage,
  LangCode,
  LocalAiConfig,
  MindMapDoc,
  MultiApiConfig,
  SpreadsheetDoc,
} from '../types';
import {
  getActiveProviderSummary,
  normalizeMultiApiConfig,
} from '../utils/multiApi';
import {
  getActiveDownloadedLocalModel,
  normalizeLocalAiConfig,
} from '../utils/localAi';
import { runBrainAgentPrompt } from '../utils/brainAgent';

interface BrainAgentChatProps {
  lang: LangCode;
  multiApiConfig?: MultiApiConfig;
  localAiConfig?: LocalAiConfig;
  airGap: boolean;
  canEdit: boolean;
  activeSpreadsheet?: SpreadsheetDoc;
  activeMindMap?: MindMapDoc;
  allSpreadsheets: SpreadsheetDoc[];
  allMindMaps: MindMapDoc[];
  messages: BrainAgentMessage[];
  checkpoints: BrainAgentCheckpoint[];
  compact?: boolean;
  preferredContext?: 'spreadsheet' | 'mindmap' | 'auto';
  onMessagesChange: (next: BrainAgentMessage[]) => void;
  onAddCheckpoint: (cp: BrainAgentCheckpoint) => void;
  onRestoreCheckpoint: (cp: BrainAgentCheckpoint) => void;
  onUpdateMultiApiConfig: (next: MultiApiConfig) => void;
  onUpdateLocalAiConfig?: (next: LocalAiConfig) => void;
  onSaveSpreadsheet: (doc: SpreadsheetDoc) => void;
  onSaveMindMap: (doc: MindMapDoc) => void;
  onOpenMultiApiTab?: () => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const BrainAgentChat: React.FC<BrainAgentChatProps> = ({
  lang,
  multiApiConfig,
  localAiConfig,
  airGap,
  canEdit,
  activeSpreadsheet,
  activeMindMap,
  allSpreadsheets,
  allMindMaps,
  messages,
  checkpoints,
  compact = false,
  preferredContext = 'auto',
  onMessagesChange,
  onAddCheckpoint,
  onRestoreCheckpoint,
  onUpdateMultiApiConfig,
  onUpdateLocalAiConfig,
  onSaveSpreadsheet,
  onSaveMindMap,
  onOpenMultiApiTab,
  onNotify,
  onHaptic,
}) => {
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const safeMultiApi = useMemo(() => normalizeMultiApiConfig(multiApiConfig), [multiApiConfig]);
  const safeLocalAi = useMemo(() => normalizeLocalAiConfig(localAiConfig), [localAiConfig]);
  const downloadedLocal = useMemo(() => getActiveDownloadedLocalModel(safeLocalAi), [safeLocalAi]);
  const activeBadge = useMemo(
    () => getActiveProviderSummary(safeMultiApi, lang),
    [lang, safeMultiApi]
  );
  const usingLocalPrimary = Boolean(
    downloadedLocal && (airGap || !activeBadge.hasExternalKey || safeLocalAi.preferLocalOverApi)
  );

  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);

  const starterPrompts = [
    L(
      'Inserta un bloque de Flujo de caja y gráfico mensual en euros €',
      'Insert a Cash Flow block and monthly chart in EUR €',
      '插入现金流模块并生成欧元月度趋势图'
    ),
    L(
      'Crea factura con IVA 21% y cálculo de margen',
      'Build a 21% tax invoice with margin calculation',
      '生成含税 21% 发票明细表及利润率公式'
    ),
    L(
      'Expande el Mapa Mental 4K con 4 ramas de estrategia financiera',
      'Expand 4K Mind Map with 4 financial strategy branches',
      '为 4K 思维导图扩展 4 个财务战略分支'
    ),
    L(
      'Agrega tabla de KPIs y gráfico de cumplimiento OKR',
      'Add KPI scorecard and OKR attainment chart',
      '添加 KPI 指标表并附加 OKR 达成率图表'
    ),
  ];

  const handleSend = async (textOverride?: string) => {
    const clean = (textOverride ?? prompt).trim();
    if (!clean || busy || !canEdit) return;
    onHaptic();
    if (!textOverride) setPrompt('');

    const userMsg: BrainAgentMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
      createdAt: Date.now(),
    };
    const nextList = [...messages, userMsg];
    onMessagesChange(nextList);
    setBusy(true);

    try {
      const result = await runBrainAgentPrompt({
        prompt: clean,
        lang,
        multiApiConfig: safeMultiApi,
        localAiConfig: safeLocalAi,
        activeSpreadsheet,
        activeMindMap,
        allSpreadsheets,
        allMindMaps,
        airGap,
        preferredContext,
      });

      if (result.updatedMultiApiConfig) {
        onUpdateMultiApiConfig(result.updatedMultiApiConfig);
      }
      if (result.checkpoint) {
        onAddCheckpoint(result.checkpoint);
      }
      if (result.updatedSpreadsheet) {
        onSaveSpreadsheet(result.updatedSpreadsheet);
      }
      if (result.updatedMindMap) {
        onSaveMindMap(result.updatedMindMap);
      }

      onMessagesChange([...nextList, result.assistantMessage]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid="brain-agent-chat"
      className={`vico-glass rounded-2xl border flex flex-col ${
        compact ? 'p-3.5 space-y-2.5' : 'p-4 sm:p-5 space-y-4'
      }`}
      style={{ borderColor: 'var(--vico-border-strong)' }}
    >
      {/* Active Provider + Version + Fusion Quick Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-bold text-sm truncate">
              {L(
                'Agente AI Constructor · Hojas de cálculo y Mapas 4K',
                'Specialist AI Constructor · Spreadsheets & 4K Mind Maps',
                'AI 专家建造助手 · 电子表格与 4K 思维导图'
              )}
            </h3>
            <div className="flex items-center gap-1.5 flex-wrap text-[11px] mt-0.5">
              <span
                data-testid="agent-active-api-badge"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono-code font-bold ${
                  usingLocalPrimary
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-sky-500/15 text-sky-500'
                }`}
              >
                <Cpu className="w-3 h-3" />
                <span>
                  {usingLocalPrimary && downloadedLocal
                    ? `${downloadedLocal.spec.name} (Local) · ${downloadedLocal.spec.version}`
                    : `${activeBadge.providerName} · ${activeBadge.modelVersion}`}
                </span>
              </span>
              {safeMultiApi.fusionEnabled && !usingLocalPrimary && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-violet-500/15 text-violet-400">
                  <Sparkles className="w-3 h-3" />
                  <span>{L('Fusión APIs ON', 'Fusion ON', '融合开启')}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {downloadedLocal && onUpdateLocalAiConfig && (
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onUpdateLocalAiConfig({
                  ...safeLocalAi,
                  preferLocalOverApi: !safeLocalAi.preferLocalOverApi,
                });
              }}
              data-testid="agent-prefer-local-btn"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                safeLocalAi.preferLocalOverApi ? 'bg-emerald-600 text-white border-transparent' : ''
              }`}
              style={
                safeLocalAi.preferLocalOverApi
                  ? undefined
                  : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
              }
            >
              <Cpu className="w-3 h-3" />
              <span>
                {safeLocalAi.preferLocalOverApi
                  ? L('Local Prioritario', 'Local First', '优先本地模型')
                  : L('Usar Local', 'Prefer Local', '切换本地模型')}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onHaptic();
              onUpdateMultiApiConfig({
                ...safeMultiApi,
                fusionEnabled: !safeMultiApi.fusionEnabled,
              });
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
              safeMultiApi.fusionEnabled ? 'bg-violet-600 text-white border-transparent' : ''
            }`}
            style={
              safeMultiApi.fusionEnabled
                ? undefined
                : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
            }
          >
            <Sparkles className="w-3 h-3" />
            <span>{L('Fusión APIs', 'API Fusion', 'API 融合')}</span>
          </button>

          {onOpenMultiApiTab && (
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onOpenMultiApiTab();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
              }}
            >
              <Settings2 className="w-3 h-3" />
              <span>Multi-API</span>
            </button>
          )}
        </div>
      </div>

      {/* Starter Suggestions */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {starterPrompts.map((sp, i) => (
          <button
            key={i}
            type="button"
            disabled={!canEdit || busy}
            onClick={() => void handleSend(sp)}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer hover:opacity-85 disabled:opacity-45 text-left"
            style={{
              background: 'var(--vico-surface-subtle)',
              borderColor: 'var(--vico-border)',
            }}
          >
            ✦ {sp}
          </button>
        ))}
      </div>

      {/* Messages Timeline */}
      <div
        className={`space-y-2.5 overflow-y-auto pr-1 ${
          compact ? 'max-h-56' : 'max-h-[420px]'
        }`}
      >
        {messages.length === 0 ? (
          <p className="text-xs opacity-70 py-4 text-center">
            {L(
              'Pídeme construir tablas contables, fórmulas (=SUM, =MARGIN, =TAX), gráficos o nuevas ramas en tus Mapas 4K. Cada cambio guarda un punto para deshacer.',
              'Ask me to build accounting tables, formulas (=SUM, =MARGIN, =TAX), charts, or new 4K Mind Map branches. Every edit creates an instant undo checkpoint.',
              '让我为你自动生成财务表格、公式、动态图表或 4K 思维导图分支。每次修改都会生成即时撤销检查点。'
            )}
          </p>
        ) : (
          messages.map((m) => {
            const linkedCp = m.checkpointId
              ? checkpoints.find((c) => c.id === m.checkpointId)
              : undefined;

            return (
              <div
                key={m.id}
                data-testid={`agent-msg-${m.role}`}
                className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                  m.role === 'user' ? 'ml-6 bg-sky-500/10' : 'mr-4'
                }`}
                style={{
                  borderColor:
                    m.role === 'user' ? 'var(--vico-border-strong)' : 'var(--vico-border)',
                  background: m.role === 'assistant' ? 'var(--vico-surface-strong)' : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold">
                    {m.role === 'user'
                      ? L('Tú', 'You', '你')
                      : L('Agente Constructor AI', 'Specialist AI Agent', 'AI 建造助手')}
                  </span>

                  {m.role === 'assistant' && m.providerUsed && (
                    <span
                      data-testid="agent-msg-provider-badge"
                      className="font-mono-code text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 font-bold"
                    >
                      {m.providerUsed} · {m.modelVersionUsed}
                    </span>
                  )}
                </div>

                <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>

                {m.failoverTrace && m.failoverTrace.length > 0 && (
                  <div className="flex items-start gap-1.5 text-[10px] text-amber-500 bg-amber-500/10 px-2 py-1 rounded-lg">
                    <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                    <span>{m.failoverTrace.join(' → ')}</span>
                  </div>
                )}

                {m.actionsApplied && m.actionsApplied.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                    {m.actionsApplied.map((act, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-500"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{act}</span>
                      </span>
                    ))}

                    {linkedCp && canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          onHaptic();
                          onRestoreCheckpoint(linkedCp);
                          onNotify(
                            L(
                              'Checkpoint restaurado. Cambios revertidos.',
                              'Checkpoint restored. Changes reverted.',
                              '已恢复检查点并撤销修改。'
                            )
                          );
                        }}
                        data-testid="agent-undo-checkpoint-btn"
                        className="ml-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{L('Deshacer cambio', 'Undo change', '撤销此更改')}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Prompt Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={prompt}
          disabled={!canEdit || busy}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={L(
            'Ej: Crea un flujo de caja con gráfico o añade 4 ramas al Mapa 4K...',
            'e.g. Build a cash flow table with chart or add 4 branches to 4K Map...',
            '例如：生成现金流表格和图表，或为 4K 思维导图添加 4 个分支...'
          )}
          data-testid="agent-chat-input"
          className="flex-1 px-3.5 py-2 rounded-xl text-xs sm:text-sm border outline-none"
          style={{
            background: 'var(--vico-surface-strong)',
            borderColor: 'var(--vico-border)',
          }}
        />
        <button
          type="submit"
          disabled={!canEdit || busy || !prompt.trim()}
          data-testid="agent-chat-send-btn"
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
          style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
        >
          <Send className="w-3.5 h-3.5" />
          <span>{busy ? '...' : L('Construir', 'Build', '生成')}</span>
        </button>
      </form>
    </div>
  );
};
