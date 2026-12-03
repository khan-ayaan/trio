import { migrateDeck, uid } from './model.js';

const DB_NAME = 'trio-slides-db';
const DB_VERSION = 1;
const STORE_DECKS = 'decks';
const STORE_ASSETS = 'assets';
const SETTINGS_KEY = 'trio.settings';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif'
]);
export const ALLOWED_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';

export function normalizeImageMimeType(mime) {
  const clean = String(mime || '').trim().toLowerCase().split(';')[0];
  if (clean === 'image/jpg') return 'image/jpeg';
  return ALLOWED_IMAGE_MIME_TYPES.has(clean) ? clean : null;
}

let dbInstance = null;
let initPromise = null;
let useMemoryFallback = false;

const memoryDecks = new Map();
const memoryAssets = new Map();
const assetUrlCache = new Map();
const pendingAssetUrls = new Map();
let colorModeListenerBound = false;

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed'));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

export function isMemoryOnly() {
  return Boolean(useMemoryFallback);
}

function updateStorageWarningUi() {
  const banner = typeof document !== 'undefined' ? document.getElementById('storage-warning') : null;
  if (!banner) return;
  banner.textContent = "Can't save in this browser: changes will be lost when you close the tab";
  banner.hidden = !useMemoryFallback;
}

export async function initStore() {
  if (dbInstance || useMemoryFallback) {
    updateStorageWarningUi();
    return;
  }
  if (initPromise) return initPromise;

  initPromise = new Promise((resolve) => {
    const finishFallback = () => {
      useMemoryFallback = true;
      updateStorageWarningUi();
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    if (typeof indexedDB === 'undefined') {
      useMemoryFallback = true;
      updateStorageWarningUi();
      resolve();
      return;
    }

    let settled = false;
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_DECKS)) {
          db.createObjectStore(STORE_DECKS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_ASSETS)) {
          db.createObjectStore(STORE_ASSETS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        dbInstance = req.result;
        dbInstance.onversionchange = () => {
          dbInstance.close();
          dbInstance = null;
        };
        updateStorageWarningUi();
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      req.onerror = finishFallback;
      req.onblocked = finishFallback;
    } catch {
      finishFallback();
    }
  });

  return initPromise;
}

export async function listDecks(options = {}) {
  const { includeEphemeral = false } = options;
  await initStore();
  let rawList = [];
  if (useMemoryFallback) {
    rawList = Array.from(memoryDecks.values());
  } else {
    const tx = dbInstance.transaction(STORE_DECKS, 'readonly');
    rawList = await reqToPromise(tx.objectStore(STORE_DECKS).getAll());
  }
  return rawList
    .map((d) => migrateDeck(d))
    .filter((d) => includeEphemeral || !d.ephemeral)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function getDeck(id) {
  if (!id) return null;
  await initStore();
  let raw = null;
  if (useMemoryFallback) {
    raw = memoryDecks.get(id) || null;
  } else {
    const tx = dbInstance.transaction(STORE_DECKS, 'readonly');
    raw = await reqToPromise(tx.objectStore(STORE_DECKS).get(id));
  }
  return raw ? migrateDeck(raw) : null;
}

export async function saveDeck(deck, { touch = true } = {}) {
  await initStore();
  if (touch) {
    deck.updatedAt = Date.now();
  }
  const clean = migrateDeck(structuredClone(deck));
  if (touch) {
    clean.updatedAt = deck.updatedAt;
  }

  if (useMemoryFallback) {
    memoryDecks.set(clean.id, clean);
    return clean;
  }

  const tx = dbInstance.transaction(STORE_DECKS, 'readwrite');
  tx.objectStore(STORE_DECKS).put(clean);
  await txDone(tx);
  return clean;
}

function collectReferencedAssetIds(decks) {
  const ids = new Set();
  for (const deck of decks) {
    for (const slide of deck.slides || []) {
      if (slide.background?.assetId) {
        ids.add(slide.background.assetId);
      }
      for (const el of slide.elements || []) {
        if (el.type === 'image' && el.assetId) {
          ids.add(el.assetId);
        }
      }
    }
  }
  return ids;
}

export async function deleteDeck(id) {
  if (!id) return;
  await initStore();
  if (useMemoryFallback) {
    memoryDecks.delete(id);
    const keepIds = collectReferencedAssetIds(Array.from(memoryDecks.values()));
    for (const assetId of Array.from(memoryAssets.keys())) {
      if (!keepIds.has(assetId)) {
        memoryAssets.delete(assetId);
        revokeCachedAssetUrl(assetId);
      }
    }
    return;
  }

  const tx = dbInstance.transaction(STORE_DECKS, 'readwrite');
  tx.objectStore(STORE_DECKS).delete(id);
  await txDone(tx);

  // Clean up image blobs no longer referenced by any remaining deck
  const remaining = await listDecks({ includeEphemeral: true });
  const keepIds = collectReferencedAssetIds(remaining);
  const assetTx = dbInstance.transaction(STORE_ASSETS, 'readwrite');
  const assetStore = assetTx.objectStore(STORE_ASSETS);
  const keys = await reqToPromise(assetStore.getAllKeys());
  for (const assetId of keys) {
    if (!keepIds.has(assetId)) {
      assetStore.delete(assetId);
      revokeCachedAssetUrl(assetId);
    }
  }
  await txDone(assetTx);
}

function revokeCachedAssetUrl(assetId) {
  const url = assetUrlCache.get(assetId);
  if (url) {
    URL.revokeObjectURL(url);
    assetUrlCache.delete(assetId);
  }
}

function measureImageDimensions(objectUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || 800,
        height: img.naturalHeight || 600
      });
    };
    img.onerror = () => reject(new Error('Could not decode image file'));
    img.src = objectUrl;
  });
}

export async function saveAsset(file) {
  const mimeType = file instanceof Blob ? normalizeImageMimeType(file.type) : null;
  if (!mimeType) {
    throw new Error('Please choose a PNG, JPEG, WebP, or GIF image');
  }
  await initStore();
  const id = uid('asset');
  const objectUrl = URL.createObjectURL(file);
  let dims;
  try {
    dims = await measureImageDimensions(objectUrl);
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }

  const record = {
    id,
    blob: file,
    mimeType,
    name: file.name || 'image',
    width: dims.width,
    height: dims.height,
    createdAt: Date.now()
  };

  if (useMemoryFallback) {
    memoryAssets.set(id, record);
  } else {
    try {
      const tx = dbInstance.transaction(STORE_ASSETS, 'readwrite');
      tx.objectStore(STORE_ASSETS).put(record);
      await txDone(tx);
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw err;
    }
  }

  assetUrlCache.set(id, objectUrl);
  return {
    assetId: id,
    url: objectUrl,
    width: dims.width,
    height: dims.height,
    name: record.name
  };
}

export async function deleteAssets(assetIds) {
  if (!Array.isArray(assetIds) || assetIds.length === 0) return;
  await initStore();
  if (useMemoryFallback) {
    for (const id of assetIds) {
      if (!id) continue;
      memoryAssets.delete(id);
      revokeCachedAssetUrl(id);
    }
    return;
  }
  const tx = dbInstance.transaction(STORE_ASSETS, 'readwrite');
  const store = tx.objectStore(STORE_ASSETS);
  for (const id of assetIds) {
    if (!id) continue;
    store.delete(id);
    revokeCachedAssetUrl(id);
  }
  await txDone(tx);
}

export function getAssetUrlSync(assetId) {
  if (!assetId) return null;
  return assetUrlCache.get(assetId) || null;
}

export async function getAssetRecord(assetId) {
  if (!assetId) return null;
  await initStore();
  if (useMemoryFallback) {
    return memoryAssets.get(assetId) || null;
  }
  const tx = dbInstance.transaction(STORE_ASSETS, 'readonly');
  return reqToPromise(tx.objectStore(STORE_ASSETS).get(assetId));
}

export async function resolveAssetUrl(assetId) {
  if (!assetId) return null;
  if (assetUrlCache.has(assetId)) {
    return assetUrlCache.get(assetId);
  }
  if (pendingAssetUrls.has(assetId)) {
    return pendingAssetUrls.get(assetId);
  }

  const promise = (async () => {
    await initStore();
    let record = null;
    if (useMemoryFallback) {
      record = memoryAssets.get(assetId) || null;
    } else {
      const tx = dbInstance.transaction(STORE_ASSETS, 'readonly');
      record = await reqToPromise(tx.objectStore(STORE_ASSETS).get(assetId));
    }
    if (!record || !(record.blob instanceof Blob)) {
      return null;
    }
    const url = URL.createObjectURL(record.blob);
    assetUrlCache.set(assetId, url);
    return url;
  })().finally(() => {
    pendingAssetUrls.delete(assetId);
  });

  pendingAssetUrls.set(assetId, promise);
  return promise;
}

export function getSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { colorMode: 'system' };
    const parsed = JSON.parse(raw);
    const colorMode = ['light', 'dark', 'system'].includes(parsed?.colorMode) ? parsed.colorMode : 'system';
    return { ...parsed, colorMode };
  } catch {
    return { colorMode: 'system' };
  }
}

export function saveSettings(patch) {
  const next = { ...getSettings(), ...patch };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / privacy errors cleanly
  }
  return next;
}

export function getColorMode() {
  return getSettings().colorMode;
}

function applyResolvedColorMode(mode) {
  let effective = mode;
  if (mode === 'system') {
    const prefersDark = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-color-scheme: dark)').matches;
    effective = prefersDark ? 'dark' : 'light';
  }
  document.documentElement.dataset.colorMode = effective === 'dark' ? 'dark' : 'light';
}

export function setColorMode(mode) {
  const valid = ['light', 'dark', 'system'].includes(mode) ? mode : 'system';
  saveSettings({ colorMode: valid });
  applyResolvedColorMode(valid);
  return valid;
}

export function initColorMode() {
  applyResolvedColorMode(getColorMode());
  if (!colorModeListenerBound && typeof window.matchMedia === 'function') {
    colorModeListenerBound = true;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (getColorMode() === 'system') {
        applyResolvedColorMode('system');
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
    }
  }
}
