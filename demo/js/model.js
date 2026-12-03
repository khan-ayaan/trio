import { DEFAULT_THEME_ID, THEMES } from './themes.js';

export const SLIDE_WIDTH = 1600;
export const SLIDE_HEIGHT = 900;
export const SCHEMA_VERSION = 1;
export const MAX_CHART_ROWS = 50;

export function uid(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function sanitizeRunHref(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

export function createRun(text = '', fmt = {}) {
  return {
    text: String(text ?? ''),
    bold: Boolean(fmt.bold),
    italic: Boolean(fmt.italic),
    underline: Boolean(fmt.underline),
    color: fmt.color ? String(fmt.color) : null,
    href: sanitizeRunHref(fmt.href)
  };
}

export function normalizeRuns(runs) {
  if (!Array.isArray(runs) || runs.length === 0) {
    return [createRun('')];
  }
  const clean = [];
  for (const raw of runs) {
    const r = createRun(raw?.text ?? '', raw || {});
    if (r.text === '' && runs.length > 1) continue;
    const prev = clean[clean.length - 1];
    if (
      prev &&
      prev.bold === r.bold &&
      prev.italic === r.italic &&
      prev.underline === r.underline &&
      prev.color === r.color &&
      prev.href === r.href
    ) {
      prev.text += r.text;
    } else {
      clean.push(r);
    }
  }
  return clean.length > 0 ? clean : [createRun('')];
}

export function runsToPlainText(runs) {
  if (!Array.isArray(runs)) return '';
  return runs.map((r) => r?.text || '').join('');
}

export function createTextElement(props = {}) {
  const runs = typeof props.text === 'string'
    ? [createRun(props.text, { bold: props.bold, italic: props.italic, underline: props.underline, color: props.color })]
    : normalizeRuns(props.text);

  return {
    id: props.id || uid('el'),
    type: 'text',
    x: Number.isFinite(props.x) ? props.x : 180,
    y: Number.isFinite(props.y) ? props.y : 220,
    w: Number.isFinite(props.w) ? props.w : 640,
    h: Number.isFinite(props.h) ? props.h : 160,
    rotation: Number.isFinite(props.rotation) ? props.rotation : 0,
    z: Number.isFinite(props.z) ? props.z : 0,
    locked: Boolean(props.locked),
    text: runs,
    fontSize: Number.isFinite(props.fontSize) ? props.fontSize : 36,
    fontFamily: props.fontFamily || null,
    lineHeight: Number.isFinite(props.lineHeight) ? props.lineHeight : 1.3,
    fill: props.fill || 'transparent',
    stroke: props.stroke || 'transparent',
    align: props.align === 'center' || props.align === 'right' ? props.align : 'left',
    valign: props.valign === 'middle' || props.valign === 'bottom' ? props.valign : 'top',
    role: props.role === 'title' || props.role === 'caption' ? props.role : 'body'
  };
}

export function createShapeElement(shapeKind = 'rect', props = {}) {
  const validShape = ['rect', 'ellipse', 'line', 'arrow'].includes(shapeKind) ? shapeKind : 'rect';
  const isLine = validShape === 'line' || validShape === 'arrow';
  const defaultDims = validShape === 'ellipse'
    ? { w: 260, h: 260 }
    : isLine
      ? { w: 420, h: 48 }
      : { w: 360, h: 220 };

  return {
    id: props.id || uid('el'),
    type: 'shape',
    shape: validShape,
    x: Number.isFinite(props.x) ? props.x : Math.round((SLIDE_WIDTH - (props.w || defaultDims.w)) / 2),
    y: Number.isFinite(props.y) ? props.y : Math.round((SLIDE_HEIGHT - (props.h || defaultDims.h)) / 2),
    w: Number.isFinite(props.w) ? props.w : defaultDims.w,
    h: Number.isFinite(props.h) ? props.h : defaultDims.h,
    rotation: Number.isFinite(props.rotation) ? props.rotation : 0,
    z: Number.isFinite(props.z) ? props.z : 0,
    locked: Boolean(props.locked),
    fill: props.fill !== undefined ? props.fill : (isLine ? 'transparent' : 'theme-shape-fill'),
    stroke: props.stroke !== undefined ? props.stroke : (validShape === 'line' ? 'theme-ink' : 'theme-accent'),
    strokeWidth: Number.isFinite(props.strokeWidth) ? props.strokeWidth : (isLine ? 6 : 4),
    radius: Number.isFinite(props.radius) ? props.radius : (validShape === 'rect' ? 14 : 0)
  };
}

export function createImageElement(props = {}) {
  return {
    id: props.id || uid('el'),
    type: 'image',
    x: Number.isFinite(props.x) ? props.x : 440,
    y: Number.isFinite(props.y) ? props.y : 210,
    w: Number.isFinite(props.w) ? props.w : 720,
    h: Number.isFinite(props.h) ? props.h : 480,
    rotation: Number.isFinite(props.rotation) ? props.rotation : 0,
    z: Number.isFinite(props.z) ? props.z : 0,
    locked: Boolean(props.locked),
    assetId: props.assetId || null,
    src: props.src || null,
    fit: props.fit === 'contain' ? 'contain' : 'cover',
    alt: String(props.alt || '')
  };
}

export function createTableElement(props = {}) {
  const rows = Number.isFinite(props.rows) ? Math.min(12, Math.max(1, Math.round(props.rows))) : 3;
  const cols = Number.isFinite(props.cols) ? Math.min(10, Math.max(1, Math.round(props.cols))) : 3;
  const headerRow = props.headerRow !== undefined ? Boolean(props.headerRow) : true;

  const cells = [];
  const rawCells = Array.isArray(props.cells) ? props.cells : null;
  for (let r = 0; r < rows; r += 1) {
    const row = [];
    for (let c = 0; c < cols; c += 1) {
      if (rawCells && Array.isArray(rawCells[r]) && rawCells[r][c] !== undefined && rawCells[r][c] !== null) {
        row.push(String(rawCells[r][c]));
      } else if (!rawCells && r === 0 && headerRow) {
        row.push(`Column ${c + 1}`);
      } else {
        row.push('');
      }
    }
    cells.push(row);
  }

  const defaultW = Math.min(1360, Math.max(480, cols * 220));
  const defaultH = Math.min(620, Math.max(200, rows * 88));

  return {
    id: props.id || uid('el'),
    type: 'table',
    x: Number.isFinite(props.x) ? props.x : Math.round((SLIDE_WIDTH - (props.w || defaultW)) / 2),
    y: Number.isFinite(props.y) ? props.y : Math.round((SLIDE_HEIGHT - (props.h || defaultH)) / 2),
    w: Number.isFinite(props.w) ? props.w : defaultW,
    h: Number.isFinite(props.h) ? props.h : defaultH,
    rotation: Number.isFinite(props.rotation) ? props.rotation : 0,
    z: Number.isFinite(props.z) ? props.z : 0,
    locked: Boolean(props.locked),
    rows,
    cols,
    cells,
    headerRow,
    style: typeof props.style === 'string' && props.style ? props.style : 'theme'
  };
}

export function createChartElement(props = {}) {
  const kind = ['bar', 'line', 'pie'].includes(props.kind) ? props.kind : 'bar';
  const rawData = Array.isArray(props.data) && props.data.length > 0
    ? props.data
    : [
        { label: 'Q1', value: 28 },
        { label: 'Q2', value: 42 },
        { label: 'Q3', value: 36 },
        { label: 'Q4', value: 54 }
      ];

  const data = rawData.slice(0, MAX_CHART_ROWS).map((d, idx) => ({
    label: typeof d?.label === 'string' ? d.label : `Item ${idx + 1}`,
    value: Number.isFinite(Number(d?.value)) ? Math.max(0, Number(d.value)) : 0
  }));

  const defaultW = 920;
  const defaultH = 520;

  return {
    id: props.id || uid('el'),
    type: 'chart',
    kind,
    x: Number.isFinite(props.x) ? props.x : Math.round((SLIDE_WIDTH - (props.w || defaultW)) / 2),
    y: Number.isFinite(props.y) ? props.y : Math.round((SLIDE_HEIGHT - (props.h || defaultH)) / 2),
    w: Number.isFinite(props.w) ? props.w : defaultW,
    h: Number.isFinite(props.h) ? props.h : defaultH,
    rotation: Number.isFinite(props.rotation) ? props.rotation : 0,
    z: Number.isFinite(props.z) ? props.z : 0,
    locked: Boolean(props.locked),
    title: typeof props.title === 'string' ? props.title : '',
    showValues: props.showValues !== undefined ? Boolean(props.showValues) : true,
    data
  };
}

export function createElementModel(type, props = {}) {
  if (type === 'text') return createTextElement(props);
  if (type === 'shape') return createShapeElement(props.shape || 'rect', props);
  if (type === 'image') return createImageElement(props);
  if (type === 'table') return createTableElement(props);
  if (type === 'chart') return createChartElement(props);
  return createTextElement(props);
}

export const LAYOUT_LIST = [
  { id: 'title', name: 'Title' },
  { id: 'title-body', name: 'Title + text' },
  { id: 'two-col', name: 'Two columns' },
  { id: 'pic-text', name: 'Picture + text' },
  { id: 'blank', name: 'Blank' }
];

export function createSlideFromLayout(layoutId = 'title-body') {
  let elements = [];
  if (layoutId === 'title') {
    elements = [
      createShapeElement('rect', {
        x: 720,
        y: 300,
        w: 160,
        h: 10,
        fill: 'theme-accent',
        stroke: 'transparent',
        strokeWidth: 0,
        radius: 5,
        z: 0
      }),
      createTextElement({
        x: 180,
        y: 336,
        w: 1240,
        h: 130,
        text: [createRun('Presentation title', { bold: true })],
        fontSize: 76,
        align: 'center',
        valign: 'middle',
        role: 'title',
        z: 1
      }),
      createTextElement({
        x: 260,
        y: 480,
        w: 1080,
        h: 84,
        text: [createRun('Add a subtitle')],
        fontSize: 34,
        align: 'center',
        valign: 'top',
        role: 'caption',
        z: 2
      })
    ];
  } else if (layoutId === 'title-body') {
    elements = [
      createTextElement({
        x: 112,
        y: 88,
        w: 1376,
        h: 110,
        text: [createRun('Slide title', { bold: true })],
        fontSize: 58,
        role: 'title',
        z: 0
      }),
      createTextElement({
        x: 112,
        y: 228,
        w: 1376,
        h: 560,
        text: [createRun('• First key point\n• Second key point\n• Supporting detail')],
        fontSize: 34,
        lineHeight: 1.45,
        role: 'body',
        z: 1
      })
    ];
  } else if (layoutId === 'two-col') {
    elements = [
      createTextElement({
        x: 112,
        y: 88,
        w: 1376,
        h: 110,
        text: [createRun('Two columns', { bold: true })],
        fontSize: 58,
        role: 'title',
        z: 0
      }),
      createTextElement({
        x: 112,
        y: 232,
        w: 660,
        h: 556,
        text: [createRun('Left column', { bold: true }), createRun('\n\nAdd points for the first topic.')],
        fontSize: 32,
        lineHeight: 1.4,
        fill: 'theme-surface',
        stroke: 'theme-border',
        role: 'body',
        z: 1
      }),
      createTextElement({
        x: 828,
        y: 232,
        w: 660,
        h: 556,
        text: [createRun('Right column', { bold: true }), createRun('\n\nAdd points for the second topic.')],
        fontSize: 32,
        lineHeight: 1.4,
        fill: 'theme-surface',
        stroke: 'theme-border',
        role: 'body',
        z: 2
      })
    ];
  } else if (layoutId === 'pic-text') {
    elements = [
      createTextElement({
        x: 112,
        y: 88,
        w: 1376,
        h: 110,
        text: [createRun('Picture and text', { bold: true })],
        fontSize: 58,
        role: 'title',
        z: 0
      }),
      createTextElement({
        x: 112,
        y: 232,
        w: 660,
        h: 556,
        text: [createRun('Explain what the picture shows and why it matters.')],
        fontSize: 34,
        lineHeight: 1.4,
        role: 'body',
        z: 1
      }),
      createImageElement({
        x: 828,
        y: 232,
        w: 660,
        h: 556,
        fit: 'cover',
        alt: '',
        z: 2
      })
    ];
  }

  return {
    id: uid('slide'),
    layout: LAYOUT_LIST.some((l) => l.id === layoutId) ? layoutId : 'blank',
    background: { type: 'theme', value: '' },
    transition: { type: 'none', duration: 500 },
    notes: '',
    elements
  };
}

export function createBlankDeck(title = 'Untitled presentation') {
  const now = Date.now();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: uid('deck'),
    title: String(title || 'Untitled presentation'),
    createdAt: now,
    updatedAt: now,
    themeId: DEFAULT_THEME_ID,
    aspect: '16:9',
    slides: [createSlideFromLayout('title')]
  };
}

export function cloneElement(el, offsetX = 24, offsetY = 24) {
  const copy = structuredClone(el);
  copy.id = uid('el');
  copy.x = Math.round((copy.x || 0) + offsetX);
  copy.y = Math.round((copy.y || 0) + offsetY);
  return copy;
}

export function cloneSlide(slide) {
  const copy = structuredClone(slide);
  copy.id = uid('slide');
  copy.elements = (copy.elements || []).map((el) => {
    el.id = uid('el');
    return el;
  });
  return copy;
}

export function duplicateDeckModel(deck) {
  const now = Date.now();
  const copy = structuredClone(deck);
  copy.id = uid('deck');
  copy.title = `${deck.title || 'Untitled presentation'} (Copy)`;
  copy.createdAt = now;
  copy.updatedAt = now;
  copy.slides = (copy.slides || []).map((s) => cloneSlide(s));
  return migrateDeck(copy);
}

export function normalizeZOrder(slide) {
  if (!slide || !Array.isArray(slide.elements)) return;
  slide.elements.sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
  slide.elements.forEach((el, idx) => {
    el.z = idx;
  });
}

export function getSlideLabel(slide, index) {
  if (!slide || !Array.isArray(slide.elements)) return `Slide ${index + 1}`;
  const titleEl = slide.elements.find((e) => e.type === 'text' && e.role === 'title')
    || slide.elements.find((e) => e.type === 'text' && runsToPlainText(e.text).trim().length > 0);
  if (!titleEl) return `Slide ${index + 1}`;
  const firstLine = runsToPlainText(titleEl.text).split('\n')[0].trim();
  return firstLine || `Slide ${index + 1}`;
}

export function migrateElement(raw, fallbackZ = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const base = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid('el'),
    x: Number.isFinite(raw.x) ? raw.x : 100,
    y: Number.isFinite(raw.y) ? raw.y : 100,
    w: Number.isFinite(raw.w) ? Math.max(20, raw.w) : 300,
    h: Number.isFinite(raw.h) ? Math.max(10, raw.h) : 120,
    rotation: Number.isFinite(raw.rotation) ? raw.rotation : 0,
    z: Number.isFinite(raw.z) ? raw.z : fallbackZ,
    locked: Boolean(raw.locked)
  };

  if (raw.type === 'text') {
    return createTextElement({
      ...base,
      text: typeof raw.text === 'string' ? [createRun(raw.text)] : normalizeRuns(raw.text),
      fontSize: Number.isFinite(raw.fontSize) ? raw.fontSize : 36,
      fontFamily: typeof raw.fontFamily === 'string' ? raw.fontFamily : null,
      lineHeight: Number.isFinite(raw.lineHeight) ? raw.lineHeight : 1.3,
      fill: typeof raw.fill === 'string' ? raw.fill : 'transparent',
      stroke: typeof raw.stroke === 'string' ? raw.stroke : 'transparent',
      align: raw.align,
      valign: raw.valign,
      role: raw.role
    });
  }

  if (raw.type === 'shape') {
    return createShapeElement(raw.shape, {
      ...base,
      fill: typeof raw.fill === 'string' ? raw.fill : 'theme-shape-fill',
      stroke: typeof raw.stroke === 'string' ? raw.stroke : 'theme-accent',
      strokeWidth: Number.isFinite(raw.strokeWidth) ? raw.strokeWidth : 4,
      radius: Number.isFinite(raw.radius) ? raw.radius : 0
    });
  }

  if (raw.type === 'image') {
    return createImageElement({
      ...base,
      assetId: typeof raw.assetId === 'string' ? raw.assetId : null,
      src: typeof raw.src === 'string' ? raw.src : null,
      fit: raw.fit,
      alt: raw.alt
    });
  }

  if (raw.type === 'table') {
    return createTableElement({
      ...base,
      rows: Number.isFinite(raw.rows) ? raw.rows : (Array.isArray(raw.cells) ? raw.cells.length : 3),
      cols: Number.isFinite(raw.cols) ? raw.cols : (Array.isArray(raw.cells?.[0]) ? raw.cells[0].length : 3),
      cells: raw.cells,
      headerRow: raw.headerRow,
      style: raw.style
    });
  }

  if (raw.type === 'chart') {
    return createChartElement({
      ...base,
      kind: raw.kind,
      title: raw.title,
      showValues: raw.showValues,
      data: raw.data
    });
  }

  return null;
}

export function migrateDeck(raw) {
  if (!raw || typeof raw !== 'object') {
    return createBlankDeck();
  }
  const now = Date.now();
  const themeId = THEMES[raw.themeId] ? raw.themeId : DEFAULT_THEME_ID;
  const rawSlides = Array.isArray(raw.slides) && raw.slides.length > 0
    ? raw.slides
    : [createSlideFromLayout('title')];

  const slides = rawSlides.map((s) => {
    const bgType = s?.background?.type === 'color' || s?.background?.type === 'image' ? s.background.type : 'theme';
    const bgVal = typeof s?.background?.value === 'string' ? s.background.value : '';
    const bgAssetId = typeof s?.background?.assetId === 'string' ? s.background.assetId : null;
    const trType = ['none', 'fade', 'push', 'zoom'].includes(s?.transition?.type) ? s.transition.type : 'none';
    const trDur = Number.isFinite(s?.transition?.duration)
      ? Math.min(1500, Math.max(300, s.transition.duration))
      : 500;
    const elements = Array.isArray(s?.elements)
      ? s.elements.map((el, idx) => migrateElement(el, idx)).filter(Boolean)
      : [];
    const slide = {
      id: typeof s?.id === 'string' && s.id ? s.id : uid('slide'),
      layout: typeof s?.layout === 'string' ? s.layout : 'blank',
      background: { type: bgType, value: bgVal, ...(bgAssetId ? { assetId: bgAssetId } : {}) },
      transition: { type: trType, duration: trDur },
      notes: typeof s?.notes === 'string' ? s.notes : '',
      elements
    };
    normalizeZOrder(slide);
    return slide;
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid('deck'),
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'Untitled presentation',
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
    themeId,
    aspect: '16:9',
    slides,
    ...(raw.ephemeral ? { ephemeral: true } : {})
  };
}
