import { el, openDialog, showToast } from './ui.js';
import { migrateDeck, cloneSlide, uid } from './model.js';
import { saveDeck, saveAsset, normalizeImageMimeType } from './store.js';

export const LIBRARY_IMAGES = [
  {
    id: 'lib-desk',
    title: 'Wooden desk & notebook',
    src: './assets/images/lib-desk.jpg',
    alt: 'Overhead photo of a laptop, notebook, pen, coffee cup, and potted plant on a wooden desk'
  },
  {
    id: 'lib-workspace',
    title: 'Warm evening workspace',
    src: './assets/images/lib-workspace.jpg',
    alt: 'Warmly lit desk workspace with a monitor, lamp, stacked books, coffee mug, and window at sunset'
  },
  {
    id: 'lib-team',
    title: 'Team workshop',
    src: './assets/images/lib-team.jpg',
    alt: 'Four collaborators gathered around a table with a laptop and sticky notes'
  },
  {
    id: 'lib-mountains',
    title: 'Sunrise mountain valley',
    src: './assets/images/lib-mountains.jpg',
    alt: 'Flat illustration of layered blue mountain ridges with a winding river at sunrise'
  },
  {
    id: 'lib-city',
    title: 'City skyline at dusk',
    src: './assets/images/lib-city.jpg',
    alt: 'City skyline with lit windows reflected across calm water against an orange sunset sky'
  },
  {
    id: 'lib-forest',
    title: 'Sunlit forest trail',
    src: './assets/images/lib-forest.jpg',
    alt: 'Sunbeams filtering through tall pine trees onto a mossy woodland path'
  },
  {
    id: 'lib-ocean',
    title: 'Turquoise ocean surf',
    src: './assets/images/lib-ocean.jpg',
    alt: 'Aerial view of turquoise ocean waves breaking onto a sandy shoreline'
  },
  {
    id: 'lib-abstract',
    title: 'Geometric shapes',
    src: './assets/images/lib-abstract.jpg',
    alt: 'Mid-century geometric artwork of overlapping terracotta, teal, navy, and sand circles and arcs'
  },
  {
    id: 'lib-rocket',
    title: 'Rocket launch',
    src: './assets/images/lib-rocket.jpg',
    alt: 'Flat illustration of a retro rocket lifting off from a launchpad toward a starry night sky and moon'
  },
  {
    id: 'lib-data',
    title: 'Glowing data waves',
    src: './assets/images/lib-data.jpg',
    alt: 'Abstract glowing cyan and amber dotted mesh waves across a dark background'
  }
];

export const SHOWCASE_META = {
  id: 'showcase',
  title: 'How Trio was built',
  subtitle: '8 slides · Claude Code, Antigravity, and Codex — real timings, bug table, chart, and speaker notes from build-log.md.',
  hero: './assets/images/demo-cover.jpg',
  path: './assets/decks/showcase.json'
};

export const AVTORIS_SHOWCASE_META = {
  id: 'avtoris',
  title: 'Avtoris: studio intro',
  subtitle: '10 slides · Who we are, what we build, how we work.',
  hero: './assets/images/av-cover.jpg',
  path: './assets/decks/avtoris.json'
};

export const TEMPLATE_LIST = [
  {
    id: 'tpl-pitch',
    title: 'Startup pitch',
    subtitle: '5 slides · Problem, traction chart, pricing',
    hero: './assets/images/tpl-pitch.jpg',
    path: './assets/decks/tpl-pitch.json'
  },
  {
    id: 'tpl-school',
    title: 'School project',
    subtitle: '5 slides · Lab hypothesis, table, line chart',
    hero: './assets/images/tpl-school.jpg',
    path: './assets/decks/tpl-school.json'
  },
  {
    id: 'tpl-travel',
    title: 'Travel story',
    subtitle: '4 slides · Photo spread, route log, tips',
    hero: './assets/images/tpl-travel.jpg',
    path: './assets/decks/tpl-travel.json'
  },
  {
    id: 'tpl-launch',
    title: 'Product launch',
    subtitle: '5 slides · Specs table, pie chart, timeline',
    hero: './assets/images/tpl-launch.jpg',
    path: './assets/decks/tpl-launch.json'
  }
];

export async function loadBuiltInDeckCopy(deckPath) {
  const res = await fetch(deckPath);
  if (!res.ok) {
    throw new Error('Could not load built-in deck');
  }
  const raw = await res.json();
  const base = migrateDeck(raw);
  const now = Date.now();
  const copy = {
    ...base,
    id: uid('deck'),
    createdAt: now,
    updatedAt: now,
    ephemeral: true,
    slides: base.slides.map((s) => cloneSlide(s))
  };
  await saveDeck(copy, { touch: false });
  return copy;
}

export async function importLibraryImageToStore(item) {
  const res = await fetch(item.src);
  if (!res.ok) {
    throw new Error('Could not load library image');
  }
  const blob = await res.blob();
  const mimeType = normalizeImageMimeType(blob.type) || 'image/jpeg';
  const file = new File([blob], `${item.id}.jpg`, { type: mimeType });
  const saved = await saveAsset(file);
  return {
    ...saved,
    alt: item.alt || item.title
  };
}

export async function openImageLibraryDialog({ onPick, returnFocusTo = null }) {
  let pickedItem = null;
  let busy = false;

  await openDialog({
    title: 'Image library',
    wide: true,
    hideFooter: true,
    returnFocusTo,
    renderBody(body, { cancel }) {
      const grid = el('div', { className: 'library-grid' });
      for (const item of LIBRARY_IMAGES) {
        const card = el('button', {
          type: 'button',
          className: 'library-card',
          'aria-label': `Insert ${item.title}: ${item.alt}`,
          onClick: async () => {
            if (busy) return;
            busy = true;
            pickedItem = item;
            cancel();
          }
        },
          el('img', { className: 'library-thumb', src: item.src, alt: item.alt, loading: 'lazy' }),
          el('span', { className: 'library-caption' }, item.title)
        );
        grid.appendChild(card);
      }
      body.appendChild(grid);
    }
  });

  if (pickedItem) {
    try {
      const saved = await importLibraryImageToStore(pickedItem);
      onPick?.(saved);
    } catch (err) {
      showToast(err?.message || 'Could not insert library image');
    }
  }
}
