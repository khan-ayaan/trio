---
name: microinteractions
description: 'Design the small details -- triggers, rules, feedback, loops and modes -- that separate good products from great ones. Use when the user mentions "microinteraction", "button feedback", "loading state", "toggle design", "animation detail", "state transitions", "input feedback", "the interface feels dead", "make the UI feel responsive", or "add polish to interactions". Also trigger when designing form-validation responses, progress indicators, confirmation dialogs, or any element where the user expects immediate feedback. Covers trigger design, state rules, feedback mechanisms, and progressive loops. For overall UI polish, see refactoring-ui. For affordance design, see design-everyday-things.'
license: MIT
metadata:
  author: wondelai
  version: "1.4.1"
  changes: "Fact-checked and edited for Trio, 2026-12"
---

# Microinteractions Framework

Design the tiny, contained product moments users touch every day -- toggles, password fields, loading indicators, pull-to-refresh, like buttons. Based on Dan Saffer's four-part structure (Trigger, Rules, Feedback, Loops & Modes), this framework turns invisible details into the polish that separates forgettable products from beloved ones.

## Core Principle

**As Dan Saffer observes in *Microinteractions*, small interaction details often decide whether people merely tolerate a product or genuinely enjoy using it.** A microinteraction is a single-purpose moment -- changing a setting, syncing data, or picking a password -- that users feel even when they rarely notice it consciously. In Saffer's framework, every microinteraction has four parts: a Trigger starts it, Rules govern what happens, Feedback shows what is happening, and Loops & Modes shape how it behaves over time.

## Scoring `(rule of thumb, not from the book)`

**Goal: 10/10** `(rule of thumb, not from the book)`. Score by how many of the 8 Quick Diagnostic rows apply and pass — `score = round(passed / applicable × 10)` `(rule of thumb, not from the book)`, then read the band:
- **9-10** = passes all applicable rows: discoverable keyboard-accessible trigger with visible states (including focus), simple predictable rules, immediate feedback (target under 100ms, `(rule of thumb, not from the book)`) scaled to event significance with screen-reader announcements, adaptive loops where helpful (a simple toggle can pass without evolving across uses), mode-free or mode-visible, learnable without help.
- **5-6** = 4-5 rows pass: it works but has a generic feel -- e.g. feedback exists but is uniform, or the trigger lacks distinct focus/state indicators.
- **<=3** = 2 or fewer rows pass: missing feedback, invisible/keyboard-inaccessible triggers, or hidden modes that break trust.

Always state the current score, which diagnostic rows failed, and the specific fix for each.

## The Microinteraction Structure

Six areas of focus for designing world-class microinteractions. See [references/case-studies.md](references/case-studies.md) when you want a full four-part breakdown of a real pattern -- form submission, toggle/switch, pull-to-refresh, loading states, and notifications, each from first use through edge cases.

### 1. Triggers

**Core concept:** The trigger initiates a microinteraction -- manual (tap, click, swipe, voice command) or system-initiated (time, location, incoming data, error state). It is the front door of every microinteraction.

**Why it works:** A trigger's prominence and labeling set the user's expectation before they act -- a button that reads "Delete" in red signals an irreversible, high-stakes outcome, so feedback that follows feels predictable rather than surprising.

**Key insights:**
- A trigger must communicate three things: that it exists, what it does, and what state it is in
- Match trigger prominence to action importance -- high-stakes actions need prominent triggers
- Pair invisible triggers (gestures, shake, proximity) with a visible, keyboard-operable alternative for discoverability
- Make trigger states -- default, hover, keyboard focus (`:focus-visible`), active, disabled, loading -- visually distinct, with >=4.5:1 text contrast, an HTML accessible name, keyboard operation, and at least a 24×24 CSS px target (WCAG 2.2, 2.5.8; smaller targets pass if they have enough spacing, or if an equivalent larger control exists, or for inline text links); 44×44 CSS px recommended comfortable size. Each control's boundary and its current state indicator (for example a checked mark or the 'on' position) need 3:1 contrast against adjacent colours (WCAG 2.2, 1.4.11). Inactive (disabled) controls are exempt.

**Product applications:**

| Context | Application | Example |
|---------|-------------|---------|
| **Toggle controls** | Manual trigger with binary state | Web: `<button role="switch" aria-checked="true/false">` or `<input type="checkbox">` (click, tap, or Space; visible `:focus-visible`); iOS: tap switch |
| **Pull-to-refresh** | Hidden gesture with visible affordance | Touch pull past threshold paired with a visible, keyboard-focusable Refresh `<button>` on web |
| **System alerts** | System trigger on condition met | Low battery notification at 20% threshold; web status banner announced via `role="status"` |

**Ethical boundary:** Never hide critical triggers behind gestures, hover-only reveals, or invisible interactions without a visible, keyboard-accessible fallback.

See: [references/trigger-design.md](references/trigger-design.md) for trigger affordances, states, placement, and reducing trigger complexity.

### 2. Rules

**Core concept:** Rules define what happens once a microinteraction is triggered -- the sequence of events, constraints, processing, and ending. Users never see rules directly, but they feel when rules are wrong.

**Why it works:** Rules create the mental model users build about how the interaction works. Consistent rules that match expectations feel natural; violations -- a toggle that does not toggle, a slider that jumps in value -- destroy trust.

**Key insights:**
- Define the goal of the microinteraction first, then derive rules from it
- Match existing mental models and platform conventions
- Constrain inputs to prevent errors: limit character counts, set value ranges, enforce formats
- Handle edge cases explicitly: zero, maximum, repeated triggers, interruption

**Product applications:**

| Context | Application | Example |
|---------|-------------|---------|
| **Password strength** | Rules evaluate input in real-time | Meter updates as user types; color shifts red to green |
| **Character counter** | Rule constrains and shows remaining | Twitter/X: counter decreases, turns red at limit |
| **Undo action** | Rule sets time window for reversal | Gmail "Undo send" supports a selectable delay up to 30 seconds maximum ([Gmail Help](https://support.google.com/mail/answer/2819488)) |

**Ethical boundary:** Keep rules transparent and predictable -- never hide rules that manipulate behavior, such as making unsubscribe harder than subscribe.

See: [references/rules-and-state.md](references/rules-and-state.md) for state management, constraints, error states, and edge cases.

### 3. Feedback

**Core concept:** Feedback communicates the rules to the user, answering "What is happening right now?" -- visually (color, animation, movement), aurally (clicks, chimes), or haptically (vibration). Show only what matters: minimal, meaningful, contextual.

**Why it works:** Without feedback, users cannot tell if their action registered or the system is working, so they retap, abandon, or distrust the result. Feedback is what converts an invisible system state into a perceived response.

**Key insights:**
- Feedback must be immediate -- target under 100ms for direct manipulation `(rule of thumb, not from the book)` (matches Jakob Nielsen's 0.1 s response limit)
- Use the least noticeable feedback that still communicates, and prefer animating existing elements (the button itself, not a separate toast)
- Scale feedback to event significance: small action = small feedback, big result = big feedback
- Visual feedback is primary (meeting WCAG 2.2 contrast: 4.5:1 text, 3:1 large text at 24 CSS px regular or ~18.7 CSS px bold and UI state changes), paired with screen-reader announcements (`aria-live="polite"` or `role="status"` for status updates, `role="alert"` for urgent errors, and native states like `aria-checked`; [WCAG status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)); audio and haptic are supplementary, never the only channel
- Progress indicators reduce perceived wait time even when actual time is unchanged (check 200% zoom and `prefers-reduced-motion`)

**Product applications:**

| Context | Application | Example |
|---------|-------------|---------|
| **Button press** | Visual + programmatic state change | Button depresses, text becomes "Saving...", `aria-live="polite"` / `role="status"` announces completion |
| **Form validation** | Inline feedback as user types | Green checkmark + valid text next to email field (not color alone) |
| **Error state** | Contextual error near the source | Red border + icon + "Password must be 8+ characters". Tie each validation error to its field with `aria-describedby` and set `aria-invalid="true"`. Use `role="alert"` only to announce a summary of errors, not as the link between an error and its field. |

**Ethical boundary:** Keep feedback honest -- no fake progress bars, manipulative countdowns, or deceptive completion percentages.

See: [references/feedback-patterns.md](references/feedback-patterns.md) for feedback channels, timing, and preventing overload.

### 4. Loops and Modes

**Core concept:** Loops are the meta-rules over time -- does the interaction change after the 100th use, expire, adapt? Modes are forks in the rules where the same control temporarily behaves differently (edit mode vs. view mode).

**Why it works:** Thoughtful loops let microinteractions mature gracefully -- reducing friction for power users while staying discoverable for new ones. Modes, used sparingly, let one control serve multiple purposes without cluttering the interface.

**Key insights:**
- Open loops continue until explicitly stopped (a repeating alarm); closed loops run once and end (a timer)
- Long loops change the interaction over time: first use shows a tooltip; the 50th does not
- Progressive reduction: strip away scaffolding as users demonstrate mastery (optional -- simple controls like a toggle work fine without evolving across uses)
- Modes are dangerous -- they violate "same action, same result"; minimize them and make the current mode highly visible (Caps Lock indicator, edit banner)

**Product applications:**

| Context | Application | Example |
|---------|-------------|---------|
| **Onboarding tooltips** | Long loop removes hints after N uses | First 3 sessions show "Swipe to archive"; then stop |
| **Alarm clock** | Open loop repeats until disabled | Fires every weekday at 7am until toggled off |
| **Text editing** | Mode: view vs. edit | Banner reads "Editing" with a "Done" button to exit |

**Ethical boundary:** Loops should benefit the user, not the business -- never adapt loops to ramp up notifications or make opt-outs progressively harder.

See: [references/loops-modes.md](references/loops-modes.md) for long loops, mode errors, and progressive complexity.

### 5. Signature Moments

**Core concept:** A signature moment is a microinteraction so distinctive it becomes part of the product's identity -- such as the Facebook Like (Dan Saffer's example; [Saffer's feedback excerpt](https://articles.centercentre.com/feedback_illuminates_the_rules/)), slide-to-unlock, or Slack's loading messages. Aiming for one or two signature moments per product rather than decorating every control is a practical guideline `(rule of thumb, not from the book)`.

**Why it works:** Signature moments create emotional memory and make products feel crafted rather than assembled. They are what users demonstrate first when describing your product to others.

**Key insights:**
- Place signature moments on visible, meaningful interactions -- not buried settings -- while keeping rich motion reserved for infrequent, high-impact events so frequent actions stay fast and unobtrusive (respect `prefers-reduced-motion`)
- Functional first, delightful second -- never sacrifice usability for novelty
- Animation, sound, and copy are the three most common tools
- Align with brand personality: playful brands get playful moments
- Apply the removal test: if users would not miss it, it is decoration, not signature

**Product applications:**

| Context | Application | Example |
|---------|-------------|---------|
| **Social reaction** | Responsive feedback to engagement | Facebook Like (Dan Saffer's example): immediate visual and social state confirmation |
| **Loading state** | Branded waiting experience | Slack: rotating quotes during load |
| **Completion** | Celebratory confirmation (infrequent milestone) | Brief, skippable milestone checkmark animation that never blocks input |

**Ethical boundary:** Never block input or the next step behind a non-skippable celebration animation -- let the user click, tap, or press a key to proceed immediately, and honor `prefers-reduced-motion`.

See: [references/signature-moments.md](references/signature-moments.md) for when to invest and making mundane interactions delightful.

### 6. Reducing and Simplifying

**Core concept:** The best microinteraction is barely noticed because it is so simple and fast. Reduce (fewer options, steps, decisions), then simplify what remains until it feels effortless.

**Why it works:** Every option, field, and decision adds cognitive load -- users do not want to configure a toggle, they want it to work. The most elegant microinteractions have zero configuration, one action, and immediate results.

**Key insights:**
- If a microinteraction needs instructions, it is too complex
- Remove options with smart defaults -- pick the best choice and commit to it
- Collapse multi-step interactions into a single action where possible
- Use progressive disclosure: show simple first, reveal complexity only on request
- Keep rule count proportional to frequency of use: common actions need few rules

**Product applications:**

| Context | Application | Example |
|---------|-------------|---------|
| **Smart defaults** | Eliminate configuration | Camera app opens in photo mode, not settings |
| **Single action** | One tap replaces multi-step flow | Double-tap to like instead of menu + select reaction |
| **Anticipatory design** | Predict and pre-fill | Shipping form fills city and state from ZIP code |

**Ethical boundary:** A "smart default" must serve the user, not the business -- never pre-check marketing opt-ins, paid add-ons, or data-sharing as the default choice.

## Common Mistakes

| Mistake | Why It Fails | Fix |
|---------|-------------|------|
| **No feedback on action** | Users cannot tell if their click, tap, or keypress registered | Add immediate visual state change and `aria-live` / `role="status"` update where appropriate |
| **Overdesigning simple moments** | Complex animations slow frequent actions | Reserve rich animation for infrequent, high-impact moments (do not override with blanket hover motion on every link/card; honor `prefers-reduced-motion`) |
| **Ignoring edge cases** | Interaction breaks at zero, max, or double-click | Map every state: empty, loading, partial, full, error, disabled, focus |
| **Invisible triggers** | Users cannot discover functionality | Pair gesture triggers with a visible, keyboard-operable alternative |
| **Mode errors** | Same action gives different results based on hidden state | Make current mode visible; minimize modes |
| **Ignoring long loops** | Interaction feels identical on day 1 and day 100 | Use progressive reduction where helpful (simple toggles need not evolve) |
| **Feedback overload** | Every action triggers a toast, sound, or animation | Use the smallest feedback that communicates |
| **Fake progress indicators** | Users feel deceived when they discover the bar is fake | Use honest, deterministic progress; indeterminate spinner when unknown |

## Quick Diagnostic `(rule of thumb, not from the book)`

Audit any microinteraction (check at 200% zoom, with keyboard navigation, and with a screen reader):

| Question | If No | Action |
|----------|-------|--------|
| Is there a clear, discoverable, keyboard-accessible trigger? | Users cannot initiate the interaction | Add a visible control with HTML accessible name, keyboard support, and >=24x24 CSS px target (44x44 CSS px comfortable) |
| Does the trigger show its current state visually and to assistive tech? | Users cannot tell if it is focused, on, off, or loading | Add distinct visual states (`default`, `hover`, `:focus-visible`, `active`, `disabled`, `loading`) plus `aria-checked`/`aria-expanded` or `aria-live`. Each control's boundary and its current state indicator (for example a checked mark or the 'on' position) need 3:1 contrast against adjacent colours (WCAG 2.2, 1.4.11). Inactive (disabled) controls are exempt. |
| Are the rules simple and predictable? | Users are confused by what happened | Simplify rules; match platform conventions |
| Is there immediate feedback (visually and via screen-reader announcement)? | Users question whether their action worked | Add visual response (target under 100ms, `(rule of thumb, not from the book)`) and `aria-live="polite"` or `role="status"` for status changes without stealing focus |
| Does feedback match the event's significance? | Small actions feel dramatic, or big results feel trivial | Scale feedback to event importance; keep rich motion for rare high-impact events |
| Does the interaction evolve over time (where helpful)? | Power users still see beginner hints | Add progressive reduction through long loops *(note: a simple toggle can pass without evolving across uses)* |
| Is the interaction free of unnecessary modes? | Users perform the wrong action in the wrong mode | Remove modes or make the current mode highly visible |
| Could a first-time user figure it out without help? | Interaction needs explanation | Simplify or add a one-time hint via long loop |

## Further Reading

This skill is based on Dan Saffer's guide to designing with details:

- [*"Microinteractions: Designing with Details"*](https://www.amazon.com/Microinteractions-Full-Color-Designing-Details/dp/1491945923?tag=wondelai00-20) by Dan Saffer ([Book preview](https://dokumen.pub/microinteractions-designing-with-details-full-color-ed-9781491945926-1491945923.html))
- [Dan Saffer's feedback excerpt](https://articles.centercentre.com/feedback_illuminates_the_rules/) and [Microinteractions interview](https://uxpod.com/episodes/microinteractions-an-interview-with-dan-saffer.html)
- [WCAG 2.2 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) (`aria-live` and `role="status"`)
- [Gmail Help: Undo Send](https://support.google.com/mail/answer/2819488) (selectable delay up to 30 seconds maximum)

## About the Author

**Dan Saffer** is a designer and design leader who has led teams at Twitter, Jawbone, and Smart Design. His book *Microinteractions* codified the framework design teams worldwide use to audit, design, and improve the small details that make products feel polished and alive. He also wrote *Designing for Interaction* and *Designing Gestural Interfaces*.
