import type {
  AiProviderId,
  ApiKeySlot,
  ApiKeyTestStatus,
  LangCode,
  MultiApiConfig,
  ProviderApiConfig,
} from '../types';
import { generateId } from './core';

export const AI_PROVIDER_IDS: AiProviderId[] = [
  'gemini',
  'openai',
  'claude',
  'deepseek',
  'groq',
  'openrouter',
  'mammouth',
];

export const MAX_SLOTS_PER_PROVIDER = 8;

export interface ProviderMetadata {
  id: AiProviderId;
  name: string;
  accent: string;
  keyHint: string;
  defaultVersions: string[];
}

export const PROVIDER_META: Record<AiProviderId, ProviderMetadata> = {
  gemini: {
    id: 'gemini',
    name: 'Gemini',
    accent: '#0284c7',
    keyHint: 'AIza...',
    defaultVersions: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    accent: '#10b981',
    keyHint: 'sk-proj-... / sk-...',
    defaultVersions: ['gpt-4.1', 'gpt-4o', 'o4-mini', 'gpt-4.1-mini'],
  },
  claude: {
    id: 'claude',
    name: 'Claude',
    accent: '#d97706',
    keyHint: 'sk-ant-...',
    defaultVersions: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-latest', 'claude-3-5-haiku-latest'],
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    accent: '#4f46e5',
    keyHint: 'sk-...',
    defaultVersions: ['deepseek-chat', 'deepseek-reasoner'],
  },
  groq: {
    id: 'groq',
    name: 'Groq',
    accent: '#ea580c',
    keyHint: 'gsk_...',
    defaultVersions: ['llama-3.3-70b-versatile', 'qwen-qwq-32b', 'llama-3.1-8b-instant'],
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    accent: '#7c3aed',
    keyHint: 'sk-or-v1-...',
    defaultVersions: ['google/gemini-2.5-pro', 'anthropic/claude-sonnet-4', 'openai/gpt-4.1'],
  },
  mammouth: {
    id: 'mammouth',
    name: 'Mammouth AI',
    accent: '#e11d48',
    keyHint: 'sk-... (Mammouth)',
    defaultVersions: ['gpt-4.1', 'claude-sonnet-4-20250514', 'gemini-2.5-pro', 'deepseek-r1'],
  },
};

export function createEmptySlot(): ApiKeySlot {
  return {
    id: generateId('apislot'),
    key: '',
    status: 'untested',
  };
}

export function createDefaultMultiApiConfig(): MultiApiConfig {
  const providers = {} as Record<AiProviderId, ProviderApiConfig>;
  for (const id of AI_PROVIDER_IDS) {
    const meta = PROVIDER_META[id];
    providers[id] = {
      providerId: id,
      selectedVersion: meta.defaultVersions[0],
      availableVersions: [...meta.defaultVersions],
      autoDetectLatest: true,
      slots: [createEmptySlot()],
    };
  }
  return {
    fusionEnabled: true,
    providers,
  };
}

export function normalizeMultiApiConfig(raw?: Partial<MultiApiConfig>): MultiApiConfig {
  const base = createDefaultMultiApiConfig();
  if (!raw || !raw.providers) return base;
  for (const id of AI_PROVIDER_IDS) {
    const inc = raw.providers[id];
    if (inc) {
      const slots = Array.isArray(inc.slots) && inc.slots.length > 0
        ? inc.slots.slice(0, MAX_SLOTS_PER_PROVIDER).map((s) => ({
            ...createEmptySlot(),
            ...s,
          }))
        : [createEmptySlot()];
      base.providers[id] = {
        providerId: id,
        selectedVersion: inc.selectedVersion || base.providers[id].selectedVersion,
        availableVersions:
          Array.isArray(inc.availableVersions) && inc.availableVersions.length > 0
            ? inc.availableVersions
            : base.providers[id].availableVersions,
        autoDetectLatest: inc.autoDetectLatest !== undefined ? inc.autoDetectLatest : true,
        slots,
      };
    }
  }
  base.fusionEnabled = raw.fusionEnabled !== undefined ? Boolean(raw.fusionEnabled) : true;
  return base;
}

export function maskApiKey(key: string): string {
  const clean = key.trim();
  if (!clean) return '';
  if (clean.length <= 10) return '••••••••';
  return `${clean.slice(0, 6)}••••••${clean.slice(-4)}`;
}

/**
 * Splits a textarea or single input into cleaned non-empty candidate keys.
 */
export function parseBatchApiKeys(input: string): string[] {
  return input
    .split(/[\n,\s;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 8);
}

/**
 * Heuristic provider detection based on standard key prefixes.
 */
export function detectApiKeyProviderHint(key: string): AiProviderId | 'ambiguous_sk' | null {
  const k = key.trim();
  if (!k) return null;
  if (k.startsWith('AIza')) return 'gemini';
  if (k.startsWith('sk-ant-')) return 'claude';
  if (k.startsWith('sk-or-')) return 'openrouter';
  if (k.startsWith('gsk_')) return 'groq';
  if (k.startsWith('sk-proj-')) return 'openai';
  if (k.startsWith('sk-')) return 'ambiguous_sk';
  return null;
}

/**
 * Prioritizes newer/latest model identifiers at the top of the list.
 */
export function sortLatestModelVersions(models: string[], fallback: string[]): string[] {
  const uniq = Array.from(new Set(models.filter(Boolean)));
  if (uniq.length === 0) return [...fallback];
  const scoreModel = (m: string): number => {
    const low = m.toLowerCase();
    let score = 0;
    if (low.includes('2.5')) score += 50;
    if (low.includes('sonnet-4') || low.includes('opus-4') || low.includes('4.1') || low.includes('o4')) score += 45;
    if (low.includes('pro')) score += 12;
    if (low.includes('latest')) score += 15;
    if (low.includes('2025') || low.includes('2026')) score += 18;
    if (low.includes('reasoner') || low.includes('r1')) score += 14;
    if (low.includes('flash') || low.includes('4o')) score += 10;
    if (low.includes('3-7')) score += 12;
    if (low.includes('70b')) score += 10;
    if (low.includes('mini') || low.includes('haiku')) score -= 2;
    if (low.includes('preview') || low.includes('exp')) score -= 1;
    return score;
  };
  return uniq.sort((a, b) => scoreModel(b) - scoreModel(a) || b.localeCompare(a));
}

export interface KeyTestResult {
  key: string;
  providerId: AiProviderId | null;
  status: ApiKeyTestStatus;
  detectedModel?: string;
  detectedVersion?: string;
  availableVersions?: string[];
  quotaDetail?: string;
  errorReason?: string;
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 7500
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

export async function testSingleProviderKey(
  providerId: AiProviderId,
  rawKey: string,
  airGap = false
): Promise<KeyTestResult> {
  const key = rawKey.trim();
  if (!key) {
    return { key, providerId, status: 'untested', errorReason: 'Empty key' };
  }
  if (airGap) {
    return {
      key,
      providerId,
      status: 'invalid',
      errorReason: 'Air-Gap mode active (offline validation blocked)',
    };
  }

  const meta = PROVIDER_META[providerId];
  try {
    if (providerId === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`;
      const { ok, status, data } = await fetchJsonWithTimeout(url, { method: 'GET' });
      if (ok && data && Array.isArray(data.models)) {
        const genModels = (data.models as Array<{ name?: string; supportedGenerationMethods?: string[] }>)
          .filter((m) => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent'))
          .map((m) => (m.name || '').replace(/^models\//, ''))
          .filter((n) => n.startsWith('gemini'));
        const sorted = sortLatestModelVersions(genModels, meta.defaultVersions);
        return {
          key,
          providerId,
          status: 'valid',
          detectedModel: sorted[0],
          detectedVersion: sorted[0],
          availableVersions: sorted.slice(0, 12),
          quotaDetail: 'Active',
        };
      }
      if (status === 429) {
        return { key, providerId, status: 'quota_exceeded', errorReason: 'HTTP 429 Quota exceeded' };
      }
      const errObj = data?.error as { message?: string } | undefined;
      return {
        key,
        providerId,
        status: 'invalid',
        errorReason: errObj?.message || `HTTP ${status}`,
      };
    }

    if (providerId === 'claude') {
      const { ok, status, data } = await fetchJsonWithTimeout('https://api.anthropic.com/v1/models', {
        method: 'GET',
        headers: {
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
      });
      if (ok && data && Array.isArray(data.data)) {
        const ids = (data.data as Array<{ id?: string }>).map((m) => m.id || '').filter(Boolean);
        const sorted = sortLatestModelVersions(ids, meta.defaultVersions);
        return {
          key,
          providerId,
          status: 'valid',
          detectedModel: sorted[0],
          detectedVersion: sorted[0],
          availableVersions: sorted.slice(0, 12),
          quotaDetail: 'Active',
        };
      }
      if (status === 429 || status === 402) {
        return { key, providerId, status: 'quota_exceeded', errorReason: `HTTP ${status} Quota/Credits exhausted` };
      }
      const errObj = data?.error as { message?: string } | undefined;
      return {
        key,
        providerId,
        status: 'invalid',
        errorReason: errObj?.message || `HTTP ${status}`,
      };
    }

    if (providerId === 'openrouter') {
      const authRes = await fetchJsonWithTimeout('https://openrouter.ai/api/v1/auth/key', {
        method: 'GET',
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!authRes.ok) {
        return {
          key,
          providerId,
          status: authRes.status === 429 || authRes.status === 402 ? 'quota_exceeded' : 'invalid',
          errorReason: `HTTP ${authRes.status}`,
        };
      }
      const authData = authRes.data?.data as { limit_remaining?: number | null } | undefined;
      if (authData && typeof authData.limit_remaining === 'number' && authData.limit_remaining <= 0) {
        return {
          key,
          providerId,
          status: 'quota_exceeded',
          errorReason: 'Remaining credits = 0',
        };
      }
      const modRes = await fetchJsonWithTimeout('https://openrouter.ai/api/v1/models', {
        method: 'GET',
      });
      const ids =
        modRes.ok && Array.isArray(modRes.data?.data)
          ? (modRes.data!.data as Array<{ id?: string }>).slice(0, 40).map((m) => m.id || '').filter(Boolean)
          : meta.defaultVersions;
      const sorted = sortLatestModelVersions(ids, meta.defaultVersions);
      return {
        key,
        providerId,
        status: 'valid',
        detectedModel: sorted[0],
        detectedVersion: sorted[0],
        availableVersions: sorted.slice(0, 12),
        quotaDetail:
          typeof authData?.limit_remaining === 'number'
            ? `$${authData.limit_remaining.toFixed(2)} left`
            : 'Active',
      };
    }

    // OpenAI / DeepSeek / Groq / Mammouth AI share standard OpenAI /models Bearer check
    const endpointMap: Record<'openai' | 'deepseek' | 'groq' | 'mammouth', string> = {
      openai: 'https://api.openai.com/v1/models',
      deepseek: 'https://api.deepseek.com/models',
      groq: 'https://api.groq.com/openai/v1/models',
      mammouth: 'https://api.mammouth.ai/v1/models',
    };
    const { ok, status, data } = await fetchJsonWithTimeout(
      endpointMap[providerId as 'openai' | 'deepseek' | 'groq' | 'mammouth'],
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${key}` },
      }
    );

    if (ok && data && Array.isArray(data.data)) {
      let ids = (data.data as Array<{ id?: string }>).map((m) => m.id || '').filter(Boolean);
      if (providerId === 'openai') {
        const chatIds = ids.filter((id) => /^(gpt-|o1|o3|o4|chatgpt)/.test(id));
        if (chatIds.length > 0) ids = chatIds;
      }
      const sorted = sortLatestModelVersions(ids, meta.defaultVersions);
      return {
        key,
        providerId,
        status: 'valid',
        detectedModel: sorted[0],
        detectedVersion: sorted[0],
        availableVersions: sorted.slice(0, 12),
        quotaDetail: 'Active',
      };
    }

    if (status === 429 || status === 402) {
      return { key, providerId, status: 'quota_exceeded', errorReason: `HTTP ${status} Quota/Balance empty` };
    }
    const errObj = data?.error as { message?: string } | undefined;
    return {
      key,
      providerId,
      status: 'invalid',
      errorReason: errObj?.message || `HTTP ${status}`,
    };
  } catch (err) {
    return {
      key,
      providerId,
      status: 'invalid',
      errorReason: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export function collectExistingKeySet(config: MultiApiConfig): Set<string> {
  const existing = new Set<string>();
  for (const pid of AI_PROVIDER_IDS) {
    for (const slot of config.providers[pid]?.slots || []) {
      const k = slot.key.trim();
      if (k) existing.add(k);
    }
  }
  return existing;
}

/**
 * Tests 1 or multiple pasted keys, detecting duplicates, auto-identifying the provider,
 * validating live quota/tokens, and capturing the latest available model versions.
 */
export async function batchDetectAndTestKeys(
  rawInput: string,
  config: MultiApiConfig,
  airGap = false
): Promise<KeyTestResult[]> {
  const keys = parseBatchApiKeys(rawInput);
  const existingKeys = collectExistingKeySet(config);
  const seenInBatch = new Set<string>();
  const results: KeyTestResult[] = [];

  for (const key of keys) {
    if (seenInBatch.has(key) || existingKeys.has(key)) {
      results.push({
        key,
        providerId: detectApiKeyProviderHint(key) === 'ambiguous_sk' ? null : (detectApiKeyProviderHint(key) as AiProviderId | null),
        status: 'duplicate',
        errorReason: 'Duplicate key already present',
      });
      continue;
    }
    seenInBatch.add(key);

    if (airGap) {
      results.push({
        key,
        providerId: null,
        status: 'invalid',
        errorReason: 'Air-Gap active (offline)',
      });
      continue;
    }

    const hint = detectApiKeyProviderHint(key);
    if (hint && hint !== 'ambiguous_sk') {
      results.push(await testSingleProviderKey(hint, key, airGap));
      continue;
    }

    // Ambiguous `sk-...` or custom format: probe OpenAI -> DeepSeek -> Mammouth AI
    const candidates: AiProviderId[] =
      hint === 'ambiguous_sk'
        ? ['openai', 'deepseek', 'mammouth']
        : ['gemini', 'openai', 'claude', 'deepseek', 'groq', 'openrouter', 'mammouth'];

    let resolved: KeyTestResult | null = null;
    for (const pid of candidates) {
      const attempt = await testSingleProviderKey(pid, key, airGap);
      if (attempt.status === 'valid' || attempt.status === 'quota_exceeded') {
        resolved = attempt;
        break;
      }
      if (!resolved) resolved = attempt;
    }
    results.push(
      resolved || {
        key,
        providerId: null,
        status: 'invalid',
        errorReason: 'Unrecognized or invalid API key',
      }
    );
  }

  return results;
}

/**
 * Distributes valid tested keys cleanly into matching provider cells in order,
 * opening additional slots up to MAX_SLOTS_PER_PROVIDER (8).
 */
export function assignTestedKeysToConfig(
  config: MultiApiConfig,
  results: KeyTestResult[]
): { nextConfig: MultiApiConfig; assignedCount: number; skippedDuplicates: number } {
  const next = normalizeMultiApiConfig(config);
  const existing = collectExistingKeySet(next);
  let assignedCount = 0;
  let skippedDuplicates = 0;

  for (const res of results) {
    if (!res.providerId || res.status !== 'valid') continue;
    const cleanKey = res.key.trim();
    if (existing.has(cleanKey)) {
      skippedDuplicates += 1;
      continue;
    }

    const pCfg = next.providers[res.providerId];
    const newSlot: ApiKeySlot = {
      id: generateId('apislot'),
      key: cleanKey,
      status: 'valid',
      detectedModel: res.detectedModel,
      detectedVersion: res.detectedVersion,
      quotaDetail: res.quotaDetail,
      testedAt: Date.now(),
    };

    const emptyIdx = pCfg.slots.findIndex((s) => !s.key.trim());
    if (emptyIdx >= 0) {
      pCfg.slots[emptyIdx] = newSlot;
    } else if (pCfg.slots.length < MAX_SLOTS_PER_PROVIDER) {
      pCfg.slots.push(newSlot);
    } else {
      continue;
    }

    if (res.availableVersions && res.availableVersions.length > 0) {
      pCfg.availableVersions = res.availableVersions;
      if (pCfg.autoDetectLatest) {
        pCfg.selectedVersion = res.availableVersions[0];
      }
    } else if (res.detectedVersion && pCfg.autoDetectLatest) {
      pCfg.selectedVersion = res.detectedVersion;
    }

    existing.add(cleanKey);
    assignedCount += 1;
  }

  return { nextConfig: next, assignedCount, skippedDuplicates };
}

export type FusionTaskType = 'spreadsheet' | 'mindmap' | 'reasoning' | 'general';

/**
 * Orders candidate provider + valid key slots according to `Fusión APIs` task intelligence
 * or primary single-provider priority.
 */
export function selectFusionExecutionOrder(
  config: MultiApiConfig,
  taskType: FusionTaskType
): Array<{ providerId: AiProviderId; slot: ApiKeySlot; version: string }> {
  const taskPreference: Record<FusionTaskType, AiProviderId[]> = {
    spreadsheet: ['gemini', 'openai', 'claude', 'deepseek', 'mammouth', 'openrouter', 'groq'],
    mindmap: ['claude', 'gemini', 'openai', 'mammouth', 'openrouter', 'deepseek', 'groq'],
    reasoning: ['deepseek', 'openai', 'claude', 'gemini', 'mammouth', 'openrouter', 'groq'],
    general: ['gemini', 'openai', 'claude', 'groq', 'deepseek', 'openrouter', 'mammouth'],
  };

  const order = config.fusionEnabled ? taskPreference[taskType] : AI_PROVIDER_IDS;
  const candidates: Array<{ providerId: AiProviderId; slot: ApiKeySlot; version: string }> = [];

  for (const pid of order) {
    const pCfg = config.providers[pid];
    if (!pCfg) continue;
    const healthySlots = pCfg.slots.filter(
      (s) => s.key.trim() !== '' && s.status !== 'invalid' && s.status !== 'quota_exceeded'
    );
    for (const slot of healthySlots) {
      candidates.push({
        providerId: pid,
        slot,
        version: slot.detectedVersion || pCfg.selectedVersion || PROVIDER_META[pid].defaultVersions[0],
      });
    }
    if (!config.fusionEnabled && healthySlots.length > 0) {
      // Single-provider mode sticks to the first provider unless its slots exhaust
      continue;
    }
  }

  return candidates;
}

export interface MultiApiCompletionResult {
  ok: boolean;
  text: string;
  providerId?: AiProviderId;
  providerName: string;
  modelVersion: string;
  failoverTrace: string[];
  updatedConfig?: MultiApiConfig;
}

async function callProviderChatApi(
  providerId: AiProviderId,
  apiKey: string,
  version: string,
  systemPrompt: string,
  userPrompt: string
): Promise<{ ok: boolean; status: number; text: string; error?: string }> {
  try {
    if (providerId === 'gemini') {
      const modelId = version.replace(/^models\//, '');
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelId
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const { ok, status, data } = await fetchJsonWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.25 },
          }),
        },
        15000
      );
      if (ok && data && Array.isArray(data.candidates)) {
        const cand = data.candidates[0] as { content?: { parts?: Array<{ text?: string }> } } | undefined;
        const txt = cand?.content?.parts?.map((p) => p.text || '').join('') || '';
        return { ok: true, status, text: txt };
      }
      return { ok: false, status, text: '', error: `Gemini HTTP ${status}` };
    }

    if (providerId === 'claude') {
      const { ok, status, data } = await fetchJsonWithTimeout(
        'https://api.anthropic.com/v1/messages',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          },
          body: JSON.stringify({
            model: version,
            max_tokens: 1800,
            system: systemPrompt,
            messages: [{ role: 'user', content: userPrompt }],
          }),
        },
        15000
      );
      if (ok && data && Array.isArray(data.content)) {
        const txt = (data.content as Array<{ text?: string }>).map((b) => b.text || '').join('');
        return { ok: true, status, text: txt };
      }
      return { ok: false, status, text: '', error: `Claude HTTP ${status}` };
    }

    const endpointMap: Record<'openai' | 'deepseek' | 'groq' | 'openrouter' | 'mammouth', string> = {
      openai: 'https://api.openai.com/v1/chat/completions',
      deepseek: 'https://api.deepseek.com/chat/completions',
      groq: 'https://api.groq.com/openai/v1/chat/completions',
      openrouter: 'https://openrouter.ai/api/v1/chat/completions',
      mammouth: 'https://api.mammouth.ai/v1/chat/completions',
    };

    const { ok, status, data } = await fetchJsonWithTimeout(
      endpointMap[providerId as 'openai' | 'deepseek' | 'groq' | 'openrouter' | 'mammouth'],
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: version,
          temperature: 0.25,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      },
      15000
    );

    if (ok && data && Array.isArray(data.choices)) {
      const ch = data.choices[0] as { message?: { content?: string } } | undefined;
      return { ok: true, status, text: ch?.message?.content || '' };
    }
    return { ok: false, status, text: '', error: `${PROVIDER_META[providerId].name} HTTP ${status}` };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      text: '',
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export function getActiveProviderSummary(
  config: MultiApiConfig,
  lang: LangCode
): { providerName: string; modelVersion: string; hasExternalKey: boolean } {
  const order = selectFusionExecutionOrder(config, 'general');
  if (order.length > 0) {
    const top = order[0];
    return {
      providerName: PROVIDER_META[top.providerId].name,
      modelVersion: top.version,
      hasExternalKey: true,
    };
  }
  return {
    providerName:
      lang === 'zh'
        ? 'VICO 本地专家引擎'
        : lang === 'en'
        ? 'VICO Local Specialist'
        : 'Motor Especialista VICO',
    modelVersion: 'local-specialist-v1',
    hasExternalKey: false,
  };
}

/**
 * Executes an LLM completion using Multi-API Fusion routing & automatic failover across
 * healthy provider keys when quota or availability fails.
 */
export async function runMultiApiCompletion(
  config: MultiApiConfig,
  systemPrompt: string,
  userPrompt: string,
  taskType: FusionTaskType,
  airGap = false
): Promise<MultiApiCompletionResult> {
  if (airGap) {
    return {
      ok: false,
      text: '',
      providerName: 'VICO Local Specialist',
      modelVersion: 'local-specialist-v1',
      failoverTrace: ['Air-Gap active → local deterministic mode'],
    };
  }

  const candidates = selectFusionExecutionOrder(config, taskType);
  if (candidates.length === 0) {
    return {
      ok: false,
      text: '',
      providerName: 'VICO Local Specialist',
      modelVersion: 'local-specialist-v1',
      failoverTrace: [],
    };
  }

  const failoverTrace: string[] = [];
  const nextConfig = normalizeMultiApiConfig(config);
  let mutated = false;

  for (const cand of candidates) {
    const res = await callProviderChatApi(
      cand.providerId,
      cand.slot.key,
      cand.version,
      systemPrompt,
      userPrompt
    );
    if (res.ok && res.text.trim()) {
      return {
        ok: true,
        text: res.text,
        providerId: cand.providerId,
        providerName: PROVIDER_META[cand.providerId].name,
        modelVersion: cand.version,
        failoverTrace,
        updatedConfig: mutated ? nextConfig : undefined,
      };
    }

    const reason =
      res.status === 429 || res.status === 402
        ? 'quota_exceeded'
        : res.status === 401 || res.status === 403
        ? 'invalid'
        : res.error || 'error';
    failoverTrace.push(`${PROVIDER_META[cand.providerId].name} (${cand.version}) → ${reason}`);

    if (res.status === 429 || res.status === 402 || res.status === 401 || res.status === 403) {
      const slotList = nextConfig.providers[cand.providerId].slots;
      const idx = slotList.findIndex((s) => s.id === cand.slot.id);
      if (idx >= 0) {
        slotList[idx] = {
          ...slotList[idx],
          status: res.status === 429 || res.status === 402 ? 'quota_exceeded' : 'invalid',
          errorReason: res.error,
          testedAt: Date.now(),
        };
        mutated = true;
      }
    }
  }

  return {
    ok: false,
    text: '',
    providerName: 'VICO Local Specialist',
    modelVersion: 'local-specialist-v1',
    failoverTrace,
    updatedConfig: mutated ? nextConfig : undefined,
  };
}
