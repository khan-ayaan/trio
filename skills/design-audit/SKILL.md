---
name: design-audit
description: 'Usability-first design audit of a web page or app, based on nine design books (Krug, Norman, Refactoring UI, web typography, microinteractions, Lean UX and others). Walks real tasks in a browser at desktop and mobile widths, checks accessibility first, and reports at most 15 observed findings with fixes. Use when the user asks for a design audit, a UX or usability review, "audit my site", "polish the design", or "is this easy to use". For "does it look AI-generated" on its own, oxfords is the better fit; this skill calls oxfords for that part when it is installed.'
license: MIT
metadata:
  author: Trio
  based_on: wondelai
  changes: "Created for Trio, 2026-12; v2 after real-world test"
---

# Design Audit

Structured UI/UX audit workflow for web pages and apps. Based on wondelai's design skills (MIT); see [LICENSE-wondelai](LICENSE-wondelai).

## Workflow

Run these 6 steps in order. Do not skip browser inspection or edit code before user approval.

### Step 1: Open in a real browser at 1440 px, 390 px, and 320 px

- Pick 2–3 real tasks a user does on this site (for example: create, edit, export) and walk each one end to end. Findings must come from these tasks, not only from the first screen. When a task downloads a file or opens the print dialog, stop at that step and ask the user before clicking, or check it from the code and mark the finding as `from code`.
- Open the page in a real browser at desktop (**1440 px**), mobile (**390 px**), and **320 CSS px** width (WCAG 1.4.10 reflow: no horizontal scrolling for normal content).
- Inspect rendered layout, computed colors and sizes, keyboard navigation, focus states, interactive error/status behavior, and 200% zoom resilience rather than auditing static source files alone. Browser zoom can't always be scripted. Emulate it with a viewport at half the width and height (720×450 for 1440×900).
- If the app has a light/dark or theme setting, check both modes.
- Capture **before** screenshots at `1440 px`, `390 px`, and `320 px` for Step 6.

### Step 2: Run skill checks in exact order

Run checks from the core skills in this exact order and record which skill each finding comes from. Read only the `books/<name>/SKILL.md` sections you need for what is on the page. Mandatory: if the page has charts or tables, read `books/refactoring-ui/references/data-visualization.md`. Everything else is optional.

1. `ux-heuristics` (`books/ux-heuristics/SKILL.md`) — scannability, information scent, effort per click, Back/navigation behavior, form usability, and severity ratings.
2. `design-everyday-things` (`books/design-everyday-things/SKILL.md`) — affordances, signifiers, constraints, feedback, conceptual models, error prevention/recovery, and status messages.
3. `refactoring-ui` (`books/refactoring-ui/SKILL.md`) — visual hierarchy, grayscale/blur checks, spacing/type/color scales, depth/shadows, and composition.
   - Charts and tables: axis ticks, colour per series (not per bar), alignment of numbers (right-aligned, tabular figures), from `books/refactoring-ui/references/data-visualization.md`.
4. `web-typography` (`books/web-typography/SKILL.md`) — body size, measure, line height, hierarchy contrast, fallback fonts, `crossorigin` font preloads, and 200% zoom.
5. `microinteractions` (`books/microinteractions/SKILL.md`) — triggers, rules, feedback, loops/modes, keyboard focus, and screen-reader status announcements (`aria-live` or `role="status"`).
6. `steve-jobs-design-review` (`books/steve-jobs-design-review/SKILL.md`) — ruthless focus, cutting clutter, end-to-end coherence across cold start, offline, and failure states.

Use these three skills **only** in their narrow scope:
- `lean-ux` (`books/lean-ux/SKILL.md`) — use **only** to answer "what should we test next" (assumptions, hypotheses, experiments).
- `top-design` (`books/top-design/SKILL.md`) — use **only** for marketing or landing pages (never app screens, forms, or dashboards).
- `ios-hig-design` (`books/ios-hig-design/SKILL.md`) — use **only** for native iOS apps (for web pages, use plain-web checks rather than native iOS rules).

### Step 3: AI-look pass

**AI-look pass.** If the `oxfords` skill is installed, run its review for the AI-generated look (stock framework palettes such as default Tailwind colours, default fonts, generic dashboard layout) and add its findings with `oxfords` in the skill column. If it isn't installed, check those three things yourself.

### Step 4: Resolve conflicts by priority order

When two skills disagree, this priority order wins:

1. **Accessibility (WCAG 2.2 AA)**
2. **Usability (Krug, Norman)**
3. **Visual (Refactoring UI, typography)**
4. **Standing out (microinteractions, top-design)**

The accessibility parts of microinteractions (keyboard focus, `aria-live`/`role="status"` announcements) rank as accessibility (1). Its motion and delight parts rank as standing out (4).

Apply these concrete tie-breakers:

- **Contrast & target size (WCAG 2.2 AA):** Require **4.5:1** contrast for normal text, and **3:1** for large text (**24 CSS px** regular, or **~18.7 CSS px** bold) and UI parts. Minimum target size is **24x24 CSS px** (with WCAG exceptions); **44x44 CSS px** is a recommended comfortable size, not the baseline minimum. Reject muted grays or low opacities that fail these ratios.
- **Form labels:** Keep editable form labels readable and tied to their input. De-emphasize labels (smaller, lighter, or uppercase-small) **only on read-only data displays** (metrics, summary pairs, table headers).
- **Destructive actions & disabled submit:** Prefer **undo** where reversal is possible; require confirmation only when reversal isn't possible. Disabled submit buttons must say why they are disabled.
- **Clicks & early prototypes:** Judge clicks by effort (Krug), not raw step count (do not enforce a fixed three-step cap). For early discovery questions in `lean-ux`, a **paper prototype** counts as valid evidence.
- **Marketing-only styling:** top-design allows display type ratios of up to 10:1 and expressive fonts, as an option for marketing pages only. Expressive hover/scroll motion also applies **only to marketing or landing pages**, never app screens. Reserve rich motion for infrequent, high-impact moments so routine tasks stay fast and clear.

### Step 5: Report at most 15 findings, worst first

Present **at most 15 findings**, ordered by severity, highest first (with accessibility and broken tasks before usability, visual polish, and distinctiveness when tied), using a markdown table with these exact columns:

| severity | page area | problem | which skill | fix |
|----------|-----------|---------|-------------|-----|
| `<0–4>` | `<element / section (1440 px, 390 px, or 320 px)>` | `<concrete issue observed on the page>` | `<skill name>` | `<specific change to make>` |

Rules for the table:
- `severity` uses 0–4 (4 = blocks a task, 3 = major, 2 = minor, 1 = cosmetic, 0 = not a problem; this is Nielsen's severity scale as described in `books/ux-heuristics/SKILL.md`). Order rows by severity, highest first.
- Every finding in the table must be something **actually observed on the page**, never a general rule. Problems you can only see in the code go in a short 'From code, not observed' list below the table.
- Allowed values for `which skill`: the nine book names (`ux-heuristics`, `design-everyday-things`, `refactoring-ui`, `web-typography`, `microinteractions`, `steve-jobs-design-review`, `lean-ux`, `top-design`, `ios-hig-design`), `oxfords`, or `WCAG 2.2` (for contrast, target size and reflow checks that come from the tie-breakers).
- If `lean-ux` applies, put 1-3 short "what should we test next" items in a brief note below the table rather than inside the defect rows.

### Step 6: Fix only after approval, then show before/after screenshots

- **Stop after the table** and wait for the user to say which findings to fix. Do not edit files until the user confirms.
- After applying only the approved fixes, re-open the page in the real browser at **1440 px**, **390 px**, and **320 px** and verify the fixes resolved the issues without regressions.
- Show **before and after screenshots at all three widths (`1440 px`, `390 px`, and `320 px`)**.
