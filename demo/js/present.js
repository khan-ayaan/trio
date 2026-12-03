import { el, icon } from './ui.js';
import { renderSlide } from './render.js';

export function mountPresent(rootEl, deck, { startIndex = 0, sessionId = '', onExit }) {
  const slides = deck?.slides || [];
  let currentIndex = Math.max(0, Math.min(slides.length - 1, startIndex));
  let isBlackout = false;
  let digitBuffer = '';
  let digitTimer = null;
  let hudTimer = null;
  let transitionTimer = null;
  let currentLayer = null;
  let exited = false;
  const enteredWithFullscreen = Boolean(document.fullscreenElement);

  const channelName = sessionId
    ? `trio-slides-present-${deck.id}-${sessionId}`
    : `trio-slides-present-${deck.id}`;
  const channel = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel(channelName)
    : null;

  document.title = `${deck.title} — Present`;

  const stageHost = el('div', { className: 'present-stage-host' });
  const blackoutEl = el('div', { className: 'present-blackout', hidden: true },
    el('span', {}, 'Black screen — press B or Esc to return')
  );
  const jumpBadge = el('div', { className: 'present-jump-badge', hidden: true });
  const counterEl = el('span', { className: 'present-counter' });

  const prevBtn = el('button', {
    type: 'button',
    className: 'btn',
    'aria-label': 'Previous slide',
    onClick: (e) => {
      e.stopPropagation();
      goTo(currentIndex - 1);
    }
  }, icon('chevron-left'));

  const nextBtn = el('button', {
    type: 'button',
    className: 'btn',
    'aria-label': 'Next slide',
    onClick: (e) => {
      e.stopPropagation();
      goTo(currentIndex + 1);
    }
  }, icon('chevron-right'));

  const exitBtn = el('button', {
    type: 'button',
    className: 'btn',
    'aria-label': 'Exit presentation',
    onClick: (e) => {
      e.stopPropagation();
      exit();
    }
  }, el('span', {}, 'Exit'));

  const hudEl = el('div', { className: 'present-hud', role: 'toolbar', 'aria-label': 'Presentation controls' },
    prevBtn,
    counterEl,
    nextBtn,
    exitBtn
  );

  const view = el('div', { className: 'present-view' },
    stageHost,
    blackoutEl,
    jumpBadge,
    hudEl
  );
  rootEl.replaceChildren(view);

  function broadcastState() {
    channel?.postMessage({
      type: 'state',
      index: currentIndex,
      blackout: isBlackout
    });
  }

  function updateStageSize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let w = vw;
    let h = (w * 9) / 16;
    if (h > vh) {
      h = vh;
      w = (h * 16) / 9;
    }
    stageHost.style.width = `${Math.floor(w)}px`;
    stageHost.style.height = `${Math.floor(h)}px`;
  }

  function renderSlideAt(index, direction = 1, animate = false) {
    const slide = slides[index];
    if (!slide) return;

    counterEl.textContent = `${index + 1} / ${slides.length}`;
    prevBtn.disabled = index <= 0;
    nextBtn.disabled = index >= slides.length - 1;

    clearTimeout(transitionTimer);
    transitionTimer = null;

    // Remove any stale outgoing layers before starting next transition
    stageHost.querySelectorAll('.present-layer').forEach((layer) => {
      if (layer !== currentLayer) layer.remove();
    });

    const nextLayer = el('div', { className: 'present-layer' },
      renderSlide(slide, deck, { mode: 'present' })
    );

    const reducedMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const trType = slide.transition?.type || 'none';
    const trDur = Math.min(1500, Math.max(300, Number(slide.transition?.duration) || 500));

    if (!animate || trType === 'none' || reducedMotion || !currentLayer) {
      stageHost.replaceChildren(nextLayer);
      currentLayer = nextLayer;
      return;
    }

    const oldLayer = currentLayer;
    stageHost.style.setProperty('--tr-dur', `${trDur}ms`);

    if (trType === 'fade') {
      nextLayer.classList.add('tr-fade-in');
      stageHost.appendChild(nextLayer);
    } else if (trType === 'push') {
      oldLayer.classList.add(direction >= 0 ? 'tr-push-out-fwd' : 'tr-push-out-back');
      nextLayer.classList.add(direction >= 0 ? 'tr-push-in-fwd' : 'tr-push-in-back');
      stageHost.appendChild(nextLayer);
    } else if (trType === 'zoom') {
      oldLayer.classList.add('tr-zoom-out');
      nextLayer.classList.add('tr-zoom-in');
      stageHost.appendChild(nextLayer);
    } else {
      stageHost.replaceChildren(nextLayer);
      currentLayer = nextLayer;
      return;
    }

    currentLayer = nextLayer;
    transitionTimer = setTimeout(() => {
      transitionTimer = null;
      if (oldLayer.isConnected) oldLayer.remove();
      nextLayer.classList.remove('tr-fade-in', 'tr-push-in-fwd', 'tr-push-in-back', 'tr-zoom-in');
    }, trDur + 20);
  }

  function goTo(index, { broadcast = true } = {}) {
    const next = Math.max(0, Math.min(slides.length - 1, index));
    if (next !== currentIndex) {
      const dir = next > currentIndex ? 1 : -1;
      currentIndex = next;
      renderSlideAt(currentIndex, dir, true);
      if (broadcast) broadcastState();
    }
  }

  function toggleBlackout(force = null, { broadcast = true } = {}) {
    isBlackout = force !== null ? Boolean(force) : !isBlackout;
    blackoutEl.hidden = !isBlackout;
    if (broadcast) broadcastState();
  }

  function wakeHud() {
    hudEl.classList.remove('is-idle');
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => {
      hudEl.classList.add('is-idle');
    }, 2000);
  }

  function clearDigits() {
    digitBuffer = '';
    clearTimeout(digitTimer);
    jumpBadge.hidden = true;
  }

  function exit({ broadcast = true } = {}) {
    if (exited) return;
    exited = true;
    if (broadcast) {
      channel?.postMessage({ type: 'exit' });
    }
    cleanup();
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      document.exitFullscreen().catch(() => {});
    }
    onExit?.(currentIndex);
  }

  if (channel) {
    channel.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'sync-request') {
        broadcastState();
      } else if (msg.type === 'goto' && Number.isFinite(msg.index)) {
        goTo(msg.index, { broadcast: false });
        broadcastState();
      } else if (msg.type === 'blackout') {
        toggleBlackout(Boolean(msg.active), { broadcast: false });
        broadcastState();
      } else if (msg.type === 'exit') {
        exit({ broadcast: false });
      }
    };
  }

  stageHost.addEventListener('click', (e) => {
    const safeLink = e.target.closest('a.el-text-link[href]');
    if (safeLink && !isBlackout) {
      e.stopPropagation();
      return;
    }
    const anchor = e.target.closest('a');
    if (anchor) e.preventDefault();
    if (isBlackout) {
      toggleBlackout(false);
      return;
    }
    if (currentIndex < slides.length - 1) {
      goTo(currentIndex + 1);
    }
  });

  blackoutEl.addEventListener('click', () => {
    toggleBlackout(false);
  });

  function handleKeyDown(e) {
    wakeHud();

    if (e.key === 'Escape') {
      e.preventDefault();
      if (isBlackout) {
        toggleBlackout(false);
      } else {
        exit();
      }
      return;
    }

    if (e.key === 'b' || e.key === 'B') {
      e.preventDefault();
      toggleBlackout();
      return;
    }

    if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (digitBuffer.length < 4) {
        digitBuffer += e.key;
      }
      jumpBadge.textContent = `Go to slide ${digitBuffer}…`;
      jumpBadge.hidden = false;
      clearTimeout(digitTimer);
      digitTimer = setTimeout(clearDigits, 2000);
      return;
    }

    if (e.key === 'Enter' && digitBuffer.length > 0) {
      e.preventDefault();
      const target = Math.max(1, Math.min(slides.length, Number(digitBuffer))) - 1;
      clearDigits();
      toggleBlackout(false);
      goTo(target);
      return;
    }

    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown'].includes(e.key)) {
      e.preventDefault();
      if (isBlackout) toggleBlackout(false);
      goTo(currentIndex + 1);
      return;
    }

    if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      if (isBlackout) toggleBlackout(false);
      goTo(currentIndex - 1);
      return;
    }

    if (e.key === 'Home') {
      e.preventDefault();
      if (isBlackout) toggleBlackout(false);
      goTo(0);
      return;
    }

    if (e.key === 'End') {
      e.preventDefault();
      if (isBlackout) toggleBlackout(false);
      goTo(slides.length - 1);
    }
  }

  function handleMouseMove() {
    wakeHud();
  }

  function handleFullscreenChange() {
    if (enteredWithFullscreen && !document.fullscreenElement && !exited) {
      exit();
    }
  }

  function cleanup() {
    clearTimeout(hudTimer);
    clearTimeout(digitTimer);
    clearTimeout(transitionTimer);
    channel?.close();
    document.removeEventListener('keydown', handleKeyDown);
    document.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('resize', updateStageSize);
    document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }

  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('mousemove', handleMouseMove);
  window.addEventListener('resize', updateStageSize);
  document.addEventListener('fullscreenchange', handleFullscreenChange);

  updateStageSize();
  renderSlideAt(currentIndex, 1, false);
  wakeHud();
  broadcastState();

  return {
    getDeckId: () => deck.id,
    isUntouchedEphemeral: () => Boolean(deck.ephemeral),
    destroy() {
      exited = true;
      cleanup();
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        document.exitFullscreen().catch(() => {});
      }
    }
  };
}
