import { initStore, initColorMode, getDeck, deleteDeck } from './store.js';
import { closeAllOverlays, showToast, confirmDialog } from './ui.js';
import './table.js';
import './chart.js';
import { mountHome } from './home.js';
import { mountEditor } from './editor/panels.js';
import { mountPresent } from './present.js';
import { mountPresenterView } from './presenter.js';

const appRoot = document.getElementById('app-root');
let activeView = null;
let routeSequence = 0;
let currentHash = '#/home';

function parseHash() {
  const raw = (location.hash || '#/home').replace(/^#/, '');
  const [pathPart, queryPart] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const params = new URLSearchParams(queryPart || '');
  const slideNum = Number(params.get('slide') || 1);
  const slideIndex = Number.isFinite(slideNum) && slideNum >= 1 ? Math.floor(slideNum) - 1 : 0;
  const inline = params.get('inline') === '1';
  const sessionId = params.get('session') || '';

  if (parts[0] === 'edit' && parts[1]) {
    return { view: 'edit', deckId: decodeURIComponent(parts[1]), slideIndex };
  }
  if (parts[0] === 'present' && parts[1]) {
    return { view: 'present', deckId: decodeURIComponent(parts[1]), slideIndex, sessionId };
  }
  if (parts[0] === 'presenter' && parts[1]) {
    return { view: 'presenter', deckId: decodeURIComponent(parts[1]), slideIndex, inline, sessionId };
  }
  return { view: 'home', deckId: null, slideIndex: 0 };
}

function navigate(hash) {
  if (location.hash === hash) {
    renderRoute();
  } else {
    location.hash = hash;
  }
}

async function renderRoute() {
  const seq = ++routeSequence;
  closeAllOverlays(false);

  const route = parseHash();
  const targetHash = location.hash || '#/home';
  const prevId = activeView?.getDeckId?.();
  const dropUntouched = Boolean(
    activeView?.isUntouchedEphemeral?.() &&
    prevId &&
    (route.view === 'home' || route.deckId !== prevId)
  );

  if (!dropUntouched && activeView?.flushSave) {
    const saved = await activeView.flushSave();
    if (saved === false) {
      const leave = await confirmDialog({
        title: 'Changes not saved',
        message: "Your latest changes couldn't be saved in this browser. If you leave now, they are lost.",
        confirmLabel: 'Leave anyway'
      });
      if (seq !== routeSequence) return;
      if (!leave) {
        // Stay in the editor: put the old address back without triggering another route change.
        history.replaceState(null, '', currentHash);
        return;
      }
    }
  }
  activeView?.destroy?.();
  activeView = null;

  if (dropUntouched) {
    await deleteDeck(prevId).catch(() => {});
  }

  if (seq !== routeSequence) return;
  currentHash = targetHash;

  if (route.view === 'edit' || route.view === 'present' || route.view === 'presenter') {
    const deck = await getDeck(route.deckId);
    if (seq !== routeSequence) return;

    if (!deck) {
      showToast('Presentation not found');
      navigate('#/home');
      return;
    }

    if (route.view === 'present') {
      activeView = mountPresent(appRoot, deck, {
        startIndex: route.slideIndex,
        sessionId: route.sessionId,
        onExit: (idx) => navigate(`#/edit/${encodeURIComponent(deck.id)}?slide=${idx + 1}`)
      });
      return;
    }

    if (route.view === 'presenter') {
      activeView = mountPresenterView(appRoot, deck, {
        startIndex: route.slideIndex,
        sessionId: route.sessionId,
        isPopup: !route.inline,
        onExit: (idx) => navigate(`#/edit/${encodeURIComponent(deck.id)}?slide=${idx + 1}`)
      });
      return;
    }

    activeView = mountEditor(appRoot, deck, {
      navigate,
      initialSlideIndex: route.slideIndex
    });
    return;
  }

  activeView = mountHome(appRoot, { navigate });
}

async function boot() {
  initColorMode();
  await initStore();
  window.addEventListener('hashchange', renderRoute);
  if (!location.hash) {
    location.replace('#/home');
  }
  await renderRoute();
}

boot();
