import {
  STORE_NAMES,
  type AppSettings,
  type DatabaseSnapshot,
  type NoteAttachment,
  type PreSyncRestorePoint,
  type StoreName,
} from '../types';

export const RESTORE_POINTS_MAX = 5;
const FIRESTORE_SAFE_PAYLOAD_BYTES = 780_000;

export interface CloudWorkspaceRecord {
  ownerId: string;
  store: StoreName;
  itemId: string;
  clientUpdatedAt: number;
  payload: Record<string, unknown>;
}

/**
 * Keeps only the most recent `max` (default 5) restore points and returns IDs to prune.
 */
export function trimRestorePoints(
  points: PreSyncRestorePoint[],
  max = RESTORE_POINTS_MAX
): { keep: PreSyncRestorePoint[]; removeIds: string[] } {
  const sorted = [...points].sort((a, b) => b.createdAt - a.createdAt);
  return {
    keep: sorted.slice(0, max),
    removeIds: sorted.slice(max).map((p) => p.id),
  };
}

/**
 * Builds a deterministic Firestore document ID matching ^[a-zA-Z0-9_\-]+$ (max 128 chars).
 */
export function toSafeFirestoreDocId(store: StoreName, itemId: string): string {
  const cleanId = itemId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const raw = `${store}__${cleanId}`;
  if (raw.length <= 128) return raw;

  let hash = 2166136261;
  for (let i = 0; i < itemId.length; i++) {
    hash ^= itemId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = `_${(hash >>> 0).toString(36)}`;
  return raw.slice(0, 128 - suffix.length) + suffix;
}

export function getRecordTimestamp(item: Record<string, unknown> | undefined | null): number {
  if (!item || typeof item !== 'object') return 0;
  const candidate =
    item.updatedAt ??
    item.createdAt ??
    item.timestamp ??
    item.savedAt ??
    item.lastFetched ??
    0;
  return typeof candidate === 'number' && Number.isFinite(candidate) ? candidate : 0;
}

function stripUndefinedDeep(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value
      .map((entry) => stripUndefinedDeep(entry))
      .filter((entry) => entry !== undefined);
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v === undefined) continue;
    const cleaned = stripUndefinedDeep(v);
    if (cleaned !== undefined) out[k] = cleaned;
  }
  return out;
}

/**
 * Strips `undefined` values (rejected by Firestore) and protects against Firestore's 1MB doc limit
 * if a note holds huge Base64 attachments or custom banner images.
 */
export function sanitizeForFirestorePayload(
  raw: Record<string, unknown>
): { sanitized: Record<string, unknown>; trimmedBinary: boolean } {
  const cleaned = stripUndefinedDeep(raw) as Record<string, unknown>;
  let trimmedBinary = false;

  const estimateBytes = (obj: unknown): number => {
    const json = JSON.stringify(obj);
    return typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(json).length
      : json.length;
  };

  if (estimateBytes(cleaned) > FIRESTORE_SAFE_PAYLOAD_BYTES) {
    if (Array.isArray(cleaned.attachments)) {
      trimmedBinary = true;
      cleaned.attachments = (cleaned.attachments as NoteAttachment[]).map((att) => ({
        ...att,
        dataUrl: att.dataUrl && att.dataUrl.length > 65_000 ? '' : att.dataUrl,
      }));
    }
    if (typeof cleaned.customBannerDataUrl === 'string' && cleaned.customBannerDataUrl.length > 65_000) {
      trimmedBinary = true;
      delete cleaned.customBannerDataUrl;
    }
    if (Array.isArray(cleaned.customHaptics)) {
      trimmedBinary = true;
      cleaned.customHaptics = [];
    }
  }

  return { sanitized: cleaned, trimmedBinary };
}

/**
 * Extracts only cross-device-safe AppSettings keys for syncing, keeping device-local
 * `auth`, `airGap`, `downloadedPacks`, and `packSizes` independent on each device.
 */
export function pickSyncableSettings(settings: AppSettings): Partial<AppSettings> & { id: 'app_settings'; updatedAt?: number } {
  return {
    id: 'app_settings',
    lang: settings.lang,
    theme: settings.theme,
    hapticsEnabled: settings.hapticsEnabled,
    activeHapticId: settings.activeHapticId,
    bannerPreset: settings.bannerPreset === 'custom' ? 'crystal' : settings.bannerPreset,
    showAllFloatingNotes: settings.showAllFloatingNotes,
    floatingDiamond: settings.floatingDiamond,
    lastSublemaIndex: settings.lastSublemaIndex,
  };
}

/**
 * Deterministic bidirectional merge between local IndexedDB snapshot and remote Firestore records.
 * Keeps newer record by timestamp, flags local-only/newer items to push to cloud, and preserves
 * device-local auth/airGap state.
 */
export function mergeLocalAndCloudSnapshots(
  localSnap: DatabaseSnapshot,
  cloudRecords: CloudWorkspaceRecord[],
  cloudSyncedSettingsAt = 0
): {
  mergedSnapshot: DatabaseSnapshot;
  itemsToPush: Array<{ store: StoreName; item: Record<string, unknown> & { id: string } }>;
} {
  const cloudByStore = new Map<StoreName, Map<string, CloudWorkspaceRecord>>();
  for (const store of STORE_NAMES) {
    cloudByStore.set(store, new Map());
  }
  for (const rec of cloudRecords) {
    if (!cloudByStore.has(rec.store)) continue;
    cloudByStore.get(rec.store)!.set(rec.itemId, rec);
  }

  const nextStores: DatabaseSnapshot['stores'] = {
    notes: [],
    reminders: [],
    alarms: [],
    links: [],
    rss_feeds: [],
    sandbox_checkpoints: [],
    sandbox_library: [],
    voice_logs: [],
    settings: [],
    collaborators: [],
    spreadsheets: [],
    mindmaps: [],
  };

  const itemsToPush: Array<{ store: StoreName; item: Record<string, unknown> & { id: string } }> = [];

  for (const store of STORE_NAMES) {
    const localList = (localSnap.stores[store] || []) as unknown as Array<Record<string, unknown> & { id: string }>;
    const remoteMap = cloudByStore.get(store)!;

    if (store === 'settings') {
      const localSettings = localList[0] as unknown as AppSettings | undefined;
      const remoteSettingsRec = remoteMap.get('app_settings');
      if (localSettings && remoteSettingsRec) {
        const remotePayload = remoteSettingsRec.payload as Partial<AppSettings>;
        const localTs = (localSettings.auth?.syncedAt ?? 0) || cloudSyncedSettingsAt;
        if (remoteSettingsRec.clientUpdatedAt > localTs) {
          nextStores.settings = [
            {
              ...localSettings,
              lang: remotePayload.lang ?? localSettings.lang,
              theme: remotePayload.theme ?? localSettings.theme,
              hapticsEnabled: remotePayload.hapticsEnabled ?? localSettings.hapticsEnabled,
              activeHapticId: remotePayload.activeHapticId ?? localSettings.activeHapticId,
              showAllFloatingNotes: remotePayload.showAllFloatingNotes ?? localSettings.showAllFloatingNotes,
              floatingDiamond: remotePayload.floatingDiamond ?? localSettings.floatingDiamond,
            },
          ];
        } else {
          nextStores.settings = [localSettings];
          itemsToPush.push({
            store: 'settings',
            item: { ...pickSyncableSettings(localSettings), updatedAt: Date.now() },
          });
        }
      } else if (localSettings) {
        nextStores.settings = [localSettings];
        itemsToPush.push({
          store: 'settings',
          item: { ...pickSyncableSettings(localSettings), updatedAt: Date.now() },
        });
      }
      continue;
    }

    const mergedMap = new Map<string, Record<string, unknown> & { id: string }>();
    const attachmentBundles = new Map<string, { updatedAt: number; attachments: NoteAttachment[] }>();

    if (store === 'reminders' || store === 'alarms') {
      for (const [remoteId, remoteRec] of remoteMap.entries()) {
        if (remoteId.startsWith('att_') && remoteRec.payload) {
          const targetId =
            typeof remoteRec.payload.targetId === 'string'
              ? remoteRec.payload.targetId
              : remoteId.slice(4);
          const atts = Array.isArray(remoteRec.payload.attachments)
            ? (remoteRec.payload.attachments as NoteAttachment[])
            : [];
          attachmentBundles.set(targetId, {
            updatedAt: remoteRec.clientUpdatedAt || getRecordTimestamp(remoteRec.payload),
            attachments: atts,
          });
        }
      }
    }

    for (const localItem of localList) {
      if (!localItem || typeof localItem.id !== 'string') continue;
      const remoteRec = remoteMap.get(localItem.id);
      if (!remoteRec) {
        mergedMap.set(localItem.id, localItem);
        itemsToPush.push({ store, item: localItem });
      } else {
        const localTs = getRecordTimestamp(localItem);
        const remoteTs = remoteRec.clientUpdatedAt || getRecordTimestamp(remoteRec.payload);
        if (remoteTs > localTs) {
          mergedMap.set(localItem.id, {
            ...localItem,
            ...(remoteRec.payload as Record<string, unknown>),
            id: localItem.id,
          });
        } else {
          mergedMap.set(localItem.id, localItem);
          if (localTs > remoteTs) {
            itemsToPush.push({ store, item: localItem });
          }
        }
      }
    }

    for (const [remoteId, remoteRec] of remoteMap.entries()) {
      if ((store === 'reminders' || store === 'alarms') && remoteId.startsWith('att_')) {
        continue;
      }
      if (!mergedMap.has(remoteId) && remoteRec.payload) {
        mergedMap.set(remoteId, {
          ...(remoteRec.payload as Record<string, unknown>),
          id: remoteId,
        });
      }
    }

    if (attachmentBundles.size > 0) {
      for (const [targetId, bundle] of attachmentBundles.entries()) {
        const target = mergedMap.get(targetId);
        if (!target) continue;
        const localAtts = Array.isArray(target.attachments)
          ? (target.attachments as NoteAttachment[])
          : [];
        const localAttMaxTs = localAtts.reduce(
          (max, a) => Math.max(max, a.updatedAt || a.createdAt || 0),
          0
        );
        if (bundle.updatedAt > localAttMaxTs || localAtts.length === 0) {
          mergedMap.set(targetId, {
            ...target,
            attachments: bundle.attachments.map((a) => ({
              ...a,
              syncStatus: a.syncStatus || 'synced',
            })),
          });
        }
      }
    }

    (nextStores[store] as unknown as Array<Record<string, unknown> & { id: string }>) = Array.from(mergedMap.values());
  }

  return {
    mergedSnapshot: {
      version: localSnap.version,
      exportedAt: new Date().toISOString(),
      stores: nextStores,
    },
    itemsToPush,
  };
}
