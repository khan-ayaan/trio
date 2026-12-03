import { el, svg, icon, observeSlideScale } from './ui.js';
import { getTheme, resolveColorToken, applySlideThemeVars } from './themes.js';
import { getAssetUrlSync, resolveAssetUrl } from './store.js';
import { sanitizeRunHref } from './model.js';

const ELEMENT_RENDERERS = new Map();

export function registerElementRenderer(type, rendererFn) {
  if (typeof type === 'string' && typeof rendererFn === 'function') {
    ELEMENT_RENDERERS.set(type, rendererFn);
  }
}

export function renderRunsInto(bodyEl, elModel, theme, mode = 'canvas') {
  bodyEl.replaceChildren();
  const runs = Array.isArray(elModel.text) ? elModel.text : [];
  const defaultColor = elModel.role === 'caption' ? theme.muted : theme.text;
  let fullText = '';

  for (const run of runs) {
    const text = String(run?.text ?? '');
    fullText += text;
    const safeHref = sanitizeRunHref(run?.href);
    const isLiveLink = Boolean(safeHref && mode === 'present');
    const node = document.createElement(isLiveLink ? 'a' : 'span');
    node.textContent = text;
    node.style.fontWeight = run?.bold ? '700' : '400';
    node.style.fontStyle = run?.italic ? 'italic' : 'normal';
    node.style.textDecoration = run?.underline ? 'underline' : 'none';
    node.style.color = run?.color ? resolveColorToken(run.color, theme) : defaultColor;
    node.dataset.bold = run?.bold ? '1' : '0';
    node.dataset.italic = run?.italic ? '1' : '0';
    node.dataset.underline = run?.underline ? '1' : '0';
    if (run?.color) {
      node.dataset.color = run.color;
    }
    if (safeHref) {
      node.dataset.href = safeHref;
      if (isLiveLink) {
        node.className = 'el-text-link';
        node.setAttribute('href', safeHref);
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener');
      } else if (mode === 'canvas') {
        node.className = 'el-text-link-preview';
      }
    }
    bodyEl.appendChild(node);
  }

  if (fullText.endsWith('\n')) {
    const trailingBr = document.createElement('br');
    trailingBr.dataset.trailing = '1';
    bodyEl.appendChild(trailingBr);
  }
}

function renderTextElement(elModel, theme, mode = 'canvas') {
  const fill = resolveColorToken(elModel.fill, theme, 'transparent');
  const stroke = resolveColorToken(elModel.stroke, theme, 'transparent');

  const box = el('div', {
    className: 'el-text',
    dataset: { valign: elModel.valign || 'top' },
    style: {
      textAlign: elModel.align || 'left',
      fontSize: `${elModel.fontSize || 36}px`,
      lineHeight: String(elModel.lineHeight || 1.3),
      fontFamily: elModel.fontFamily || (elModel.role === 'title' ? 'var(--slide-heading-font)' : 'var(--slide-body-font)'),
      letterSpacing: elModel.role === 'title' ? 'var(--slide-heading-tracking, 0em)' : '',
      backgroundColor: fill,
      border: stroke && stroke !== 'transparent' ? `2px solid ${stroke}` : 'none'
    }
  });

  const body = el('div', { className: 'el-text-body' });
  renderRunsInto(body, elModel, theme, mode);
  box.appendChild(body);
  return box;
}

function renderShapeElement(elModel, theme) {
  const w = Math.max(10, elModel.w || 100);
  const h = Math.max(10, elModel.h || 100);
  const fill = resolveColorToken(elModel.fill, theme, 'surface');
  const stroke = resolveColorToken(elModel.stroke, theme, 'accent');
  const sw = Number.isFinite(elModel.strokeWidth) ? elModel.strokeWidth : 4;
  const halfSw = sw / 2;

  const svgNode = svg('svg', {
    class: 'el-shape',
    viewBox: `0 0 ${w} ${h}`,
    preserveAspectRatio: 'none'
  });

  if (elModel.shape === 'ellipse') {
    svgNode.appendChild(svg('ellipse', {
      cx: w / 2,
      cy: h / 2,
      rx: Math.max(1, w / 2 - halfSw),
      ry: Math.max(1, h / 2 - halfSw),
      fill,
      stroke,
      'stroke-width': sw
    }));
  } else if (elModel.shape === 'line') {
    const midY = h / 2;
    svgNode.appendChild(svg('line', {
      x1: halfSw,
      y1: midY,
      x2: Math.max(halfSw + 2, w - halfSw),
      y2: midY,
      stroke: stroke === 'transparent' ? theme.text : stroke,
      'stroke-width': Math.max(2, sw),
      'stroke-linecap': 'round'
    }));
  } else if (elModel.shape === 'arrow') {
    const midY = h / 2;
    const strokeCol = stroke === 'transparent' ? theme.accent : stroke;
    const effSw = Math.max(2, sw);
    const headLen = Math.min(w * 0.42, Math.max(18, effSw * 3.8));
    const headHalf = Math.min(h * 0.46, Math.max(12, effSw * 2.6));
    const lineEndX = Math.max(halfSw + 2, w - headLen * 0.65);

    svgNode.appendChild(svg('line', {
      x1: halfSw,
      y1: midY,
      x2: lineEndX,
      y2: midY,
      stroke: strokeCol,
      'stroke-width': effSw,
      'stroke-linecap': 'round'
    }));
    svgNode.appendChild(svg('polygon', {
      points: `${w - headLen},${midY - headHalf} ${w - halfSw},${midY} ${w - headLen},${midY + headHalf}`,
      fill: strokeCol
    }));
  } else {
    const r = Math.max(0, Math.min(elModel.radius || 0, Math.min(w, h) / 2));
    svgNode.appendChild(svg('rect', {
      x: halfSw,
      y: halfSw,
      width: Math.max(1, w - sw),
      height: Math.max(1, h - sw),
      rx: r,
      ry: r,
      fill,
      stroke,
      'stroke-width': sw
    }));
  }

  return svgNode;
}

export function isSafeRelativeSrc(src) {
  if (typeof src !== 'string') return false;
  return src.startsWith('./assets/') || src.startsWith('assets/') || src.startsWith('blob:') || src.startsWith('data:image/');
}

function renderImageElement(elModel, _theme, _mode = 'canvas', opts = {}) {
  const wrap = el('div', { className: 'el-image' });

  if (elModel.assetId || (elModel.src && isSafeRelativeSrc(elModel.src))) {
    const img = el('img', {
      className: 'el-image-media',
      alt: elModel.alt || '',
      draggable: false,
      style: {
        objectFit: elModel.fit === 'contain' ? 'contain' : 'cover'
      }
    });

    if (elModel.assetId) {
      const cached = getAssetUrlSync(elModel.assetId);
      if (cached) {
        img.src = cached;
      } else if (!opts?.skipAsyncAssets) {
        resolveAssetUrl(elModel.assetId).then((url) => {
          if (url && !img.dataset.inlined) {
            img.src = url;
          }
        });
      }
    } else if (elModel.src) {
      img.src = elModel.src;
    }

    wrap.appendChild(img);
    return wrap;
  }

  wrap.appendChild(el('div', { className: 'el-image-placeholder' },
    icon('image'),
    el('span', {}, 'Double-click to add picture')
  ));
  return wrap;
}

registerElementRenderer('text', renderTextElement);
registerElementRenderer('shape', renderShapeElement);
registerElementRenderer('image', renderImageElement);

export function renderElementNode(elModel, theme, mode = 'canvas', opts = {}) {
  const wrapper = el('div', {
    className: 'slide-el',
    dataset: {
      elId: elModel.id,
      elType: elModel.type,
      locked: elModel.locked ? 'true' : 'false'
    },
    style: {
      left: `${Math.round(elModel.x)}px`,
      top: `${Math.round(elModel.y)}px`,
      width: `${Math.round(elModel.w)}px`,
      height: `${Math.round(elModel.h)}px`,
      transform: `rotate(${elModel.rotation || 0}deg)`
    }
  });

  const renderer = ELEMENT_RENDERERS.get(elModel.type);
  if (renderer) {
    wrapper.appendChild(renderer(elModel, theme, mode, opts));
  }
  return wrapper;
}

export function renderSlide(slide, deck, { mode = 'canvas', observeScale = true, skipAsyncAssets = false } = {}) {
  const theme = getTheme(deck?.themeId);
  const frame = el('div', {
    className: 'slide-frame',
    dataset: { mode }
  });

  const canvas = el('div', { className: 'slide-canvas' });
  applySlideThemeVars(frame, deck?.themeId, slide?.background);
  frame.style.setProperty('--slide-accent-soft', theme.shapeFill || 'rgba(15, 118, 110, 0.16)');

  if (slide?.background?.type === 'image') {
    const bgImg = el('img', {
      className: 'slide-bg-img',
      alt: '',
      draggable: false
    });
    if (slide.background.assetId) {
      const cached = getAssetUrlSync(slide.background.assetId);
      if (cached) {
        bgImg.src = cached;
      } else if (!skipAsyncAssets) {
        resolveAssetUrl(slide.background.assetId).then((url) => {
          if (url && !bgImg.dataset.inlined) {
            bgImg.src = url;
          }
        });
      }
      canvas.appendChild(bgImg);
    } else {
      const bgPath = (slide.background.value && slide.background.value !== 'theme')
        ? slide.background.value
        : theme.backgroundImage;
      if (bgPath && isSafeRelativeSrc(bgPath)) {
        bgImg.src = bgPath;
        canvas.appendChild(bgImg);
      }
    }
  }

  const elements = [...(slide?.elements || [])].sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
  for (const elModel of elements) {
    canvas.appendChild(renderElementNode(elModel, theme, mode, { skipAsyncAssets }));
  }

  frame.appendChild(canvas);
  if (observeScale !== false) {
    observeSlideScale(frame);
  }
  return frame;
}
