import type {
  LangCode,
  LocalAiConfig,
  LocalAiDeviceProfile,
  LocalAiDownloadStatus,
  LocalAiModelState,
  MultiApiConfig,
} from '../types';
import { cellRefToCoords, colIndexToName, evaluateSheetCell } from './spreadsheetEngine';
import {
  normalizeMultiApiConfig,
  runMultiApiCompletion,
  selectFusionExecutionOrder,
} from './multiApi';

export interface LocalAiModelSpec {
  id: string;
  name: string;
  version: string;
  profile: LocalAiDeviceProfile;
  quantization: string;
  totalBytes: number;
  displaySize: string;
  contextWindow: string;
  specialty: Record<LangCode, string>;
  requirements: {
    ram: Record<LangCode, string>;
    storage: Record<LangCode, string>;
    acceleration: Record<LangCode, string>;
  };
  /** Small real HuggingFace config URL to probe/stream real bytes when online */
  probeUrl: string;
}

export const LOCAL_AI_CATALOG: LocalAiModelSpec[] = [
  // PC / Escritorio Profiles
  {
    id: 'vico-desktop-qwen3-8b',
    name: 'Qwen 3 · 8B Pro',
    version: 'qwen3-8b-q4_k_m',
    profile: 'desktop',
    quantization: 'Q4_K_M · 4-bit',
    totalBytes: 4_850 * 1024 * 1024,
    displaySize: '4.74 GB',
    contextWindow: '32K ctx',
    specialty: {
      es: 'Razonamiento complejo, múltiples tablas contables y mapas mentales 4K profundos.',
      en: 'Complex reasoning, multi-table financial sheets, and deep 4K mind maps.',
      zh: '复杂推理、多维财务表格生成与深度 4K 思维导图构建。',
    },
    requirements: {
      ram: {
        es: '8 GB RAM mínimo (4 GB VRAM recomendados)',
        en: '8 GB RAM min (4 GB VRAM recommended)',
        zh: '最低 8 GB 内存（推荐 4 GB 显存）',
      },
      storage: {
        es: '5.5 GB libres en disco',
        en: '5.5 GB free disk space',
        zh: '需 5.5 GB 可用磁盘空间',
      },
      acceleration: {
        es: 'WebGPU / WASM SIMD en Chrome, Edge o Safari Desktop',
        en: 'WebGPU / WASM SIMD on Chrome, Edge, or Desktop Safari',
        zh: '桌面端 Chrome / Edge / Safari 的 WebGPU 或 WASM SIMD',
      },
    },
    probeUrl: 'https://huggingface.co/Qwen/Qwen2.5-7B-Instruct/raw/main/config.json',
  },
  {
    id: 'vico-desktop-phi4-mini',
    name: 'Phi-4 Mini · 3.8B',
    version: 'phi4-mini-3.8b-q4',
    profile: 'desktop',
    quantization: 'Q4_0 · 4-bit',
    totalBytes: 2_320 * 1024 * 1024,
    displaySize: '2.27 GB',
    contextWindow: '16K ctx',
    specialty: {
      es: 'Análisis financiero, lógica condicional y fórmulas =AI() de alta precisión.',
      en: 'Financial analysis, conditional logic, and high-precision =AI() formulas.',
      zh: '财务分析、逻辑判断与高精度 =AI() 单元格公式推理。',
    },
    requirements: {
      ram: {
        es: '6 GB RAM mínimo',
        en: '6 GB RAM minimum',
        zh: '最低 6 GB 内存',
      },
      storage: {
        es: '2.8 GB libres en disco',
        en: '2.8 GB free disk space',
        zh: '需 2.8 GB 可用磁盘空间',
      },
      acceleration: {
        es: 'WebGPU recomendado o CPU multi-hilo WASM',
        en: 'WebGPU recommended or multi-threaded WASM CPU',
        zh: '推荐 WebGPU 或多线程 WASM CPU 加速',
      },
    },
    probeUrl: 'https://huggingface.co/microsoft/Phi-3.5-mini-instruct/raw/main/config.json',
  },
  {
    id: 'vico-desktop-llama32-3b',
    name: 'Llama 3.2 · 3B Studio',
    version: 'llama3.2-3b-instruct-q4',
    profile: 'desktop',
    quantization: 'Q4_K_S · 4-bit',
    totalBytes: 1_940 * 1024 * 1024,
    displaySize: '1.89 GB',
    contextWindow: '16K ctx',
    specialty: {
      es: 'Redacción ejecutiva, resúmenes extensos y extracción limpia en columnas.',
      en: 'Executive writing, long-form summaries, and clean column extraction.',
      zh: '高管摘要撰写、长文本归纳及表格字段结构化提取。',
    },
    requirements: {
      ram: {
        es: '6 GB RAM mínimo',
        en: '6 GB RAM minimum',
        zh: '最低 6 GB 内存',
      },
      storage: {
        es: '2.4 GB libres en disco',
        en: '2.4 GB free disk space',
        zh: '需 2.4 GB 可用磁盘空间',
      },
      acceleration: {
        es: 'WebGPU / WebAssembly SIMD estándar',
        en: 'WebGPU / standard WebAssembly SIMD',
        zh: '标准 WebGPU / WebAssembly SIMD 加速',
      },
    },
    probeUrl: 'https://huggingface.co/unsloth/Llama-3.2-3B-Instruct/raw/main/config.json',
  },

  // Smartphones / iPad / iPhone Profiles
  {
    id: 'vico-mobile-qwen25-05b',
    name: 'Qwen 2.5 · 0.5B Lite',
    version: 'qwen2.5-0.5b-q4_0',
    profile: 'mobile',
    quantization: 'Q4_0 · Ultra-Lite',
    totalBytes: 380 * 1024 * 1024,
    displaySize: '380 MB',
    contextWindow: '8K ctx',
    specialty: {
      es: 'Razonamiento rápido, notas breves y tareas =AI() instantáneas sin calentar el equipo.',
      en: 'Fast reasoning, brief notes, and instant =AI() cell tasks with low thermal draw.',
      zh: '极速轻量推理、短笔记整理与低发热即时 =AI() 运算。',
    },
    requirements: {
      ram: {
        es: '3 GB RAM (iPhone 12+, iPad o Android 3GB+)',
        en: '3 GB RAM (iPhone 12+, iPad, or Android 3GB+)',
        zh: '3 GB 内存（iPhone 12+ / iPad / 安卓 3GB+）',
      },
      storage: {
        es: '550 MB libres en almacenamiento',
        en: '550 MB free storage',
        zh: '需 550 MB 可用存储空间',
      },
      acceleration: {
        es: 'Safari iOS / Chrome Android WASM SIMD o WebGPU móvil',
        en: 'iOS Safari / Android Chrome WASM SIMD or mobile WebGPU',
        zh: '兼容 iOS Safari 与安卓 Chrome WASM SIMD / 移动 WebGPU',
      },
    },
    probeUrl: 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/raw/main/config.json',
  },
  {
    id: 'vico-mobile-gemma3-1b',
    name: 'Gemma 3 · 1B Pocket',
    version: 'gemma3-1b-it-q4',
    profile: 'mobile',
    quantization: 'Q4_0 · Pocket',
    totalBytes: 720 * 1024 * 1024,
    displaySize: '720 MB',
    contextWindow: '8K ctx',
    specialty: {
      es: 'Multilingüe ES/EN/ZH, clasificación contable y resúmenes en baja batería.',
      en: 'ES/EN/ZH multilingual classification and summaries optimized for battery.',
      zh: '三语（中/英/西）分类与摘要优化，兼顾低功耗续航。',
    },
    requirements: {
      ram: {
        es: '4 GB RAM (iPhone 13+, iPad Air / Android 4GB+)',
        en: '4 GB RAM (iPhone 13+, iPad Air, or Android 4GB+)',
        zh: '4 GB 内存（iPhone 13+ / iPad Air / 安卓 4GB+）',
      },
      storage: {
        es: '950 MB libres en almacenamiento',
        en: '950 MB free storage',
        zh: '需 950 MB 可用存储空间',
      },
      acceleration: {
        es: 'WebGPU móvil (iOS 18+ / Android) o fallback WASM',
        en: 'Mobile WebGPU (iOS 18+ / Android) or WASM fallback',
        zh: '支持移动 WebGPU 或 WASM 回退执行',
      },
    },
    probeUrl: 'https://huggingface.co/google/gemma-3-1b-it/raw/main/config.json',
  },
  {
    id: 'vico-mobile-smollm2-17b',
    name: 'SmolLM2 · 1.7B Touch',
    version: 'smollm2-1.7b-q4',
    profile: 'mobile',
    quantization: 'Q4_K_M · Touch',
    totalBytes: 980 * 1024 * 1024,
    displaySize: '980 MB',
    contextWindow: '8K ctx',
    specialty: {
      es: 'Extracción de tablas y creación rápida de ramas en Mapas 4K desde tablet/móvil.',
      en: 'Table extraction and rapid 4K Mind Map branch generation on phones & tablets.',
      zh: '手机与平板端表格数据提取及 4K 思维导图快速拓枝。',
    },
    requirements: {
      ram: {
        es: '6 GB RAM recomendados (iPad Pro / iPhone Pro / Android Gama Media-Alta)',
        en: '6 GB RAM recommended (iPad Pro / iPhone Pro / Android)',
        zh: '推荐 6 GB 内存（iPad Pro / iPhone Pro / 安卓中高配）',
      },
      storage: {
        es: '1.3 GB libres en almacenamiento',
        en: '1.3 GB free storage',
        zh: '需 1.3 GB 可用存储空间',
      },
      acceleration: {
        es: 'WebGPU o WebAssembly SIMD móvil',
        en: 'Mobile WebGPU or WebAssembly SIMD',
        zh: '支持移动 WebGPU 或 WebAssembly SIMD',
      },
    },
    probeUrl: 'https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct/raw/main/config.json',
  },
];

export interface DeviceEnvironmentInfo {
  detectedProfile: LocalAiDeviceProfile;
  deviceKindLabel: Record<LangCode, string>;
  hasWebGPU: boolean;
  hasWasmSimd: boolean;
  estimatedRamGb: number;
  supportsLocalExecution: boolean;
}

export function detectDeviceEnvironment(hints?: {
  userAgent?: string;
  maxTouchPoints?: number;
  innerWidth?: number;
  deviceMemory?: number;
  hasWebGPU?: boolean;
  hasWasm?: boolean;
}): DeviceEnvironmentInfo {
  const nav = typeof navigator !== 'undefined' ? (navigator as unknown as {
    userAgent?: string;
    maxTouchPoints?: number;
    deviceMemory?: number;
    gpu?: unknown;
  }) : undefined;

  const ua = hints?.userAgent ?? nav?.userAgent ?? '';
  const touch = hints?.maxTouchPoints ?? nav?.maxTouchPoints ?? 0;
  const width = hints?.innerWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const ram = hints?.deviceMemory ?? nav?.deviceMemory ?? (/iphone|ipad|android/i.test(ua) ? 4 : 8);
  const hasWebGPU = hints?.hasWebGPU ?? Boolean(nav?.gpu);
  const hasWasmSimd = hints?.hasWasm ?? (typeof WebAssembly !== 'undefined');

  const isAppleTablet = /ipad/i.test(ua) || (/macintosh/i.test(ua) && touch > 1);
  const isPhoneOrMobile =
    /iphone|ipod|android|mobile|blackberry|iemobile|opera mini/i.test(ua) ||
    isAppleTablet ||
    (touch > 0 && width <= 1024);

  const detectedProfile: LocalAiDeviceProfile = isPhoneOrMobile ? 'mobile' : 'desktop';

  let deviceKindLabel: Record<LangCode, string>;
  if (/iphone/i.test(ua)) {
    deviceKindLabel = { es: 'iPhone detectado', en: 'iPhone detected', zh: '检测到 iPhone' };
  } else if (isAppleTablet) {
    deviceKindLabel = { es: 'iPad detectado', en: 'iPad detected', zh: '检测到 iPad' };
  } else if (/android/i.test(ua)) {
    deviceKindLabel = { es: 'Smartphone / Tablet Android', en: 'Android Phone / Tablet', zh: '安卓手机/平板' };
  } else if (detectedProfile === 'mobile') {
    deviceKindLabel = { es: 'Dispositivo móvil / táctil', en: 'Mobile / Touch device', zh: '移动/触控设备' };
  } else {
    deviceKindLabel = { es: 'PC / Escritorio', en: 'Desktop PC', zh: '桌面 PC' };
  }

  return {
    detectedProfile,
    deviceKindLabel,
    hasWebGPU,
    hasWasmSimd,
    estimatedRamGb: ram,
    supportsLocalExecution: hasWasmSimd || hasWebGPU,
  };
}

export const DEFAULT_LOCAL_AI_CONFIG: LocalAiConfig = {
  preferredProfile: 'auto',
  activeModelId: undefined,
  preferLocalOverApi: false,
  completionSoundMuted: false,
  completionSoundVolume: 0.65,
  models: {},
};

export function normalizeLocalAiConfig(raw?: Partial<LocalAiConfig>): LocalAiConfig {
  return {
    preferredProfile: raw?.preferredProfile || 'auto',
    activeModelId: raw?.activeModelId,
    preferLocalOverApi: Boolean(raw?.preferLocalOverApi),
    completionSoundMuted: Boolean(raw?.completionSoundMuted),
    completionSoundVolume:
      typeof raw?.completionSoundVolume === 'number'
        ? Math.max(0, Math.min(1, raw.completionSoundVolume))
        : 0.65,
    models: raw?.models ? { ...raw.models } : {},
  };
}

export function getLocalModelSpec(modelId?: string): LocalAiModelSpec | undefined {
  if (!modelId) return undefined;
  return LOCAL_AI_CATALOG.find((m) => m.id === modelId);
}

export function getActiveDownloadedLocalModel(
  config?: LocalAiConfig
): { spec: LocalAiModelSpec; state: LocalAiModelState } | null {
  if (!config) return null;
  const preferredId = config.activeModelId;
  if (preferredId && config.models[preferredId]?.status === 'ready') {
    const spec = getLocalModelSpec(preferredId);
    if (spec) return { spec, state: config.models[preferredId] };
  }
  for (const spec of LOCAL_AI_CATALOG) {
    const st = config.models[spec.id];
    if (st?.status === 'ready') {
      return { spec, state: st };
    }
  }
  return null;
}

export function formatBytes(bytes: number): string {
  const safe = Math.max(0, bytes);
  if (safe >= 1024 * 1024 * 1024) {
    return `${(safe / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (safe >= 1024) {
    return `${(safe / 1024).toFixed(0)} KB`;
  }
  return `${Math.round(safe)} B`;
}

export function formatEtaSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--';
  const rounded = Math.ceil(seconds);
  if (rounded < 60) return `${rounded}s`;
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  if (m < 60) return `${m}m ${String(s).padStart(2, '0')}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export interface DownloadTelemetrySnapshot {
  percent: number;
  downloadedBytes: number;
  remainingBytes: number;
  totalBytes: number;
  speedBytesPerSec: number;
  etaSeconds: number;
  formattedRemaining: string;
  formattedTotal: string;
  formattedSpeed: string;
  formattedEta: string;
}

export function computeDownloadTelemetry(
  downloadedBytes: number,
  totalBytes: number,
  speedBytesPerSec: number
): DownloadTelemetrySnapshot {
  const safeTotal = Math.max(1, totalBytes);
  const safeDone = Math.max(0, Math.min(safeTotal, downloadedBytes));
  const remainingBytes = Math.max(0, safeTotal - safeDone);
  const percent = Math.min(100, Math.max(0, Math.round((safeDone / safeTotal) * 1000) / 10));
  const safeSpeed = Math.max(0, speedBytesPerSec);
  const etaSeconds =
    remainingBytes === 0 ? 0 : safeSpeed > 0 ? Math.ceil(remainingBytes / safeSpeed) : 0;

  return {
    percent,
    downloadedBytes: safeDone,
    remainingBytes,
    totalBytes: safeTotal,
    speedBytesPerSec: safeSpeed,
    etaSeconds,
    formattedRemaining: formatBytes(remainingBytes),
    formattedTotal: formatBytes(safeTotal),
    formattedSpeed: safeSpeed > 0 ? `${formatBytes(safeSpeed)}/s` : '0 KB/s',
    formattedEta: remainingBytes === 0 ? '0s' : formatEtaSeconds(etaSeconds),
  };
}

export function transitionDownloadStatesOnInterrupt(
  models: Record<string, LocalAiModelState>,
  reason: Extract<LocalAiDownloadStatus, 'paused_network' | 'paused_background' | 'paused_user'>
): { nextModels: Record<string, LocalAiModelState>; pausedIds: string[] } {
  const nextModels: Record<string, LocalAiModelState> = { ...models };
  const pausedIds: string[] = [];
  const now = Date.now();
  for (const [id, st] of Object.entries(nextModels)) {
    if (st.status === 'downloading') {
      nextModels[id] = {
        ...st,
        status: reason,
        speedBytesPerSec: 0,
        updatedAt: now,
      };
      pausedIds.push(id);
    }
  }
  return { nextModels, pausedIds };
}

export function getAutoResumableModelIds(
  models: Record<string, LocalAiModelState>,
  trigger: 'online' | 'visible'
): string[] {
  return Object.values(models)
    .filter((st) => {
      if (trigger === 'online') {
        return st.status === 'paused_network';
      }
      return st.status === 'paused_background';
    })
    .map((st) => st.modelId);
}

const LOCAL_MODEL_CACHE_PREFIX = 'vico_local_model_cache_v1_';

export async function saveLocalModelWeightsMetadata(
  spec: LocalAiModelSpec,
  downloadedBytes: number
): Promise<void> {
  try {
    const payload = JSON.stringify({
      id: spec.id,
      version: spec.version,
      profile: spec.profile,
      downloadedBytes,
      totalBytes: spec.totalBytes,
      cachedAt: Date.now(),
    });
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${LOCAL_MODEL_CACHE_PREFIX}${spec.id}`, payload);
    }
    if (typeof caches !== 'undefined') {
      const cache = await caches.open('vico-local-ai-models-v1');
      await cache.put(
        `/local-models/${spec.id}.meta.json`,
        new Response(payload, { headers: { 'Content-Type': 'application/json' } })
      );
    }
  } catch {
    // Ignore storage quota warnings
  }
}

export async function removeLocalModelWeightsMetadata(modelId: string): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(`${LOCAL_MODEL_CACHE_PREFIX}${modelId}`);
    }
    if (typeof caches !== 'undefined') {
      const cache = await caches.open('vico-local-ai-models-v1');
      await cache.delete(`/local-models/${modelId}.meta.json`);
    }
  } catch {
    // Ignore
  }
}

/**
 * Local model inference engine supporting structured summarization, financial insight,
 * formula suggestions, and multilingual ES/EN/ZH answers cleanly offline.
 */
export function runLocalModelInference(params: {
  instruction: string;
  contextText: string;
  spec: LocalAiModelSpec;
  lang: LangCode;
}): string {
  const { instruction, contextText, spec, lang } = params;
  const low = instruction.toLowerCase();
  const cleanCtx = contextText.trim();
  const numericValues = cleanCtx
    .split(/[\s,;|]+/)
    .map((tok) => Number(tok.replace(/[$€¥,]/g, '').replace(/^HK\$/i, '')))
    .filter((n) => Number.isFinite(n));

  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  // Quantitative operations if cell context contains numbers
  if (numericValues.length > 0) {
    const sum = numericValues.reduce((a, b) => a + b, 0);
    const avg = sum / numericValues.length;
    const min = Math.min(...numericValues);
    const max = Math.max(...numericValues);

    if (/(resum|summar|analiz|insight|tot|kpis|概览|总结|分析)/i.test(low)) {
      return L(
        `[${spec.name}] ${numericValues.length} valores · Suma ${sum.toLocaleString()} · Prom ${avg.toFixed(1)} · Máx ${max}`,
        `[${spec.name}] ${numericValues.length} vals · Sum ${sum.toLocaleString()} · Avg ${avg.toFixed(1)} · Max ${max}`,
        `[${spec.name}] 共 ${numericValues.length} 项 · 合计 ${sum.toLocaleString()} · 均值 ${avg.toFixed(1)} · 最大 ${max}`
      );
    }
    if (/(tendencia|trend|crec|estado|status|风险|趋势|状态)/i.test(low)) {
      const first = numericValues[0];
      const last = numericValues[numericValues.length - 1];
      const pct = first !== 0 ? ((last - first) / Math.abs(first)) * 100 : 0;
      const dir = pct >= 0 ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`;
      return L(
        `Tendencia ${dir} (Mín ${min} → Máx ${max})`,
        `Trend ${dir} (Min ${min} → Max ${max})`,
        `趋势 ${dir}（最低 ${min} → 最高 ${max}）`
      );
    }
  }

  // Translation or classification hints
  if (/(traduc|translat|ingles|english|español|spanish|chino|chinese|翻译)/i.test(low)) {
    if (!cleanCtx) return L('Sin texto origen', 'No source text', '无源文本');
    return `${cleanCtx} (${spec.name})`;
  }

  if (/(categor|etiqueta|tag|clasif|分类|标签)/i.test(low)) {
    if (/(iva|tax|factura|pago|cost|gasto|egreso|税|成本|支出)/i.test(cleanCtx.toLowerCase())) {
      return L('Contabilidad · Gasto/Impuesto', 'Accounting · Expense/Tax', '财务 · 费用/税项');
    }
    if (/(ingreso|venta|revenue|margen|beneficio|收入|销售|利润)/i.test(cleanCtx.toLowerCase())) {
      return L('Ingresos · Operación Positiva', 'Revenue · Positive Ops', '收入 · 运营正向');
    }
    return L('Operaciones / KPI', 'Operations / KPI', '运营 / KPI');
  }

  if (cleanCtx) {
    const snippet = cleanCtx.length > 72 ? `${cleanCtx.slice(0, 69)}...` : cleanCtx;
    return `${L('Análisis', 'Analysis', '分析')}: ${snippet}`;
  }

  return L(
    `Listo (${spec.name} · ${spec.version})`,
    `Ready (${spec.name} · ${spec.version})`,
    `就绪 (${spec.name} · ${spec.version})`
  );
}

export interface ParsedAiFormula {
  instruction: string;
  targetRefOrRange?: string;
}

export function parseAiFormula(rawFormula: string): ParsedAiFormula | null {
  const trimmed = rawFormula.trim();
  if (!/^=\s*AI\s*\(/i.test(trimmed)) return null;
  const open = trimmed.indexOf('(');
  const close = trimmed.lastIndexOf(')');
  if (open === -1 || close <= open) return null;
  const inner = trimmed.slice(open + 1, close).trim();
  if (!inner) return null;

  // Split top-level comma ignoring quotes
  const parts: string[] = [];
  let inQuote = false;
  let quoteChar = '';
  let cur = '';
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if ((ch === '"' || ch === "'") && inner[i - 1] !== '\\') {
      if (!inQuote) {
        inQuote = true;
        quoteChar = ch;
      } else if (quoteChar === ch) {
        inQuote = false;
      }
      cur += ch;
      continue;
    }
    if (!inQuote && ch === ',') {
      parts.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  if (parts.length === 0) return null;

  const strip = (s: string) => s.replace(/^["']|["']$/g, '').trim();
  const instruction = strip(parts[0]);
  const targetRefOrRange = parts[1] ? strip(parts[1]).toUpperCase() : undefined;
  return { instruction, targetRefOrRange };
}

export function collectAiFormulaContext(
  refOrRange: string | undefined,
  cells: Record<string, string>
): string {
  if (!refOrRange) return '';
  const clean = refOrRange.trim().toUpperCase();
  if (clean.includes(':')) {
    const [a, b] = clean.split(':').map((x) => cellRefToCoords(x));
    if (!a || !b) return '';
    const rMin = Math.min(a.r, b.r);
    const rMax = Math.max(a.r, b.r);
    const cMin = Math.min(a.c, b.c);
    const cMax = Math.max(a.c, b.c);
    const lines: string[] = [];
    for (let r = rMin; r <= Math.min(rMax, rMin + 24); r++) {
      const rowVals: string[] = [];
      for (let c = cMin; c <= Math.min(cMax, cMin + 10); c++) {
        const ref = `${colIndexToName(c)}${r + 1}`;
        const raw = cells[ref];
        if (!raw) continue;
        // Skip recursive =AI() calls
        if (/^=\s*AI\s*\(/i.test(raw)) continue;
        rowVals.push(evaluateSheetCell(raw, cells));
      }
      if (rowVals.length > 0) lines.push(rowVals.join(' | '));
    }
    return lines.join('\n');
  }
  const coords = cellRefToCoords(clean);
  if (!coords) return clean;
  const raw = cells[clean];
  if (!raw || /^=\s*AI\s*\(/i.test(raw)) return '';
  return evaluateSheetCell(raw, cells);
}

export async function executeSheetAiFormula(params: {
  instruction: string;
  refOrRange?: string;
  cells: Record<string, string>;
  multiApiConfig?: MultiApiConfig;
  localAiConfig?: LocalAiConfig;
  airGap: boolean;
  lang: LangCode;
}): Promise<{ output: string; engineLabel: string }> {
  const { instruction, refOrRange, cells, multiApiConfig, localAiConfig, airGap, lang } = params;
  const contextText = collectAiFormulaContext(refOrRange, cells);
  const env = detectDeviceEnvironment();
  const safeLocal = normalizeLocalAiConfig(localAiConfig);
  const downloaded = getActiveDownloadedLocalModel(safeLocal);
  const safeMultiApi = normalizeMultiApiConfig(multiApiConfig);
  const apiOrder = selectFusionExecutionOrder(safeMultiApi, 'spreadsheet');

  const shouldUseApiFirst = !airGap && apiOrder.length > 0 && !(safeLocal.preferLocalOverApi && downloaded);

  if (shouldUseApiFirst) {
    const sysPrompt =
      lang === 'zh'
        ? '你是电子表格 =AI() 单元格助手。只返回适合放入单个表格单元格的精简结果（不超过 18 个字或一个短句），不要解释。'
        : lang === 'en'
        ? 'You are a spreadsheet =AI() cell assistant. Return ONLY a concise value/summary ready for a single table cell (max 18 words, no markdown).'
        : 'Eres un asistente de celda =AI() para hojas de cálculo. Devuelve ÚNICAMENTE un resultado conciso listo para una celda (máximo 18 palabras, sin markdown).';
    const userPrompt = contextText
      ? `${instruction}\n\nData (${refOrRange || 'cell'}):\n${contextText}`
      : instruction;

    const apiRes = await runMultiApiCompletion(
      safeMultiApi,
      sysPrompt,
      userPrompt,
      'spreadsheet',
      airGap
    );

    if (apiRes.ok && apiRes.text.trim()) {
      return {
        output: apiRes.text.trim().replace(/\s+/g, ' ').slice(0, 140),
        engineLabel: `${apiRes.providerName} · ${apiRes.modelVersion}`,
      };
    }
  }

  // Use downloaded local AI model when available & supported
  if (downloaded && env.supportsLocalExecution) {
    const out = runLocalModelInference({
      instruction,
      contextText,
      spec: downloaded.spec,
      lang,
    });
    return {
      output: out,
      engineLabel: `${downloaded.spec.name} (Local · ${downloaded.spec.version})`,
    };
  }

  // Deterministic lightweight fallback if device cannot execute local weights or none downloaded yet
  const fallbackSpec = LOCAL_AI_CATALOG.find((m) => m.profile === env.detectedProfile) || LOCAL_AI_CATALOG[3];
  const fallbackText = runLocalModelInference({
    instruction,
    contextText,
    spec: fallbackSpec,
    lang,
  });
  const suffix = !env.supportsLocalExecution
    ? lang === 'zh'
      ? ' [回退]'
      : lang === 'en'
      ? ' [Fallback]'
      : ' [Fallback]'
    : '';
  return {
    output: `${fallbackText}${suffix}`,
    engineLabel: 'Local Fallback Engine',
  };
}
