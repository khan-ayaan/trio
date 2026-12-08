---
name: ux-heuristics
description: 'Evaluate and improve interface usability using heuristic analysis. Use when the user mentions "usability audit", "users are confused", "form usability", "navigation problems", "Nielsen heuristics", "cognitive walkthrough", or "is this easy to use". Also trigger when reviewing a design for usability issues, improving form-completion rates, or evaluating information architecture and navigation. Covers Krug''s laws, Nielsen''s 10 heuristics, severity ratings, dark-pattern recognition, and accessibility. For visual design fixes, see refactoring-ui. For conversion-focused audits, see cro-methodology.'
license: MIT
metadata:
  author: wondelai
  version: "1.6.0"
  changes: "Fact-checked and edited for Trio, 2026-12"
---

# UX Heuristics Framework

Practical usability principles from Steve Krug and Jakob Nielsen for evaluating and improving user interfaces. Krug observes that visitors typically scan pages for matching cues rather than reading carefully, pick the first plausible option (satisficing) rather than optimizing, and work out controls by trial and error rather than reading manuals.

## Core Principle

Steve Krug's first law—"Don't make me think"—holds that a page should be self-evident so users understand what it is and how to use it at a glance. When true self-evidence isn't practical (for complex or unfamiliar concepts), Krug allows pages to be self-explanatory, taking only a brief look to understand. Design for scanning, satisficing, and trial-and-error use rather than forcing needless mental effort.

## Scoring (rule of thumb, not from the book)

**Goal: 10/10** *(this 10-point scoring rubric and its bands are a skill rule of thumb, not from Krug or Nielsen)*. Audit the interface, rate every issue on Nielsen's 0–4 severity scale below, then score the interface from its Quick Diagnostic results: start at 10 and subtract per failed diagnostic row, weighted by the worst severity it triggers (catastrophic/major rows cost ~2, minor/cosmetic ~1). Bands: **9-10** = no severity-3+ issues and ≤1 failed diagnostic row; **6-8** = some major issues or several failed rows; **3-5** = a catastrophic issue or many failed rows; **≤2** = core tasks blocked. Always state the current score, the highest-severity issues, and the specific fixes needed to reach 10/10.

## Krug's Usability Principles

Laws 1-3 summarize Steve Krug's Three Laws of Usability; #4, the Trunk Test, is his navigation orientation check.

### 1. Don't Make Me Think

**Core concept (Krug's First Law):** Every question mark that pops into a user's head adds cognitive load and distracts from the task.

**Why it works:** Users are on a mission — they don't want to puzzle over labels or decode clever marketing language. The less thinking required, the more likely they complete the task.

**Key insights:**
- Clever names lose to clear names every time
- Marketing-speak creates friction; plain language removes it
- Unfamiliar categories force users to stop and interpret
- Ambiguous links and buttons cause hesitation

**Product applications:**

| Context | Application | Example |
|---------|-------------|---------|
| **Navigation labels** | Self-evident names | "Get directions" not "Calculate route to destination" |
| **CTAs** | Action verbs users understand | "Sign in" not "Access your account portal" |
| **Error states** | Tell users what to do next | "Check your email format" not "Validation error" |

**Copy patterns:**
- Action-oriented buttons: verb + noun ("Create account", "Download report")
- Avoid jargon: "Save" not "Persist", "Remove" not "Disassociate"
- If a label needs explanation, simplify the label

**Ethical boundary:** Clarity should serve users — never use plain language as a veneer to hide unfavorable terms.

See: [references/krug-principles.md](references/krug-principles.md) when you need the full Krug method — scanning/satisficing/muddling psychology, the goodwill reservoir, homepage and tagline guidance, and the $0 usability-testing protocol (how many users, the test script).

### 2. Judge Clicks by Effort, Not Count (Krug's Second Law)

**Core concept:** Steve Krug argues that click count matters far less than how easy and unambiguous each step feels. Users rarely quit merely because a path takes several clicks; they abandon when choices feel unclear or erode confidence.

**Why it works:** Cognitive effort per click matters more than raw click totals. Unlike strict three-step caps, Krug's guidance evaluates navigation by effort rather than step count.

**Key insights:**
- Each click should feel obvious, low-effort, and confidence-building
- Krug roughly equates three easy, unambiguous clicks with one click that requires thinking and deliberation
- Clear, descriptive categories beat cramped menus with vague labels

**Product applications:**

| Context | Application | Example |
|---------|-------------|---------|
| **Checkout flows** | Make each step obvious | Clear step indicators with descriptive labels |
| **Settings** | Clear categories over flat lists | "Account > Security > Change password" (3 confident clicks) |
| **Onboarding** | Small, clear steps | Wizard with one clear action per step |

**Copy patterns:**
- Progress indicators: "Step 2 of 4: Shipping details"
- Confirmations at each step: "Great, your email is verified. Now let's set up your profile."
- Clear link text: "View all running shoes" not "Click here"

**Ethical boundary:** Never use extra steps to bury cancellation flows — every click should move users toward their goal, not away from it.

### 3. Cut Unneeded Words Aggressively (Krug's Third Law)

**Core concept:** Krug advises cutting roughly half the words on a page and then trimming half of what remains. Removing excess copy makes useful content stand out and speeds up scanning.

**Key insights:**
- Happy-talk ("Welcome to our website!") wastes space
- Redundant instructions that repeat what the UI already shows should be cut (keep brief contextual guidance only where genuine complexity warrants it)
- "Please" and "Kindly" and polite fluff add noise
- Shorter pages mean less scrolling and faster scanning

**Product applications:**

| Context | Application | Example |
|---------|-------------|---------|
| **Landing pages** | Cut welcome copy, lead with value | Remove "Welcome to..." paragraphs |
| **Error messages** | State problem and fix, nothing more | "Password too short (min 8 chars)" |
| **Empty states** | Action-oriented, minimal | "No results. Try a different search." |

**Copy patterns:**
- Before: "Please kindly note that you will need to enter your password in order to proceed to the next step." → After: "Enter your password to continue."
- Before: "We've received your message and will get back to you as soon as possible." → After: "Message sent. We'll reply within 24 hours."

**Ethical boundary:** Brevity must not omit critical information — concise disclosures for pricing, terms, and data usage are a user right.

### 4. The Trunk Test

**Core concept:** Krug's orientation check imagines dropping a user onto any random page inside a site—they should quickly recognize what site it is, which page they are on, what the major sections and local options are, where they sit in the site hierarchy, and where to search.

**Why it works:** Good navigation gives constant orientation. Users who can't tell where they are feel lost and leave.

Apply it as the navigation check: page titles must match the link the user clicked, a "you are here" indicator (highlighted nav item, bold breadcrumb) must be present, and section headings must orient ("Your Account > Billing" not just "Settings").

**Ethical boundary:** Navigation labels must honestly represent site structure — never use misleading labels to funnel users into marketing pages.

See: [references/krug-principles.md](references/krug-principles.md) when running the Trunk Test or designing navigation — it maps each of the six questions to the page element that answers it, plus breadcrumb and permanent-navigation rules.

## Jakob Nielsen's 10 Usability Heuristics

Summarized in plain words from Jakob Nielsen's 10 usability heuristics for interface design.

### 1. Visibility of System Status
Keep users informed through prompt, clear feedback. Every action needs visible acknowledgment—progress bars for uploads, status messages on form submission (`role="status"` or `aria-live="polite"` for screen readers), and skeleton screens for loading. Silent failures erode trust. Copy pattern: "Saving..." → "Saved".

### 2. Match Between System and Real World
Use terms and ordering familiar to users rather than internal system language: "Sign in" not "Authenticate", "Search" not "Query", and natural sequences (street → city → state → postal code).

### 3. User Control and Freedom
Give users clear ways to cancel, back out, or exit unwanted states, and never hijack browser Back history. Prefer undo wherever an action can be reversed; reserve confirmation dialogs for irreversible or high-consequence actions, since users click past routine "Are you sure?" prompts without reading.

### 4. Consistency and Standards
Keep wording, visual cues, and behavior uniform internally and aligned with common web conventions (such as a top-left logo linking home and predictable search placement). Use one term per concept—"Projects" everywhere, never mixed with "Workspaces."

### 5. Error Prevention
Design out errors before they happen using constrained inputs (such as date pickers), helpful defaults, inline validation, and warnings before discarding unsaved work. Guard against both accidental slips and misunderstandings.

### 6. Recognition Rather Than Recall
Minimize memory load by keeping objects, actions, and options visible instead of forcing users to remember details across screens. Use breadcrumbs, recent searches, pre-filled fields, and descriptive labels so recognition replaces memorization.

### 7. Flexibility and Efficiency of Use
Support both newcomers and experienced users with keyboard shortcuts, bulk actions, saved searches, and command palettes (`Cmd+K`), while using progressive disclosure to keep default screens simple.

### 8. Aesthetic and Minimalist Design
Every element must earn its place—extra information and controls compete with what matters for the user's current task. Show what is needed now, hide secondary details, and highlight one primary CTA per view.

### 9. Help Users Recognize, Diagnose, and Recover from Errors
Write error messages in plain language explaining what happened, why, and how to fix it ("Connection failed" not "ECONNREFUSED"; "Password must be at least 8 characters" not "Invalid"). Never blame the user, preserve their input, and link errors directly to invalid fields.

### 10. Help and Documentation
While an interface should ideally work without manuals, Nielsen notes that complex tools or specialized tasks may legitimately need help—allowing brief contextual instruction aligns with Norman rather than treating any need for help as failure. Keep help searchable, task-focused ("How to..." steps), and contextual (inline hints or keyboard- and touch-accessible explanations near controls).

See: [references/nielsen-heuristics.md](references/nielsen-heuristics.md) when auditing against a specific heuristic — it expands each of the 10 into good-implementation / common-violation / severity tables with copy patterns and ethical boundaries.

## Severity Rating Scale

Rate each issue found in an audit using Jakob Nielsen's 0–4 severity scale *(Priority labels are a practical rule of thumb, not from Nielsen)*:

| Severity | Rating | Description | Priority |
|----------|--------|-------------|----------|
| **0** | Not a problem | Disagreement, not usability issue | Ignore |
| **1** | Cosmetic | Minor annoyance, low impact | Fix if time |
| **2** | Minor | Causes delay or frustration | Schedule fix |
| **3** | Major | Significant task failure | Fix soon |
| **4** | Catastrophic | Prevents task completion | Fix immediately |

Weigh Nielsen's three factors: **frequency** (how often it occurs), **impact** (how hard it is for users to overcome), and **persistence** (one-time hurdle or repeated obstacle).

See: [references/audit-template.md](references/audit-template.md) when running a full heuristic evaluation — a structured per-screen template that captures issues, severity, and recommended fixes in a consistent format.

## Common Mistakes (rule of thumb, not from the book)

| Mistake | Why It Fails | Fix |
|---------|-------------|------|
| **Mystery meat navigation** | Icons without labels or accessible names force guessing | Add visible text labels alongside icons; for icon-only buttons, add an HTML accessible name (`aria-label` or visually hidden text) and keyboard/touch-accessible tooltips |
| **Unstructured choices** | Long flat lists slow scanning and increase decision friction | Group related choices into clear categories and use progressive disclosure |
| **No "you are here" indicator** | Users feel lost in the hierarchy | Highlight current section in nav and breadcrumbs |
| **No inline validation** | Submit, error, scroll cycle frustrates | Validate on blur with specific messages linked to fields |
| **Unclear required fields** | Users confused about what's mandatory | Mark required fields clearly (or mark optional when most are required) using text, not color alone |
| **Wall of text** | Nobody reads dense paragraphs | Break up with headings, bullets, whitespace |
| **Jargon in labels** | Users don't speak your internal language | User-test all labels, use plain language |
| **No loading indicators** | Users think the system is broken | Show spinner, progress bar, or skeleton screen |
| **Tiny tap targets** | Touch and pointer users misclick constantly | Meet WCAG 2.2 AA minimum target size of 24×24 CSS px (with exceptions); aim for 44×44 CSS px as a recommended comfortable touch size |
| **Hover-only information** | Mobile, touch, and keyboard users miss it | Don't hide critical info behind hover; test with keyboard (`Tab`, `Enter`/`Space`, `Escape`) and touch |
| **No undo** | Users afraid to take any action | Prefer undo wherever reversal is possible; confirm only when an action is irreversible |
| **Poor error messages** | "Invalid input" tells users nothing | Explain what's wrong, how to fix it, and announce updates (`role="alert"` / `aria-live`) |
| **Low contrast text** | Unreadable for low-vision and sunlit users | Meet WCAG 2.2 AA minimums: 4.5:1 for normal text, 3:1 for large text (24 CSS px regular or ~18.7 CSS px bold) and UI parts |
| **Fails keyboard or 200% zoom** | Keyboard-only and low-vision users get blocked | Test full keyboard flow (`Tab`, `Shift+Tab`, `Enter`, `Escape`) and 200% browser zoom without clipped UI |
| **Inconsistent nav location** | Users can't find navigation | Fixed position, same place on every page |
| **Broken back button** | Violates the browser contract | Never hijack or break browser history |

See: [references/wcag-checklist.md](references/wcag-checklist.md) when auditing web accessibility (HTML accessible names, contrast, 24×24 CSS px target size, keyboard, screen-reader announcements, 200% zoom, focus). See [references/cultural-ux.md](references/cultural-ux.md) when designing for global audiences — RTL layouts, color meanings, form/name/date conventions, and localization pitfalls.

## Quick Diagnostic (rule of thumb, not from the book)

| Question | If No | Action |
|----------|-------|--------|
| Can I tell what site/page this is immediately? | Users are lost | Add clear logo, page title, breadcrumbs |
| Is the main action obvious? | Users don't know what to do | Visual hierarchy, single primary CTA |
| Is the navigation clear? | Users can't find their way | Apply the Trunk Test, add "you are here" indicators |
| Can I find the search? | Goal-driven users are blocked | Visible search box in header |
| Does the system show what's happening? | Users lose trust and re-click | Loading states, status announcements (`role="status"`), progress |
| Are error messages helpful? | Users get stuck | Plain language with a specific fix linked to the field |
| Can users undo, cancel, or go back? | Users are afraid to act | Prefer undo where reversible; confirm only irreversible actions; keep Back working |
| Does it work without hover or a mouse? | Mobile/keyboard users excluded | Test touch and keyboard (`Tab`, `Enter`, `Escape`); no hover-only content |
| Do all interactive elements have accessible labels? | Users guess at icons; screen readers miss tooltip-only labels | Prefer visible text labels; if icon-only, add an HTML accessible name (`aria-label` or visually hidden text) and verify tooltips work on keyboard focus and touch |
| Does anything make me stop and think "huh?" | Cognitive load too high | Simplify confusing labels/flows; keep brief contextual help only where complexity warrants it |

## Heuristic Conflicts (rule of thumb, not from the book)

Heuristics sometimes contradict each other. When they do:
- **Simplicity vs. Flexibility**: use progressive disclosure
- **Consistency vs. Context**: consistent patterns, contextual prominence
- **Efficiency vs. Error Prevention**: prefer undo wherever reversal is possible; use confirmation dialogs only when an action is irreversible or high-consequence
- **Discoverability vs. Minimalism**: primary actions visible, secondary hidden

See: [references/heuristic-conflicts.md](references/heuristic-conflicts.md) when two heuristics pull in opposite directions and the four rules above don't settle it — resolution frameworks with worked trade-off examples.

## Dark Patterns Recognition

Dark patterns violate heuristics deliberately to manipulate users: forced continuity (hard to cancel), roach motel (easy in, hard out), confirmshaming (guilt-based options), hidden costs (surprise fees at checkout).

See: [references/dark-patterns.md](references/dark-patterns.md) when you suspect a design manipulates rather than serves users — the complete taxonomy, ethical alternatives, and relevant regulations.

## When to Use Each Method (rule of thumb, not from the book)

*(Time estimates below are practical rules of thumb, not from Krug or Nielsen.)*

| Method | When | Time | Findings |
|--------|------|------|----------|
| Heuristic evaluation | Before user testing | 1-2 hours | Major violations |
| User testing | After heuristic fixes | 2-4 hours | Real behavior |
| A/B testing | When optimizing | Days-weeks | Statistical validation |
| Analytics review | Ongoing | 30 min | Patterns and problems |

## Further Reading

Based on usability principles developed by Steve Krug and Jakob Nielsen, plus WCAG 2.2 accessibility standards:

- [*"Don't Make Me Think, Revisited"*](https://www.amazon.com/Dont-Make-Think-Revisited-Usability/dp/0321965515?tag=wondelai00-20) by Steve Krug ([sample pages](https://ptgmedia.pearsoncmg.com/images/9780321965516/samplepages/0321965515.pdf))
- [*"Rocket Surgery Made Easy"*](https://www.amazon.com/Rocket-Surgery-Made-Easy-Yourself/dp/0321657292?tag=wondelai00-20) by Steve Krug (DIY usability testing)
- [*"10 Usability Heuristics for User Interface Design"*](https://www.nngroup.com/articles/ten-usability-heuristics/) by Jakob Nielsen (Nielsen Norman Group)
- [*"How Chunking Helps Content Processing"*](https://www.nngroup.com/articles/chunking/) (Nielsen Norman Group on memory chunking vs. arbitrary 7-item limits)
- [*WCAG 2.2*](https://www.w3.org/TR/WCAG22/) and [*Understanding Contrast (Minimum)*](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum) (W3C)

## About the Author

**Steve Krug** is a usability consultant whose *Don't Make Me Think* (2000, revised 2014) is the most widely read book on web usability. He demonstrated that usability testing doesn't require a lab or large budget — just watching a few real users try to accomplish tasks.

**Jakob Nielsen, PhD** is co-founder of the Nielsen Norman Group and author of the 10 Usability Heuristics (1994), still the most-used framework for heuristic evaluation worldwide. *The New York Times* called him "the guru of Web page usability."
