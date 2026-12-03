import { el, icon } from './ui.js';
import { renderSlide } from './render.js';

function formatElapsed(sec) {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatClock(date) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function mountPresenterView(rootEl, deck, { startIndex = 0, sessionId = '', isPopup = false, onExit }) {
  const slides = deck?.slides || [];
  let currentIndex = Math.max(0, Math.min(slides.length - 1, startIndex));
  let isBlackout = false;
  let elapsedSec = 0;
  let closed = false;

  const channelName = sessionId
    ? `trio-slides-present-${deck.id}-${sessionId}`
    : `trio-slides-present-${deck.id}`;
  const channel = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel(channelName)
    : null;

  document.title = `${deck.title} — Presenter view`;

  const timerText = el('span', {}, '00:00');
  const clockText = el('span', {}, formatClock(new Date()));
  const counterEl = el('span', { className: 'pv-counter' });
  const currentStage = el('div', { className: 'pv-slide-host' });
  const nextStage = el('div', { className: 'pv-slide-host is-next' });
  const notesCard = el('div', { className: 'pv-notes-card' });

  const resetTimerBtn = el('button', {
    type: 'button',
    className: 'btn pv-btn',
    'aria-label': 'Reset elapsed timer',
    title: 'Reset timer (R)',
    onClick: () => {
      elapsedSec = 0;
      timerText.textContent = '00:00';
    }
  }, icon('reset', 'icon-sm'), el('span', {}, 'Reset'));

  const prevBtn = el('button', {
    type: 'button',
    className: 'btn pv-btn',
    'aria-label': 'Previous slide',
    onClick: () => goTo(currentIndex - 1)
  }, icon('chevron-left'), el('span', { className: 'pv-nav-label' }, 'Previous'));

  const nextBtn = el('button', {
    type: 'button',
    className: 'btn pv-btn',
    'aria-label': 'Next slide',
    onClick: () => goTo(currentIndex + 1)
  }, el('span', { className: 'pv-nav-label' }, 'Next'), icon('chevron-right'));

  const blackBtn = el('button', {
    type: 'button',
    className: 'btn pv-btn',
    'aria-pressed': 'false',
    onClick: () => toggleBlackout()
  }, el('span', {}, 'Black (B)'));

  const endBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary',
    'aria-label': 'End presentation',
    onClick: () => closePresenter()
  }, el('span', {}, 'End'));

  const topbar = el('header', { className: 'pv-topbar' },
    el('div', { className: 'pv-group' },
      el('span', { className: 'pv-title', style: { fontWeight: '700', fontSize: '17px' } }, 'Presenter view'),
      el('div', { className: 'pv-pill', 'aria-label': 'Elapsed time' },
        icon('timer', 'icon-sm'),
        timerText
      ),
      resetTimerBtn,
      el('div', { className: 'pv-pill', 'aria-label': 'Current clock' }, clockText)
    ),
    el('div', { className: 'pv-group' }, prevBtn, counterEl, nextBtn),
    el('div', { className: 'pv-group' }, blackBtn, endBtn)
  );

  const main = el('div', { className: 'pv-main' },
    el('div', { className: 'pv-col' },
      el('div', { className: 'pv-label' }, 'Current slide'),
      currentStage
    ),
    el('div', { className: 'pv-col' },
      el('div', { className: 'pv-label' }, 'Next slide'),
      nextStage,
      el('div', { className: 'pv-label', style: { marginTop: '6px' } }, 'Notes for you (only you see these)'),
      notesCard
    )
  );

  const view = el('div', { className: 'presenter-view' }, topbar, main);
  rootEl.replaceChildren(view);

  function render() {
    const cur = slides[currentIndex];
    if (cur) {
      currentStage.replaceChildren(renderSlide(cur, deck, { mode: 'present' }));
      if (isBlackout) {
        currentStage.appendChild(el('div', { className: 'pv-blackout-overlay' }, 'Audience screen blacked out (press B)'));
      }
    }

    const nxt = slides[currentIndex + 1];
    if (nxt) {
      nextStage.replaceChildren(renderSlide(nxt, deck, { mode: 'present' }));
    } else {
      nextStage.replaceChildren(el('div', { className: 'pv-end-card' }, 'End of slide show'));
    }

    counterEl.textContent = `${currentIndex + 1} / ${slides.length}`;
    notesCard.textContent = (cur?.notes && cur.notes.trim()) ? cur.notes : 'No speaker notes for this slide.';
    prevBtn.disabled = currentIndex <= 0;
    nextBtn.disabled = currentIndex >= slides.length - 1;
    blackBtn.setAttribute('aria-pressed', String(isBlackout));
    blackBtn.classList.toggle('is-active', isBlackout);
  }

  function goTo(index, { notifyChannel = true } = {}) {
    const next = Math.max(0, Math.min(slides.length - 1, index));
    if (next !== currentIndex) {
      currentIndex = next;
      render();
      if (notifyChannel) {
        channel?.postMessage({ type: 'goto', index: currentIndex });
      }
    }
  }

  function toggleBlackout(force = null, { notifyChannel = true } = {}) {
    isBlackout = force !== null ? Boolean(force) : !isBlackout;
    render();
    if (notifyChannel) {
      channel?.postMessage({ type: 'blackout', active: isBlackout });
    }
  }

  function closePresenter({ notifyChannel = true } = {}) {
    if (closed) return;
    closed = true;
    if (notifyChannel) {
      channel?.postMessage({ type: 'exit' });
    }
    cleanup();
    if (isPopup) {
      window.close();
      // Fallback if browser disallows window.close()
      setTimeout(() => {
        if (!window.closed) {
          onExit?.(currentIndex);
        }
      }, 150);
    } else {
      onExit?.(currentIndex);
    }
  }

  if (channel) {
    channel.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'state') {
        const nextIdx = Number.isFinite(msg.index)
          ? Math.max(0, Math.min(slides.length - 1, msg.index))
          : currentIndex;
        const nextBlackout = Boolean(msg.blackout);
        if (nextIdx === currentIndex && nextBlackout === isBlackout) {
          return;
        }
        currentIndex = nextIdx;
        isBlackout = nextBlackout;
        render();
      } else if (msg.type === 'exit') {
        closePresenter({ notifyChannel: false });
      }
    };
    channel.postMessage({ type: 'sync-request' });
  }

  const intervalId = setInterval(() => {
    elapsedSec += 1;
    timerText.textContent = formatElapsed(elapsedSec);
    clockText.textContent = formatClock(new Date());
  }, 1000);

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closePresenter();
      return;
    }
    if (e.key === 'b' || e.key === 'B') {
      e.preventDefault();
      toggleBlackout();
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      elapsedSec = 0;
      timerText.textContent = '00:00';
      return;
    }
    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown'].includes(e.key)) {
      e.preventDefault();
      goTo(currentIndex + 1);
      return;
    }
    if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      goTo(currentIndex - 1);
      return;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      goTo(0);
      return;
    }
    if (e.key === 'End') {
      e.preventDefault();
      goTo(slides.length - 1);
    }
  }

  document.addEventListener('keydown', handleKeyDown);

  function cleanup() {
    clearInterval(intervalId);
    channel?.close();
    document.removeEventListener('keydown', handleKeyDown);
  }

  render();

  return {
    getDeckId: () => deck.id,
    isUntouchedEphemeral: () => Boolean(deck.ephemeral),
    destroy() {
      closed = true;
      cleanup();
    }
  };
}
