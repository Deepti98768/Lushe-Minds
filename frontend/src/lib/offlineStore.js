import { openDB } from 'idb';

const DB_NAME = 'lm-plus-offline';
const DB_VERSION = 1;
const BLOB_STORE = 'blobs';
const META_STORE = 'meta';

function getDB() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE);
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE);
      }
    },
  });
}

/**
 * Save a content item for offline use.
 * @param {string} contentId - LM Plus content ID
 * @param {Blob} blob - The media blob to store
 * @param {object} meta - Metadata (title, content_type, description, etc.)
 */
export async function saveOffline(contentId, blob, meta) {
  const db = await getDB();
  const tx = db.transaction([BLOB_STORE, META_STORE], 'readwrite');
  await tx.objectStore(BLOB_STORE).put(blob, contentId);
  await tx.objectStore(META_STORE).put({
    ...meta,
    id: contentId,
    downloadedAt: new Date().toISOString(),
    size: blob.size,
  }, contentId);
  await tx.done;
}

/**
 * Get a saved blob by content ID.
 * @param {string} contentId
 * @returns {Promise<Blob|undefined>}
 */
export async function getOfflineBlob(contentId) {
  const db = await getDB();
  return db.get(BLOB_STORE, contentId);
}

/**
 * Get metadata for a saved item.
 * @param {string} contentId
 * @returns {Promise<object|undefined>}
 */
export async function getOfflineMeta(contentId) {
  const db = await getDB();
  return db.get(META_STORE, contentId);
}

/**
 * List all downloaded content metadata.
 * @returns {Promise<object[]>}
 */
export async function listOffline() {
  const db = await getDB();
  const keys = await db.getAllKeys(META_STORE);
  const items = [];
  for (const key of keys) {
    const meta = await db.get(META_STORE, key);
    if (meta) items.push(meta);
  }
  return items.sort((a, b) => (b.downloadedAt || '').localeCompare(a.downloadedAt || ''));
}

/**
 * Check if a content item is downloaded.
 * @param {string} contentId
 * @returns {Promise<boolean>}
 */
export async function isOffline(contentId) {
  const db = await getDB();
  const meta = await db.get(META_STORE, contentId);
  return !!meta;
}

/**
 * Remove a downloaded content item.
 * @param {string} contentId
 */
export async function removeOffline(contentId) {
  const db = await getDB();
  const tx = db.transaction([BLOB_STORE, META_STORE], 'readwrite');
  await tx.objectStore(BLOB_STORE).delete(contentId);
  await tx.objectStore(META_STORE).delete(contentId);
  await tx.done;
}

/**
 * Create an object URL from a stored blob.
 * Remember to revoke it with URL.revokeObjectURL when done.
 * @param {string} contentId
 * @returns {Promise<string|null>}
 */
export async function getOfflineUrl(contentId) {
  const blob = await getOfflineBlob(contentId);
  if (!blob) return null;
  return URL.createObjectURL(blob);
}
