import { el, svg } from './ui.js';
import { SLIDE_WIDTH, SLIDE_HEIGHT, migrateDeck, cloneSlide, uid } from './model.js';
import { getTheme } from './themes.js';
import { renderSlide, isSafeRelativeSrc } from './render.js';
import { getAssetRecord, resolveAssetUrl, saveAsset, saveDeck, deleteAssets, normalizeImageMimeType } from './store.js';

export const MAX_DECK_JSON_BYTES = 50 * 1024 * 1024;

const EXPORT_SLIDE_CSS = `
* { box-sizing: border-box; }
.slide-frame {
  position: relative;
  width: 1600px;
  height: 900px;
  overflow: hidden;
  background: var(--slide-bg, #FAF8F4);
  color: var(--slide-ink, #1F1F24);
  font-family: system-ui, "Segoe UI", Roboto, sans-serif;
}
.slide-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 1600px;
  height: 900px;
  background: var(--slide-bg, #FAF8F4);
  color: var(--slide-ink, #1F1F24);
  font-family: var(--slide-body-font, system-ui, "Segoe UI", Roboto, sans-serif);
  overflow: hidden;
}
.slide-bg-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: 0;
}
.slide-el {
  position: absolute;
  box-sizing: border-box;
  transform-origin: center center;
  z-index: 1;
}
.el-text {
  width: 100%;
  height: 100%;
  padding: 12px 16px;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.el-text[data-valign="top"] { justify-content: flex-start; }
.el-text[data-valign="middle"] { justify-content: center; }
.el-text[data-valign="bottom"] { justify-content: flex-end; }
.el-text-body {
  width: 100%;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
}
.el-shape {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
}
.el-image {
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 8px;
  position: relative;
  background: transparent;
}
.el-image-media {
  width: 100%;
  height: 100%;
  display: block;
  background: transparent;
}
.el-image-placeholder { display: none; }
.el-table-wrap {
  width: 100%;
  height: 100%;
  overflow: hidden;
  border: 2px solid var(--slide-border, #D9D5CB);
  border-radius: 10px;
  background: var(--slide-surface, #FFFFFF);
}
.el-table {
  width: 100%;
  height: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  color: var(--slide-ink, #1F1F24);
  font-size: 26px;
  line-height: 1.3;
}
.el-table th, .el-table td {
  border: 1.5px solid var(--slide-border, #D9D5CB);
  padding: 12px 16px;
  text-align: left;
  vertical-align: middle;
  word-break: break-word;
  overflow-wrap: anywhere;
}
.el-table thead th {
  background: var(--slide-accent-soft, rgba(15, 118, 110, 0.14));
  border-bottom: 2.5px solid var(--slide-accent, #0F766E);
  font-weight: 700;
}
.el-chart {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 20px 24px 16px;
  background: var(--slide-surface, #FFFFFF);
  border: 2px solid var(--slide-border, #D9D5CB);
  border-radius: 12px;
  color: var(--slide-ink, #1F1F24);
  overflow: hidden;
}
.el-chart-title {
  margin: 0 0 8px;
  font-size: 30px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--slide-ink, #1F1F24);
  flex-shrink: 0;
}
.el-chart-svg {
  width: 100%;
  flex: 1;
  min-height: 0;
  display: block;
}
`;

function sanitizeFilename(name, fallback = 'presentation') {
  const clean = String(name || fallback)
    .trim()
    .replace(/[^a-zA-Z0-9._ -]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return clean || fallback;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename, style: { display: 'none' } });
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read blob'));
    reader.readAsDataURL(blob);
  });
}

async function fetchRelativeToDataUrl(src) {
  const res = await fetch(src);
  if (!res.ok) return '';
  const blob = await res.blob();
  return blobToDataUrl(blob);
}

async function resolveFrameImagesForPrint(frame) {
  const imgs = Array.from(frame.querySelectorAll('img'));
  await Promise.all(imgs.map(async (img) => {
    if (!img.getAttribute('src')) {
      await new Promise((r) => setTimeout(r, 80));
    }
    if (img.complete && img.naturalWidth > 0) return;
    await new Promise((resolve) => {
      const done = () => resolve();
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      setTimeout(done, 2500);
    });
  }));
}

let printCleanupTimer = null;

export async function exportPdf(deck) {
  const printRoot = document.getElementById('print-root');
  if (!printRoot || !deck) return;

  clearTimeout(printCleanupTimer);
  printCleanupTimer = null;
  printRoot.replaceChildren();
  const frames = [];

  for (const slide of deck.slides || []) {
    // Prime asset URLs before rendering
    if (slide.background?.assetId) {
      await resolveAssetUrl(slide.background.assetId);
    }
    for (const elModel of slide.elements || []) {
      if (elModel.type === 'image' && elModel.assetId) {
        await resolveAssetUrl(elModel.assetId);
      }
    }

    const frame = renderSlide(slide, deck, { mode: 'print', observeScale: false });
    frame.style.setProperty('--slide-scale', '0.8');
    frames.push(frame);
    printRoot.appendChild(el('div', { className: 'print-slide-page' }, frame));
  }

  await Promise.all(frames.map((f) => resolveFrameImagesForPrint(f)));

  const cleanup = () => {
    clearTimeout(printCleanupTimer);
    printCleanupTimer = null;
    printRoot.replaceChildren();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);

  window.print();
  // Fallback cleanup if browser doesn't dispatch afterprint in automation
  printCleanupTimer = setTimeout(cleanup, 60000);
}

async function inlineAllImagesAsDataUrls(frame, slide, deck) {
  const theme = getTheme(deck?.themeId);
  const bgImg = frame.querySelector('.slide-bg-img');
  if (bgImg && slide?.background?.type === 'image') {
    bgImg.dataset.inlined = '1';
    let dataUrl = '';
    if (slide.background.assetId) {
      const rec = await getAssetRecord(slide.background.assetId);
      if (rec?.blob) dataUrl = await blobToDataUrl(rec.blob);
    } else {
      const bgPath = (slide.background.value && slide.background.value !== 'theme')
        ? slide.background.value
        : theme.backgroundImage;
      if (bgPath && isSafeRelativeSrc(bgPath)) {
        dataUrl = bgPath.startsWith('data:') ? bgPath : await fetchRelativeToDataUrl(bgPath);
      }
    }
    if (dataUrl) {
      bgImg.src = dataUrl;
    } else {
      bgImg.removeAttribute('src');
    }
  }

  for (const elModel of slide?.elements || []) {
    if (elModel.type !== 'image') continue;
    const imgNode = frame.querySelector(`.slide-el[data-el-id="${CSS.escape(elModel.id)}"] img.el-image-media`);
    if (!imgNode) continue;

    imgNode.dataset.inlined = '1';
    let dataUrl = '';
    if (elModel.assetId) {
      const rec = await getAssetRecord(elModel.assetId);
      if (rec?.blob) {
        dataUrl = await blobToDataUrl(rec.blob);
      }
    } else if (elModel.src && isSafeRelativeSrc(elModel.src)) {
      dataUrl = elModel.src.startsWith('data:')
        ? elModel.src
        : await fetchRelativeToDataUrl(elModel.src);
    }

    if (dataUrl) {
      imgNode.src = dataUrl;
    } else {
      imgNode.removeAttribute('src');
    }
  }
}

export async function renderSlideToPngBlob(deck, slide) {
  const frame = renderSlide(slide, deck, { mode: 'export', observeScale: false, skipAsyncAssets: true });
  frame.style.setProperty('--slide-scale', '1');
  frame.style.width = `${SLIDE_WIDTH}px`;
  frame.style.height = `${SLIDE_HEIGHT}px`;

  const canvasDiv = frame.querySelector('.slide-canvas');
  if (canvasDiv) {
    canvasDiv.style.transform = 'none';
  }

  await inlineAllImagesAsDataUrls(frame, slide, deck);

  const styleNode = svg('style', { type: 'text/css' });
  styleNode.textContent = EXPORT_SLIDE_CSS;

  const fo = svg('foreignObject', {
    x: '0',
    y: '0',
    width: String(SLIDE_WIDTH),
    height: String(SLIDE_HEIGHT)
  });
  fo.appendChild(frame);

  const svgDoc = svg('svg', {
    xmlns: 'http://www.w3.org/2000/svg',
    width: String(SLIDE_WIDTH),
    height: String(SLIDE_HEIGHT),
    viewBox: `0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`
  }, styleNode, fo);

  const xml = new XMLSerializer().serializeToString(svgDoc);
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;

  const img = await new Promise((resolve, reject) => {
    const loader = new Image();
    loader.onload = () => resolve(loader);
    loader.onerror = () => reject(new Error('Could not render slide image'));
    loader.src = svgUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = SLIDE_WIDTH;
  canvas.height = SLIDE_HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas PNG export failed'));
    }, 'image/png');
  });
}

export async function exportSlidePng(deck, slideIndex = 0) {
  const slide = deck?.slides?.[slideIndex];
  if (!slide) return;
  const blob = await renderSlideToPngBlob(deck, slide);
  const base = sanitizeFilename(deck.title, 'slide');
  const num = String(slideIndex + 1).padStart(2, '0');
  triggerDownload(blob, `${base}-slide-${num}.png`);
}

export async function exportAllSlidesPng(deck) {
  if (!deck?.slides?.length) return;
  const base = sanitizeFilename(deck.title, 'presentation');
  for (let i = 0; i < deck.slides.length; i += 1) {
    const blob = await renderSlideToPngBlob(deck, deck.slides[i]);
    const num = String(i + 1).padStart(2, '0');
    triggerDownload(blob, `${base}-slide-${num}.png`);
    if (i < deck.slides.length - 1) {
      await new Promise((r) => setTimeout(r, 180));
    }
  }
}

export async function exportDeckJson(deck) {
  if (!deck) return;
  const cleanDeck = migrateDeck(structuredClone(deck));
  delete cleanDeck.ephemeral;
  const assetIds = new Set();

  for (const slide of cleanDeck.slides) {
    if (slide.background?.assetId) {
      assetIds.add(slide.background.assetId);
    }
    for (const elModel of slide.elements || []) {
      if (elModel.type === 'image' && elModel.assetId) {
        assetIds.add(elModel.assetId);
      }
    }
  }

  const assets = {};
  for (const id of assetIds) {
    const rec = await getAssetRecord(id);
    if (rec?.blob instanceof Blob) {
      const mimeType = normalizeImageMimeType(rec.mimeType || rec.blob.type);
      if (!mimeType) {
        throw new Error('Cannot export unsupported image format (only PNG, JPEG, WebP, and GIF are supported)');
      }
      assets[id] = {
        mimeType,
        name: rec.name || 'image',
        dataUrl: await blobToDataUrl(rec.blob)
      };
    }
  }

  const payload = {
    format: 'oratis',
    version: 1,
    exportedAt: new Date().toISOString(),
    deck: cleanDeck,
    assets
  };

  const jsonBlob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const base = sanitizeFilename(cleanDeck.title, 'deck');
  triggerDownload(jsonBlob, `${base}.oratis.json`);
  return {
    sizeBytes: jsonBlob.size,
    exceedsImportLimit: jsonBlob.size > MAX_DECK_JSON_BYTES,
    limitBytes: MAX_DECK_JSON_BYTES
  };
}

const RASTER_DATA_URL_RE = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i;

function dataUrlToBlob(dataUrl) {
  const match = typeof dataUrl === 'string' ? RASTER_DATA_URL_RE.exec(dataUrl.trim()) : null;
  if (!match) {
    throw new Error('Unsupported or invalid image data URL');
  }
  const mimeType = normalizeImageMimeType(match[1]);
  if (!mimeType) {
    throw new Error('Unsupported image format');
  }
  let bin;
  try {
    bin = atob(match[2]);
  } catch {
    throw new Error('Corrupt base64 image data');
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function importDeckJsonFile(file) {
  if (!file) throw new Error('No file selected');
  if (file.size > MAX_DECK_JSON_BYTES) {
    throw new Error('File is too large (max 50 MB)');
  }

  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Invalid .oratis.json or .trio.json file');
  }

  if (parsed && typeof parsed === 'object' && parsed.format && parsed.format !== 'oratis' && parsed.format !== 'trio-slides') {
    throw new Error('Unsupported presentation file format');
  }

  const rawDeck = parsed?.deck && typeof parsed.deck === 'object' ? parsed.deck : parsed;
  if (!rawDeck || !Array.isArray(rawDeck.slides) || rawDeck.slides.length === 0) {
    throw new Error('File does not contain a valid presentation');
  }

  const savedAssetIds = [];
  const assetMap = new Map();
  const rawAssets = parsed?.assets && typeof parsed.assets === 'object' ? parsed.assets : {};

  try {
    for (const [oldId, entry] of Object.entries(rawAssets)) {
      const dataUrl = entry?.dataUrl;
      if (typeof dataUrl !== 'string' || !RASTER_DATA_URL_RE.test(dataUrl.trim())) {
        throw new Error('Import failed: unsupported or invalid image format (only PNG, JPEG, WebP, and GIF are supported)');
      }
      try {
        const blob = dataUrlToBlob(dataUrl);
        const assetFile = new File([blob], String(entry.name || 'image'), { type: blob.type });
        const saved = await saveAsset(assetFile);
        savedAssetIds.push(saved.assetId);
        assetMap.set(oldId, saved.assetId);
      } catch (err) {
        if (err?.name === 'QuotaExceededError') {
          throw new Error('Import failed: browser storage is full');
        }
        throw new Error(`Import failed: ${err?.message || 'could not save embedded image'}`);
      }
    }

    const migrated = migrateDeck(rawDeck);
    delete migrated.ephemeral;
    const now = Date.now();

    for (const slide of migrated.slides) {
      if (slide.background?.assetId) {
        const mapped = assetMap.get(slide.background.assetId);
        if (!mapped) {
          throw new Error('Import failed: presentation is missing an embedded image');
        }
        slide.background.assetId = mapped;
      }
      for (const elModel of slide.elements) {
        if (elModel.type === 'image') {
          if (elModel.assetId) {
            const mapped = assetMap.get(elModel.assetId);
            if (!mapped) {
              throw new Error('Import failed: presentation is missing an embedded image');
            }
            elModel.assetId = mapped;
          }
          if (elModel.src && !isSafeRelativeSrc(elModel.src)) {
            elModel.src = null;
          }
        }
      }
    }

    const importedDeck = {
      ...migrated,
      id: uid('deck'),
      createdAt: now,
      updatedAt: now,
      slides: migrated.slides.map((s) => cloneSlide(s))
    };

    await saveDeck(importedDeck, { touch: false });
    return importedDeck;
  } catch (err) {
    await deleteAssets(savedAssetIds).catch(() => {});
    throw err;
  }
}
