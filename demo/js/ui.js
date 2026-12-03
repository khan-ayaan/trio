// Safe DOM primitives, custom SVG icons, scale observer, and accessible overlays

const SVG_NS = 'http://www.w3.org/2000/svg';

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [key, val] of Object.entries(attrs)) {
      if (val === null || val === undefined) continue;
      if (key === 'className' || key === 'class') {
        node.className = String(val);
      } else if (key === 'style' && typeof val === 'object') {
        Object.assign(node.style, val);
      } else if (key === 'dataset' && typeof val === 'object') {
        for (const [dk, dv] of Object.entries(val)) {
          if (dv !== null && dv !== undefined) node.dataset[dk] = String(dv);
        }
      } else if (key.startsWith('on') && typeof val === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (key === 'hidden' || key === 'disabled' || key === 'checked' || key === 'selected' || key === 'readOnly') {
        node[key] = Boolean(val);
      } else if (key === 'value' || key === 'tabIndex' || key === 'draggable') {
        node[key] = val;
      } else {
        node.setAttribute(key, String(val));
      }
    }
  }
  appendChildren(node, children);
  return node;
}

export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const [key, val] of Object.entries(attrs)) {
      if (val === null || val === undefined) continue;
      if (key === 'className' || key === 'class') {
        node.setAttribute('class', String(val));
      } else if (key === 'style' && typeof val === 'object') {
        Object.assign(node.style, val);
      } else {
        node.setAttribute(key, String(val));
      }
    }
  }
  appendChildren(node, children);
  return node;
}

function appendChildren(parent, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) {
      appendChildren(parent, child);
    } else if (child instanceof Node) {
      parent.appendChild(child);
    } else {
      parent.appendChild(document.createTextNode(String(child)));
    }
  }
}

export function icon(name, extraClass = '') {
  const cls = extraClass ? `icon-svg ${extraClass}` : 'icon-svg';
  const s = (viewBox, ...paths) => svg('svg', { class: cls, viewBox, 'aria-hidden': 'true' }, ...paths);

  switch (name) {
    case 'brand':
      return s('0 0 20 20',
        svg('rect', { x: 2, y: 4, width: 12, height: 9, rx: 2, stroke: 'var(--accent)', fill: 'var(--accent-tint)' }),
        svg('rect', { x: 6, y: 7, width: 12, height: 9, rx: 2, stroke: 'currentColor', fill: 'var(--bg-surface)' })
      );
    case 'home':
      return s('0 0 20 20',
        svg('path', { d: 'M3 9.5L10 3.5l7 6' }),
        svg('path', { d: 'M5 8.5V16.5h10V8.5' })
      );
    case 'undo':
      return s('0 0 20 20',
        svg('path', { d: 'M7 7H3v4' }),
        svg('path', { d: 'M3 11a7 7 0 1 1 2 5' })
      );
    case 'redo':
      return s('0 0 20 20',
        svg('path', { d: 'M13 7h4v4' }),
        svg('path', { d: 'M17 11a7 7 0 1 0-2 5' })
      );
    case 'play':
      return s('0 0 20 20',
        svg('polygon', { points: '6,4 16,10 6,16', fill: 'currentColor', stroke: 'none' })
      );
    case 'chevron-down':
      return s('0 0 16 16', svg('path', { d: 'M4 6l4 4 4-4' }));
    case 'chevron-left':
      return s('0 0 20 20', svg('path', { d: 'M12 5l-5 5 5 5' }));
    case 'chevron-right':
      return s('0 0 20 20', svg('path', { d: 'M8 5l5 5-5 5' }));
    case 'select':
      return s('0 0 20 20', svg('path', { d: 'M5 3l10 7-4.5 1.2L8.8 16 5 3z' }));
    case 'text':
      return s('0 0 20 20',
        svg('rect', { x: 3, y: 4, width: 14, height: 12, rx: 2 }),
        svg('path', { d: 'M7 8h6M10 8v5' })
      );
    case 'image':
      return s('0 0 20 20',
        svg('rect', { x: 3, y: 4, width: 14, height: 12, rx: 2 }),
        svg('circle', { cx: 7.5, cy: 8, r: 1.2 }),
        svg('path', { d: 'M4 14l4-4 3 3 2-2 3 3' })
      );
    case 'shapes':
      return s('0 0 20 20',
        svg('rect', { x: 3, y: 4, width: 8, height: 8, rx: 1 }),
        svg('circle', { cx: 13, cy: 12, r: 4.5 })
      );
    case 'rect':
      return s('0 0 20 20', svg('rect', { x: 3, y: 5, width: 14, height: 10, rx: 1.5 }));
    case 'ellipse':
      return s('0 0 20 20', svg('ellipse', { cx: 10, cy: 10, rx: 7, ry: 5 }));
    case 'line':
      return s('0 0 20 20', svg('line', { x1: 4, y1: 15, x2: 16, y2: 5 }));
    case 'arrow':
      return s('0 0 20 20', svg('path', { d: 'M4 10h12M11 5l5 5-5 5' }));
    case 'new-slide':
      return s('0 0 20 20',
        svg('rect', { x: 3, y: 4, width: 14, height: 12, rx: 2 }),
        svg('path', { d: 'M10 7v6M7 10h6' })
      );
    case 'plus':
      return s('0 0 20 20', svg('path', { d: 'M10 4v12M4 10h12' }));
    case 'minus':
      return s('0 0 20 20', svg('path', { d: 'M5 10h10' }));
    case 'duplicate':
      return s('0 0 18 18',
        svg('rect', { x: 5, y: 5, width: 9, height: 9, rx: 1.5 }),
        svg('path', { d: 'M3 11V4a1 1 0 0 1 1-1h7' })
      );
    case 'trash':
      return s('0 0 18 18',
        svg('path', { d: 'M4 5h10M7 5V3.5h4V5M6 5v9.5h6V5' })
      );
    case 'grip':
      return s('0 0 16 16',
        svg('circle', { cx: 5.5, cy: 4, r: 0.9, fill: 'currentColor', stroke: 'none' }),
        svg('circle', { cx: 10.5, cy: 4, r: 0.9, fill: 'currentColor', stroke: 'none' }),
        svg('circle', { cx: 5.5, cy: 8, r: 0.9, fill: 'currentColor', stroke: 'none' }),
        svg('circle', { cx: 10.5, cy: 8, r: 0.9, fill: 'currentColor', stroke: 'none' }),
        svg('circle', { cx: 5.5, cy: 12, r: 0.9, fill: 'currentColor', stroke: 'none' }),
        svg('circle', { cx: 10.5, cy: 12, r: 0.9, fill: 'currentColor', stroke: 'none' })
      );
    case 'dots':
      return s('0 0 20 20',
        svg('circle', { cx: 5, cy: 10, r: 1.4, fill: 'currentColor', stroke: 'none' }),
        svg('circle', { cx: 10, cy: 10, r: 1.4, fill: 'currentColor', stroke: 'none' }),
        svg('circle', { cx: 15, cy: 10, r: 1.4, fill: 'currentColor', stroke: 'none' })
      );
    case 'bold':
      return s('0 0 20 20',
        svg('path', { d: 'M6 4h5a3 3 0 0 1 0 6H6V4zm0 6h5.5a3 3 0 0 1 0 6H6v-6z', 'stroke-width': 2 })
      );
    case 'italic':
      return s('0 0 20 20', svg('path', { d: 'M11 4h4M5 16h4M13 4L7 16' }));
    case 'underline':
      return s('0 0 20 20',
        svg('path', { d: 'M6 4v5a4 4 0 0 0 8 0V4' }),
        svg('path', { d: 'M5 16h10' })
      );
    case 'text-color':
      return s('0 0 20 20', svg('path', { d: 'M6 14l4-10 4 10M7.5 11h5' }));
    case 'align':
      return s('0 0 20 20', svg('path', { d: 'M4 5h12M4 9h8M4 13h12M4 17h8' }));
    case 'lock':
      return s('0 0 20 20',
        svg('rect', { x: 4, y: 9, width: 12, height: 8, rx: 1.5 }),
        svg('path', { d: 'M7 9V6.5a3 3 0 0 1 6 0V9' })
      );
    case 'unlock':
      return s('0 0 20 20',
        svg('rect', { x: 4, y: 9, width: 12, height: 8, rx: 1.5 }),
        svg('path', { d: 'M7 9V6.5a3 3 0 0 1 5.6-1.5' })
      );
    case 'sun-moon':
      return s('0 0 20 20',
        svg('circle', { cx: 10, cy: 10, r: 4 }),
        svg('path', { d: 'M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M15.7 4.3l-1.4 1.4M5.7 14.3l-1.4 1.4' })
      );
    case 'info':
      return s('0 0 20 20',
        svg('circle', { cx: 10, cy: 10, r: 7 }),
        svg('path', { d: 'M10 9v4M10 6.5h.01' })
      );
    case 'close':
      return s('0 0 20 20', svg('path', { d: 'M5 5l10 10M15 5L5 15' }));
    case 'check':
      return s('0 0 20 20', svg('path', { d: 'M4.5 10.5l3.5 3.5 7.5-8' }));
    case 'table':
      return s('0 0 20 20',
        svg('rect', { x: 3, y: 4, width: 14, height: 12, rx: 1.5 }),
        svg('path', { d: 'M3 8h14M3 12h14M8 4v12M13 4v12' })
      );
    case 'chart':
    case 'bar-chart':
      return s('0 0 20 20', svg('path', { d: 'M3 16h14M6 16v-5M10 16V6M14 16v-8' }));
    case 'line-chart':
      return s('0 0 20 20', svg('path', { d: 'M3 16h14M4 13l4-4 4 2 4-6' }));
    case 'pie-chart':
      return s('0 0 20 20',
        svg('circle', { cx: 10, cy: 10, r: 6.5 }),
        svg('path', { d: 'M10 3.5V10l5.5 3.5' })
      );
    case 'export':
      return s('0 0 20 20',
        svg('path', { d: 'M10 3v9M6 8l4 4 4-4' }),
        svg('path', { d: 'M4 14v2a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-2' })
      );
    case 'import':
      return s('0 0 20 20',
        svg('path', { d: 'M10 12V3M6 7l4-4 4 4' }),
        svg('path', { d: 'M4 14v2a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-2' })
      );
    case 'presenter':
      return s('0 0 20 20',
        svg('rect', { x: 2, y: 4, width: 10, height: 8, rx: 1.5 }),
        svg('rect', { x: 14, y: 4, width: 4, height: 5, rx: 1 }),
        svg('path', { d: 'M2 15h16' })
      );
    case 'timer':
      return s('0 0 20 20',
        svg('circle', { cx: 10, cy: 11, r: 6.5 }),
        svg('path', { d: 'M10 7.5v3.5l2.5 1.5M8 2.5h4' })
      );
    case 'reset':
      return s('0 0 20 20',
        svg('path', { d: 'M4 9a6 6 0 1 1 1.5 4.2' }),
        svg('path', { d: 'M4 4.5V9h4.5' })
      );
    case 'library':
      return s('0 0 20 20',
        svg('rect', { x: 3, y: 3, width: 6, height: 6, rx: 1 }),
        svg('rect', { x: 11, y: 3, width: 6, height: 6, rx: 1 }),
        svg('rect', { x: 3, y: 11, width: 6, height: 6, rx: 1 }),
        svg('rect', { x: 11, y: 11, width: 6, height: 6, rx: 1 })
      );
    case 'upload':
      return s('0 0 20 20',
        svg('path', { d: 'M10 13V4M6.5 7.5L10 4l3.5 3.5' }),
        svg('path', { d: 'M4 14.5v1a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-1' })
      );
    case 'tr-none':
      return s('0 0 18 18',
        svg('circle', { cx: 9, cy: 9, r: 5 }),
        svg('path', { d: 'M5.5 12.5l7-7' })
      );
    case 'tr-fade':
      return s('0 0 18 18',
        svg('rect', { x: 3, y: 4, width: 8, height: 8, rx: 1.5 }),
        svg('rect', { x: 7, y: 6, width: 8, height: 8, rx: 1.5 })
      );
    case 'tr-push':
      return s('0 0 18 18', svg('path', { d: 'M3 9h10M10 5l4 4-4 4' }));
    case 'tr-zoom':
      return s('0 0 18 18',
        svg('rect', { x: 5, y: 5, width: 8, height: 8, rx: 1.5 }),
        svg('path', { d: 'M3 6V3h3M15 6V3h-3M3 12v3h3M15 12v3h-3' })
      );
    case 'link':
      return s('0 0 20 20',
        svg('path', { d: 'M8.5 11.5a4 4 0 0 0 5.66 0l2.12-2.12a4 4 0 0 0-5.66-5.66L9.4 4.94' }),
        svg('path', { d: 'M11.5 8.5a4 4 0 0 0-5.66 0L3.72 10.62a4 4 0 0 0 5.66 5.66l1.2-1.2' })
      );
    default:
      return s('0 0 20 20');
  }
}

// Shared ResizeObserver for all 1600x900 slide frames
const scaleObserver = typeof ResizeObserver !== 'undefined'
  ? new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        if (w > 0) {
          entry.target.style.setProperty('--slide-scale', String(w / 1600));
        }
      }
    })
  : null;

export function observeSlideScale(frameEl) {
  if (!frameEl) return;
  const applyNow = () => {
    const w = frameEl.clientWidth;
    if (w > 0) {
      frameEl.style.setProperty('--slide-scale', String(w / 1600));
    }
  };
  applyNow();
  requestAnimationFrame(applyNow);
  if (scaleObserver) {
    scaleObserver.observe(frameEl);
  }
}

// Toast
let toastTimer = null;

export function showToast(message, durationMs = 2400) {
  const toastEl = document.getElementById('status-toast');
  if (!toastEl) return;
  toastEl.textContent = String(message || '');
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, durationMs);
}

// Focus & Overlay management
export function getFocusableElements(container) {
  if (!container) return [];
  const selector = [
    'button:not([disabled])',
    '[href]',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');
  return Array.from(container.querySelectorAll(selector)).filter(
    (node) => !node.hidden && node.offsetParent !== null
  );
}

export function trapTabKey(container, e) {
  if (e.key !== 'Tab') return;
  const focusables = getFocusableElements(container);
  if (focusables.length === 0) {
    e.preventDefault();
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey) {
    if (document.activeElement === first || !container.contains(document.activeElement)) {
      e.preventDefault();
      last.focus();
    }
  } else if (document.activeElement === last || !container.contains(document.activeElement)) {
    e.preventDefault();
    first.focus();
  }
}

let activeFloatingOverlay = null;
let activeDialogCleanup = null;

export function closeAllOverlays(arg = false) {
  const restoreFocus = typeof arg === 'boolean' ? arg : Boolean(arg?.restoreFocus);
  if (activeFloatingOverlay) {
    const closer = activeFloatingOverlay;
    activeFloatingOverlay = null;
    closer(restoreFocus);
  }
  if (activeDialogCleanup) {
    const closer = activeDialogCleanup;
    activeDialogCleanup = null;
    closer(restoreFocus);
  }
}

function closeFloatingOnly(restoreFocus = false) {
  if (activeFloatingOverlay) {
    const closer = activeFloatingOverlay;
    activeFloatingOverlay = null;
    closer(restoreFocus);
  }
}

function restoreTriggerFocus(triggerEl) {
  if (!triggerEl || typeof triggerEl.focus !== 'function') return;
  if (triggerEl.isConnected) {
    triggerEl.focus({ preventScroll: true });
    return;
  }
  const tbKey = triggerEl.dataset?.tbKey;
  if (tbKey) {
    const replacement = document.querySelector(`.floating-toolbar [data-tb-key="${CSS.escape(tbKey)}"]`);
    if (replacement && !replacement.disabled && typeof replacement.focus === 'function') {
      replacement.focus({ preventScroll: true });
    }
  }
}

function clampPosition(left, top, width, height) {
  const pad = 12;
  const maxLeft = Math.max(pad, window.innerWidth - width - pad);
  const maxTop = Math.max(pad, window.innerHeight - height - pad);
  return {
    left: Math.min(maxLeft, Math.max(pad, left)),
    top: Math.min(maxTop, Math.max(pad, top))
  };
}

export function openMenu(anchorOrPoint, items, { label = 'Menu', align = 'right', onClose = null } = {}) {
  const overlayRoot = document.getElementById('overlay-root');
  if (!overlayRoot) return null;

  const isAnchorEl = anchorOrPoint instanceof HTMLElement;
  const triggerEl = isAnchorEl ? anchorOrPoint : (anchorOrPoint?.triggerEl || document.activeElement);

  // Toggle closed if clicking the already-open anchor button
  if (isAnchorEl && activeFloatingOverlay && activeFloatingOverlay.triggerEl === anchorOrPoint) {
    closeFloatingOnly(true);
    return null;
  }

  closeFloatingOnly(false);

  if (isAnchorEl) {
    anchorOrPoint.setAttribute('aria-expanded', 'true');
  }

  const menuEl = el('div', {
    className: 'dropdown-menu',
    role: 'menu',
    'aria-label': label
  });

  const actionButtons = [];
  for (const item of items) {
    if (item.separator) {
      menuEl.appendChild(el('div', { className: 'menu-sep', role: 'separator' }));
      continue;
    }
    const role = item.checked !== undefined ? 'menuitemradio' : 'menuitem';
    const btn = el('button', {
      type: 'button',
      className: `menu-item${item.danger ? ' is-danger' : ''}`,
      role,
      disabled: Boolean(item.disabled),
      ...(item.checked !== undefined ? { 'aria-checked': String(Boolean(item.checked)) } : {})
    },
      item.icon ? icon(item.icon, 'icon-sm') : (item.checked ? icon('check', 'icon-sm') : null),
      el('span', {}, item.label)
    );
    btn.addEventListener('click', () => {
      const shouldRestore = item.restoreFocus !== false;
      closeFloatingOnly(shouldRestore);
      item.onSelect?.();
    });
    actionButtons.push(btn);
    menuEl.appendChild(btn);
  }

  overlayRoot.appendChild(menuEl);

  const mw = menuEl.offsetWidth || 210;
  const mh = menuEl.offsetHeight || 180;
  let desiredLeft = 12;
  let desiredTop = 64;
  if (isAnchorEl) {
    const r = anchorOrPoint.getBoundingClientRect();
    desiredLeft = align === 'left' ? r.left : r.right - mw;
    desiredTop = r.bottom + 6;
    if (desiredTop + mh > window.innerHeight - 8 && r.top - mh - 6 >= 8) {
      desiredTop = r.top - mh - 6;
    }
  } else {
    desiredLeft = anchorOrPoint?.x ?? 100;
    desiredTop = anchorOrPoint?.y ?? 100;
  }
  const pos = clampPosition(desiredLeft, desiredTop, mw, mh);
  menuEl.style.left = `${pos.left}px`;
  menuEl.style.top = `${pos.top}px`;

  const enabledButtons = () => actionButtons.filter((b) => !b.disabled);
  const firstEnabled = enabledButtons()[0];
  firstEnabled?.focus();

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeFloatingOnly(true);
      return;
    }
    if (e.key === 'Tab') {
      trapTabKey(menuEl, e);
      return;
    }
    const list = enabledButtons();
    if (list.length === 0) return;
    const idx = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      list[(idx + 1) % list.length].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      list[(idx - 1 + list.length) % list.length].focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      list[0].focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      list[list.length - 1].focus();
    }
  }

  function handlePointerDown(e) {
    if (menuEl.contains(e.target)) return;
    if (isAnchorEl && anchorOrPoint.contains(e.target)) return;
    closeFloatingOnly(false);
  }

  document.addEventListener('keydown', handleKeyDown, true);
  document.addEventListener('pointerdown', handlePointerDown, true);

  const cleanup = (restoreFocus) => {
    document.removeEventListener('keydown', handleKeyDown, true);
    document.removeEventListener('pointerdown', handlePointerDown, true);
    if (isAnchorEl) {
      anchorOrPoint.setAttribute('aria-expanded', 'false');
    }
    menuEl.remove();
    if (restoreFocus) {
      restoreTriggerFocus(triggerEl);
    }
    onClose?.();
  };
  cleanup.triggerEl = isAnchorEl ? anchorOrPoint : null;
  activeFloatingOverlay = cleanup;
  return () => closeFloatingOnly(false);
}

export function openPopover(anchorBtn, buildContentFn, { label = 'Options', placement = 'auto', onClose = null } = {}) {
  const overlayRoot = document.getElementById('overlay-root');
  if (!overlayRoot) return null;

  if (anchorBtn && activeFloatingOverlay && activeFloatingOverlay.triggerEl === anchorBtn) {
    closeFloatingOnly(true);
    return null;
  }

  closeFloatingOnly(false);

  const triggerEl = anchorBtn || document.activeElement;
  if (anchorBtn) {
    anchorBtn.setAttribute('aria-expanded', 'true');
    if (anchorBtn.classList.contains('rail-tile')) {
      anchorBtn.classList.add('is-open');
    }
  }

  const popEl = el('div', {
    className: 'popover',
    role: 'dialog',
    'aria-label': label
  });

  const close = (restoreFocus = false) => {
    if (activeFloatingOverlay === cleanup) {
      closeFloatingOnly(restoreFocus);
    }
  };

  buildContentFn(popEl, close);
  overlayRoot.appendChild(popEl);

  if (anchorBtn) {
    const r = anchorBtn.getBoundingClientRect();
    const pw = popEl.offsetWidth || 240;
    const ph = popEl.offsetHeight || 160;
    const isBottomMobileRail = anchorBtn.classList.contains('rail-tile') && window.innerWidth < 768;
    const fromRail = !isBottomMobileRail && (anchorBtn.classList.contains('rail-tile') || placement === 'right');
    const desiredLeft = fromRail ? r.right + 8 : r.left;
    const desiredTop = isBottomMobileRail
      ? (r.top - ph - 8 >= 8 ? r.top - ph - 8 : r.bottom + 8)
      : (fromRail ? r.top : r.bottom + 8);
    const pos = clampPosition(desiredLeft, desiredTop, pw, ph);
    popEl.style.left = `${pos.left}px`;
    popEl.style.top = `${pos.top}px`;
  }

  const focusables = getFocusableElements(popEl);
  if (focusables.length > 0) {
    focusables[0].focus();
  } else {
    popEl.tabIndex = -1;
    popEl.focus();
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeFloatingOnly(true);
      return;
    }
    if (e.key === 'Tab') {
      trapTabKey(popEl, e);
    }
  }

  function handlePointerDown(e) {
    if (popEl.contains(e.target)) return;
    if (anchorBtn && anchorBtn.contains(e.target)) return;
    closeFloatingOnly(false);
  }

  document.addEventListener('keydown', handleKeyDown, true);
  document.addEventListener('pointerdown', handlePointerDown, true);

  const cleanup = (restoreFocus) => {
    document.removeEventListener('keydown', handleKeyDown, true);
    document.removeEventListener('pointerdown', handlePointerDown, true);
    if (anchorBtn) {
      anchorBtn.setAttribute('aria-expanded', 'false');
      anchorBtn.classList.remove('is-open');
    }
    popEl.remove();
    if (restoreFocus) {
      restoreTriggerFocus(triggerEl);
    }
    onClose?.();
  };
  cleanup.triggerEl = anchorBtn || null;
  activeFloatingOverlay = cleanup;
  return close;
}

export function openDialog({
  title,
  renderBody,
  confirmLabel = 'Save',
  cancelLabel = 'Cancel',
  danger = false,
  wide = false,
  hideFooter = false,
  returnFocusTo = null,
  onConfirm = null
}) {
  const overlayRoot = document.getElementById('overlay-root');
  if (!overlayRoot) return Promise.resolve(false);

  closeAllOverlays(false);

  const previousFocus = returnFocusTo || document.activeElement;
  const titleId = `dlg-title-${Math.random().toString(36).slice(2, 8)}`;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (activeDialogCleanup === cleanup) {
        activeDialogCleanup = null;
      }
      cleanup(true);
      resolve(result);
    };

    const bodyEl = el('div', { className: 'dialog-body' });
    const cancelBtn = el('button', { type: 'button', className: 'btn', onClick: () => finish(false) }, cancelLabel);
    const confirmBtn = el('button', {
      type: 'button',
      className: `btn ${danger ? 'btn-danger' : 'btn-primary'}`,
      onClick: async () => {
        if (onConfirm) {
          const ok = await onConfirm();
          if (ok === false) return;
        }
        finish(true);
      }
    }, confirmLabel);

    const closeX = el('button', {
      type: 'button',
      className: 'btn btn-ghost',
      'aria-label': 'Close dialog',
      onClick: () => finish(false)
    }, icon('close'));

    const panelEl = el('div', { className: `dialog-panel${wide ? ' dialog-panel-wide' : ''}` },
      el('div', { className: 'dialog-header' },
        el('h2', { id: titleId, className: 'dialog-title' }, title),
        closeX
      ),
      bodyEl,
      hideFooter ? null : el('div', { className: 'dialog-footer' }, cancelBtn, confirmBtn)
    );

    const backdropEl = el('div', {
      className: 'dialog-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': titleId
    }, panelEl);

    backdropEl.addEventListener('click', (e) => {
      if (e.target === backdropEl) finish(false);
    });

    renderBody?.(bodyEl, { submit: () => confirmBtn.click(), cancel: () => finish(false) });

    overlayRoot.appendChild(backdropEl);

    const bodyFocusables = getFocusableElements(bodyEl);
    const focusables = getFocusableElements(panelEl);
    const initialInput = bodyEl.querySelector('input, textarea, select');
    if (initialInput) {
      initialInput.focus();
      if (typeof initialInput.select === 'function') initialInput.select();
    } else if (danger) {
      cancelBtn.focus();
    } else if (hideFooter && bodyFocusables.length > 0) {
      bodyFocusables[0].focus();
    } else if (!hideFooter) {
      confirmBtn.focus();
    } else if (focusables.length > 0) {
      focusables[0].focus();
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
        return;
      }
      if (e.key === 'Tab') {
        trapTabKey(panelEl, e);
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);

    const cleanup = (restoreFocus) => {
      document.removeEventListener('keydown', handleKeyDown, true);
      backdropEl.remove();
      if (!settled) {
        settled = true;
        resolve(false);
      }
      if (restoreFocus && previousFocus && typeof previousFocus.focus === 'function' && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
    activeDialogCleanup = cleanup;
  });
}

export async function promptDialog({
  title,
  label,
  initialValue = '',
  confirmLabel = 'Save',
  placeholder = ''
}) {
  let inputEl = null;
  let resultValue = null;

  const confirmed = await openDialog({
    title,
    confirmLabel,
    renderBody(body, { submit }) {
      const inputId = `prompt-${Math.random().toString(36).slice(2, 8)}`;
      inputEl = el('input', {
        id: inputId,
        type: 'text',
        className: 'field-input',
        value: initialValue,
        placeholder
      });
      inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submit();
        }
      });
      body.appendChild(el('label', { className: 'dialog-label', for: inputId }, label));
      body.appendChild(inputEl);
    },
    onConfirm() {
      const val = inputEl ? inputEl.value.trim() : '';
      if (!val) {
        inputEl?.focus();
        return false;
      }
      resultValue = val;
      return true;
    }
  });

  return confirmed ? resultValue : null;
}

export function confirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  danger = true
}) {
  return openDialog({
    title,
    confirmLabel,
    danger,
    renderBody(body) {
      body.appendChild(el('p', { style: { margin: '0', color: 'var(--ink-muted)' } }, message));
    }
  });
}

export function pickImageFile({ multiple = false } = {}) {
  const input = document.getElementById('global-image-input');
  if (!input) return Promise.resolve([]);
  return new Promise((resolve) => {
    input.accept = 'image/png,image/jpeg,image/webp,image/gif';
    input.multiple = Boolean(multiple);
    input.value = '';
    let finished = false;
    const done = (files) => {
      if (finished) return;
      finished = true;
      input.removeEventListener('change', onChange);
      window.removeEventListener('focus', onWindowFocus);
      resolve(files);
    };
    const onChange = () => {
      done(Array.from(input.files || []));
    };
    const onWindowFocus = () => {
      setTimeout(() => {
        if (!finished && (!input.files || input.files.length === 0)) {
          done([]);
        }
      }, 300);
    };
    input.addEventListener('change', onChange, { once: true });
    window.addEventListener('focus', onWindowFocus, { once: true });
    input.click();
  });
}

export function pickJsonFile() {
  let input = document.getElementById('global-json-input');
  if (!input) {
    input = el('input', {
      id: 'global-json-input',
      type: 'file',
      accept: '.json,.oratis.json,.trio.json,application/json',
      hidden: true
    });
    document.body.appendChild(input);
  }
  return new Promise((resolve) => {
    input.value = '';
    let finished = false;
    const done = (file) => {
      if (finished) return;
      finished = true;
      input.removeEventListener('change', onChange);
      window.removeEventListener('focus', onWindowFocus);
      resolve(file || null);
    };
    const onChange = () => {
      done(input.files?.[0] || null);
    };
    const onWindowFocus = () => {
      setTimeout(() => {
        if (!finished && (!input.files || input.files.length === 0)) {
          done(null);
        }
      }, 300);
    };
    input.addEventListener('change', onChange, { once: true });
    window.addEventListener('focus', onWindowFocus, { once: true });
    input.click();
  });
}
