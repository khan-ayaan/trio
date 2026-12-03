// Slide themes (separate from light/dark app chrome)

export const DEFAULT_THEME_ID = 'warm';

export const THEMES = {
  warm: {
    id: 'warm',
    name: 'Warm Light',
    background: '#FAF8F4',
    text: '#1F1F24',
    muted: '#57565E',
    accent: '#0F766E',
    shapeFill: 'rgba(15, 118, 110, 0.18)',
    surface: '#FFFFFF',
    border: '#D9D5CB',
    headingFont: 'system-ui, "Segoe UI", Roboto, sans-serif',
    bodyFont: 'system-ui, "Segoe UI", Roboto, sans-serif',
    backgroundImage: './assets/images/bg-warm-light.jpg',
    chartPalette: ['#0F766E', '#B4532A', '#D97706', '#1E3A5F', '#DB2777', '#64748B']
  },
  sand: {
    id: 'sand',
    name: 'Soft Sand',
    background: '#F3EBDD',
    text: '#2B2620',
    muted: '#655B4E',
    accent: '#B4532A',
    shapeFill: 'rgba(180, 83, 42, 0.20)',
    surface: '#FAF5EC',
    border: '#D8CCBA',
    headingFont: 'Georgia, Cambria, "Times New Roman", serif',
    bodyFont: 'system-ui, "Segoe UI", Roboto, sans-serif',
    backgroundImage: './assets/images/bg-soft-sand.jpg',
    chartPalette: ['#B4532A', '#3B6E5C', '#4A6FA5', '#C88A2B', '#7A5448', '#8C8275']
  },
  slate: {
    id: 'slate',
    name: 'Slate Night',
    background: '#151821',
    text: '#E8EAF0',
    muted: '#9CA3B8',
    accent: '#7AA2FF',
    shapeFill: 'rgba(122, 162, 255, 0.22)',
    surface: '#1F2432',
    border: '#31384D',
    headingFont: 'system-ui, "Segoe UI", Roboto, sans-serif',
    bodyFont: 'system-ui, "Segoe UI", Roboto, sans-serif',
    backgroundImage: './assets/images/bg-slate-night.jpg',
    chartPalette: ['#7AA2FF', '#34D399', '#FBBF24', '#F472B6', '#A78BFA', '#38BDF8']
  },
  harbor: {
    id: 'harbor',
    name: 'Harbor Tint',
    background: '#E8F1F2',
    text: '#12303A',
    muted: '#48656F',
    accent: '#1E3A5F',
    shapeFill: 'rgba(30, 58, 95, 0.18)',
    surface: '#F5FAFA',
    border: '#B9D3D6',
    headingFont: 'system-ui, "Segoe UI", Roboto, sans-serif',
    bodyFont: 'system-ui, "Segoe UI", Roboto, sans-serif',
    backgroundImage: './assets/images/bg-harbor-tint.jpg',
    chartPalette: ['#1E3A5F', '#0F766E', '#D97706', '#0284C7', '#BE123C', '#475569']
  },
  alpine: {
    id: 'alpine',
    name: 'Alpine Sand',
    background: '#FBFAFA',
    text: '#141110',
    muted: '#5A5550',
    accent: '#3F4724',
    shapeFill: 'rgba(63, 71, 36, 0.14)',
    surface: '#F1EEE9',
    border: '#E4E0DB',
    headingFont: '"Inter Tight", "Helvetica Neue", Arial, sans-serif',
    bodyFont: '"Inter Tight", "Helvetica Neue", Arial, sans-serif',
    headingTracking: '-0.02em',
    backgroundImage: '',
    chartPalette: ['#3F4724', '#0F766E', '#8A6B4A', '#5A5550', '#141110', '#B4532A']
  }
};

export const THEME_LIST = Object.values(THEMES);

export const FONT_STACKS = [
  { id: 'system', label: 'System Sans', value: 'system-ui, "Segoe UI", Roboto, sans-serif' },
  { id: 'serif', label: 'Classic Serif', value: 'Georgia, Cambria, "Times New Roman", serif' },
  { id: 'mono', label: 'Clean Mono', value: 'ui-monospace, Consolas, monospace' }
];

export const PALETTE_SWATCHES = [
  { label: 'Ink dark', value: '#1F1F24' },
  { label: 'Snow white', value: '#FFFFFF' },
  { label: 'Deep teal', value: '#0F766E' },
  { label: 'Harbor navy', value: '#1E3A5F' },
  { label: 'Alpine olive', value: '#3F4724' },
  { label: 'Terracotta', value: '#B4532A' },
  { label: 'Warm slate', value: '#57565E' },
  { label: 'Amber gold', value: '#D97706' }
];

export const BG_SWATCHES = [
  { label: 'Warm paper', value: '#FAF8F4' },
  { label: 'Pure white', value: '#FFFFFF' },
  { label: 'Soft sand', value: '#F3EBDD' },
  { label: 'Harbor mist', value: '#E8F1F2' },
  { label: 'Soft sky', value: '#EFF6FF' },
  { label: 'Slate night', value: '#151821' },
  { label: 'Deep navy', value: '#1E293B' },
  { label: 'Charcoal', value: '#1F1F24' }
];

export function getTheme(themeId) {
  return THEMES[themeId] || THEMES[DEFAULT_THEME_ID];
}

export function resolveColorToken(value, theme, fallbackToken = 'text') {
  const t = theme || THEMES[DEFAULT_THEME_ID];
  if (value === 'transparent') return 'transparent';
  if (!value) {
    if (fallbackToken === 'transparent') return 'transparent';
    return t[fallbackToken] || t.text;
  }
  switch (value) {
    case 'theme-ink': return t.text;
    case 'theme-muted': return t.muted;
    case 'theme-accent': return t.accent;
    case 'theme-shape-fill':
    case 'theme-accent-soft': return t.shapeFill;
    case 'theme-surface': return t.surface;
    case 'theme-border': return t.border;
    case 'theme-bg': return t.background;
    default: return value;
  }
}

export function applySlideThemeVars(targetEl, themeId, slideBackground) {
  const t = getTheme(themeId);
  let bg = t.background;
  if (slideBackground && slideBackground.type === 'color' && typeof slideBackground.value === 'string' && slideBackground.value) {
    bg = slideBackground.value;
  }
  targetEl.style.setProperty('--slide-bg', bg);
  targetEl.style.setProperty('--slide-ink', t.text);
  targetEl.style.setProperty('--slide-muted', t.muted);
  targetEl.style.setProperty('--slide-accent', t.accent);
  targetEl.style.setProperty('--slide-surface', t.surface);
  targetEl.style.setProperty('--slide-border', t.border);
  targetEl.style.setProperty('--slide-heading-font', t.headingFont);
  targetEl.style.setProperty('--slide-body-font', t.bodyFont);
  targetEl.style.setProperty('--slide-heading-tracking', t.headingTracking || '0em');
}
