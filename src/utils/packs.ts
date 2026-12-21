import { I18N } from '../data/i18n';
import { BANNER_PRESETS, ENTERPRISE_TEMPLATE_NOTES } from '../data/seedData';
import { SUBLEMAS } from '../data/sublemas';
import { VOICE_COMMANDS_150, registerExtendedVoiceCommands, type VoiceCommandDef } from './nlp';

import {
  computeBytesDigestHex,
  verifyPackIntegrity,
  type OfflinePackBundle,
  type PackIntegrityMeta,
} from './packIntegrity';

export { computeBytesDigestHex, verifyPackIntegrity };
export type { OfflinePackBundle, PackIntegrityMeta };

export const PACK_CACHE_NAME = 'vico-daily-packs-v1';
const PACK_INTEGRITY_KEY = 'vico_pack_integrity_v1';

export interface VerifiedPackResult {
  bytes: number;
  blob: Blob;
  sha256: string;
  integrityVerified: boolean;
}

const CANTONESE_HK_EXTENDED_COMMANDS: VoiceCommandDef[] = [
  { id: 'yue_ext_1', lang: 'zh', intent: 'alarm', phrase: '幫我較個鬧鐘', example: '幫我較個鬧鐘 聽朝七點半 返工' },
  { id: 'yue_ext_2', lang: 'zh', intent: 'alarm', phrase: '較返個鬧鐘', example: '較返個鬧鐘 兩粒鐘後 落樓' },
  { id: 'yue_ext_3', lang: 'zh', intent: 'alarm', phrase: '一個字後叫我', example: '一個字後叫我 熄火' },
  { id: 'yue_ext_4', lang: 'zh', intent: 'alarm', phrase: '半粒鐘後', example: '半粒鐘後 較鬧鐘 休息' },
  { id: 'yue_ext_5', lang: 'zh', intent: 'alarm', phrase: '聽朝叫醒我', example: '聽朝叫醒我 六點半' },
  { id: 'yue_ext_6', lang: 'zh', intent: 'reminder', phrase: '提一提我', example: '提一提我 聽朝九點開會' },
  { id: 'yue_ext_7', lang: 'zh', intent: 'reminder', phrase: '唔好畀我唔記得', example: '唔好畀我唔記得 交租' },
  { id: 'yue_ext_8', lang: 'zh', intent: 'reminder', phrase: '一陣間提我', example: '一陣間提我 覆機' },
  { id: 'yue_ext_9', lang: 'zh', intent: 'reminder', phrase: '聽晚提我', example: '聽晚提我 飲茶' },
  { id: 'yue_ext_10', lang: 'zh', intent: 'reminder', phrase: '晏晝提醒我', example: '晏晝提醒我 睇醫生' },
  { id: 'yue_ext_11', lang: 'zh', intent: 'note', phrase: '幫我記低', example: '幫我記低 買餸清單' },
  { id: 'yue_ext_12', lang: 'zh', intent: 'note', phrase: '記低個筆記', example: '記低個筆記 過數紀錄' },
  { id: 'yue_ext_13', lang: 'zh', intent: 'note', phrase: '整返個筆記', example: '整返個筆記 團隊開會重點' },
  { id: 'yue_ext_14', lang: 'zh', intent: 'note', phrase: '開個備忘', example: '開個備忘 收工買牛奶' },
];

const EXTRA_REGIONAL_COMMANDS: Record<'es' | 'en' | 'zh', VoiceCommandDef[]> = {
  es: [
    { id: 'es_ext_1', lang: 'es', intent: 'alarm', phrase: 'avísame con una alarma', example: 'avísame con una alarma mañana a las 7' },
    { id: 'es_ext_2', lang: 'es', intent: 'reminder', phrase: 'recuérdame luego', example: 'recuérdame luego enviar el presupuesto' },
    { id: 'es_ext_3', lang: 'es', intent: 'note', phrase: 'guarda esto en notas', example: 'guarda esto en notas llamar al técnico' },
  ],
  en: [
    { id: 'en_ext_1', lang: 'en', intent: 'alarm', phrase: 'ring me at', example: 'ring me at 7:30am morning call' },
    { id: 'en_ext_2', lang: 'en', intent: 'reminder', phrase: 'drop a reminder', example: 'drop a reminder send invoice tomorrow' },
    { id: 'en_ext_3', lang: 'en', intent: 'note', phrase: 'save this note', example: 'save this note sprint highlights' },
  ],
  zh: [
    { id: 'zh_ext_1', lang: 'zh', intent: 'alarm', phrase: '帮我定个闹钟', example: '帮我定个闹钟 明天7点半' },
    { id: 'zh_ext_2', lang: 'zh', intent: 'reminder', phrase: '一会儿提醒我', example: '一会儿提醒我 喝水' },
    { id: 'zh_ext_3', lang: 'zh', intent: 'note', phrase: '帮我记下来', example: '帮我记下来 会议要点' },
  ],
};

function buildPackPayload(packId: string): OfflinePackBundle {
  if (packId === 'lang_yue') {
    return {
      packId,
      version: '1.1.0',
      payload: {
        language: 'zh-HK',
        region: 'Hong Kong Cantonese (粵語)',
        voiceCommands: CANTONESE_HK_EXTENDED_COMMANDS,
        timeUnits: ['半個鐘', '半粒鐘', '一粒鐘', '兩粒鐘', '個字', '一陣間', '晏啲', '聽朝', '聽晚', '晏晝', '下晝'],
        ttsVoiceHints: ['zh-HK', 'yue-HK', 'Sinji', 'Tracy', 'Danny'],
      },
    };
  }

  if (packId === 'lang_es' || packId === 'lang_en' || packId === 'lang_zh') {
    const code = packId.replace('lang_', '') as 'es' | 'en' | 'zh';
    return {
      packId,
      version: '1.1.0',
      payload: {
        language: code,
        dictionary: I18N[code],
        sublemas: SUBLEMAS.map((s, idx) => ({ id: idx + 1, text: s[code] })),
        voiceCommands: [
          ...VOICE_COMMANDS_150.filter((c) => c.lang === code),
          ...EXTRA_REGIONAL_COMMANDS[code],
        ],
      },
    };
  }

  if (packId === 'res_templates') {
    return {
      packId,
      version: '1.0.0',
      payload: {
        templates: ENTERPRISE_TEMPLATE_NOTES,
      },
    };
  }

  if (packId === 'res_nlp_ext' || packId === 'res_nlp_extra') {
    return {
      packId: 'res_nlp_ext',
      version: '1.1.0',
      payload: {
        allCommands: VOICE_COMMANDS_150,
        cantoneseCommands: CANTONESE_HK_EXTENDED_COMMANDS,
        regionalAliases: [
          ...EXTRA_REGIONAL_COMMANDS.es,
          ...EXTRA_REGIONAL_COMMANDS.en,
          ...EXTRA_REGIONAL_COMMANDS.zh,
        ],
        relativeTimeExpressions: [
          'in 5 minutes',
          'in 15 minutes',
          'in 30 minutes',
          'tomorrow at 9am',
          'en 15 minutos',
          'mañana a las 8',
          '15分钟后',
          '明天早上7点半',
          '半粒鐘後',
          '兩個字後',
          '聽朝七點半',
          '聽晚八點',
        ],
      },
    };
  }

  return {
    packId,
    version: '1.0.0',
    payload: {
      assets: [BANNER_PRESETS.crystal, BANNER_PRESETS.oled, BANNER_PRESETS.console, '/icon.svg'],
    },
  };
}

function readIntegrityMap(): Record<string, PackIntegrityMeta> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PACK_INTEGRITY_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PackIntegrityMeta>) : {};
  } catch {
    return {};
  }
}

function writeIntegrityMeta(meta: PackIntegrityMeta): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readIntegrityMap();
    map[meta.packId] = meta;
    window.localStorage.setItem(PACK_INTEGRITY_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function getPackIntegrityMeta(packId: string): PackIntegrityMeta | null {
  const map = readIntegrityMap();
  return map[packId] || null;
}

export function activatePackRuntime(packId: string, bundle: OfflinePackBundle): void {
  const payload = bundle.payload as {
    voiceCommands?: VoiceCommandDef[];
    cantoneseCommands?: VoiceCommandDef[];
    regionalAliases?: VoiceCommandDef[];
  } | null;
  if (!payload) return;
  if (packId === 'lang_yue' && Array.isArray(payload.voiceCommands)) {
    registerExtendedVoiceCommands('lang_yue', payload.voiceCommands);
  } else if ((packId === 'lang_es' || packId === 'lang_en' || packId === 'lang_zh') && Array.isArray(payload.voiceCommands)) {
    registerExtendedVoiceCommands(packId, payload.voiceCommands);
  } else if (packId === 'res_nlp_ext' || packId === 'res_nlp_extra') {
    const merged: VoiceCommandDef[] = [
      ...(Array.isArray(payload.cantoneseCommands) ? payload.cantoneseCommands : []),
      ...(Array.isArray(payload.regionalAliases) ? payload.regionalAliases : []),
    ];
    if (merged.length > 0) registerExtendedVoiceCommands('res_nlp_ext', merged);
  }
}

/**
 * Re-verifies and hydrates already-installed voice packs from Cache Storage lazily after startup.
 */
export async function hydrateInstalledVoicePacks(installedIds: string[]): Promise<string[]> {
  if (typeof caches === 'undefined') return [];
  const hydrated: string[] = [];
  const voiceIds = installedIds.filter(
    (id) => id === 'lang_yue' || id === 'lang_es' || id === 'lang_en' || id === 'lang_zh' || id === 'res_nlp_ext'
  );
  if (voiceIds.length === 0) return [];
  try {
    const cache = await caches.open(PACK_CACHE_NAME);
    for (const packId of voiceIds) {
      const meta = getPackIntegrityMeta(packId);
      const cached = await cache.match(`/packs/${packId}.json`);
      if (!cached) continue;
      const bytes = new Uint8Array(await cached.arrayBuffer());
      if (meta && meta.sha256) {
        try {
          const verified = await verifyPackIntegrity(bytes, meta.sha256, meta.bytes, packId);
          activatePackRuntime(packId, verified);
          hydrated.push(packId);
        } catch {
          // Drop corrupted cached bundle cleanly
          await cache.delete(`/packs/${packId}.json`);
        }
      } else {
        try {
          const parsed = JSON.parse(new TextDecoder().decode(bytes)) as OfflinePackBundle;
          if (parsed?.payload) {
            activatePackRuntime(packId, parsed);
            hydrated.push(packId);
          }
        } catch {
          await cache.delete(`/packs/${packId}.json`);
        }
      }
    }
  } catch {
    // ignore cache errors in restricted environments
  }
  return hydrated;
}

/**
 * Downloads/builds a real offline pack, stores it in Cache Storage, reads it BACK,
 * verifies SHA-256 + byte length + JSON schema to guarantee zero corruption,
 * and auto-installs its runtime rules into the offline NLP engine.
 */
export async function installRealOfflinePack(packId: string): Promise<VerifiedPackResult> {
  let totalBytes = 0;

  if (packId === 'res_wallpapers') {
    const urls = [BANNER_PRESETS.crystal, BANNER_PRESETS.oled, BANNER_PRESETS.console, '/icon.svg'];
    const cache = typeof caches !== 'undefined' ? await caches.open(PACK_CACHE_NAME) : null;
    const fetchedMeta: Array<{ url: string; bytes: number; sha256: string }> = [];

    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const buf = await res.clone().arrayBuffer();
          const digest = await computeBytesDigestHex(new Uint8Array(buf));
          totalBytes += buf.byteLength;
          fetchedMeta.push({ url, bytes: buf.byteLength, sha256: digest });
          if (cache) await cache.put(url, res);
        }
      } catch {
        if (typeof caches !== 'undefined') {
          const existing = await caches.match(url);
          if (existing) {
            const buf = await existing.arrayBuffer();
            const digest = await computeBytesDigestHex(new Uint8Array(buf));
            totalBytes += buf.byteLength;
            fetchedMeta.push({ url, bytes: buf.byteLength, sha256: digest });
          }
        }
      }
    }

    const manifestJson = JSON.stringify({ packId, version: '1.0.0', payload: { assets: fetchedMeta } }, null, 2);
    const encoded = new TextEncoder().encode(manifestJson);
    const expectedHash = await computeBytesDigestHex(encoded);
    const manifestBlob = new Blob([encoded], { type: 'application/json' });
    if (cache) {
      await cache.put(
        `/packs/${packId}.json`,
        new Response(manifestBlob.slice(), { headers: { 'Content-Type': 'application/json' } })
      );
      const readBack = await cache.match(`/packs/${packId}.json`);
      if (readBack) {
        const verifyBytes = new Uint8Array(await readBack.arrayBuffer());
        await verifyPackIntegrity(verifyBytes, expectedHash, encoded.byteLength, packId);
      }
    }
    writeIntegrityMeta({
      packId,
      sha256: expectedHash,
      bytes: encoded.byteLength,
      verifiedAt: Date.now(),
      version: '1.0.0',
    });
    return {
      bytes: Math.max(totalBytes, manifestBlob.size),
      blob: manifestBlob,
      sha256: expectedHash,
      integrityVerified: true,
    };
  }

  const bundle = buildPackPayload(packId);
  const json = JSON.stringify(bundle, null, 2);
  const encoded = new TextEncoder().encode(json);
  const expectedHash = await computeBytesDigestHex(encoded);
  const blob = new Blob([encoded], { type: 'application/json' });
  totalBytes = blob.size;

  if (typeof caches !== 'undefined') {
    const cache = await caches.open(PACK_CACHE_NAME);
    const cachePath = `/packs/${packId}.json`;
    await cache.put(
      cachePath,
      new Response(blob.slice(), {
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': String(blob.size),
          'X-Vico-Sha256': expectedHash,
        },
      })
    );

    // Read back from Cache Storage and verify zero corruption before auto-installing
    const readBack = await cache.match(cachePath);
    if (!readBack) {
      throw new Error(`PACK_CACHE_MISSING:${packId}`);
    }
    const readBackBytes = new Uint8Array(await readBack.arrayBuffer());
    try {
      const verifiedBundle = await verifyPackIntegrity(readBackBytes, expectedHash, encoded.byteLength, packId);
      activatePackRuntime(packId, verifiedBundle);
    } catch (err) {
      await cache.delete(cachePath);
      throw err;
    }
  } else {
    const verifiedBundle = await verifyPackIntegrity(encoded, expectedHash, encoded.byteLength, packId);
    activatePackRuntime(packId, verifiedBundle);
  }

  writeIntegrityMeta({
    packId,
    sha256: expectedHash,
    bytes: totalBytes,
    verifiedAt: Date.now(),
    version: bundle.version,
  });

  return { bytes: totalBytes, blob, sha256: expectedHash, integrityVerified: true };
}

export async function exportRealPackFile(packId: string): Promise<number> {
  let blob: Blob | null = null;
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(PACK_CACHE_NAME);
    const cached = await cache.match(`/packs/${packId}.json`);
    if (cached) {
      blob = await cached.blob();
    }
  }
  if (!blob) {
    const installed = await installRealOfflinePack(packId);
    blob = installed.blob;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vico-daily-${packId}.vico-pack.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  return blob.size;
}
