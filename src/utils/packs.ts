import { I18N } from '../data/i18n';
import { BANNER_PRESETS, ENTERPRISE_TEMPLATE_NOTES } from '../data/seedData';
import { SUBLEMAS } from '../data/sublemas';
import { VOICE_COMMANDS_150 } from './nlp';

export const PACK_CACHE_NAME = 'vico-daily-packs-v1';

export interface OfflinePackBundle {
  packId: string;
  version: string;
  generatedAt: string;
  payload: unknown;
}

function buildPackPayload(packId: string): OfflinePackBundle {
  const nowIso = new Date().toISOString();
  if (packId === 'lang_es' || packId === 'lang_en' || packId === 'lang_zh') {
    const code = packId.replace('lang_', '') as 'es' | 'en' | 'zh';
    return {
      packId,
      version: '1.0.0',
      generatedAt: nowIso,
      payload: {
        language: code,
        dictionary: I18N[code],
        sublemas: SUBLEMAS.map((s, idx) => ({ id: idx + 1, text: s[code] })),
        voiceCommands: VOICE_COMMANDS_150.filter((c) => c.lang === code),
      },
    };
  }

  if (packId === 'res_templates') {
    return {
      packId,
      version: '1.0.0',
      generatedAt: nowIso,
      payload: {
        templates: ENTERPRISE_TEMPLATE_NOTES,
      },
    };
  }

  if (packId === 'res_nlp_extra') {
    return {
      packId,
      version: '1.0.0',
      generatedAt: nowIso,
      payload: {
        allCommands: VOICE_COMMANDS_150,
        relativeTimeExpressions: [
          'in 5 minutes',
          'in 15 minutes',
          'in 30 minutes',
          'tomorrow at 9am',
          'en 15 minutos',
          'mañana a las 8',
          '15分钟后',
          '明天早上7点半',
        ],
      },
    };
  }

  return {
    packId,
    version: '1.0.0',
    generatedAt: nowIso,
    payload: {
      assets: [BANNER_PRESETS.crystal, BANNER_PRESETS.oled, BANNER_PRESETS.console, '/icon.svg'],
    },
  };
}

/**
 * Installs a real offline pack into browser Cache Storage (and fetches real binary images for wallpapers),
 * returning the verified byte size stored locally.
 */
export async function installRealOfflinePack(packId: string): Promise<{ bytes: number; blob: Blob }> {
  let totalBytes = 0;

  if (packId === 'res_wallpapers') {
    const urls = [BANNER_PRESETS.crystal, BANNER_PRESETS.oled, BANNER_PRESETS.console, '/icon.svg'];
    const cache = typeof caches !== 'undefined' ? await caches.open(PACK_CACHE_NAME) : null;
    const fetchedMeta: Array<{ url: string; bytes: number }> = [];

    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const buf = await res.clone().arrayBuffer();
          totalBytes += buf.byteLength;
          fetchedMeta.push({ url, bytes: buf.byteLength });
          if (cache) {
            await cache.put(url, res);
          }
        }
      } catch {
        // If offline, check whether already cached in SW cache
        if (typeof caches !== 'undefined') {
          const existing = await caches.match(url);
          if (existing) {
            const buf = await existing.arrayBuffer();
            totalBytes += buf.byteLength;
            fetchedMeta.push({ url, bytes: buf.byteLength });
          }
        }
      }
    }

    const manifestBlob = new Blob(
      [JSON.stringify({ packId, generatedAt: new Date().toISOString(), assets: fetchedMeta }, null, 2)],
      { type: 'application/json' }
    );
    if (cache) {
      await cache.put(`/packs/${packId}.json`, new Response(manifestBlob.slice(), { headers: { 'Content-Type': 'application/json' } }));
    }
    return { bytes: Math.max(totalBytes, manifestBlob.size), blob: manifestBlob };
  }

  const bundle = buildPackPayload(packId);
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  totalBytes = blob.size;

  if (typeof caches !== 'undefined') {
    const cache = await caches.open(PACK_CACHE_NAME);
    await cache.put(
      `/packs/${packId}.json`,
      new Response(blob.slice(), {
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': String(blob.size),
        },
      })
    );
  }

  return { bytes: totalBytes, blob };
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
