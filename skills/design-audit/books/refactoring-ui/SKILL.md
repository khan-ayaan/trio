---
name: refactoring-ui
description: 'Audit and fix visual hierarchy, spacing, color, and depth in web UIs. Use when the user mentions "my UI looks off" (or amateur/unprofessional), "fix the design", "Tailwind styling", "color palette", "visual hierarchy", "design system", "spacing scale", or "component styling". Also trigger when building consistent design tokens, creating dark mode themes, improving data-visualization clarity, or polishing UI details before launch. Covers grayscale-first workflow, constrained design scales, shadows, and component styling. For typeface selection, see web-typography. For usability audits, see ux-heuristics.'
license: MIT
metadata:
  author: wondelai
  version: "1.5.1"
  changes: "Fact-checked and edited for Trio, 2026-12"
---

# Refactoring UI Design System

A practical, opinionated approach to UI design. Apply these principles when generating frontend code, reviewing designs, or advising on visual improvements.

## Core Principle

**Design in grayscale first. Add color last** (Adam Wathan & Steve Schoger, *Refactoring UI*). This forces proper hierarchy through spacing, contrast, and typography before relying on color as a crutch.

**The foundation:** Great UI comes from repeatable systems rather than guesswork. Constrained scales for spacing, type, color, and shadows keep interfaces consistent (Wathan & Schoger, *Refactoring UI*). Give layouts generous breathing room from the start and trim back only what feels excessive; defer polish (icons, shadows, micro-interactions) until layout and hierarchy work.

## Scoring

**Goal: 10/10 `(rule of thumb, not from the book)`.** Score by counting satisfied rows in the [Quick Diagnostic](#quick-diagnostic) (8 yes/no checks, skill-added): `score = round(satisfied / 8 × 10)`. Bands `(rule of thumb, not from the book)`: **10** = all 8 pass (hierarchy reads blurred and in grayscale, every value on a constrained scale); **9** = 1 gap; **6-8** = 2-3 gaps; **<=5** = 4+ gaps (arbitrary spacing, color replacing hierarchy, or failing contrast). Always state the current score and the specific diagnostic rows to fix to reach 10/10.

## The Refactoring UI Framework

Seven principles for building professional interfaces without a designer:

### 1. Visual Hierarchy

**Core concept:** Not everything can be important. Create hierarchy through three levers: size, weight, and color.

**Why it works:** When every element competes for attention, nothing stands out; deliberately de-emphasizing secondary content makes primary content powerful by contrast.

**Key insights:**
- Combine levers, don't multiply — primary text = large OR bold OR dark, not all three; save "all three" for the single most important element (*Refactoring UI*)
- De-emphasize labels only on read-only data displays — table headers, metadata, and key-value metric cards support the data, so make them smaller, lighter, or uppercase-small; on editable forms, keep `<label>` elements readable (>= 4.5:1 contrast) and clearly tied to their input (`for` attribute or wrapping `<label>`)
- Semantic color ≠ visual weight — a muted secondary button often beats screaming red for routine destructive actions (*Refactoring UI*)

**Product applications:**

| Context | Hierarchy Technique | Example |
|---------|---------------------|---------|
| **Read-only data** | De-emphasize labels, emphasize values | Small muted label above or beside large value |
| **Form fields** | Keep labels readable and tied to inputs | Visible `<label for="...">` with >= 4.5:1 contrast; never shrink or fade below usability |
| **Dashboards** | Key metric large, context small | "$42,300" large, "vs last month" small |
| **Tables** | De-emphasize headers, emphasize data | Headers uppercase small dark-muted gray, data normal |

**Design patterns:**
- Three-level hierarchy `(rule of thumb, not from the book)`: Size (large/base/small), Weight (bold/medium/normal), Color (dark/medium/muted — every readable text level must meet WCAG contrast)
- Button hierarchy (*Refactoring UI*): primary (filled), secondary (outlined or muted), tertiary (text only); ensure visible keyboard focus (`:focus-visible`) and HTML accessible names on icon-only buttons

**Ethical boundary:** Don't use hierarchy tricks to hide important information like pricing, terms, or cancellation options.

See [references/advanced-patterns.md](references/advanced-patterns.md) when designing components beyond static layout — interaction/hover/focus states, form design, empty states, border-radius systems, text truncation, and responsive breakpoints.

### 2. Spacing & Sizing

**Core concept:** Use a constrained spacing scale instead of arbitrary pixel values (Wathan & Schoger, *Refactoring UI*). Spacing defines relationships — closer elements read as more related.

**Why it works:** Arbitrary spacing (like `padding: 13px`) creates visual inconsistency; a predefined scale forces deliberate decisions and harmonious layouts. Generous spacing keeps interfaces calm; cramped spacing feels overwhelming.

**Key insights:**
- Use a constrained CSS-px spacing scale (*Refactoring UI*) — the book includes additional intermediate and larger steps that a compact 7-value starter list (`4, 8, 16, 24, 32, 48, 64 CSS px`, `(rule of thumb, not from the book)`) excludes
- Begin with generous padding and margins, then tighten them selectively (Wathan & Schoger, *Refactoring UI*) — tight-first layouts rarely get loosened enough
- Spacing between groups must exceed spacing within groups (*Refactoring UI*)
- Constrain widths: text to 45-75 characters (`max-width: 65ch` / Tailwind `max-w-prose`, where `ch` uses the `0` glyph's width to approximate character count), forms to `300-500 CSS px` `(rule of thumb, not from the book)`; full-width is almost never right

**Product applications:**

| Context | Spacing Strategy | Example |
|---------|-----------------|---------|
| **Icon + label** | Tight coupling (`4 CSS px`, `(rule of thumb, not from the book)`) | Small gap keeps them connected |
| **Card sections** | Section separation (`24 CSS px`, `(rule of thumb, not from the book)`) | Title, content, footer blocks |
| **Page sections** | Major sections (`48-64 CSS px`, `(rule of thumb, not from the book)`) | Hero, features, testimonials |

**CSS & Tailwind patterns:**
- Plain CSS: `padding: 4px | 8px | 16px | 24px | 32px | 48px | 64px` (plus intermediate steps like `12px`/`20px` or larger steps where your scale needs them); Tailwind: `p-1`(4px) `p-2`(8px) `p-4`(16px) `p-6`(24px) `p-8`(32px) `p-12`(48px) `p-16`(64px)
- Plain CSS: `max-width: 65ch` (`max-w-prose`), `max-width: 28rem` (`max-w-md`), `max-width: 32rem` (`max-w-lg`), `max-width: 36rem` (`max-w-xl`)
- Plain CSS: `gap: 8px` (`gap-2`) for related items, `gap: 24px` (`gap-6`) for section separation

### 3. Typography

**Core concept:** Use a **hand-picked type scale** for UI (Wathan & Schoger, *Refactoring UI*), constrain line heights by context, and limit font families `(two max, rule of thumb, not from the book)`.

**Why it works:** Rigid mathematical modular scales often yield awkward fractional sizes or poorly spaced jumps in UI; a hand-picked set of clean steps gives predictable visual rhythm, while tighter line heights keep headings cohesive and relaxed line heights aid body reading.

**Key insights:**
- Hand-picked UI scale (example starter steps: `12, 14, 16, 18, 20, 24, 30, 36 CSS px`, `(rule of thumb, not from the book)`) rather than a strict mathematical ratio; check readability at 200% browser zoom
- Headings: tight line height (`1.0-1.25`); body: relaxed (`1.5-1.75`); wider text needs more line height `(numeric brackets: rule of thumb, not from the book)`
- Avoid weights below `400` for body text; reserve bold (`600-700`) for emphasis, not everything (*Refactoring UI*)
- Two fonts max `(rule of thumb, not from the book)`: one for headings, one for body (or one family with weight variation)

**Product applications:**

| Context | Typography Rule | Example |
|---------|----------------|---------|
| **Hero headline** | `36 CSS px`, line-height `1.1`, bold `(rule of thumb, not from the book)` | Large impactful statement |
| **Body text** | `16 CSS px`, line-height `1.75`, normal `(rule of thumb, not from the book)` | Comfortable reading |
| **Captions/read-only labels** | `12-14 CSS px`, line-height `1.5`, muted accessible gray `(rule of thumb, not from the book)` | Secondary metadata (keep editable form labels readable) |

**CSS & Tailwind patterns:**
- Plain CSS (`rem` scales cleanly at 200% zoom): `font-size: 0.75rem` (`12 CSS px` / `text-xs`), `0.875rem` (`14 CSS px` / `text-sm`), `1rem` (`16 CSS px` / `text-base`), `1.125rem` (`18 CSS px` / `text-lg`), `1.25rem` (`20 CSS px` / `text-xl`)
- Plain CSS: `font-weight: 400` (`font-normal`), `500` (`font-medium`), `600` (`font-semibold`), `700` (`font-bold`)
- Plain CSS: `line-height: 1.25` (`leading-tight`), `1.5` (`leading-normal`), `1.75` (`leading-relaxed`)

### 4. Color

**Core concept:** Build a systematic palette with **8–10 gray shades** and **5–10 shades per primary color** (Wathan & Schoger, *Refactoring UI* / [Authors' palette excerpt](https://refactoringui.com/previews/building-your-color-palette/)), add subtle saturation to grays, and design in grayscale first. Accent colours also need several shades (for example for backgrounds, borders and text), but the book gives no fixed count.

**Why it works:** Random colors clash; a predefined shade system ensures consistency, and HSL adjustments create natural-feeling lighter and darker variants.

**Key insights:**
- Use **8–10 gray shades** and **5–10 primary shades** from near-white to near-black (*Refactoring UI*); avoid pure `#000000` (e.g., `#111827` `(example hex, rule of thumb, not from the book)`). Accent colours also need several shades (for example for backgrounds, borders and text), but the book gives no fixed count.
- Pure grays look lifeless — tint them (cool UI: blue like `#64748b`; warm UI: yellow/brown like `#78716c`) (*Refactoring UI*)
- HSL: lighter = raise lightness, shift hue toward bright primaries (`60°`); darker = lower lightness, shift hue toward rich primaries (`0°`/`240°`) (*Refactoring UI*)
- WCAG 2.2 contrast minimums ([WCAG contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum)): **4.5:1** for normal text, **3:1** for large text (**24 CSS px regular** or **about 18.7 CSS px bold**) and **UI components/graphics**. Always measure actual foreground/background color pairs — including suggested light or muted grays (for example, `#9ca3af` / `gray-400` on `#ffffff` is ~2.5:1 and fails text and UI contrast, whereas `#6b7280` / `gray-500` is ~4.8:1 and `#4b5563` / `gray-600` is ~7.6:1)

**Product applications:**

| Context | Color Strategy | Example |
|---------|---------------|---------|
| **Primary palette** | 5–10 shades of brand color (*Refactoring UI*) | `#2563eb` (`blue-600`) white-text buttons (~5.2:1); `#dbeafe` (`blue-100`) tint |
| **Semantic colors** | Success/warning/error with shade ranges | Green success, Red errors (measure text/icon contrast) |
| **Text colors** | Three readable levels (dark, medium, muted) | `#111827` (`text-gray-900`), `#4b5563` (`text-gray-600`), `#6b7280` (`text-gray-500` on white; avoid `gray-400` `#9ca3af` for text) |

**CSS & Tailwind patterns:**
- Plain CSS: `color: #111827` (`text-gray-900`, dark), `color: #4b5563` (`text-gray-600`, medium), `color: #6b7280` (`text-gray-500`, muted on white; measure actual contrast)
- Plain CSS: `background-color: #eff6ff` (`bg-blue-50`) for subtle backgrounds; `background-color: #2563eb; color: #ffffff` (`bg-blue-600 text-white`) for primary buttons (note: white on `#3b82f6` `blue-500` is only ~3.7:1, below 4.5:1 for normal text)
- Plain CSS: `border-color: #e5e7eb` (`border-gray-200`) for decorative dividers; use >= 3:1 contrast borders (or clear focus/fill cues) where a border identifies an interactive control

See [references/theming-dark-mode.md](references/theming-dark-mode.md) when building a dark theme — hex shade scales, why darkest is `#111827` not black (halation), and conveying elevation via lightness instead of shadow. See [references/accessibility-depth.md](references/accessibility-depth.md) when contrast, focus rings, keyboard nav, or screen-reader support is in scope — full WCAG 2.1 AA checklist and fixes.

### 5. Depth & Shadows

**Core concept:** Use a shadow scale to convey elevation — small shadows for slightly raised elements, large shadows for floating ones.

**Why it works:** The eye reads shadow size as height above the page; a consistent scale makes elevation legible, so users intuit what's interactive, floating, or background.

**Key insights:**
- Small shadows = raised slightly (buttons, cards); large = floating (modals, dropdowns)
- Good shadows have two parts: a tight dark shadow for crispness plus a larger soft one for atmosphere
- Depth without shadows: lighter top border + darker bottom border, subtle gradients, overlapping elements
- Don't overuse — if everything floats, nothing has depth; shadow color is transparent dark, never opaque gray

**Product applications:**

| Context | Shadow Level | Example |
|---------|-------------|---------|
| **Buttons** | Subtle raise (`box-shadow` / `shadow-sm`) | Slightly elevated above surface |
| **Dropdowns** | Floating (`box-shadow` / `shadow-lg`) | Menu clearly above content |
| **Modals** | Highest (`box-shadow` / `shadow-xl`) | Overlay detached from page |

**CSS & Tailwind patterns `(example values, rule of thumb, not from the book)`:**
- `box-shadow: 0 1px 2px rgba(0,0,0,0.05)` (`shadow-sm`)
- `box-shadow: 0 4px 6px rgba(0,0,0,0.1)` (`shadow-md`)
- `box-shadow: 0 10px 15px rgba(0,0,0,0.1)` (`shadow-lg`)
- `box-shadow: 0 20px 25px rgba(0,0,0,0.15)` (`shadow-xl`)

See [references/animation-microinteractions.md](references/animation-microinteractions.md) when adding motion to interactive elements — durations, easing curves, loading states, and the `prefers-reduced-motion` rule.

### 6. Images & Icons

**Core concept:** Treat images as design elements, not afterthoughts. Size icons deliberately and use overlays to keep text readable on images.

**Why it works:** Poorly sized icons look awkward and unstyled images break consistency; deliberate treatment (overlays, object-fit, radius) makes interfaces feel polished.

**Key insights:**
- Size icons relative to context; use sets with consistent stroke width and style
- Never stretch or distort — use `object-fit: cover` with fixed aspect ratios and crop deliberately
- Text over images needs an overlay (semi-transparent gradient)
- Empty states are an opportunity — use illustrations plus a clear CTA, not just text

**Product applications:**

| Context | Image/Icon Technique | Example |
|---------|---------------------|---------|
| **Hero images** | Semi-transparent gradient overlay | Text readable (>= 4.5:1) over any photo |
| **Avatars** | Consistent size, rounded, fallback initials | `40 CSS px` circle `(rule of thumb, not from the book)`, `object-fit: cover` |
| **Empty states** | Custom illustration + CTA | Friendly illustration with "Get started" |

**CSS & Tailwind patterns:**
- `object-fit: cover` with fixed `aspect-ratio` for consistent display
- Icon sizing `(rule of thumb, not from the book)`: `16×16 CSS px` (`w-4 h-4`) inline, `24×24 CSS px` (`w-6 h-6`) navigation, `32×32 CSS px` (`w-8 h-8`) feature icons. For interactive icon buttons/targets, meet WCAG 2.2 AA minimum target size of **24×24 CSS px** (with exceptions) — **44×44 CSS px** is a recommended comfortable size, not the minimum — and provide an HTML accessible name (`aria-label` or visible text)
- Overlay: `background: linear-gradient(to top, rgba(0,0,0,0.6), transparent)` (`bg-gradient-to-t from-black/60 to-transparent`) for text on images (measure overlaid text contrast)

### 7. Layout & Composition

**Core concept:** Don't center everything. Use alignment, overlap, and emphasis variation to create engaging compositions.

**Why it works:** A consistent left edge gives the eye a fixed return point per line, so it costs less to scan; centered multi-line text moves that edge every line and slows reading.

**Key insights:**
- Left-align by default; center only short headlines, heroes, single-action CTAs, and empty states
- Cards don't need to contain everything — let images bleed to edges or overlap containers
- Vary visual treatment in lists and feeds — feature some items, minimize others
- Use alignment to create relationships between unrelated elements

**Product applications:**

| Context | Layout Strategy | Example |
|---------|----------------|---------|
| **Hero sections** | Centered text, generous spacing | Short headline + subtext + single CTA |
| **Blog feeds** | Varied card sizes for emphasis | First post large, rest in 2-column grid |
| **Content pages** | Constrained width, left-aligned | `max-width: 65ch` (`max-w-prose`) container with left text |

**CSS & Tailwind patterns:**
- Plain CSS: `text-align: left` (`text-left`) by default; `text-align: center` (`text-center`) only for heroes and short headlines
- Plain CSS: `display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px` (`grid grid-cols-3 gap-6`) for feature grids; `max-width: 56rem; margin-inline: auto` (`max-w-4xl mx-auto`) for page containers; verify layouts at 200% browser zoom without horizontal overflow
- Plain CSS: `overflow: hidden` (`overflow-hidden`) on cards with `object-fit: cover` images that bleed to edges

See [references/data-visualization.md](references/data-visualization.md) when laying out charts, tables, or dashboards — chart-type selection, color use in charts, table density, and dashboard composition.

## Common Mistakes

| Mistake | Why It Fails | Fix |
|---------|-------------|------|
| **"Looks amateur"** | Insufficient white space, unconstrained widths | More white space, constrain content widths |
| **"Feels flat"** | No depth differentiation | Subtle shadows, border-bottom on sections |
| **"Text is hard to read"** | Poor line-height, too wide, low contrast | Increase line-height, constrain width, boost contrast |
| **"Everything looks the same"** | No visual hierarchy | Vary size/weight/color between primary and secondary |
| **"Feels cluttered"** | Equal spacing everywhere | Group related items, larger gaps between groups |
| **"Colors clash"** | Random choices, no system | Reduce saturation, more grays, limit to palette |
| **"Buttons don't pop"** | Low contrast with surroundings | Increase contrast, add shadow |
| **Arbitrary values** | px values like 13, 17, 23 breed inconsistency | Stick to the spacing and type scales |

## Quick Diagnostic

Audit any UI design `(checklist and rows: rule of thumb, not from the book)`:

| Question | If No | Action |
|----------|-------|--------|
| Does hierarchy read when squinting (blur test)? | Elements competing | Increase primary/secondary contrast |
| Does it work in grayscale? | Color is a crutch | Strengthen size/weight/spacing hierarchy |
| Is there enough white space? | Probably not — most designs are too dense | Increase spacing, especially between groups |
| Are read-only data labels de-emphasized while form labels stay readable? | Read-only labels compete with data, or form labels are hard to read | De-emphasize read-only labels/headers; keep editable form `<label>`s readable and tied to their input |
| Does spacing follow a consistent CSS-px scale? | Arbitrary spacing (`13px`, `17px`) = visual noise | Use your constrained CSS-px scale (*Refactoring UI*) rather than arbitrary values |
| Is text width constrained and zoom-safe? | Long lines fatigue readers, or 200% zoom breaks layout | Apply `max-width: 65ch` (`max-w-prose`; `ch` uses the `0` glyph's width) and verify 200% zoom |
| Do colors pass WCAG 2.2 contrast when measured? | Accessibility failure | Measure actual pairs: 4.5:1 text, 3:1 large text (24 CSS px regular / ~18.7 CSS px bold) and UI parts |
| Are shadows and target sizes appropriate? | Wrong elevation or undersized interactive controls | Match shadow scale to elevation; keep interactive targets >= 24×24 CSS px (44×44 comfortable) with visible keyboard focus |

## Further Reading

For the complete system with visual before/after examples:

- [*"Refactoring UI"*](https://refactoringui.com/) by Adam Wathan & Steve Schoger (the full book with hundreds of visual examples)
- [*"The Design of Everyday Things"*](https://www.amazon.com/Design-Everyday-Things-Revised-Expanded/dp/0465050654?tag=wondelai00-20) by Don Norman (foundational design thinking and usability)
- [*"Don't Make Me Think"*](https://www.amazon.com/Dont-Make-Think-Revisited-Usability/dp/0321965515?tag=wondelai00-20) by Steve Krug (web usability principles that complement Refactoring UI)
- [Refactoring UI](https://www.refactoringui.com/) — Official site with resources and examples

## About the Authors

**Adam Wathan**, creator of Tailwind CSS, and **Steve Schoger**, the visual designer behind its design language, wrote *Refactoring UI* to teach developers systematic, repeatable design techniques. Their approach replaces artistic talent with constrained systems — fixed scales for spacing, typography, color, and shadows — that produce professional results.
