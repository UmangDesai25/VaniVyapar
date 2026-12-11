/**
 * Browser-Native IndexedDB Persistence Layer with Automatic LocalStorage Migration
 * Eliminates the 5 MB LocalStorage cap for large transaction, Udhaar, and GST histories.
 */

const DB_NAME = 'vanivyapar_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv_store';
const MIGRATION_FLAG_KEY = 'vanivyapar_idb_migrated_v1';

let dbPromise: Promise<IDBDatabase> | null = null;

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  if (!hasIndexedDb()) {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error || new Error('Failed to open IndexedDB'));
      };
    } catch (err) {
      dbPromise = null;
      reject(err);
    }
  });

  return dbPromise;
}

export async function idbIsHealthy(): Promise<boolean> {
  try {
    await openDb();
    return true;
  } catch {
    return false;
  }
}

export async function idbGet<T = unknown>(key: string): Promise<T | undefined> {
  try {
    const db = await openDb();
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? (JSON.parse(raw) as T) : undefined;
    } catch {
      return undefined;
    }
  }
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback to localStorage if IDB is unavailable
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota exceeded
    }
  }
}

export async function idbRemove(key: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export async function idbReadAll(): Promise<Record<string, unknown>> {
  const result: Record<string, unknown> = {};
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          result[String(cursor.key)] = cursor.value;
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback handled by caller
  }
  return result;
}

/**
 * One-time automatic migration of existing LocalStorage keys into IndexedDB.
 * Safe to call on every boot — returns hydrated key->value map from IndexedDB.
 */
export async function migrateAndHydrateFromIndexedDb(
  keys: string[]
): Promise<{ data: Record<string, unknown>; engine: 'IndexedDB' | 'LocalStorage' }> {
  const idbOk = await idbIsHealthy();
  if (!idbOk) {
    const fallback: Record<string, unknown> = {};
    keys.forEach(k => {
      try {
        const raw = localStorage.getItem(k);
        if (raw !== null) {
          try {
            fallback[k] = JSON.parse(raw);
          } catch {
            fallback[k] = raw;
          }
        }
      } catch {
        // ignore
      }
    });
    return { data: fallback, engine: 'LocalStorage' };
  }

  const migrated = await idbGet<boolean>(MIGRATION_FLAG_KEY);
  const existing = await idbReadAll();

  if (!migrated) {
    for (const key of keys) {
      if (existing[key] === undefined) {
        try {
          const raw = localStorage.getItem(key);
          if (raw !== null) {
            let parsed: unknown = raw;
            try {
              parsed = JSON.parse(raw);
            } catch {
              parsed = raw;
            }
            existing[key] = parsed;
            await idbSet(key, parsed);
          }
        } catch {
          // ignore parse/read error
        }
      }
    }
    await idbSet(MIGRATION_FLAG_KEY, true);
  } else {
    // Backfill any newly added localStorage key if IDB doesn't have it yet
    for (const key of keys) {
      if (existing[key] === undefined) {
        try {
          const raw = localStorage.getItem(key);
          if (raw !== null) {
            let parsed: unknown = raw;
            try {
              parsed = JSON.parse(raw);
            } catch {
              parsed = raw;
            }
            existing[key] = parsed;
            await idbSet(key, parsed);
          }
        } catch {
          // ignore
        }
      }
    }
  }

  return { data: existing, engine: 'IndexedDB' };
}
