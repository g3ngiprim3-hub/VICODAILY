import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  ClipboardPaste,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { AiProviderId, ApiKeySlot, LangCode, MultiApiConfig } from '../types';
import {
  AI_PROVIDER_IDS,
  MAX_SLOTS_PER_PROVIDER,
  PROVIDER_META,
  assignTestedKeysToConfig,
  batchDetectAndTestKeys,
  createEmptySlot,
  maskApiKey,
  normalizeMultiApiConfig,
  testSingleProviderKey,
  type KeyTestResult,
} from '../utils/multiApi';

interface BrainMultiApiPanelProps {
  lang: LangCode;
  config?: MultiApiConfig;
  airGap: boolean;
  onUpdateConfig: (next: MultiApiConfig) => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const BrainMultiApiPanel: React.FC<BrainMultiApiPanelProps> = ({
  lang,
  config,
  airGap,
  onUpdateConfig,
  onNotify,
  onHaptic,
}) => {
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const safeConfig = useMemo(() => normalizeMultiApiConfig(config), [config]);

  const [batchInput, setBatchInput] = useState('');
  const [testingBatch, setTestingBatch] = useState(false);
  const [batchResults, setBatchResults] = useState<KeyTestResult[]>([]);
  const [revealedSlotIds, setRevealedSlotIds] = useState<Record<string, boolean>>({});
  const [testingSlotId, setTestingSlotId] = useState<string | null>(null);

  const validSummary = useMemo(() => {
    let validCount = 0;
    const activeProviders: string[] = [];
    for (const pid of AI_PROVIDER_IDS) {
      const pCfg = safeConfig.providers[pid];
      const vCount = pCfg.slots.filter((s) => s.status === 'valid' && s.key.trim()).length;
      if (vCount > 0) {
        validCount += vCount;
        activeProviders.push(`${PROVIDER_META[pid].name} (${pCfg.selectedVersion})`);
      }
    }
    return { validCount, activeProviders };
  }, [safeConfig]);

  const handleToggleFusion = () => {
    onHaptic();
    onUpdateConfig({
      ...safeConfig,
      fusionEnabled: !safeConfig.fusionEnabled,
    });
    onNotify(
      !safeConfig.fusionEnabled
        ? L(
            'Fusión APIs activada: selección inteligente y failover automático.',
            'API Fusion enabled: smart routing & automatic failover.',
            '已启用 API 融合：智能分配与自动故障转移。'
          )
        : L(
            'Fusión APIs desactivada: modo proveedor principal.',
            'API Fusion disabled: primary provider mode.',
            '已关闭 API 融合：使用主接口模式。'
          )
    );
  };

  const handleTestBatch = async () => {
    if (!batchInput.trim()) return;
    onHaptic();
    setTestingBatch(true);
    try {
      const res = await batchDetectAndTestKeys(batchInput, safeConfig, airGap);
      setBatchResults(res);
      const valid = res.filter((r) => r.status === 'valid').length;
      onNotify(
        L(
          `Análisis completo: ${valid} clave(s) válida(s) de ${res.length} detectadas.`,
          `Batch test complete: ${valid} valid key(s) out of ${res.length}.`,
          `批量检测完成：共 ${res.length} 个密钥，${valid} 个可用。`
        )
      );
    } finally {
      setTestingBatch(false);
    }
  };

  const handleAssignToCells = async () => {
    onHaptic();
    let results = batchResults;
    if (results.length === 0 && batchInput.trim()) {
      setTestingBatch(true);
      results = await batchDetectAndTestKeys(batchInput, safeConfig, airGap);
      setBatchResults(results);
      setTestingBatch(false);
    }
    if (results.length === 0) return;

    const { nextConfig, assignedCount, skippedDuplicates } = assignTestedKeysToConfig(
      safeConfig,
      results
    );
    onUpdateConfig(nextConfig);
    onNotify(
      L(
        `Asignadas ${assignedCount} clave(s) válidas a sus celdas (${skippedDuplicates} duplicadas omitidas).`,
        `Assigned ${assignedCount} valid key(s) to cells (${skippedDuplicates} duplicates skipped).`,
        `已分配 ${assignedCount} 个有效密钥至对应单元格（跳过 ${skippedDuplicates} 个重复项）。`
      )
    );
  };

  const updateProvider = (
    pid: AiProviderId,
    updater: (cur: MultiApiConfig['providers'][AiProviderId]) => MultiApiConfig['providers'][AiProviderId]
  ) => {
    onUpdateConfig({
      ...safeConfig,
      providers: {
        ...safeConfig.providers,
        [pid]: updater(safeConfig.providers[pid]),
      },
    });
  };

  const handleSlotChange = (pid: AiProviderId, slotId: string, val: string) => {
    updateProvider(pid, (cur) => ({
      ...cur,
      slots: cur.slots.map((s) =>
        s.id === slotId ? { ...s, key: val, status: 'untested', errorReason: undefined } : s
      ),
    }));
  };

  const handleTestSingleSlot = async (pid: AiProviderId, slot: ApiKeySlot) => {
    if (!slot.key.trim()) return;
    onHaptic();
    setTestingSlotId(slot.id);
    try {
      const res = await testSingleProviderKey(pid, slot.key, airGap);
      updateProvider(pid, (cur) => {
        const nextVersions =
          res.availableVersions && res.availableVersions.length > 0
            ? res.availableVersions
            : cur.availableVersions;
        return {
          ...cur,
          availableVersions: nextVersions,
          selectedVersion:
            res.status === 'valid' && cur.autoDetectLatest && nextVersions[0]
              ? nextVersions[0]
              : cur.selectedVersion,
          slots: cur.slots.map((s) =>
            s.id === slot.id
              ? {
                  ...s,
                  status: res.status,
                  detectedModel: res.detectedModel,
                  detectedVersion: res.detectedVersion,
                  quotaDetail: res.quotaDetail,
                  errorReason: res.errorReason,
                  testedAt: Date.now(),
                }
              : s
          ),
        };
      });
    } finally {
      setTestingSlotId(null);
    }
  };

  const renderStatusPill = (status: ApiKeySlot['status'], detail?: string) => {
    if (status === 'valid') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500">
          <CheckCircle2 className="w-3 h-3" />
          <span>{detail || L('Válida', 'Valid', '有效')}</span>
        </span>
      );
    }
    if (status === 'quota_exceeded') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500">
          <AlertTriangle className="w-3 h-3" />
          <span>{L('Sin cuota / tokens', 'No quota', '额度耗尽')}</span>
        </span>
      );
    }
    if (status === 'duplicate') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400">
          <Layers className="w-3 h-3" />
          <span>{L('Duplicada', 'Duplicate', '重复')}</span>
        </span>
      );
    }
    if (status === 'invalid') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-500">
          <XCircle className="w-3 h-3" />
          <span>{detail || L('Inválida', 'Invalid', '无效')}</span>
        </span>
      );
    }
    return (
      <span className="text-[10px] opacity-55">
        {L('Sin probar', 'Untested', '未检测')}
      </span>
    );
  };

  return (
    <div data-testid="brain-multiapi-panel" className="space-y-5">
      {/* Top Hero Fusion APIs Toggle & Local Security Notice */}
      <div className="vico-glass rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-sky-500" />
            <h2 className="font-display font-bold text-lg sm:text-xl">
              Multi-API · 7 {L('Proveedores', 'Providers', '服务商')} × 8 {L('Celdas', 'Slots', '槽位')}
            </h2>
          </div>
          <p className="text-xs opacity-75 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>
              {L(
                'Las claves API se guardan solo localmente en tu dispositivo (nunca se suben a la nube ni al código).',
                'API keys are stored strictly locally on your device (never synced to cloud or repo).',
                'API 密钥仅保存在本地设备，绝不上传至云端或代码库。'
              )}
            </span>
          </p>
          {validSummary.activeProviders.length > 0 && (
            <p className="text-[11px] font-mono-code text-emerald-500">
              ✓ {validSummary.validCount} {L('activas:', 'active:', '个已激活:')} {validSummary.activeProviders.join(' · ')}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleFusion}
          data-testid="fusion-apis-toggle-btn"
          aria-pressed={safeConfig.fusionEnabled}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl font-display font-bold text-sm cursor-pointer shadow-lg transition-all ${
            safeConfig.fusionEnabled
              ? 'bg-gradient-to-r from-sky-500 via-indigo-600 to-violet-600 text-white'
              : 'border opacity-85'
          }`}
          style={
            safeConfig.fusionEnabled
              ? undefined
              : { background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }
          }
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {L('Fusión APIs', 'API Fusion', 'API 智能融合')} ·{' '}
            {safeConfig.fusionEnabled ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* Quick Batch Detection & Distribution Bar */}
      <div className="vico-glass rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="font-display font-bold text-sm">
              {L(
                'Detección Rápida y Prueba en Lote (1 o múltiples API keys)',
                'Quick Auto-Detection & Batch Tester (1 or multiple API keys)',
                '快速自动识别与批量检测（支持一次粘贴多个密钥）'
              )}
            </h3>
            <p className="text-xs opacity-70">
              {L(
                'Pega una o varias claves separadas por línea o espacio; detecta proveedor, versión más reciente y cuota disponible.',
                'Paste one or multiple keys separated by newline or space to detect provider, latest model, and quota.',
                '粘贴单个或多个密钥（换行或空格分隔），自动识别厂商、最新模型版本及可用额度。'
              )}
            </p>
          </div>
        </div>

        <textarea
          value={batchInput}
          onChange={(e) => setBatchInput(e.target.value)}
          rows={3}
          placeholder="AIza...&#10;sk-proj-...&#10;sk-ant-...&#10;gsk_..."
          data-testid="multiapi-batch-input"
          className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono-code border outline-none"
          style={{
            background: 'var(--vico-surface-strong)',
            borderColor: 'var(--vico-border)',
          }}
        />

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={testingBatch || !batchInput.trim()}
            onClick={() => void handleTestBatch()}
            data-testid="multiapi-test-batch-btn"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-45"
            style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testingBatch ? 'animate-spin' : ''}`} />
            <span>{L('Probar APIs', 'Test APIs', '检测 APIs')}</span>
          </button>

          <button
            type="button"
            disabled={testingBatch || (!batchInput.trim() && batchResults.length === 0)}
            onClick={() => void handleAssignToCells()}
            data-testid="multiapi-assign-cells-btn"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer disabled:opacity-45"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{L('Enviar a su celda', 'Send to cells', '分配至对应单元格')}</span>
          </button>

          {batchInput && (
            <button
              type="button"
              onClick={() => {
                setBatchInput('');
                setBatchResults([]);
              }}
              className="px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
              style={{ borderColor: 'var(--vico-border)' }}
            >
              {L('Limpiar', 'Clear', '清空')}
            </button>
          )}
        </div>

        {/* Batch Test Result Pills */}
        {batchResults.length > 0 && (
          <div data-testid="multiapi-batch-results" className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {batchResults.map((res, idx) => (
              <div
                key={`${res.key}-${idx}`}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                }}
              >
                <div className="min-w-0">
                  <p className="font-bold truncate">
                    {res.providerId ? PROVIDER_META[res.providerId].name : L('Desconocido', 'Unknown', '未知')}{' '}
                    <span className="font-mono-code font-normal opacity-75">
                      {maskApiKey(res.key)}
                    </span>
                  </p>
                  <p className="text-[10px] opacity-70 truncate">
                    {res.status === 'valid'
                      ? `${res.detectedModel || res.detectedVersion} · ${res.quotaDetail || 'OK'}`
                      : res.errorReason}
                  </p>
                </div>
                {renderStatusPill(
                  res.status,
                  res.detectedVersion ? res.detectedVersion.slice(0, 18) : undefined
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 7 Providers Grid (up to 8 key slots each) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {AI_PROVIDER_IDS.map((pid) => {
          const meta = PROVIDER_META[pid];
          const pCfg = safeConfig.providers[pid];
          const validSlotsCount = pCfg.slots.filter((s) => s.status === 'valid' && s.key.trim()).length;

          return (
            <div
              key={pid}
              data-testid={`provider-card-${pid}`}
              className="vico-glass rounded-2xl p-4 space-y-3 border"
              style={{ borderColor: validSlotsCount > 0 ? meta.accent : 'var(--vico-border)' }}
            >
              {/* Provider Header + Model Version Selector */}
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ background: meta.accent }}
                  />
                  <div>
                    <h4 className="font-display font-bold text-sm">{meta.name}</h4>
                    <p className="text-[10px] opacity-65 font-mono-code">
                      {pCfg.slots.length}/{MAX_SLOTS_PER_PROVIDER} {L('celdas', 'slots', '槽位')} ·{' '}
                      {validSlotsCount} {L('válidas', 'valid', '可用')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <select
                    value={pCfg.selectedVersion}
                    onChange={(e) =>
                      updateProvider(pid, (cur) => ({
                        ...cur,
                        selectedVersion: e.target.value,
                      }))
                    }
                    aria-label={`${meta.name} model version`}
                    data-testid={`provider-model-${pid}`}
                    className="px-2 py-1 rounded-lg text-[11px] font-mono-code border max-w-[190px]"
                    style={{
                      background: 'var(--vico-surface-strong)',
                      borderColor: 'var(--vico-border)',
                    }}
                  >
                    {pCfg.availableVersions.map((ver) => (
                      <option key={ver} value={ver}>
                        {ver}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pCfg.autoDetectLatest}
                      onChange={(e) =>
                        updateProvider(pid, (cur) => ({
                          ...cur,
                          autoDetectLatest: e.target.checked,
                        }))
                      }
                    />
                    <span>{L('Auto última', 'Auto latest', '自动最新')}</span>
                  </label>
                </div>
              </div>

              {/* API Key Slots (1..8) */}
              <div className="space-y-2">
                {pCfg.slots.map((slot, sIdx) => {
                  const revealed = Boolean(revealedSlotIds[slot.id]);
                  const isTesting = testingSlotId === slot.id;
                  return (
                    <div
                      key={slot.id}
                      data-testid={`provider-${pid}-slot-${sIdx}`}
                      className="p-2 rounded-xl border space-y-1.5"
                      style={{
                        background: 'var(--vico-surface-subtle)',
                        borderColor: 'var(--vico-border)',
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-code text-[10px] font-bold opacity-60 w-5">
                          #{sIdx + 1}
                        </span>
                        <input
                          type={revealed ? 'text' : 'password'}
                          value={slot.key}
                          onChange={(e) => handleSlotChange(pid, slot.id, e.target.value)}
                          placeholder={meta.keyHint}
                          autoComplete="off"
                          data-testid={`provider-${pid}-input-${sIdx}`}
                          className="flex-1 min-w-0 px-2.5 py-1 rounded-lg text-xs font-mono-code border outline-none"
                          style={{
                            background: 'var(--vico-surface-strong)',
                            borderColor: 'var(--vico-border)',
                          }}
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setRevealedSlotIds((prev) => ({
                              ...prev,
                              [slot.id]: !prev[slot.id],
                            }))
                          }
                          aria-label={revealed ? L('Ocultar', 'Hide', '隐藏') : L('Ver', 'Show', '显示')}
                          className="p-1.5 rounded-lg border cursor-pointer"
                          style={{ borderColor: 'var(--vico-border)' }}
                          title={revealed ? L('Ocultar', 'Hide', '隐藏') : L('Ver', 'Show', '显示')}
                        >
                          {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            if (!slot.key) return;
                            await navigator.clipboard?.writeText(slot.key).catch(() => undefined);
                            onNotify(L('Clave copiada al portapapeles.', 'Key copied.', '密钥已复制。'));
                          }}
                          aria-label={L('Copiar clave', 'Copy key', '复制密钥')}
                          className="p-1.5 rounded-lg border cursor-pointer"
                          style={{ borderColor: 'var(--vico-border)' }}
                          title={L('Copiar', 'Copy', '复制')}
                        >
                          <ClipboardCopy className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const pasted = await navigator.clipboard.readText();
                              if (pasted) handleSlotChange(pid, slot.id, pasted.trim());
                            } catch {
                              onNotify(L('Usa Ctrl+V para pegar.', 'Use Ctrl+V to paste.', '请使用 Ctrl+V 粘贴。'));
                            }
                          }}
                          aria-label={L('Pegar clave', 'Paste key', '粘贴密钥')}
                          className="p-1.5 rounded-lg border cursor-pointer"
                          style={{ borderColor: 'var(--vico-border)' }}
                          title={L('Pegar', 'Paste', '粘贴')}
                        >
                          <ClipboardPaste className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isTesting || !slot.key.trim()}
                          onClick={() => void handleTestSingleSlot(pid, slot)}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer disabled:opacity-45"
                          style={{
                            borderColor: 'var(--vico-border)',
                            background: 'var(--vico-surface-strong)',
                          }}
                        >
                          {isTesting ? '...' : L('Probar', 'Test', '测试')}
                        </button>

                        {(pCfg.slots.length > 1 || slot.key.trim()) && (
                          <button
                            type="button"
                            onClick={() =>
                              updateProvider(pid, (cur) => ({
                                ...cur,
                                slots:
                                  cur.slots.length > 1
                                    ? cur.slots.filter((s) => s.id !== slot.id)
                                    : [createEmptySlot()],
                              }))
                            }
                            aria-label={L('Eliminar celda', 'Remove slot', '删除槽位')}
                            className="p-1.5 rounded-lg text-rose-500 border cursor-pointer"
                            style={{ borderColor: 'var(--vico-border)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pl-6">
                        {renderStatusPill(
                          slot.status,
                          slot.status === 'valid'
                            ? slot.detectedVersion || pCfg.selectedVersion
                            : undefined
                        )}
                        {slot.errorReason && (
                          <span className="text-[10px] opacity-65 truncate max-w-[230px]">
                            {slot.errorReason}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {pCfg.slots.length < MAX_SLOTS_PER_PROVIDER && (
                <button
                  type="button"
                  onClick={() => {
                    onHaptic();
                    updateProvider(pid, (cur) => ({
                      ...cur,
                      slots: [...cur.slots, createEmptySlot()],
                    }));
                  }}
                  data-testid={`provider-${pid}-add-slot-btn`}
                  className="w-full py-1.5 rounded-xl border border-dashed text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer hover:opacity-85"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {L('Agregar clave', 'Add key', '添加密钥')} ({pCfg.slots.length}/{MAX_SLOTS_PER_PROVIDER})
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
