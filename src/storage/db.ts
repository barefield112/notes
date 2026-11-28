/**
 * Local persistence. IndexedDB first; falls back to localStorage if IndexedDB
 * cannot be opened (e.g. some private-browsing modes). Nothing leaves the device.
 */
export type StoreName = 'lists' | 'configs';

export interface Backend {
  getAll<T>(store: StoreName): Promise<T[]>;
  put<T extends { id: string }>(store: StoreName, value: T): Promise<void>;
  delete(store: StoreName, id: string): Promise<void>;
  getKV<T>(key: string): Promise<T | undefined>;
  setKV<T>(key: string, value: T): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = 'notes-force';
const DB_VERSION = 1;

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function openIndexedDb(factory: IDBFactory = indexedDB): Promise<Backend> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB_NAME, DB_VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains('lists')) db.createObjectStore('lists', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('configs')) db.createObjectStore('configs', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error('IndexedDB blocked'));
    open.onsuccess = () => {
      const db = open.result;
      const backend: Backend = {
        async getAll<T>(store: StoreName) {
          return req(db.transaction(store).objectStore(store).getAll()) as Promise<T[]>;
        },
        async put(store, value) {
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).put(value);
          await txDone(tx);
        },
        async delete(store, id) {
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).delete(id);
          await txDone(tx);
        },
        async getKV<T>(key: string) {
          return req(db.transaction('kv').objectStore('kv').get(key)) as Promise<T | undefined>;
        },
        async setKV(key, value) {
          const tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(value, key);
          await txDone(tx);
        },
        async clear() {
          const tx = db.transaction(['lists', 'configs', 'kv'], 'readwrite');
          tx.objectStore('lists').clear();
          tx.objectStore('configs').clear();
          tx.objectStore('kv').clear();
          await txDone(tx);
        },
      };
      resolve(backend);
    };
  });
}

export function localStorageBackend(prefix = 'notes-force:'): Backend {
  const read = <T>(k: string): T | undefined => {
    const raw = localStorage.getItem(prefix + k);
    return raw ? (JSON.parse(raw) as T) : undefined;
  };
  const write = (k: string, v: unknown) => localStorage.setItem(prefix + k, JSON.stringify(v));
  return {
    async getAll<T>(store: StoreName) {
      return Object.values(read<Record<string, T>>(store) ?? {});
    },
    async put(store, value) {
      const all = read<Record<string, unknown>>(store) ?? {};
      all[value.id] = value;
      write(store, all);
    },
    async delete(store, id) {
      const all = read<Record<string, unknown>>(store) ?? {};
      delete all[id];
      write(store, all);
    },
    async getKV<T>(key: string) {
      return read<T>('kv:' + key);
    },
    async setKV(key, value) {
      write('kv:' + key, value);
    },
    async clear() {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(prefix))
        .forEach((k) => localStorage.removeItem(k));
    },
  };
}

export async function openBackend(): Promise<Backend> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('no indexedDB');
    return await openIndexedDb();
  } catch {
    return localStorageBackend();
  }
}
