/**
 * IndexedDB setup for toeic-v4
 *
 * Three stores:
 *   userState     — single row with IRT theta + stats
 *   questionState — per-question answer history + calibrated difficulty
 *   sessionLog    — per-session records
 */

const DB_NAME = 'toeic-v4';
const DB_VERSION = 1;

let dbInstance = null;

/**
 * Open (or create) the IndexedDB database.
 * @returns {Promise<IDBDatabase>}
 */
export function openDB() {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = e.target.result;

      // userState — single row keyed by "current"
      if (!db.objectStoreNames.contains('userState')) {
        db.createObjectStore('userState', { keyPath: 'key' });
      }

      // questionState — one row per question
      if (!db.objectStoreNames.contains('questionState')) {
        const qs = db.createObjectStore('questionState', { keyPath: 'qid' });
        qs.createIndex('by-difficulty', 'difficulty', { unique: false });
        qs.createIndex('by-lastShown', 'lastShownTs', { unique: false });
      }

      // sessionLog — one row per quiz session
      if (!db.objectStoreNames.contains('sessionLog')) {
        const sl = db.createObjectStore('sessionLog', { keyPath: 'id' });
        sl.createIndex('by-startTs', 'startTs', { unique: false });
      }
    };

    req.onsuccess = (e) => {
      dbInstance = e.target.result;
      resolve(dbInstance);
    };

    req.onerror = (e) => {
      console.error('IndexedDB open failed:', e.target.error);
      reject(e.target.error);
    };
  });
}

/**
 * Helper: run a single read/write transaction.
 * @param {string} storeName
 * @param {'readonly'|'readwrite'} mode
 * @param {function(IDBObjectStore): IDBRequest} fn
 * @returns {Promise<any>}
 */
export function txn(storeName, mode, fn) {
  return openDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    if (req && req.onsuccess !== undefined) {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } else {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }
  }));
}

/**
 * Helper: put multiple items in a single transaction.
 */
export function txnBatchPut(storeName, items) {
  return openDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}
