import { el, icon, openMenu, promptDialog, confirmDialog, showToast, pickJsonFile } from './ui.js';
import { createBlankDeck, duplicateDeckModel } from './model.js';
import { listDecks, saveDeck, deleteDeck, getColorMode, setColorMode } from './store.js';
import { renderSlide } from './render.js';
import { SHOWCASE_META, AVTORIS_SHOWCASE_META, TEMPLATE_LIST, loadBuiltInDeckCopy } from './library.js';
import { exportDeckJson, importDeckJsonFile } from './export.js';

function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function mountHome(rootEl, { navigate }) {
  let destroyed = false;
  document.title = 'Oratis';

  const currentMode = getColorMode();
  const modeButtons = ['light', 'dark', 'system'].map((mode) => {
    const label = mode.charAt(0).toUpperCase() + mode.slice(1);
    return el('button', {
      type: 'button',
      className: 'segmented-btn',
      dataset: { mode },
      'aria-pressed': String(currentMode === mode),
      onClick: () => applyAppearanceMode(mode)
    }, label);
  });

  function applyAppearanceMode(mode) {
    const applied = setColorMode(mode);
    for (const btn of modeButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === applied));
    }
  }

  let openingBuiltIn = false;

  async function handleImportDeck() {
    const file = await pickJsonFile();
    if (!file || destroyed) return;
    try {
      const imported = await importDeckJsonFile(file);
      if (destroyed) return;
      showToast(`Imported "${imported.title}"`);
      await refreshDecks();
    } catch (err) {
      showToast(err?.message || 'Could not import presentation', 4500);
    }
  }

  async function handleOpenBuiltIn(deckPath) {
    if (openingBuiltIn || destroyed) return;
    openingBuiltIn = true;
    try {
      const copy = await loadBuiltInDeckCopy(deckPath);
      if (!destroyed) {
        navigate(`#/edit/${encodeURIComponent(copy.id)}`);
      }
    } catch (err) {
      showToast(err?.message || 'Could not open presentation');
    } finally {
      openingBuiltIn = false;
    }
  }

  const importBtn = el('button', {
    type: 'button',
    className: 'btn home-import-btn',
    'aria-label': 'Import .oratis.json presentation',
    title: 'Import .oratis.json',
    onClick: handleImportDeck
  }, icon('import', 'icon-sm'), el('span', {}, 'Import'));

  const homeAppearanceBtn = el('button', {
    type: 'button',
    className: 'btn home-appearance-btn',
    'aria-label': 'Appearance',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false',
    title: 'Appearance'
  }, icon('sun-moon', 'icon-sm'));

  homeAppearanceBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const cur = getColorMode();
    openMenu(homeAppearanceBtn, [
      { label: 'Light', checked: cur === 'light', onSelect: () => applyAppearanceMode('light') },
      { label: 'Dark', checked: cur === 'dark', onSelect: () => applyAppearanceMode('dark') },
      { label: 'System', checked: cur === 'system', onSelect: () => applyAppearanceMode('system') }
    ], { label: 'Appearance' });
  });

  const topbar = el('header', { className: 'topbar' },
    el('div', { className: 'topbar-left' },
      el('div', { className: 'brand' },
        el('img', { className: 'brand-mark', src: './assets/brand/oratis-mark.svg', alt: '', width: '22', height: '22' }),
        el('span', {}, 'Oratis')
      )
    ),
    el('div', { className: 'topbar-right' },
      importBtn,
      homeAppearanceBtn,
      el('div', { className: 'segmented-group', role: 'group', 'aria-label': 'Appearance' },
        ...modeButtons
      )
    )
  );

  async function handleCreateBlank() {
    const deck = createBlankDeck('Untitled presentation');
    try {
      await saveDeck(deck);
    } catch {
      showToast('Could not save presentation in this browser');
      return;
    }
    if (!destroyed) {
      navigate(`#/edit/${encodeURIComponent(deck.id)}`);
    }
  }

  const decksHost = el('div');

  const blankStartBtn = el('button', {
    type: 'button',
    className: 'start-card',
    onClick: handleCreateBlank
  },
    el('div', { className: 'start-card-preview' }, icon('plus')),
    el('div', {},
      el('div', { className: 'start-card-title' }, 'Blank presentation'),
      el('div', { className: 'start-card-sub' }, 'Start with a clean title slide')
    )
  );

  const templateCards = TEMPLATE_LIST.map((tpl) =>
    el('button', {
      type: 'button',
      className: 'start-card',
      onClick: () => handleOpenBuiltIn(tpl.path)
    },
      el('div', { className: 'template-thumb' },
        el('img', { src: tpl.hero, alt: `${tpl.title} template preview`, loading: 'lazy' })
      ),
      el('div', {},
        el('div', { className: 'start-card-title' }, tpl.title),
        el('div', { className: 'start-card-sub' }, tpl.subtitle)
      )
    )
  );

  const startSection = el('section', { 'aria-labelledby': 'home-start-heading' },
    el('h2', { id: 'home-start-heading', className: 'home-section-title' }, 'Start'),
    el('div', { className: 'start-templates-grid' }, blankStartBtn, ...templateCards)
  );

  const showcaseCard = el('div', {
    className: 'showcase-card is-primary',
    onClick: () => handleOpenBuiltIn(SHOWCASE_META.path)
  },
    el('div', { className: 'showcase-media' },
      el('img', { src: SHOWCASE_META.hero, alt: 'Cover illustration for How Trio was built' })
    ),
    el('div', { className: 'showcase-body' },
      el('span', { className: 'showcase-badge' }, 'Featured showcase'),
      el('div', { className: 'showcase-title' }, SHOWCASE_META.title),
      el('p', { className: 'showcase-sub' }, SHOWCASE_META.subtitle),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        onClick: (e) => {
          e.stopPropagation();
          handleOpenBuiltIn(SHOWCASE_META.path);
        }
      }, icon('play', 'icon-sm'), el('span', {}, 'Open showcase'))
    )
  );

  const avtorisCard = el('div', {
    className: 'showcase-card is-secondary',
    onClick: () => handleOpenBuiltIn(AVTORIS_SHOWCASE_META.path)
  },
    el('div', { className: 'showcase-media' },
      el('img', { src: AVTORIS_SHOWCASE_META.hero, alt: 'Cover illustration for Avtoris: studio intro' })
    ),
    el('div', { className: 'showcase-body' },
      el('span', { className: 'showcase-badge' }, 'Studio showcase'),
      el('div', { className: 'showcase-title' }, AVTORIS_SHOWCASE_META.title),
      el('p', { className: 'showcase-sub' }, AVTORIS_SHOWCASE_META.subtitle),
      el('button', {
        type: 'button',
        className: 'btn',
        onClick: (e) => {
          e.stopPropagation();
          handleOpenBuiltIn(AVTORIS_SHOWCASE_META.path);
        }
      }, icon('play', 'icon-sm'), el('span', {}, 'Open showcase'))
    )
  );

  const showcaseSection = el('section', { 'aria-labelledby': 'home-showcase-heading' },
    el('h1', { id: 'home-showcase-heading', className: 'home-section-title' }, 'Showcase'),
    el('div', { className: 'showcase-grid' }, showcaseCard, avtorisCard)
  );

  const decksSection = el('section', { 'aria-labelledby': 'home-decks-heading' },
    el('h2', { id: 'home-decks-heading', className: 'home-section-title' }, 'Your presentations'),
    decksHost
  );

  const footer = el('footer', { className: 'home-footer' },
    el('p', { className: 'home-footer-text' },
      'Oratis is open source. Built with Trio by Ayaan Khan (',
      el('a', {
        href: 'https://github.com/khan-ayaan',
        target: '_blank',
        rel: 'noopener'
      }, '@khan-ayaan'),
      ')'
    )
  );

  const homeContainer = el('div', { className: 'home-container' },
    showcaseSection,
    startSection,
    decksSection,
    footer
  );

  function setHeadingTag(sectionEl, headingId, text, tagName) {
    const existing = sectionEl.querySelector(`#${headingId}`);
    if (existing && existing.tagName.toLowerCase() === tagName) return;
    const next = el(tagName, { id: headingId, className: 'home-section-title' }, text);
    if (existing) {
      existing.replaceWith(next);
    } else {
      sectionEl.prepend(next);
    }
  }

  function syncSectionOrder(hasDecks) {
    if (hasDecks) {
      setHeadingTag(decksSection, 'home-decks-heading', 'Your presentations', 'h1');
      setHeadingTag(showcaseSection, 'home-showcase-heading', 'Showcase', 'h2');
      homeContainer.replaceChildren(decksSection, startSection, showcaseSection, footer);
    } else {
      setHeadingTag(showcaseSection, 'home-showcase-heading', 'Showcase', 'h1');
      setHeadingTag(decksSection, 'home-decks-heading', 'Your presentations', 'h2');
      homeContainer.replaceChildren(showcaseSection, startSection, decksSection, footer);
    }
  }

  const main = el('main', { className: 'home-main' }, homeContainer);

  const shell = el('div', { className: 'home-shell' }, topbar, main);
  rootEl.replaceChildren(shell);

  async function refreshDecks() {
    const decks = await listDecks();
    if (destroyed) return;

    syncSectionOrder(decks.length > 0);

    if (decks.length === 0) {
      decksHost.replaceChildren(
        el('div', { className: 'empty-state' },
          el('p', {}, 'Nothing here yet. Start a blank presentation or open the showcase.'),
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            onClick: handleCreateBlank
          }, icon('plus'), el('span', {}, 'Blank presentation'))
        )
      );
      return;
    }

    const grid = el('div', { className: 'decks-grid' });
    for (const deck of decks) {
      const slide1 = deck.slides[0];
      const slideCountText = `${deck.slides.length} ${deck.slides.length === 1 ? 'slide' : 'slides'}`;

      const openBtn = el('button', {
        type: 'button',
        className: 'deck-card-open',
        'aria-label': `Open ${deck.title}`,
        onClick: () => navigate(`#/edit/${encodeURIComponent(deck.id)}`)
      }, slide1 ? renderSlide(slide1, deck, { mode: 'thumbnail' }) : null);

      const menuBtn = el('button', {
        type: 'button',
        className: 'btn btn-ghost btn-sm',
        'aria-label': `Options for ${deck.title}`,
        'aria-haspopup': 'menu',
        'aria-expanded': 'false'
      }, icon('dots', 'icon-sm'));

      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openMenu(menuBtn, [
          {
            label: 'Open',
            onSelect: () => navigate(`#/edit/${encodeURIComponent(deck.id)}`)
          },
          {
            label: 'Rename',
            onSelect: async () => {
              const nextTitle = await promptDialog({
                title: 'Rename presentation',
                label: 'Presentation name',
                initialValue: deck.title,
                confirmLabel: 'Rename'
              });
              if (nextTitle && nextTitle !== deck.title) {
                deck.title = nextTitle;
                try {
                  await saveDeck(deck);
                  showToast('Presentation renamed');
                  await refreshDecks();
                } catch {
                  showToast('Could not save rename');
                }
              }
            }
          },
          {
            label: 'Duplicate',
            icon: 'duplicate',
            onSelect: async () => {
              const copy = duplicateDeckModel(deck);
              try {
                await saveDeck(copy);
                showToast('Presentation duplicated');
                await refreshDecks();
              } catch {
                showToast('Could not duplicate presentation');
              }
            }
          },
          {
            label: 'Export (.oratis.json)',
            icon: 'export',
            onSelect: async () => {
              try {
                const info = await exportDeckJson(deck);
                if (info?.exceedsImportLimit) {
                  const mb = (info.sizeBytes / (1024 * 1024)).toFixed(1);
                  showToast(`Exported (${mb} MB) — exceeds the 50 MB import limit and cannot be re-imported`, 5000);
                } else {
                  showToast('Presentation exported');
                }
              } catch (err) {
                showToast(err?.message || 'Could not export presentation');
              }
            }
          },
          { separator: true },
          {
            label: 'Delete',
            icon: 'trash',
            danger: true,
            onSelect: async () => {
              const ok = await confirmDialog({
                title: 'Delete presentation?',
                message: `Delete "${deck.title}"? This cannot be undone.`,
                confirmLabel: 'Delete',
                danger: true
              });
              if (ok) {
                try {
                  await deleteDeck(deck.id);
                  showToast('Presentation deleted');
                  await refreshDecks();
                } catch {
                  showToast('Could not delete presentation');
                }
              }
            }
          }
        ], { label: `Actions for ${deck.title}` });
      });

      const card = el('article', { className: 'deck-card' },
        openBtn,
        el('div', { className: 'deck-card-footer' },
          el('div', { className: 'deck-card-meta' },
            el('div', { className: 'deck-card-title', title: deck.title }, deck.title),
            el('div', { className: 'deck-card-sub' }, `${slideCountText} · Edited ${formatRelativeTime(deck.updatedAt)}`)
          ),
          menuBtn
        )
      );
      grid.appendChild(card);
    }

    decksHost.replaceChildren(grid);
  }

  refreshDecks();

  return {
    destroy() {
      destroyed = true;
    }
  };
}
