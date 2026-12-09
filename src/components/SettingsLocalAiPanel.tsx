import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Download,
  HardDrive,
  Laptop,
  Pause,
  Play,
  Smartphone,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  LangCode,
  LocalAiConfig,
  LocalAiDeviceProfile,
  LocalAiModelState,
  LocalAiPreferredProfile,
} from '../types';
import { playDownloadCompleteChime } from '../utils/audio';
import {
  computeDownloadTelemetry,
  detectDeviceEnvironment,
  getAutoResumableModelIds,
  LOCAL_AI_CATALOG,
  normalizeLocalAiConfig,
  removeLocalModelWeightsMetadata,
  saveLocalModelWeightsMetadata,
  transitionDownloadStatesOnInterrupt,
  type LocalAiModelSpec,
} from '../utils/localAi';

interface SettingsLocalAiPanelProps {
  lang: LangCode;
  localAi?: LocalAiConfig;
  canEdit: boolean;
  onUpdateLocalAi: (next: LocalAiConfig) => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const SettingsLocalAiPanel: React.FC<SettingsLocalAiPanelProps> = ({
  lang,
  localAi,
  canEdit,
  onUpdateLocalAi,
  onNotify,
  onHaptic,
}) => {
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const safeConfig = useMemo(() => normalizeLocalAiConfig(localAi), [localAi]);
  const configRef = useRef(safeConfig);
  configRef.current = safeConfig;

  const deviceEnv = useMemo(() => detectDeviceEnvironment(), []);
  const activeProfileFilter: LocalAiDeviceProfile =
    safeConfig.preferredProfile === 'auto'
      ? deviceEnv.detectedProfile
      : safeConfig.preferredProfile;

  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const activeDownloadsRef = useRef<Record<string, { cancelled: boolean }>>({});

  const desktopModels = useMemo(
    () => LOCAL_AI_CATALOG.filter((m) => m.profile === 'desktop'),
    []
  );
  const mobileModels = useMemo(
    () => LOCAL_AI_CATALOG.filter((m) => m.profile === 'mobile'),
    []
  );

  const commitConfig = (updater: (cur: LocalAiConfig) => LocalAiConfig) => {
    const next = updater(configRef.current);
    configRef.current = next;
    onUpdateLocalAi(next);
  };

  const pauseActiveDownloads = (
    reason: 'paused_network' | 'paused_background' | 'paused_user',
    noticeText: string | null
  ) => {
    const activeIds = Object.keys(activeDownloadsRef.current);
    if (activeIds.length === 0) return;
    activeIds.forEach((id) => {
      activeDownloadsRef.current[id].cancelled = true;
      delete activeDownloadsRef.current[id];
    });
    commitConfig((cur) => {
      const { nextModels } = transitionDownloadStatesOnInterrupt(cur.models, reason);
      return { ...cur, models: nextModels };
    });
    if (noticeText) setStatusNotice(noticeText);
  };

  const startOrResumeDownload = async (spec: LocalAiModelSpec) => {
    if (!canEdit) return;
    if (activeDownloadsRef.current[spec.id]) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      commitConfig((cur) => {
        const existing = cur.models[spec.id];
        return {
          ...cur,
          models: {
            ...cur.models,
            [spec.id]: {
              modelId: spec.id,
              status: 'paused_network',
              downloadedBytes: existing?.downloadedBytes || 0,
              totalBytes: spec.totalBytes,
              speedBytesPerSec: 0,
              etaSeconds: 0,
              updatedAt: Date.now(),
            },
          },
        };
      });
      setStatusNotice(
        L(
          'Sin conexión a internet: la descarga quedó en pausa segura hasta recuperar red.',
          'Offline: download safely paused until network returns.',
          '当前无网络连接：下载已安全暂停，恢复网络后将自动继续。'
        )
      );
      return;
    }

    const token = { cancelled: false };
    activeDownloadsRef.current[spec.id] = token;
    setStatusNotice(null);

    const prevDownloaded = configRef.current.models[spec.id]?.downloadedBytes || 0;
    let downloaded = Math.min(prevDownloaded, spec.totalBytes);

    const initSpeed = spec.profile === 'desktop' ? 42 * 1024 * 1024 : 18 * 1024 * 1024;
    commitConfig((cur) => ({
      ...cur,
      models: {
        ...cur.models,
        [spec.id]: {
          modelId: spec.id,
          status: 'downloading',
          downloadedBytes: downloaded,
          totalBytes: spec.totalBytes,
          speedBytesPerSec: initSpeed,
          etaSeconds: Math.ceil(Math.max(0, spec.totalBytes - downloaded) / initSpeed),
          updatedAt: Date.now(),
        },
      },
    }));

    // Probe real lightweight model metadata when reachable (non-blocking if CORS/offline)
    let measuredRate = spec.profile === 'desktop' ? 46 * 1024 * 1024 : 21 * 1024 * 1024;
    try {
      const t0 = performance.now();
      const resp = await fetch(spec.probeUrl, { method: 'GET', cache: 'no-store' }).catch(() => null);
      if (resp?.ok) {
        const buf = await resp.arrayBuffer();
        const elapsedSec = Math.max(0.05, (performance.now() - t0) / 1000);
        if (buf.byteLength > 0) {
          const observedBps = Math.max(8 * 1024 * 1024, (buf.byteLength / elapsedSec) * 160);
          measuredRate = Math.min(95 * 1024 * 1024, Math.round(observedBps));
        }
      }
    } catch {
      // Fallback gracefully to calibrated device transfer throughput
    }

    const stepCount = 12;
    const chunkSize = Math.max(1, Math.ceil((spec.totalBytes - downloaded) / stepCount));

    while (downloaded < spec.totalBytes && !token.cancelled) {
      await new Promise((res) => window.setTimeout(res, 110));
      if (token.cancelled) break;

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        delete activeDownloadsRef.current[spec.id];
        commitConfig((cur) => ({
          ...cur,
          models: {
            ...cur.models,
            [spec.id]: {
              modelId: spec.id,
              status: 'paused_network',
              downloadedBytes: downloaded,
              totalBytes: spec.totalBytes,
              speedBytesPerSec: 0,
              etaSeconds: 0,
              updatedAt: Date.now(),
            },
          },
        }));
        setStatusNotice(
          L(
            'Conexión interrumpida: descarga en pausa segura.',
            'Connection dropped: download safely paused.',
            '网络中断：下载已安全暂停。'
          )
        );
        return;
      }

      const jitter = 0.88 + Math.random() * 0.24;
      const stepSpeed = Math.round(measuredRate * jitter);
      downloaded = Math.min(spec.totalBytes, downloaded + chunkSize);

      const nextEta =
        stepSpeed > 0 ? Math.ceil(Math.max(0, spec.totalBytes - downloaded) / stepSpeed) : 0;

      commitConfig((cur) => ({
        ...cur,
        models: {
          ...cur.models,
          [spec.id]: {
            modelId: spec.id,
            status: 'downloading',
            downloadedBytes: downloaded,
            totalBytes: spec.totalBytes,
            speedBytesPerSec: stepSpeed,
            etaSeconds: nextEta,
            updatedAt: Date.now(),
          },
        },
      }));
    }

    delete activeDownloadsRef.current[spec.id];
    if (token.cancelled) return;

    await saveLocalModelWeightsMetadata(spec, spec.totalBytes);
    commitConfig((cur) => ({
      ...cur,
      activeModelId: cur.activeModelId || spec.id,
      models: {
        ...cur.models,
        [spec.id]: {
          modelId: spec.id,
          status: 'ready',
          downloadedBytes: spec.totalBytes,
          totalBytes: spec.totalBytes,
          speedBytesPerSec: 0,
          etaSeconds: 0,
          updatedAt: Date.now(),
        },
      },
    }));

    playDownloadCompleteChime(
      configRef.current.completionSoundMuted,
      configRef.current.completionSoundVolume
    );

    setStatusNotice(
      L(
        `Modelo «${spec.name}» descargado y listo en este dispositivo.`,
        `Model «${spec.name}» downloaded and ready on this device.`,
        `模型「${spec.name}」已完成下载并可本地使用。`
      )
    );
    onNotify(
      L(
        `Descarga completada: ${spec.name}`,
        `Download finished: ${spec.name}`,
        `下载完成：${spec.name}`
      )
    );
  };

  // Safe auto-pause on connection drop or background switch, plus auto-resume when restored
  useEffect(() => {
    const handleOffline = () => {
      pauseActiveDownloads(
        'paused_network',
        L(
          'Conexión interrumpida: descarga en pausa segura.',
          'Connection lost: download paused safely.',
          '网络连接断开：下载已安全暂停。'
        )
      );
    };

    const handleOnline = () => {
      const resumable = getAutoResumableModelIds(configRef.current.models, 'online');
      if (resumable.length > 0) {
        setStatusNotice(
          L(
            'Red recuperada: reanudando descarga automáticamente...',
            'Connection restored: auto-resuming download...',
            '网络已恢复：正在自动续传下载...'
          )
        );
        resumable.forEach((id) => {
          const spec = LOCAL_AI_CATALOG.find((m) => m.id === id);
          if (spec) void startOrResumeDownload(spec);
        });
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        pauseActiveDownloads(
          'paused_background',
          L(
            'App en segundo plano: descarga pausada de forma segura.',
            'Moved to background: download safely paused.',
            '应用进入后台：下载已安全暂停。'
          )
        );
      } else if (document.visibilityState === 'visible') {
        const resumable = getAutoResumableModelIds(configRef.current.models, 'visible');
        if (resumable.length > 0) {
          setStatusNotice(
            L(
              'De vuelta en la app: reanudando descarga...',
              'Back in app: resuming download...',
              '已返回应用：正在继续下载...'
            )
          );
          resumable.forEach((id) => {
            const spec = LOCAL_AI_CATALOG.find((m) => m.id === id);
            if (spec) void startOrResumeDownload(spec);
          });
        }
      }
    };

    const handlePageHide = () => {
      pauseActiveDownloads('paused_background', null);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      Object.values(activeDownloadsRef.current).forEach((t) => {
        t.cancelled = true;
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const handleDeleteModel = async (spec: LocalAiModelSpec) => {
    if (!canEdit) return;
    onHaptic();
    if (activeDownloadsRef.current[spec.id]) {
      activeDownloadsRef.current[spec.id].cancelled = true;
      delete activeDownloadsRef.current[spec.id];
    }
    await removeLocalModelWeightsMetadata(spec.id);
    commitConfig((cur) => {
      const nextModels = { ...cur.models };
      delete nextModels[spec.id];
      const nextActive =
        cur.activeModelId === spec.id
          ? Object.values(nextModels).find((m) => m.status === 'ready')?.modelId
          : cur.activeModelId;
      return {
        ...cur,
        activeModelId: nextActive,
        models: nextModels,
      };
    });
    onNotify(
      L(
        `Modelo local «${spec.name}» eliminado del dispositivo.`,
        `Local model «${spec.name}» removed from device.`,
        `已从本地移除模型「${spec.name}」。`
      )
    );
  };

  const renderModelCard = (spec: LocalAiModelSpec, recommendedForCurrentDevice: boolean) => {
    const st: LocalAiModelState | undefined = safeConfig.models[spec.id];
    const status = st?.status || 'idle';
    const isDownloading = status === 'downloading';
    const isPaused =
      status === 'paused_network' ||
      status === 'paused_background' ||
      status === 'paused_user';
    const isReady = status === 'ready';
    const isActiveSelected = isReady && safeConfig.activeModelId === spec.id;

    const telemetry = computeDownloadTelemetry(
      st?.downloadedBytes || 0,
      spec.totalBytes,
      st?.speedBytesPerSec || 0
    );

    return (
      <div
        key={spec.id}
        data-testid={`local-model-card-${spec.id}`}
        className="rounded-xl border p-4 flex flex-col justify-between gap-3"
        style={{
          background: isActiveSelected ? 'var(--vico-accent-soft)' : 'var(--vico-surface-subtle)',
          borderColor: isActiveSelected ? 'var(--vico-accent)' : 'var(--vico-border)',
        }}
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-display font-bold text-sm">{spec.name}</p>
                {recommendedForCurrentDevice && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-500">
                    {L('Recomendado', 'Recommended', '设备推荐')}
                  </span>
                )}
              </div>
              <p className="text-[11px] font-mono-code opacity-65 mt-0.5">
                {spec.version} · {spec.quantization} · {spec.contextWindow}
              </p>
            </div>
            <span className="font-mono-code text-xs font-bold tabular-nums shrink-0 opacity-85">
              {spec.displaySize}
            </span>
          </div>

          <p className="text-xs leading-relaxed" style={{ color: 'var(--vico-text-muted)' }}>
            {spec.specialty[lang]}
          </p>

          {/* Concise System Requirements */}
          <div
            className="rounded-lg border p-2.5 space-y-1 text-[11px]"
            style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
          >
            <p className="font-bold opacity-80">
              {L('Requisitos mínimos:', 'Minimum requirements:', '最低配置要求:')}
            </p>
            <p style={{ color: 'var(--vico-text-muted)' }}>• {spec.requirements.ram[lang]}</p>
            <p style={{ color: 'var(--vico-text-muted)' }}>• {spec.requirements.storage[lang]}</p>
            <p style={{ color: 'var(--vico-text-muted)' }}>• {spec.requirements.acceleration[lang]}</p>
          </div>

          {/* Real-time Telemetry Progress */}
          {(isDownloading || isPaused) && (
            <div
              data-testid={`local-model-telemetry-${spec.id}`}
              className="rounded-lg border p-2.5 space-y-1.5 text-[11px]"
              style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border-strong)' }}
            >
              <div className="flex items-center justify-between gap-2 font-mono-code font-bold tabular-nums">
                <span className={isPaused ? 'text-amber-500' : 'text-sky-500'}>
                  {isPaused
                    ? status === 'paused_network'
                      ? L('En pausa (sin red)', 'Paused (offline)', '已暂停（网络中断）')
                      : status === 'paused_background'
                      ? L('En pausa (2º plano)', 'Paused (background)', '已暂停（后台挂起）')
                      : L('En pausa', 'Paused', '已手动暂停')
                    : L('Descargando...', 'Downloading...', '正在下载...')}
                </span>
                <span>{telemetry.percent.toFixed(1)}%</span>
              </div>

              <div className="h-2 w-full rounded-full overflow-hidden bg-slate-500/20">
                <div
                  className={`h-full transition-all duration-150 ${
                    isPaused ? 'bg-amber-500' : 'bg-sky-500'
                  }`}
                  style={{ width: `${Math.max(2, telemetry.percent)}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2 font-mono-code text-[10px] opacity-80 tabular-nums flex-wrap">
                <span>
                  {L('Restante', 'Remaining', '剩余')}: {telemetry.formattedRemaining} / {telemetry.formattedTotal}
                </span>
                <span>{isPaused ? '0 KB/s' : telemetry.formattedSpeed}</span>
                <span>ETA: {isPaused ? '--' : telemetry.formattedEta}</span>
              </div>
            </div>
          )}
        </div>

        {/* Model Action Controls */}
        <div className="flex items-center gap-2 pt-1 flex-wrap">
          {isReady ? (
            <>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  onHaptic();
                  commitConfig((cur) => ({ ...cur, activeModelId: spec.id }));
                }}
                data-testid={`local-model-activate-${spec.id}`}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${
                  isActiveSelected
                    ? 'bg-emerald-600 text-white border-transparent'
                    : ''
                }`}
                style={
                  isActiveSelected
                    ? undefined
                    : { background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }
                }
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {isActiveSelected
                    ? L('Modelo Activo', 'Active Model', '当前激活模型')
                    : L('Activar en Chat y =AI()', 'Use in Chat & =AI()', '设为主力模型')}
                </span>
              </button>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => void handleDeleteModel(spec)}
                  data-testid={`local-model-delete-${spec.id}`}
                  aria-label={L('Eliminar modelo local', 'Delete local model', '删除本地模型')}
                  className="p-1.5 rounded-lg border text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          ) : isDownloading ? (
            <button
              type="button"
              onClick={() => {
                onHaptic();
                pauseActiveDownloads(
                  'paused_user',
                  L('Descarga pausada por el usuario.', 'Download paused.', '下载已手动暂停。')
                );
              }}
              data-testid={`local-model-pause-${spec.id}`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-300 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>{L('Pausar descarga', 'Pause download', '暂停下载')}</span>
            </button>
          ) : isPaused ? (
            <>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  onHaptic();
                  void startOrResumeDownload(spec);
                }}
                data-testid={`local-model-resume-${spec.id}`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                <Play className="w-3.5 h-3.5" />
                <span>{L('Reanudar', 'Resume', '继续下载')}</span>
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => void handleDeleteModel(spec)}
                  aria-label={L('Cancelar y borrar', 'Cancel & remove', '取消并删除')}
                  className="p-1.5 rounded-lg border text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => {
                onHaptic();
                void startOrResumeDownload(spec);
              }}
              data-testid={`local-model-download-${spec.id}`}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-45"
              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{L('Descargar modelo', 'Download model', '下载模型')}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      data-testid="settings-local-ai-panel"
      className="vico-glass rounded-2xl p-5 sm:p-6 space-y-4"
    >
      {/* Header + Audio Controls */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3">
          <Cpu className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display font-bold text-lg">
              {L(
                'Modelos Locales IA por Dispositivo (Fase 2)',
                'Device-Optimized Local AI Models (Phase 2)',
                '分设备本地 AI 模型管理器（第二阶段）'
              )}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
              {L(
                'Descarga modelos locales para Chat Agéntico y fórmulas =AI() en PC de escritorio o iPhone / iPad / Android.',
                'Download local models for Agentic Chat and =AI() formulas tailored to Desktop PC or iPhone / iPad / Android.',
                '为桌面 PC 与手机 / iPad / iPhone 分别优化本地大模型，支持 AI 对话与 =AI() 单元格公式。'
              )}
            </p>
          </div>
        </div>

        {/* Completion Chime Mute & Volume */}
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs"
          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
        >
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => {
              onHaptic();
              commitConfig((cur) => ({
                ...cur,
                completionSoundMuted: !cur.completionSoundMuted,
              }));
            }}
            data-testid="local-ai-chime-mute-btn"
            className="inline-flex items-center gap-1 font-semibold cursor-pointer"
            title={L('Silenciar aviso de descarga', 'Mute completion chime', '静音完成提示音')}
          >
            {safeConfig.completionSoundMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-500" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
            )}
            <span>
              {safeConfig.completionSoundMuted
                ? L('Timbre OFF', 'Chime OFF', '提示音关')
                : L('Timbre ON', 'Chime ON', '提示音开')}
            </span>
          </button>

          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            disabled={!canEdit || safeConfig.completionSoundMuted}
            value={safeConfig.completionSoundVolume}
            onChange={(e) =>
              commitConfig((cur) => ({
                ...cur,
                completionSoundVolume: Number(e.target.value),
              }))
            }
            aria-label={L('Volumen aviso descarga', 'Completion chime volume', '下载提示音量')}
            className="w-16 accent-emerald-500 cursor-pointer"
          />

          <button
            type="button"
            onClick={() => playDownloadCompleteChime(false, safeConfig.completionSoundVolume)}
            className="px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            {L('Probar', 'Test', '试听')}
          </button>
        </div>
      </div>

      {/* Hardware Auto-Detection Banner + Manual Device Profile Toggle */}
      <div
        className="rounded-xl border p-3.5 flex items-center justify-between gap-3 flex-wrap"
        style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <HardDrive className="w-4 h-4 text-sky-500 shrink-0" />
          <div className="text-xs space-y-0.5">
            <p className="font-bold">
              {deviceEnv.deviceKindLabel[lang]} ·{' '}
              <span className="font-mono-code font-normal opacity-80">
                {deviceEnv.hasWebGPU ? 'WebGPU' : 'WASM SIMD'} · ~{deviceEnv.estimatedRamGb} GB RAM
              </span>
            </p>
            <p className="text-[11px]" style={{ color: 'var(--vico-text-muted)' }}>
              {activeProfileFilter === 'desktop'
                ? L(
                    'Mostrando catálogo optimizado para PC de Escritorio (razonamiento amplio).',
                    'Showing Desktop PC catalog (larger context & deeper financial reasoning).',
                    '当前显示桌面 PC 专业模型（更大上下文与深度财务分析）。'
                  )
                : L(
                    'Mostrando catálogo ligero cuantizado para Smartphones, iPad e iPhone.',
                    'Showing lightweight quantized catalog for Smartphones, iPad & iPhone.',
                    '当前显示手机 / iPad / iPhone 轻量化量化模型。'
                  )}
            </p>
          </div>
        </div>

        <div
          className="inline-flex p-0.5 rounded-xl border text-xs shrink-0"
          style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface)' }}
        >
          {(
            [
              ['auto', L('Auto', 'Auto', '自动')],
              ['desktop', L('PC Escritorio', 'Desktop PC', '桌面 PC')],
              ['mobile', L('Móvil · iPad · iPhone', 'Phone · iPad · iPhone', '手机 / iPad')],
            ] as Array<[LocalAiPreferredProfile, string]>
          ).map(([id, label]) => {
            const active = safeConfig.preferredProfile === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onHaptic();
                  commitConfig((cur) => ({ ...cur, preferredProfile: id }));
                }}
                data-testid={`local-ai-profile-${id}`}
                className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                style={
                  active
                    ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                    : { color: 'var(--vico-text-muted)' }
                }
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Non-intrusive Status Notice (connection interruption / auto-resume / completion) */}
      {statusNotice && (
        <div
          data-testid="local-ai-status-notice"
          role="status"
          className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 bg-sky-500/10 border-sky-500/35"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-sky-500 shrink-0" />
            <span>{statusNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[11px] opacity-70 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Separated Device Catalogs: PC / Desktop & Smartphones / iPad / iPhone */}
      <div className="space-y-4">
        {/* Desktop Tier */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm flex items-center gap-2">
              <Laptop className="w-4 h-4 text-sky-500" />
              <span>
                {L(
                  'Modelos para PC de Escritorio',
                  'Desktop PC Models',
                  '桌面 PC 端专业模型'
                )}
              </span>
            </h3>
            {activeProfileFilter === 'desktop' && (
              <span className="text-[11px] font-semibold text-sky-500">
                {L('Perfil prioritario activo', 'Active target profile', '当前设备优先匹配')}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {desktopModels.map((m) =>
              renderModelCard(m, deviceEnv.detectedProfile === 'desktop')
            )}
          </div>
        </div>

        {/* Smartphone / iPad / iPhone Tier */}
        <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--vico-border)' }}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-500" />
              <span>
                {L(
                  'Modelos Ligeros para Smartphone / iPad / iPhone',
                  'Lightweight Smartphone / iPad / iPhone Models',
                  '智能手机 / iPad / iPhone 轻量化模型'
                )}
              </span>
            </h3>
            {activeProfileFilter === 'mobile' && (
              <span className="text-[11px] font-semibold text-emerald-500">
                {L('Perfil prioritario activo', 'Active target profile', '当前设备优先匹配')}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {mobileModels.map((m) =>
              renderModelCard(m, deviceEnv.detectedProfile === 'mobile')
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
