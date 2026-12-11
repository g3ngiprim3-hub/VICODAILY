import {
  STORE_NAMES,
  type AppSettings,
  type AttachmentTargetType,
  type DatabaseSnapshot,
  type PreSyncRestorePoint,
  type StoreName,
  type StoredAttachmentRecord,
} from '../types';
import { trimRestorePoints } from './sync';

import type { TeamChatAttachmentKind, TeamChatCheckpoint } from '../types';

const DB_NAME = 'vico_daily_db';
const DB_VERSION = 5;
const RESTORE_STORE = 'restore_points';
const CHAT_BLOB_STORE = 'team_chat_blobs';
const CHAT_CHECKPOINT_STORE = 'team_chat_checkpoints';
const ATTACHMENT_STORE = 'attachments';

export interface StoredChatBlob {
  id: string;
  roomId: string;
  kind: TeamChatAttachmentKind;
  name: string;
  mimeType: string;
  size: number;
  blob: Blob;
  createdAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORE_NAMES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      }
      if (!db.objectStoreNames.contains(RESTORE_STORE)) {
        db.createObjectStore(RESTORE_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(CHAT_BLOB_STORE)) {
        db.createObjectStore(CHAT_BLOB_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(CHAT_CHECKPOINT_STORE)) {
        db.createObjectStore(CHAT_CHECKPOINT_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(ATTACHMENT_STORE)) {
        const os = db.createObjectStore(ATTACHMENT_STORE, { keyPath: 'id' });
        os.createIndex('by_target', ['targetType', 'targetId'], { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });
  return dbPromise;
}

export async function dbGetAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function dbGet<T>(store: StoreName, id: string): Promise<T | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(id);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function dbPut<T extends { id: string }>(store: StoreName, item: T): Promise<T> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(item);
    tx.oncomplete = () => resolve(item);
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbBulkPut<T extends { id: string }>(store: StoreName, items: T[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const os = tx.objectStore(store);
    for (const item of items) {
      os.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbDelete(store: StoreName, id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbClearStore(store: StoreName): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbExportSnapshot(): Promise<DatabaseSnapshot> {
  const [
    notes,
    reminders,
    alarms,
    links,
    rss_feeds,
    sandbox_checkpoints,
    sandbox_library,
    voice_logs,
    settings,
    collaborators,
    spreadsheets,
    mindmaps,
  ] = await Promise.all(STORE_NAMES.map((name) => dbGetAll(name)));

  return {
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
    stores: {
      notes: notes as DatabaseSnapshot['stores']['notes'],
      reminders: reminders as DatabaseSnapshot['stores']['reminders'],
      alarms: alarms as DatabaseSnapshot['stores']['alarms'],
      links: links as DatabaseSnapshot['stores']['links'],
      rss_feeds: rss_feeds as DatabaseSnapshot['stores']['rss_feeds'],
      sandbox_checkpoints: sandbox_checkpoints as DatabaseSnapshot['stores']['sandbox_checkpoints'],
      sandbox_library: sandbox_library as DatabaseSnapshot['stores']['sandbox_library'],
      voice_logs: voice_logs as DatabaseSnapshot['stores']['voice_logs'],
      settings: settings as AppSettings[],
      collaborators: collaborators as DatabaseSnapshot['stores']['collaborators'],
      spreadsheets: spreadsheets as DatabaseSnapshot['stores']['spreadsheets'],
      mindmaps: mindmaps as DatabaseSnapshot['stores']['mindmaps'],
    },
  };
}

export async function dbImportSnapshot(
  snapshot: DatabaseSnapshot,
  mode: 'merge' | 'replace'
): Promise<void> {
  if (!snapshot || !snapshot.stores || typeof snapshot.stores !== 'object') {
    throw new Error('INVALID_SNAPSHOT');
  }
  for (const name of STORE_NAMES) {
    const incoming = snapshot.stores[name];
    if (mode === 'replace') {
      await dbClearStore(name);
    }
    if (Array.isArray(incoming) && incoming.length > 0) {
      const valid = incoming.filter((item) => item && typeof item === 'object' && 'id' in item);
      await dbBulkPut(name, valid as Array<{ id: string }>);
    }
  }
}

export async function dbGetRestorePoints(): Promise<PreSyncRestorePoint[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RESTORE_STORE, 'readonly');
    const req = tx.objectStore(RESTORE_STORE).getAll();
    req.onsuccess = () => {
      const all = (req.result as PreSyncRestorePoint[]) || [];
      resolve(all.sort((a, b) => b.createdAt - a.createdAt));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function dbCreateRestorePoint(
  reason: PreSyncRestorePoint['reason'],
  accountEmail?: string
): Promise<PreSyncRestorePoint> {
  const snapshot = await dbExportSnapshot();
  const point: PreSyncRestorePoint = {
    id: `rp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
    reason,
    accountEmail,
    counts: {
      notes: snapshot.stores.notes.length,
      reminders: snapshot.stores.reminders.length,
      alarms: snapshot.stores.alarms.length,
      links: snapshot.stores.links.length,
    },
    snapshot,
  };

  const existing = await dbGetRestorePoints();
  const { removeIds } = trimRestorePoints([point, ...existing], 5);

  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(RESTORE_STORE, 'readwrite');
    const os = tx.objectStore(RESTORE_STORE);
    os.put(point);
    for (const rid of removeIds) {
      os.delete(rid);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return point;
}

export async function dbRestoreFromPoint(pointId: string): Promise<PreSyncRestorePoint> {
  const db = await openDB();
  const point = await new Promise<PreSyncRestorePoint | undefined>((resolve, reject) => {
    const tx = db.transaction(RESTORE_STORE, 'readonly');
    const req = tx.objectStore(RESTORE_STORE).get(pointId);
    req.onsuccess = () => resolve(req.result as PreSyncRestorePoint | undefined);
    req.onerror = () => reject(req.error);
  });
  if (!point || !point.snapshot) {
    throw new Error('RESTORE_POINT_NOT_FOUND');
  }
  await dbImportSnapshot(point.snapshot, 'replace');
  return point;
}

export async function dbDeleteRestorePoint(pointId: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(RESTORE_STORE, 'readwrite');
    tx.objectStore(RESTORE_STORE).delete(pointId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbSaveChatBlob(entry: StoredChatBlob): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(CHAT_BLOB_STORE, 'readwrite');
    tx.objectStore(CHAT_BLOB_STORE).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbGetChatBlob(id: string): Promise<StoredChatBlob | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CHAT_BLOB_STORE, 'readonly');
    const req = tx.objectStore(CHAT_BLOB_STORE).get(id);
    req.onsuccess = () => resolve(req.result as StoredChatBlob | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function dbClearChatBlobs(roomId: string, kinds?: TeamChatAttachmentKind[]): Promise<number> {
  const db = await openDB();
  const all = await new Promise<StoredChatBlob[]>((resolve, reject) => {
    const tx = db.transaction(CHAT_BLOB_STORE, 'readonly');
    const req = tx.objectStore(CHAT_BLOB_STORE).getAll();
    req.onsuccess = () => resolve((req.result as StoredChatBlob[]) || []);
    req.onerror = () => reject(req.error);
  });
  const toRemove = all.filter(
    (b) => b.roomId === roomId && (!kinds || kinds.includes(b.kind))
  );
  if (toRemove.length === 0) return 0;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(CHAT_BLOB_STORE, 'readwrite');
    const os = tx.objectStore(CHAT_BLOB_STORE);
    for (const item of toRemove) {
      os.delete(item.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return toRemove.length;
}

export async function dbGetTeamCheckpoints(roomId?: string): Promise<TeamChatCheckpoint[]> {
  const db = await openDB();
  const all = await new Promise<TeamChatCheckpoint[]>((resolve, reject) => {
    const tx = db.transaction(CHAT_CHECKPOINT_STORE, 'readonly');
    const req = tx.objectStore(CHAT_CHECKPOINT_STORE).getAll();
    req.onsuccess = () => resolve((req.result as TeamChatCheckpoint[]) || []);
    req.onerror = () => reject(req.error);
  });
  const filtered = roomId ? all.filter((c) => c.roomId === roomId) : all;
  return filtered.sort((a, b) => b.createdAt - a.createdAt);
}

export async function dbSaveTeamCheckpoint(cp: TeamChatCheckpoint): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(CHAT_CHECKPOINT_STORE, 'readwrite');
    tx.objectStore(CHAT_CHECKPOINT_STORE).put(cp);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbDeleteTeamCheckpoint(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(CHAT_CHECKPOINT_STORE, 'readwrite');
    tx.objectStore(CHAT_CHECKPOINT_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbGetAllAttachments(): Promise<StoredAttachmentRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ATTACHMENT_STORE, 'readonly');
    const req = tx.objectStore(ATTACHMENT_STORE).getAll();
    req.onsuccess = () => resolve((req.result as StoredAttachmentRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function dbGetAttachmentsByTarget(
  targetType: AttachmentTargetType,
  targetId: string
): Promise<StoredAttachmentRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ATTACHMENT_STORE, 'readonly');
    const os = tx.objectStore(ATTACHMENT_STORE);
    if (os.indexNames.contains('by_target')) {
      const req = os.index('by_target').getAll([targetType, targetId]);
      req.onsuccess = () => resolve((req.result as StoredAttachmentRecord[]) || []);
      req.onerror = () => reject(req.error);
      return;
    }
    const req = os.getAll();
    req.onsuccess = () => {
      const all = (req.result as StoredAttachmentRecord[]) || [];
      resolve(all.filter((item) => item.targetType === targetType && item.targetId === targetId));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function dbPutAttachment(entry: StoredAttachmentRecord): Promise<StoredAttachmentRecord> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ATTACHMENT_STORE, 'readwrite');
    tx.objectStore(ATTACHMENT_STORE).put(entry);
    tx.oncomplete = () => resolve(entry);
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbBulkPutAttachments(entries: StoredAttachmentRecord[]): Promise<void> {
  if (entries.length === 0) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ATTACHMENT_STORE, 'readwrite');
    const os = tx.objectStore(ATTACHMENT_STORE);
    for (const entry of entries) {
      os.put(entry);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbDeleteAttachment(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ATTACHMENT_STORE, 'readwrite');
    tx.objectStore(ATTACHMENT_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbReplaceTargetAttachments(
  targetType: AttachmentTargetType,
  targetId: string,
  entries: StoredAttachmentRecord[]
): Promise<void> {
  const existing = await dbGetAttachmentsByTarget(targetType, targetId);
  const nextIds = new Set(entries.map((e) => e.id));
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ATTACHMENT_STORE, 'readwrite');
    const os = tx.objectStore(ATTACHMENT_STORE);
    for (const old of existing) {
      if (!nextIds.has(old.id)) {
        os.delete(old.id);
      }
    }
    for (const entry of entries) {
      os.put(entry);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbDeleteAttachmentsByTarget(
  targetType: AttachmentTargetType,
  targetId: string
): Promise<void> {
  const existing = await dbGetAttachmentsByTarget(targetType, targetId);
  if (existing.length === 0) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ATTACHMENT_STORE, 'readwrite');
    const os = tx.objectStore(ATTACHMENT_STORE);
    for (const item of existing) {
      os.delete(item.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbWipeAllAndCaches(): Promise<void> {
  for (const name of STORE_NAMES) {
    await dbClearStore(name);
  }
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [RESTORE_STORE, CHAT_BLOB_STORE, CHAT_CHECKPOINT_STORE, ATTACHMENT_STORE],
      'readwrite'
    );
    tx.objectStore(RESTORE_STORE).clear();
    tx.objectStore(CHAT_BLOB_STORE).clear();
    tx.objectStore(CHAT_CHECKPOINT_STORE).clear();
    tx.objectStore(ATTACHMENT_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  if (typeof caches !== 'undefined') {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.controller?.postMessage({ type: 'CLEAR_CACHES' });
  }
  localStorage.clear();
}
