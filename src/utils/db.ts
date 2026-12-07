import {
  STORE_NAMES,
  type AppSettings,
  type DatabaseSnapshot,
  type StoreName,
} from '../types';

const DB_NAME = 'vico_daily_db';
const DB_VERSION = 1;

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

export async function dbWipeAllAndCaches(): Promise<void> {
  for (const name of STORE_NAMES) {
    await dbClearStore(name);
  }
  if (typeof caches !== 'undefined') {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.controller?.postMessage({ type: 'CLEAR_CACHES' });
  }
  localStorage.clear();
}
