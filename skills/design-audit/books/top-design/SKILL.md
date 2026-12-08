---
name: top-design
description: 'Award-site style guide based on Awwwards evaluation criteria (design 40%, usability 30%, creativity 20%, content 10%) and agency showcase craft, for marketing, portfolio, and brand landing pages only (never app screens). Use when the user mentions "Awwwards quality", "make my site stunning", "scroll animations", "parallax storytelling", "cinematic web design", "portfolio site", or "brand experience". Covers optional display typography, purposeful motion, scroll composition, and performance. For foundational UI, see refactoring-ui. For type selection, see web-typography.'
license: MIT
metadata:
  author: wondelai
  version: "1.6.0"
  changes: "Fact-checked and edited for Trio, 2026-12"
---

# Top-Design: Award-Site Style Guide (Awwwards Evaluation)

An award-site style guide for **marketing, portfolio, and brand showcase sites only** (never task-focused app screens), based on [Awwwards' published evaluation criteria](https://www.awwwards.com/about-evaluation/) (**Design 40%, Usability 30%, Creativity 20%, Content 10%**) and showcase techniques from studios featured on FWA, Awwwards, CSS Design Awards, and Webby Awards.

> **Source note:** This skill is not based on a book called *Top Design*: its contents could not be checked, so nothing here is attributed to it. The Awwwards evaluation weights (40/30/20/10) come from [Awwwards evaluation](https://www.awwwards.com/about-evaluation/); specific numeric cutoffs, rubrics, CSS values, and checklists below are skill-authored guidelines `(rule of thumb, not from the book)`.

## Core Principle

**Every visual choice on a showcase page is intentional.** Studios such as Locomotive, Studio Freight, AREA 17, Active Theory, and Hello Monday treat typography, motion, whitespace, and smooth performance (target: 60fps, `(rule of thumb, not from the book)`) as unified narrative tools -- without breaking usability or accessibility.

**The foundation:** The gap between competent and memorable showcase craft is restraint and clarity. Every decision must answer: "Does this serve the message and usability, or is it just filling space?"

## Scoring

**Goal: 10/10** `(rule of thumb, not from the book)`. Evaluate marketing or portfolio pages using Awwwards' four published weights ([Awwwards evaluation](https://www.awwwards.com/about-evaluation/)): **Design (40%), Usability (30%), Creativity (20%), Content (10%)**. Always state the current score and specific improvements needed. Do not apply this visual rubric to task-focused web applications.

### Scoring Rubric (rule of thumb, not from the book)

| Score | Level | Description |
|-------|-------|-------------|
| **0-2** | Amateur | Generic template feel, weak hierarchy, broken spacing or contrast |
| **3-4** | Basic | Decent layout and hierarchy, but visually indistinct |
| **5-6** | Competent | Clean fundamentals and usable structure, lacks distinctive character |
| **7-8** | Professional | Strong hierarchy, purposeful motion, clear visual point of view |
| **9** | Exceptional | Memorable focal moment, cohesive craft, strong usability |
| **10** | Showcase-grade | Matches top Awwwards-featured craft across design, usability, creativity, and content |

### Category Scoring (Each 0-10; sub-criteria are rule of thumb, not from the book)

**DESIGN (Awwwards Weight: 40%)** -- typography, visual composition, color, and craft
| Score | Criteria |
|-------|----------|
| 0-3 | Flat hierarchy, arbitrary colors, unaligned grid, WCAG contrast failures |
| 4-6 | Cohesive palette, readable type scale, structured layout |
| 7-8 | Intentional grid tension, strong whitespace, optical alignment, distinct palette |
| 9-10 | Memorable typographic/visual voice (optional expressive display on marketing heroes), WCAG 2.2 AA contrast verified |

**USABILITY (Awwwards Weight: 30%)** -- clarity, navigation, accessibility, and performance
| Score | Criteria |
|-------|----------|
| 0-3 | Unclear navigation, keyboard traps, unreadable low-contrast text, scroll hijacking |
| 4-6 | Clear navigation, basic keyboard/mobile support, acceptable load speed |
| 7-8 | Reliable native or accessible scroll, visible `:focus-visible` states, 200% zoom intact, good LCP/CLS |
| 9-10 | Effortless navigation and task flow, WCAG 2.2 AA contrast (4.5:1 text / 3:1 large text & UI) and >=24x24 CSS px targets |

**CREATIVITY (Awwwards Weight: 20%)** -- concept, focal moment, and purposeful motion
| Score | Criteria |
|-------|----------|
| 0-3 | Generic layout or gratuitous linear/blocking animations |
| 4-6 | Cohesive theme with basic transitions |
| 7-8 | Distinct visual concept, custom easing, restrained purposeful choreography |
| 9-10 | Unmistakable brand moment that delights without slowing interaction or violating `prefers-reduced-motion` |

**CONTENT (Awwwards Weight: 10%)** -- copy clarity, message hierarchy, and micro-typography
| Score | Criteria |
|-------|----------|
| 0-3 | Filler text, unclear value proposition, poor scannability |
| 4-6 | Clear message and logical section flow |
| 7-8 | Crisp headlines, balanced line breaks, clean micro-typography |
| 9-10 | Editorial precision where copy and visual hierarchy reinforce each other |

### Weighted Score Formula
```
Total = (Design x 0.40) + (Usability x 0.30) + (Creativity x 0.20) + (Content x 0.10)
```
*(Weights from [Awwwards evaluation](https://www.awwwards.com/about-evaluation/); 0-10 band cutoffs above are `rule of thumb, not from the book`.)*

## The Seven Pillars of Award-Site Craft (rule of thumb, not from the book)

### 1. Typography as Architecture

**Core concept:** Typography is not decoration layered onto a design -- it IS the design. Your typeface, scale, and tracking dictate color mood, animation style, spacing rhythm, and overall personality.

**Why it works:** Dramatic scale contrast creates hierarchy that communicates even when blurred or seen from across the room. The tension between monumental display type and intimate body text is what makes people stop scrolling.

**Key insights:**
- **Optional for marketing or landing pages only (never for app screens; `(rule of thumb, not from the book)`):** dramatic scale contrast up to 10:1 between hero display type and 16 CSS px+ body copy (e.g., 160px / 16px) can anchor a showcase hero. On app screens and reading interfaces, follow `web-typography`'s restrained scale ratios instead
- Negative tracking on large display type (-0.02em to -0.05em) tightens headlines; body copy needs comfortable line-height (1.5-1.7) `(rule of thumb, not from the book)`
- **Optional for marketing or landing pages only (never for app screens):** expressive foundry typefaces (Pangram Pangram, Dinamo, Grilli Type, Klim, Commercial Type) or distinctive Google Fonts (Space Grotesk, Instrument Serif, Fraunces) can differentiate brand heroes. Never penalize `Inter`, `Roboto`, `Arial`, or `system-ui` on app screens or body copy (`web-typography`)
- Variable fonts enable weight animation on hover without layout shift (keep hover transitions subtle and respect `prefers-reduced-motion`)
- Optical alignment beats mathematical alignment -- adjust visually, not just numerically
- Control line breaks on key headlines -- inspect breakpoints and `text-wrap: balance`

**Applications:** viewport-filling display dropping hard to body (Locomotive hero); variable font with subtle hover weight-shift (Studio Freight); serif/sans pairing at wide scale contrast (AREA 17 editorial). Display = one statement, 3-7 words; body = 16-18 CSS px minimum, 45-75 character measure `(rule of thumb, not from the book)`. Check zoom to 200% so enlarged type never clips or overlaps.

See [references/typography.md](references/typography.md) when choosing typefaces or building the type scale -- named font pairings by style, full fluid `clamp()` and step-based scales, tracking/leading ladders, and font-subsetting/FOUT mechanics.

### 2. Layout & Composition

**Core concept:** Master the grid so you can break it with intention -- every violation should feel deliberate, not accidental. The rhythm of density and breathing room creates a reading experience that holds attention.

**Why it works:** White space is active design material that creates tension and controls pacing. Asymmetry generates visual energy that centered compositions cannot; elements that overlap or bleed with intention feel alive and confident.

**Key insights:**
- White space as a weapon -- amateurs fill every gap; strong showcase layouts use emptiness to create tension that guides the eye `(rule of thumb, not from the book)`
- Asymmetric balance creates interest -- offset elements from center, let images bleed beyond containers
- Unexpected scale shifts create rhythm -- alternate massive/intimate, dense/sparse for narrative pacing
- The grid paradox -- a strong underlying grid is what makes breaks meaningful; without it, breaks are chaos

**Applications:** offset title with bleeding imagery (`margin-left: 8.33%; margin-right: -5vw`); varied card sizes for intentional asymmetry (Locomotive showcases); overlapping elements for depth (Active Theory). Alternate full-width immersion with contained reading sections.

**Ethical boundary:** Layout experimentation must never compromise navigation clarity, keyboard reading order, or readability at 200% zoom -- users must always know where they are and how to move forward.

See [references/layout-systems.md](references/layout-systems.md) when laying out sections or going responsive -- grid frameworks, breakpoint systems, and asymmetric/bleeding-element patterns.

### 3. Motion & Animation

**Core concept:** Every animation must answer "Why does this move?" Three guidelines for showcase motion `(rule of thumb, not from the book)`: purpose over decoration, custom curves over default linear, orchestration over isolation.

**Why it works:** Choreographed motion guides attention, communicates hierarchy, and creates emotional resonance. Custom easing curves give movement a physical quality linear easing cannot achieve.

**Key insights (rule of thumb, not from the book):**
- Custom easing over linear -- avoid `linear`; prefer `cubic-bezier(0.16, 1, 0.3, 1)` (expo out), `cubic-bezier(0.25, 1, 0.5, 1)` (quart out), `cubic-bezier(0.87, 0, 0.13, 1)` (expo in-out)
- Optional hero page-load choreography -- structure (0-200ms), hero title words staggered (200-600ms), subtitle (400-800ms), navigation cascade (600-900ms), supporting elements (800-1200ms); keep critical content and navigation immediately usable
- Animate in relationship, not isolation -- elements that move together feel cohesive and intentional
- Target 60fps -- if an animation drops frames, simplify or remove it

**Applications:** choreographed staggered page-load reveal on marketing heroes (Studio Freight); clip-path/mask image reveals on scroll-enter (AREA 17); restrained hover states (Dogstudio). Keep frequent UI controls fast; reserve rich motion for infrequent, high-impact moments (`microinteractions`).

**Ethical boundary:** Motion must never block interaction or cause motion sickness -- respect `prefers-reduced-motion`, keep all content accessible without animation, and justify anything longer than 1.2s `(rule of thumb, not from the book)`.

See [references/animation-patterns.md](references/animation-patterns.md) when implementing motion -- copy-pasteable scroll reveals, staggered load choreography, page transitions, and hover micro-interactions with code.

### 4. Color & Contrast

**Core concept:** Color should feel intentional for each brand -- never pulled at random. Three approaches `(rule of thumb, not from the book)`: monochromatic tension (95% one color, 5% accent), bold signature (own a combination), contextual shifting (palette responds to content).

**Why it works:** Color creates atmosphere before a single word is read. Subtle off-blacks/off-whites can feel warmer than pure extremes, while a restrained accent draws the eye where intended.

**Key insights:**
- Off-black and off-white (`#0a0a0a` and `#fafaf9`) are stylistic options `(rule of thumb, not from the book)` that soften harsh `#000`/`#fff` glare
- **WCAG 2.2 AA contrast is mandatory ([WCAG contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum)):** build your token hierarchy (`--color-text-primary`, `--color-text-secondary`, `--color-surface`, `--color-border`) using measured color pairs that achieve at least **4.5:1** for normal text and **3:1** for large text (`24 CSS px` regular, or about `18.7 CSS px` bold) and UI component borders/indicators. Remove or avoid low-opacity text tokens that fall below those minimums
- One strong accent used sparingly (`#ff4d00` or similar) beats a complex multi-color palette `(rule of thumb, not from the book)`
- Contextual color shifts between sections create visual chapters
- Design and verify contrast for both light and dark contexts, not individual instances

**Applications:** monochromatic with signature accent (Locomotive: cream + black + orange spark); contextual shifting per case study (AREA 17); dark mode with one vibrant accent (Stripe: navy + purple). Drive everything from CSS custom properties (`--color-dark/-light/-accent` plus functional `--color-text-primary/-surface`); the accent appears only on CTAs, links, and single-detail moments.

See [references/case-studies.md](references/case-studies.md) when you need a worked example of any pillar -- agency-by-agency breakdowns of real color systems, type treatments, and micro-interactions to reverse-engineer.

### 5. Scroll-Based Design

**Core concept:** Scroll is the web's primary interaction and should feel designed, not default. Treat scroll as a narrative device -- controlling pacing, creating reveals, building tension, delivering signature moments.

**Why it works:** Default scroll is mechanical and treats all content as equally important. When scroll position drives reveals and transitions, moving through content becomes participatory rather than passive.

**Key insights:**
- **Custom smooth scroll is optional for marketing or showcase pages only (`(rule of thumb, not from the book)`) and is a poor task-usability check:** libraries such as Lenis or Locomotive Scroll are stylistic choices, not usability requirements. Keep default browser scroll on app screens and whenever custom scroll risks lagging or interfering with navigation
- Parallax must be purposeful -- sparing, and only on decorative elements; never on text or critical content
- Pinned sections create storytelling beats -- lock a section only while keeping keyboard Tab order, focus visibility, and escape/scroll exit intact
- Horizontal scroll galleries need clear visual affordances and keyboard controls (arrow keys / Tab / buttons)
- Reveals should be progressive -- elements enter as they become visible, and all content remains readable without scroll animation (respect `prefers-reduced-motion`)
- Scroll velocity can modulate decorative animation speed only if it never breaks native scroll expectations

**Applications:** pinned hero with scroll-driven transformation (Apple deep-dives); horizontal scroll gallery with visible affordance and keyboard support (Studio Freight); scroll-driven animation sequences (Active Theory). Use IntersectionObserver for lightweight class toggling; reserve GSAP ScrollTrigger for complex marketing sequences.

**Ethical boundary:** Scroll hijacking is hostile UX -- custom scroll must never compromise usability, native keyboard scrolling (`Space`, `PageDown`, `Home`/`End`, arrow keys), anchor links, find-in-page, or `prefers-reduced-motion`. Users must always be able to scroll at their own pace and reach all content.

See [references/technical-stack.md](references/technical-stack.md) to wire up smooth scroll (Lenis/Locomotive setup, library tradeoffs) and [references/animation-patterns.md](references/animation-patterns.md) for pinning, horizontal galleries, and scroll-velocity sequences.

### 6. Performance & Loading

**Core concept:** Performance is a design constraint from day one, not an optimization step. A beautiful animation that drops frames or a stunning font that causes layout shift fails the craft test.

**Why it works:** Users perceive performance as quality -- instant load and fluid scroll feel premium regardless of visual complexity, while a stunning site that stutters feels broken.

**Key insights:**
- Subset and preload fonts -- only needed glyphs, `font-display: swap` or `optional`, preload critical files
- Optimize images -- WebP/AVIF with fallbacks, responsive `srcset`, lazy-load below the fold
- GPU-accelerate animations -- only animate `transform` and `opacity`; never `width`, `height`, `top`, `left`, or `margin`
- CLS near zero -- reserve space for images, fonts, and dynamic content (`aspect-ratio` on containers)
- LCP under 2.5s `(rule of thumb, not from the book)` -- optimize the critical rendering path for the hero
- Loading states are designed elements -- custom skeletons and progress indicators, not afterthoughts

**Applications:** subset/preload/swap fonts (`<link rel="preload" as="font" crossorigin>`); AVIF/WebP with responsive `srcset` (`<picture>` fallbacks); GPU-only animation (`transform: translate3d()` + `opacity`). Audit with Lighthouse targeting 90+ `(rule of thumb, not from the book)` and check 200% zoom; code-split and defer non-critical JS.

**Ethical boundary:** Fast-but-inaccessible is not a valid tradeoff -- never strip accessibility features, semantic HTML, or HTML accessible names for speed.

See [references/technical-stack.md](references/technical-stack.md) when choosing libraries or hitting a perf budget -- the recommended stack and concrete font/image/animation optimization techniques.

### 7. Micro-Interactions

**Core concept:** Craft lives in the details most designers skip: branded selection colors, considered focus states, loading/error pages, and correct micro-typography.

**IMPORTANT: Custom cursors are OPT-IN only.** Never replace the native cursor unless the user explicitly requests or confirms one -- misapplied custom cursors hurt usability and feel gimmicky. Always ask first.

**Why it works:** Micro-interactions signal that every detail was considered without getting in the user's way.

**Key insights:**
- Custom cursor reflects brand personality, with variants on interactive elements (subject to the opt-in rule above)
- Branded `::selection` color that meets WCAG 2.2 contrast on all backgrounds
- Every link and card has a clear, subtle hover and keyboard `:focus-visible` state (color, underline, or border shift) -- **do not prescribe rich motion or heavy transforms across every link and card; follow `microinteractions` in keeping rich motion reserved for infrequent, high-impact events and respecting `prefers-reduced-motion`**
- Focus states are visible AND well-crafted -- on-brand indicators that keyboard users can clearly see (`3:1` UI contrast)
- Loading, empty, 404, and error states are designed, helpful moments
- Micro-typography is correct -- smart quotes, en/em dashes, no orphans on headlines, `text-wrap: balance` on key text

**Ethical boundary:** Keyboard focus must be visible (WCAG 2.4.7); the focus indicator needs 3:1 contrast against adjacent colours. Targets are at least 24×24 CSS px (WCAG 2.5.8), with the same exceptions. Hover motion must yield to `prefers-reduced-motion`, and error/empty/404 states must be genuinely helpful, not just decorative.

See [references/animation-patterns.md](references/animation-patterns.md) for copy-pasteable hover, focus, and `::selection` micro-interaction patterns (use with restraint on frequent links/cards).

## Design Process (rule of thumb, not from the book)

Work in this order on marketing/showcase sites -- the sequence keeps ambition focused:

1. **Concept before code.** Define four things first:
```
BRAND ESSENCE: What single word captures the soul?
VISUAL TENSION: What opposing forces create interest?
FOCAL MOMENT: What single brand moment will visitors remember?
TECHNICAL AMBITION: What elevates the narrative without hurting usability?
```
2. **Design the focal moment first** -- not the header (for marketing/showcase pages only; screenshot appeal is not a task-usability check). Pin down one memorable hero or scroll sequence and verify it stays keyboard-usable, readable at 200% zoom, and accessible with reduced motion.
3. **Choose the display typeface next** (optional on marketing heroes) -- it sets the mood (Pillar 1).
4. **Prototype motion alongside visual design, not after** -- motion is part of pacing, restrained on routine controls (Pillar 3 & `microinteractions`).
5. **Ship with restraint** -- 3 things done well beat 10 things mediocre `(rule of thumb, not from the book)`. Cut ruthlessly.

## Implementation Notes

1. **Conceptualize desktop-first, verify mobile and 200% zoom** -- build responsive layouts (`1440 CSS px` desktop and `390 CSS px` mobile) with CSS `px`, `rem`, and fluid `clamp()`.
2. **Plain web first, or extend existing tokens** -- plain HTML/CSS/JS with CSS custom properties, semantic HTML, accessible names, and keyboard support works with zero frameworks; if Tailwind 4+ and/or shadcn/ui are already in the project, extend their design tokens instead of fighting them.

## Common Mistakes (rule of thumb, not from the book)

Each fix points to the pillar that defines the rule -- do not re-derive values here.

| Mistake | Why It Fails | Fix (see) |
|---------|-------------|-----|
| Generic display font on a brand hero (marketing or landing pages only) | Hero lacks brand differentiation (does **not** apply to app screens, where `system-ui` or `Inter`/`Roboto` is recommended) | Optional for marketing/landing pages only: pair a distinctive display font on headlines while keeping readable body/UI fonts (Pillar 1) |
| Flat hierarchy on a marketing hero (marketing or landing pages only) | Display headline blends into body copy (never force extreme ratios on app screens) | Optional for marketing/landing pages only: widen hero-to-body contrast (Pillar 1) |
| `linear` or uncalibrated default easing on showcase reveals | Motion feels mechanical instead of physical | Use custom `cubic-bezier` curves on showcase animations (Pillar 3) |
| Animating everything simultaneously | Visual noise, no hierarchy or narrative | Stagger selectively and keep routine controls restrained (Pillar 3, Pillar 7) |
| Blanket rich hover motion on every link and card | Clashes with `microinteractions` restraint and tires users | Use subtle color/underline/border states on links/cards; reserve rich motion for rare focal moments (Pillar 7) |
| Center-aligning everything on a showcase page | Safe but low visual tension | Asymmetry, grid offsets, bleeding elements where appropriate (Pillar 2) |
| Equal spacing everywhere | Monotony -- the eye has nowhere to rest | Vary density: structured sections, then breathing room (Pillar 2) |
| Failing contrast from low-opacity text or borders | Fails WCAG 2.2 AA (even large text requires >=3:1) | Verify >=4.5:1 text and >=3:1 large text (24 CSS px regular / ~18.7 CSS px bold) & UI parts (Pillar 4) |
| Scroll hijacking or breaking keyboard scroll | Hostile UX -- breaks `Space`, `PageDown`, Back, and reduced motion | Keep native browser scroll; custom smooth scroll is optional for marketing showcases only and must preserve keyboard/a11y (Pillar 5) |
| Purple-to-blue gradient hero | Generic trend-following | Signature color approach specific to the brand (Pillar 4) |
| Prescribing screenshot appeal as a usability check | Screenshot appeal measures visuals, not whether users can complete tasks | Judge task usability by clarity, contrast, keyboard paths, and target size (Usability rubric, Quick Diagnostic) |
| Any emoji in professional interfaces | Signals casual/amateur craft | Custom SVG iconography or typographic treatments |
| Parallax on text or critical content | Motion sickness, readability failures | Parallax only on decorative background elements (Pillar 5) |
| Animations blocking interaction | Hostile UX | Keep all animation non-blocking and honor `prefers-reduced-motion` (Pillar 3) |
| Unmodified Font Awesome icons | Template-level design | Custom icons, or customize to match brand |
| Default unstyled form controls on custom brand pages | Breaks visual cohesion | Style inputs, checkboxes, and buttons while preserving native labels, focus rings, and 24x24 CSS px+ targets (Pillar 7) |

## Quick Diagnostic (rule of thumb, not from the book)

Score 1 point per applicable row answered "yes", then map the count to the Scoring Rubric band `(rule of thumb, not from the book)`: 11-12 -> 9-10, 8-10 -> 7-8, 5-7 -> 5-6, below 5 -> 0-4. State that score.

> **Usability boundary:** Hero scale, screenshot appeal, and custom smooth scroll apply to **marketing or landing pages only** — they are poor task-usability checks and must never compromise usability, keyboard navigation, scroll behavior, or WCAG 2.2 AA accessibility.

| Question | If No | Fix (see) |
|----------|-------|--------|
| *(Marketing/landing pages only)* Does the hero typography create clear focal hierarchy without breaking 200% zoom? | Display type lacks presence or overflows | Pillar 1 -- optional display scale/typeface for marketing heroes only |
| *(Marketing/landing pages only)* Is there a clear, memorable focal moment (note: screenshot appeal is not a task-usability check)? | Page lacks a visual anchor | Process step 2 -- clarify one focal moment without harming usability |
| Does the hierarchy still read clearly when blurred or zoomed to 200%? | Hierarchy too flat or text clips | Stronger size/weight/contrast separation, test 200% zoom (Pillar 1, Pillar 2) |
| Do showcase animations use custom easing curves (no `linear`) and honor `prefers-reduced-motion`? | Motion feels mechanical or ignores a11y | Pillar 3 -- custom cubic-bezier + reduced-motion fallback |
| Is there intentional pacing or asymmetric balance in the marketing composition? | Layout feels static | Pillar 2 -- offset, bleed, vary density without breaking tab order |
| Do colors feel cohesive and pass WCAG 2.2 AA contrast (4.5:1 text; 3:1 large text & UI parts)? | Generic palette or failing low-opacity text | Pillar 4 -- measure actual foreground/background contrast |
| Is any page-load choreography non-blocking so content and links work immediately? | Animation delays interaction | Pillar 3 -- keep load reveals brief and non-blocking |
| *(Optional marketing check; poor task-usability check)* Does scrolling feel smooth without breaking keyboard scroll, anchor links, or native scroll behavior? | Scroll feels broken or hijacks keyboard/wheel | Pillar 5 -- prefer native scroll or verify full keyboard/reduced-motion parity |
| Are hover, focus, selection, and error/empty states crafted without blanket heavy hover motion on every link/card? | Default focus missing or links over-animated | Pillar 7 -- subtle hover + clear `:focus-visible`, align with `microinteractions` |
| Is CLS near zero and LCP under 2.5s `(rule of thumb, not from the book)`? | Performance undermines quality | Pillar 6 -- subset fonts, WebP/AVIF, transform/opacity only |
| Does every animation answer "why does this move?" and keep rich motion rare? | Decorative or excessive motion | Pillar 3 & `microinteractions` -- cut gratuitous motion |
| Are interactive targets >=24x24 CSS px (44x44 comfortable), keyboard-operable, with visible `:focus-visible` states? | Keyboard or touch usability fails | Pillar 7 & WCAG 2.2 AA -- accessible names, focus rings, contrast, target size |

## Further Reading

- [Awwwards Evaluation](https://www.awwwards.com/about-evaluation/) -- official published jury criteria and weights (Design 40%, Usability 30%, Creativity 20%, Content 10%)
- [Awwwards Annual: The Best 365 Websites Around the World](https://www.awwwards.com/books/) -- yearly showcase collection
- [WCAG 2.2 Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum) -- 4.5:1 normal text and 3:1 large text (24 CSS px regular, or ~18.7 CSS px bold) thresholds
- [Designing with Type](https://www.amazon.com/Designing-Type-Essential-Typography/dp/0823014134?tag=wondelai00-20) by James Craig -- foundational text on typographic principles and hierarchy
- [Grid Systems in Graphic Design](https://www.amazon.com/Grid-Systems-Graphic-Design-Communication/dp/3721201450?tag=wondelai00-20) by Josef Muller-Brockmann -- the definitive work on grid-based composition
- [The Elements of Typographic Style](https://www.amazon.com/Elements-Typographic-Style-Version-4-0/dp/0881792128?tag=wondelai00-20) by Robert Bringhurst -- the typographer's guide to rhythm, proportion, and craft
- [Interaction of Color](https://www.amazon.com/Interaction-Color-50th-Anniversary-Edition/dp/0300179359?tag=wondelai00-20) by Josef Albers -- essential reading on color perception and contrast
- [Layout Essentials: 100 Design Principles for Using Grids](https://www.amazon.com/Layout-Essentials-Design-Principles-Using/dp/1592537073?tag=wondelai00-20) by Beth Tondreau -- practical grid-based layout principles

## About This Guide

This skill synthesizes award-site styling techniques observed in showcases from digital agencies including **Locomotive** (Montreal), **Studio Freight** (New York), **AREA 17** (New York/Paris), **Active Theory** (Los Angeles), **Hello Monday** (Copenhagen/New York), Dogstudio, Tonik, Instrument, and Resn, mapped onto Awwwards' published evaluation categories (Design 40%, Usability 30%, Creativity 20%, Content 10%). It is an agency showcase synthesis, not based on a book titled *Top Design*.
