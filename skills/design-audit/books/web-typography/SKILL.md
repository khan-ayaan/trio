---
name: web-typography
description: 'Select, pair, and implement typefaces for web projects. Use when the user mentions "font pairing", "which typeface", "line height", "responsive typography", "web font loading", "type hierarchy", "variable fonts", "FOUT/FOIT", "typographic scale", or "the text is hard to read". Also trigger when choosing between system fonts and web fonts, optimizing font-loading performance, or designing readable long-form content. Covers readability evaluation, CSS implementation, and performance optimization. For overall UI design systems, see refactoring-ui. For dramatic marketing/display typography, see top-design.'
license: MIT
metadata:
  author: wondelai
  version: "1.5.0"
  changes: "Fact-checked and edited for Trio, 2026-12"
---

# Web Typography

A practical guide to choosing, pairing, and implementing typefaces for the web. The best typography is invisible — it immerses readers in content rather than calling attention to itself.

## Core Principle

**Typography is the voice of your content** (Jason Santa Maria, *On Web Typography*). The typeface you choose sets tone before a single word is read — a legal site shouldn't feel playful; a children's app shouldn't feel corporate. Follow the "clear goblet" principle discussed by Santa Maria: typography should stay transparent like a clear glass, keeping focus on the content rather than the type.

## Scoring

**Goal: 10/10 `(rule of thumb, not from the book)`.** Score = number of the 10 Quick Diagnostic rows the implementation satisfies (skill-added checklist). Bands `(rule of thumb, not from the book)`: **9-10** = body `16 CSS px+`, measure under `75ch` (`ch` approximates characters via the `0` glyph's width), line-height `1.4+`, clear level contrast, font payload under `200 KB` (local target), fallbacks set, survives `200%` zoom; **7-8** = minor gaps in measure, fallbacks, or payload; **5-6** = readable but missing measure control, fallbacks, or zoom resilience; **<=4** = sub-`16 CSS px` body, no measure cap, FOIT, or unreadable hierarchy. Always state the current score and the specific diagnostic rows failing.

## Two Contexts for Type

All typography falls into two categories:

| Context | Purpose | Priorities |
|---------|---------|------------|
| **Type for a moment** | Headlines, buttons, navigation, logos | Personality, impact, distinctiveness |
| **Type to live with** | Body text, articles, documentation | Readability, comfort, endurance |

**Workhorse typefaces** excel at "type to live with" — versatile across sizes, weights, and contexts without drawing attention. Examples: Georgia, Source Sans, Freight Text, FF Meta.

## Typography Framework

### 1. How We Read

**Core concept:** Knowing how the eye moves across lines guides every typographic decision — readers move across text in rapid hops and brief pauses rather than in a continuous glide (Jason Santa Maria, *On Web Typography* / [Book excerpt](https://alistapart.com/article/how-we-read/)).

**Why it works:** Layout choices that match reading mechanics reduce visual strain and help people keep their place from line to line.

**Key insights:**
- **Saccades** — the eye jumps forward in **variable-length** hops depending on reading skill, familiarity, and text difficulty (Jason Santa Maria, *On Web Typography*); awkward line lengths and letter spacing disrupt that rhythm
- **Fixations** — between hops, the eye pauses briefly to take in text; cramped leading or overly dense blocks lengthen pauses and slow reading
- **Letter and word recognition** — readers identify words primarily by recognizing letters in parallel rather than relying solely on outer word silhouettes (bouma shapes), though familiar patterns and clear word boundaries help ([Word-recognition research](https://learn.microsoft.com/en-us/typography/develop/word-recognition); [Book excerpt](https://alistapart.com/article/how-we-read/))
- **Legibility vs. readability** — legibility comes from the typeface's glyph design (whether characters are distinct from one another), whereas readability comes from how text is set (size, measure, line height, and contrast); even a legible typeface becomes tiring if set poorly (Jason Santa Maria, *On Web Typography*)

**Product applications `(CSS sizes/ratios: rule of thumb, not from the book)`:**

| Context | Application | Example |
|---------|------------|---------|
| Long-form content | Optimize for sustained comfort | `16-18 CSS px` body, `1.5-1.7` line height, `45-75` char lines |
| Dashboard UI | Optimize for rapid scanning | Distinct weight hierarchy, whitespace between data groups |
| Mobile reading | Account for distance and lighting | Larger body (`17-18 CSS px`), higher contrast (>= 4.5:1) |

**Copy patterns:**
```css
.prose {
  font-size: 1.125rem;     /* 18 CSS px */
  line-height: 1.6;
  max-width: 65ch;         /* approximates ~45-75 chars using the '0' glyph's width */
}
```

See: [references/typeface-anatomy.md](references/typeface-anatomy.md) when you need to name letterform parts (x-height, counter, aperture) or place a face in a classification system to justify a choice.

### 2. Evaluating Typefaces

**Core concept:** A typeface must pass technical, structural, and practical quality checks before it earns a place in a project. Beautiful specimens fail on screen.

**Why it works:** Screen rendering, variable bandwidth, and diverse devices impose constraints print never faced. Rigorous evaluation prevents costly mid-project typeface swaps.

**Key insights:**
- **Technical quality** — consistent stroke weights, even visual color across text blocks, good kerning pairs (AV, To, Ty), complete character set, multiple weights (minimum: regular, bold, italic)
- **Structural assessment** — generous x-height (better screen readability), open counters and apertures (a, e, c), distinct letterforms (Il1, O0, rn vs. m)
- **Practical needs** — test at actual use sizes on target screens, check file size, verify the license
- **Real content testing** — Lorem ipsum hides problems with character frequency, word length, and paragraph rhythm

**Product applications:**

| Context | Application | Example |
|---------|------------|---------|
| Body text selection | Prioritize x-height, open counters, even color | Source Serif Pro over Didot for long reads |
| UI/System text | Prioritize small-size legibility and weight range | Inter or SF Pro for interface elements |
| Multilingual product | Verify glyph coverage for target languages | Noto Sans for broad Unicode support |

**Copy patterns `(example sizes, rule of thumb, not from the book)`:**
```css
/* Stress-test at every actual use size */
body { font-size: 1rem; }       /* 16 CSS px */
.caption { font-size: 0.75rem; } /* 12 CSS px */
h1 { font-size: 3rem; }         /* 48 CSS px */
```

**Ethical boundary:** Always verify the web license before shipping a font — desktop/print licenses rarely cover web embedding, and unlicensed use creates real legal liability.

See: [references/evaluating-typefaces.md](references/evaluating-typefaces.md) when vetting a candidate face — full quality checklist, red-flags table, and the structural criteria to inspect.

### 3. Choosing Typefaces

**Core concept:** Start with purpose, not aesthetics. The content's tone, reading context, and duration should drive selection — not personal preference or trends.

**Why it works:** Purpose-driven choices feel inevitable rather than arbitrary, and survive stakeholder review because they can be justified with reasoning rather than taste.

**Key insights:**
- **Define the job first** — body text, headlines, and UI elements may each need different faces
- **Match tone to content** — a financial report needs a different voice than a bakery menu
- **Check the family** — confirm needed weights, italics, and styles exist before committing
- **Safe starting points `(rule of thumb, not from the book)`** — body serif: Georgia, Source Serif Pro, Charter; body sans: system fonts (`system-ui`, `-apple-system`), Source Sans Pro, Inter, IBM Plex Sans. System fonts and workhorse sans/serifs are sound defaults for **app and reading UIs**; top-design allows display type ratios of up to 10:1 and expressive fonts, as an option for marketing pages only.

**Product applications:**

| Context | Application | Example |
|---------|------------|---------|
| Content-heavy site | Workhorse serif or sans for sustained reading | Source Serif Pro or Charter for articles |
| SaaS dashboard | Clean sans with strong tabular figures | Inter or IBM Plex Sans for data-rich UIs |
| Accessibility-focused | Faces designed for maximum legibility | Atkinson Hyperlegible for vision-impaired users |

**Copy patterns:**
```css
/* Web font with system fallback stack */
body {
  font-family: 'Source Sans Pro', -apple-system,
               BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
```

See: [references/evaluating-typefaces.md](references/evaluating-typefaces.md) when narrowing finalists or weighing free vs. paid faces — the side-by-side comparison method and quality-option shortlists.

### 4. Pairing Typefaces

**Core concept:** Successful pairings create clear contrast — faces should be obviously different, not confusingly similar (Jason Santa Maria, *On Web Typography*). One to two typefaces maximum `(rule of thumb, not from the book)`.

**Why it works:** Clear structural contrast (serif + sans, light + bold, humanist + geometric) gives each face a distinct role. Faces that are too similar create tension without purpose — readers sense something is "off" without knowing why.

**Key insights:**
- **Contrast types** — structure (serif + sans), weight (light + regular), era (humanist + geometric), width (condensed + normal)
- **Same designer strategy** — faces by one designer often share harmonizing DNA (FF Meta + FF Meta Serif)
- **Superfamilies** — families designed to work together eliminate guesswork (Roboto + Roboto Slab)
- **Pairing failures** — two near-identical faces, both faces competing for attention, one face overwhelming the other

**Product applications:**

| Context | Application | Example |
|---------|------------|---------|
| Editorial site | Serif headlines + sans body | Playfair Display + Source Sans Pro |
| Documentation | Monospace code + sans prose from one family | IBM Plex Mono + IBM Plex Sans |
| Minimal brand | Single family with weight variation | Inter at varying weights and sizes |

**Copy patterns:**
```css
/* Classic serif + sans-serif pairing */
h1, h2, h3 { font-family: 'Playfair Display', Georgia, serif; }
body { font-family: 'Source Sans Pro', -apple-system, sans-serif; }
```

See: [references/pairing-strategies.md](references/pairing-strategies.md) when picking a second face — proven combinations, the contrast-type table, and same-designer/superfamily shortcuts.

### 5. Typographic Measurements

**Core concept:** Three measurements — font size, line length, and line height — form the foundation of comfortable reading. Getting these right matters more than typeface choice.

**Why it works:** These measurements govern how the eye tracks across and down text: optimal line length matches the saccade pattern, adequate line height prevents the eye from jumping to the wrong line on the return sweep, and sufficient size makes letterforms recognizable on screen.

**Key insights:**
- **Body size** — `16 CSS px` minimum; err larger (`18 CSS px`) for reading-heavy sites `(rule of thumb, not from the book)`; mobile users hold phones farther than designers assume
- **Line length (measure)** — 45-75 characters ideal, 66 optimal (Jason Santa Maria, *On Web Typography*); in CSS, `max-width: 65ch` approximates this using the `0` glyph's advance width ([CSS units](https://www.w3.org/TR/css-values-4/#ch)) — verify actual rendered characters per line
- **Line height** — `1.4-1.8` for body; longer lines need more; headlines need tighter (`1.1-1.25`) `(numeric ranges: rule of thumb, not from the book)`
- **Heading scale** — consistent ratio (`1.2-1.5`, `(rule of thumb, not from the book)`) between levels creates hierarchy without extremes; these restrained ratios govern **app and reading UIs**; top-design allows display type ratios of up to 10:1 and expressive fonts, as an option for marketing pages only.

**Product applications `(CSS values: rule of thumb, not from the book)`:**

| Context | Application | Example |
|---------|------------|---------|
| Blog / article | `65ch` max-width (`0` glyph width approx.), `1.6` line height | `.prose { max-width: 65ch; line-height: 1.6; }` |
| Dashboard | Tighter line height for dense data | `line-height: 1.3;` for table cells and read-only labels |
| Landing page | Generous sizing for scanability | `font-size: 1.25rem; line-height: 1.7;` |

**Copy patterns `(clamp() is later CSS implementation guidance, not from the book; verify 200% zoom scaling)`:**
```css
.prose {
  font-size: clamp(1rem, 0.95rem + 0.25vw, 1.125rem);
  line-height: 1.6;
  max-width: 65ch; /* approximates ~45-75 chars using '0' glyph width */
}
/* Line height by context */
h1, h2 { line-height: 1.1; }      /* headlines: 1.1-1.25 */
.ui-text { line-height: 1.35; }   /* UI: 1.3-1.4 */
.body-text { line-height: 1.6; }  /* body: 1.5-1.7 */
```

See: [references/responsive-typography.md](references/responsive-typography.md) when writing the `clamp()` formulas — how to derive min/preferred/max and viewport-based measurement strategies.

### 6. Building Type Hierarchies

**Core concept:** Hierarchy tells readers what matters most. Create distinction through controlled variation in size, weight, and color — but don't pull all three levers at once.

**Why it works:** Deliberate, consistent differences between levels let readers grasp page structure at a glance; without hierarchy everything competes and nothing wins.

**Key insights:**
- **Three levers** — size, weight, color; vary one or two between adjacent levels, never all three
- **The squint test** `(rule of thumb, not from the book)` — squinting at a page should still reveal the hierarchy
- **Consistent scale** — a ratio (`1.2-1.5`, `(rule of thumb, not from the book)`) between heading levels creates rhythm; arbitrary sizes create noise (for UI controls, see `refactoring-ui`'s hand-picked steps)
- **Don't skip levels** — jumping `<h1>` to `<h3>` breaks both the reader's mental model and screen-reader landmark navigation

**Product applications `(CSS values: rule of thumb, not from the book)`:**

| Context | Application | Example |
|---------|------------|---------|
| Content page | Size + weight across 4-5 levels | H1 2.5rem/700, H2 1.75rem/600, Body 1rem/400 |
| Dashboard (read-only data) | De-emphasize labels vs. data while keeping WCAG contrast | Bold `#111` values, regular `#666` labels (~5.7:1 on white) |
| Form UI | Keep labels readable and tied to their input; de-emphasize labels only on read-only data displays | Visible `<label for="...">` at >= 4.5:1 contrast (e.g., 500–600 weight, 14–16 CSS px) with 400-weight input text |

**Copy patterns `(later CSS guidance / rule of thumb, not from the book)`:**
```css
h1 { font-size: clamp(2rem, 1.5rem + 2vw, 3rem); font-weight: 700; color: #111; }
h2 { font-size: clamp(1.5rem, 1.25rem + 1vw, 2rem); font-weight: 600; color: #111; }
body { font-size: 1rem; font-weight: 400; color: #333; }
.secondary { font-size: 0.875rem; color: #666; }
/* Headings: more space above than below */
h1, h2, h3 { margin: 1.5em 0 0.5em; line-height: 1.2; }
```

**Ethical boundary:** Don't bury fees, disclaimers, or opt-outs in small or low-contrast type to demote what users need to see — hierarchy that hides material information weaponizes typography against the reader.

See: [references/css-implementation.md](references/css-implementation.md) when implementing the CSS — full hierarchy patterns, `@font-face` loading, `font-variation-settings` axes, and subsetting with pyftsubset.

### 7. Responsive Typography and Web Font Performance

**Core concept:** Type must adapt to screens, and web fonts must load efficiently. *Note:* Some of these practices (such as `clamp()` and WOFF2-first loading) are newer than the book; treat the numbers as implementation guidance, not as Santa Maria's rules.

**Why it works:** A fixed font size cannot serve both a `320 CSS px` phone and a `1440 CSS px` desktop. Web fonts can block text rendering by default — unoptimized loading causes Flash of Invisible Text (FOIT) or Flash of Unstyled Text (FOUT).

**Key insights `(later implementation guidance & local targets: rule of thumb, not from the book)`:**
- **Fluid typography** — `clamp(min, preferred, max)` scales smoothly between viewports without breakpoint jumps; pair `rem` with `vw` and verify text still scales at **200% browser zoom** (WCAG 2.2)
- **Breakpoint adjustments** — mobile often benefits from slightly larger body (`17-18 CSS px`) and a tighter heading scale; desktop can open display sizes while keeping line-length limits
- **Loading strategy** — `font-display: swap` shows fallback text immediately; preload critical fonts (always include `crossorigin` on `as="font"` preloads to avoid double-fetching; [Font preload](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Performance/CSS)); subset to needed characters
- **Performance budget** — under `200 KB` total font payload (local target, `(rule of thumb, not from the book)`); prefer WOFF2; a variable font can replace 4-6 static weight files (later implementation guidance)

**Product applications:**

| Context | Application | Example |
|---------|------------|---------|
| Content site | Fluid sizes with `clamp()` | `font-size: clamp(1rem, 0.9rem + 0.5vw, 1.25rem)` |
| E-commerce | Preload critical font (`crossorigin` required), lazy-load secondary weights | `<link rel="preload" href="font.woff2" as="font" type="font/woff2" crossorigin>` |
| Global product | Subset per language to cut payload | Latin subset for English, CJK subset for Asian pages |

**Copy patterns:**
```css
h1 { font-size: clamp(2rem, 1.5rem + 2vw, 3.5rem); }

@font-face {
  font-family: 'Custom Font';
  src: url('/fonts/custom.woff2') format('woff2');
  font-display: swap;
  unicode-range: U+0000-00FF; /* Latin subset */
}
/* In <head>: <link rel="preload" href="/fonts/custom.woff2" as="font" type="font/woff2" crossorigin> */
```

**Ethical boundary:** Don't optimize users out — subsetting that drops characters non-English readers need, or removing italic/bold weights needed for emphasis, trades inclusivity for speed.

## Common Mistakes

| Mistake | Why It Fails | Fix |
|---------|-------------|-----|
| Text feels cramped | Tight line height fatigues readers | Increase line-height to 1.6+; add paragraph spacing |
| Lines too long | Beyond 75 chars the eye loses the return sweep | `max-width: 65ch` on text containers (approximates ~45-75 chars using the `0` glyph's width) |
| Headings look disconnected | Excess space above breaks association with content | Reduce space above heading; keep space below |
| Text looks blurry | Font-smoothing or subpixel rendering issues | Check font-smoothing; try different weight; increase size |
| Fonts loading slowly | Unoptimized files block rendering | Subset; `font-display: swap`; preload critical fonts with `crossorigin` |
| Body text too small | Phones held farther than assumed; strains older eyes | Increase to `18 CSS px` `(rule of thumb, not from the book)`; test at real distance |
| Hierarchy is unclear | Insufficient contrast between levels | Increase size/weight differences |
| Typefaces clash | Pairing without clear contrast creates tension | One family, or ensure structural contrast (serif + sans) |
| Lorem ipsum testing | Dummy text hides rhythm and frequency problems | Test with real, representative content |

## Quick Diagnostic

`(Checklist, cutoffs, and local targets: rule of thumb, not from the book)`

| Question | If No | Action |
|----------|-------|--------|
| Is body text `16 CSS px` or larger? | Too small for comfortable reading | At least `16 CSS px`; prefer `18 CSS px` for reading-heavy pages |
| Is line length under 75 characters? | Eye loses position on return sweep | `max-width: 65ch` (`ch` approximates characters via the `0` glyph's width; verify rendered char count) |
| Is line height `1.4+` for body? | Lines feel cramped, reading slows | Increase to `1.5-1.7` |
| Is there clear contrast between type levels? | Hierarchy invisible, scanning fails | Increase size or weight differences (and keep editable form labels >= 4.5:1) |
| Tested at actual sizes on real screens? | Rendering surprises in production | Test every use size on target devices |
| Is total font payload under `200 KB` (local target)? | Slow loading hurts UX and SEO | Subset, WOFF2, consider variable fonts (later implementation guidance) |
| Are fallback fonts specified? | FOIT leaves blank text | System fallbacks in every `font-family` |
| Does the page work at `200%` zoom? | Accessibility failure for low vision | Fix overflow, truncation, and `clamp()` lockouts at `200%` zoom |
| Are headings free of orphaned words? | Trailing words look unfinished | `text-wrap: balance` (modern CSS guidance) or manual breaks |
| Are links visually distinct? | Users can't find interactive elements | Underline/color distinction meeting WCAG 2.2 (4.5:1 text; 3:1 large text `>= 24 CSS px` regular / `~18.7 CSS px` bold) |

## Further Reading

- [*"On Web Typography"*](https://www.amazon.com/Web-Typography-Jason-Santa-Maria/dp/1937557065?tag=wondelai00-20) by Jason Santa Maria (A Book Apart, 2014)

## About the Author

**Jason Santa Maria** is a graphic designer and educator who served as Creative Director at Typekit (now Adobe Fonts) and co-founded A Book Apart. He teaches at the School of Visual Arts in New York, and *On Web Typography* distills his bridge between traditional typographic craft and the realities of designing for screens.
