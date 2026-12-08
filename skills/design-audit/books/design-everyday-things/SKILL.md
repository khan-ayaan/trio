---
name: design-everyday-things
description: 'Apply foundational design principles: affordances, signifiers, constraints, feedback, and conceptual models. Use when the user mentions "why is this confusing", "affordance", "error prevention", "discoverability", "human-centered design", "mental model", "mapping", "seven stages of action", "users keep making mistakes", "this is unintuitive", or "people cant figure out how to use it". Also trigger when reducing product complexity or feature creep. Covers the gulfs of execution and evaluation. For usability scoring, see ux-heuristics. For iOS-specific patterns, see ios-hig-design.'
license: MIT
metadata:
  author: wondelai
  version: "1.4.0"
  changes: "Fact-checked and edited for Trio, 2026-12"
---

# Design of Everyday Things Framework

Foundational human-centered design principles from Don Norman for creating products that are discoverable and understandable across physical products, web interfaces, and software systems.

## Core Principle

**Well-designed products often fade into the background because they fit how people think and act, whereas poorly designed ones call attention to themselves through confusion and failure.** Don Norman observes that users routinely blame themselves when something goes wrong, even though design flaws usually cause or contribute to what gets called "human error." Great design bridges user intent and system action so people can discover what is possible and understand what happened.

## Scoring (rule of thumb, not from the book)

**Goal: 10/10** *(this 10-point scoring rubric and its bands are a skill rule of thumb, not from Norman)*. Score 2 points per satisfied row of the Quick Diagnostic (5 rows = discoverability, evaluation, error recovery, mapping, constraints). Bands: **9-10** = routine actions are discoverable without instructions (with concise help only where genuine complexity warrants it), every outcome is clear, and errors are recoverable; **5-6** = one gulf or error path is broken; **<=3** = everyday tasks require consulting a manual or leave users blaming themselves. Report the current score and the diagnostic rows failing it.

## The Two Gulfs

Every interaction with a product requires bridging two gulfs:

```
USER                                    PRODUCT
  │                                        │
  ├──── Gulf of Execution ────────────────→│
  │     "How do I do what I want?"         │
  │                                        │
  │←──── Gulf of Evaluation ──────────────┤
  │     "What happened? Did it work?"      │
```

### Gulf of Execution

**The gap between what users want to do and what the product lets them do.** Users ask: What can I do here? Which control do I use?

**Bridge with:** clear signifiers, natural mappings, constraints, familiar conceptual models.

### Gulf of Evaluation

**The gap between what the product did and what users understand happened.** Users ask: What happened? Did it work? What state is the system in?

**Bridge with:** immediate visible feedback, clear system-state indicators, meaningful error messages, progress indicators.

**Design goal:** Make both gulfs as narrow as possible — action and understanding should be immediate.

See: [references/two-gulfs.md](references/two-gulfs.md) for gulf analysis exercises.

## Seven Fundamental Design Principles

### 1. Discoverability

**Definition:** Can users figure out what actions are possible and how to perform them? Its five components — affordances, signifiers, constraints, mappings, feedback — are detailed below.

**Test (rule of thumb, not from the book):** Put a first-time user in front of the live page without coaching. If they hesitate over where to act, miss interactive controls, or misread labels, discoverability needs work.

**Anti-pattern:** Using a manual to excuse unclear everyday controls. Norman notes that genuinely complex devices or specialized workflows may legitimately need instructions and training, while routine actions should be discoverable directly in the interface.

### 2. Affordances

**Definition:** The relationship between an object's properties and a user's capabilities that determines how the object could be used.

**Key insight:** Affordances exist whether or not they are perceived — what matters for design is *perceived* affordance.

| Type | Definition | Example |
|------|------------|---------|
| **Real** | Physical capability exists | A button affords pressing |
| **Perceived** | User believes capability exists | A raised area looks clickable |
| **Hidden** | Exists but isn't obvious | Right-click context menu |
| **False** | Appears to afford action but doesn't | Decorative element that looks clickable |
| **Anti-affordance** | Prevents action | A barrier that blocks movement |

**Digital applications:**

| Element | Affordance | How to Signal |
|---------|------------|---------------|
| **Button** | Clicking/tapping | Raised, colored, shadow, hover state |
| **Text field** | Text input | Border, placeholder text, label |
| **Scroll area** | Scrolling | Scroll bar, fade at edge, partial content |

**Common failures:** flat design erasing perceived affordances (button or static label?), targets smaller than WCAG 2.2 AA's 24×24 CSS px minimum (WCAG 2.2, 2.5.8; smaller targets pass if they have enough spacing, or if an equivalent larger control exists, or for inline text links), with 44×44 CSS px recommended for comfortable touch, missing keyboard `:focus-visible` outlines, UI component contrast below 3:1, and interactive and decorative elements that look identical.

See: [references/affordances.md](references/affordances.md) for affordance design patterns.

### 3. Signifiers

**Definition:** Signals that communicate where the action should take place. **Affordances determine what you CAN do; signifiers show you WHERE and HOW.**

| Type | Definition | Example |
|------|------------|---------|
| **Deliberate** | Designed to communicate | "Push" label on door, placeholder text |
| **Accidental** | Unintentional but informative | Worn path in grass (people walk here) |
| **Social** | Other people's behavior | Line of people indicates entrance |

**Digital signifiers:**

| Signifier | What It Communicates | Example |
|-----------|---------------------|---------|
| **Cursor change + hover & focus states** | This is interactive | Pointer on links; distinct hover and visible `:focus-visible` ring for keyboard navigation |
| **Icons + visible labels / accessible name** | Function of the element | Magnifying glass + "Search"; icon-only controls need an HTML accessible name (`aria-label` or visually hidden text), not hover-only tooltips |
| **Color + icon/text + position** | Status, category, hierarchy | Red + error icon/text (never color alone); close button top-right |

**Design rule:** When in doubt, add a signifier — better to over-communicate than leave users guessing.

See: [references/signifiers.md](references/signifiers.md) when deciding which signifier to add to an unclear control.

### 4. Mappings

**Definition:** The relationship between controls and their effects. **Natural mapping** means the spatial layout of controls matches the layout of what they control.

| Mapping Quality | Example | Why It Works/Fails |
|-----------------|---------|-------------------|
| **Natural** | Volume slider (up = louder) | Matches mental model |
| **Poor** | Light switch panel | No spatial correspondence to lights |
| **Poor** | Stovetop knobs in a row | Layout doesn't match burner positions |

**Digital principles:** controls near what they affect, layout mirroring content, direction matching expectation (scroll down = content moves up), related controls grouped.

| Technique | How It Works | Example |
|-----------|-------------|---------|
| **Proximity** | Control near target | Edit button next to content |
| **Spatial** | Layout mirrors real world | Map controls match compass directions |
| **Cultural** | Follows conventions | Red = stop/danger, green = go/safe |
| **Sequential** | Follows natural order | Steps 1, 2, 3 left to right (or top to bottom) |

See: [references/mappings.md](references/mappings.md) for mapping analysis exercises.

### 5. Constraints

**Definition:** Limiting the possible actions to prevent errors.

| Type | Mechanism | Example |
|------|-----------|---------|
| **Physical** | Shape/size prevents wrong action | USB plug only fits one way |
| **Cultural** | Social norms guide behavior | Red means stop, green means go |
| **Semantic** | Meaning restricts options | A rearview mirror only makes sense facing backward |
| **Logical** | Logic limits choices | Only one hole left for the last screw |

**Digital constraints:**

| Constraint | Implementation | Example |
|------------|---------------|---------|
| **Input validation** | Restrict what can be entered | Date picker vs. free text |
| **Disabled states** | Gray out unavailable options only with visible explanation | If "Submit" is disabled, show visible text (`aria-describedby`) explaining why; or keep Submit clickable and flag invalid fields inline |
| **Forced sequence + undo** | Steps in order; allow reversal | Stepper with locked steps; Gmail "Undo send" |

**Design rule:** Every constraint you add is one less error the user can make — make wrong actions impossible rather than punishing them.

See: [references/constraints.md](references/constraints.md) for constraint design patterns.

### 6. Feedback

**Definition:** Communicating the results of an action back to the user. Feedback should be prompt (~0.1 s per Nielsen for direct manipulation, or clear progress indicators for longer tasks), informative, appropriately dosed, and perceivable by assistive technology.

| Type | When to Use | Example |
|------|-------------|---------|
| **Visual** | Most actions | Button press animation, color change, checkmark |
| **Auditory** | Important events, confirmations | Success chime, error sound |
| **Haptic** | Touch devices, confirmation | Vibration on key press |
| **Progress** | Long operations | Progress bar, spinner, skeleton screen |

**Digital feedback patterns:**

| Situation | Feedback Needed | Example |
|-----------|----------------|---------|
| **Form submission** | Visible and screen-reader-announced success/error message | "Saved!" status message in a live region (`role="status"` / `aria-live="polite"`) or inline errors (`role="alert"`) pointing to invalid fields |
| **Loading** | Progress indicator | Spinner, skeleton screen, percentage |
| **Error** | Which field failed, why, and how to fix | Inline message tied to the field: "Enter an email with @ (e.g., name@domain.com)." |

**Response times (Jakob Nielsen's 3 limits, not Norman):** ~0.1 s feels instantaneous for direct manipulation; ~1.0 s keeps the user's flow of thought uninterrupted despite noticing the delay; ~10 s is the limit for keeping attention focused on the dialogue—beyond ~10 s, users tend to switch to other tasks while waiting, so show progress/estimated completion and allow work to finish in the background.

**Common failures:** no feedback (did my click register?), delayed feedback (feels broken), unclear feedback, alert overload.

See: [references/feedback.md](references/feedback.md) when an action gives no clear result and you need the right feedback type and timing.

### 7. Conceptual Models

**Definition:** A simplified explanation of how a product works. Norman distinguishes the designer's **conceptual model** (expressed through the product's **system image** and any instructions) from each user's **mental model** built through interaction.

| Model | Held By | Description |
|-------|---------|-------------|
| **Designer's conceptual model** | Designer | How the designer intends and models the product to work |
| **System image** | Product | Everything the product visibly communicates (UI, feedback, behavior, docs) |
| **User's mental model** | User | How each user actually interprets and predicts the product's behavior |

**Goal:** Designers communicate only through the system image; a clear system image helps users build mental models aligned with the designer's conceptual model so they can predict outcomes and recover from errors. Mismatches breed confusion, self-blame, and support calls.

**Example (thermostat):** design model — set a temperature, the system maintains it; common user model — higher setting heats faster (wrong), so users crank it to 90°F.

**Build correct models with:** familiar metaphors (desktop, trash), visible system state, clear feedback, consistent behavior, progressive disclosure.

See: [references/conceptual-models.md](references/conceptual-models.md) when the user's model diverges from how the product works. For fully worked teardowns (door handles, thermostats, digital products), see [references/case-studies.md](references/case-studies.md).

## Human Error

**Norman's key insight:** What gets labeled "human error" is usually caused or worsened by poor design. When someone makes a slip or mistake, investigate the design contributors—missing signifiers, unclear feedback, weak constraints, or mode confusion—before blaming the person.

### Types of Errors

**Slips** — correct intention, wrong action:

| Slip Type | Cause | Example | Design Fix |
|-----------|-------|---------|------------|
| **Action slip** | Wrong action on right target | Click "Delete" instead of "Edit" | Separate destructive actions |
| **Memory lapse** | Forget step in sequence | Forget attachment after writing "attached" | Gmail's attachment reminder |
| **Mode error** | Right action, wrong mode | Type in caps lock | Show mode state clearly |
| **Capture error** | Habit overrides intention | Drive to old office on autopilot | Interrupt at decision points |

**Mistakes** — wrong intention, executed correctly:

| Mistake Type | Cause | Example | Design Fix |
|-------------|-------|---------|------------|
| **Rule-based** | Apply wrong rule | Use formula for wrong situation | Provide context, confirm |
| **Knowledge-based** | Incomplete/wrong mental model | Misunderstand how system works | Better conceptual model |
| **Memory lapse** | Forget goal or plan | Forget why you opened the fridge | Reminders, history |

### Design for Error

**Prevent:** constraints that make invalid actions impossible, sensible defaults, forgiving input; prefer undo wherever reversal is possible, and require confirmation dialogs only when a destructive action is irreversible or high-consequence.
**Recover:** clear error messages, never erase the user's work, partial saves, easy reset to a known good state.

**Error message and form recovery checklist (rule of thumb, not from the book):**
- [ ] Explains what went wrong and how to fix it in plain language, without blaming the user
- [ ] Preserves user input and provides an alternative recovery path
- [ ] Helps users find and fix every invalid field (inline error linked via `aria-describedby`, plus summary or focus shift when needed)
- [ ] States why any disabled Submit button is unavailable in visible text (or allows submit and flags invalid fields)
- [ ] Announces save results and validation errors to assistive technology (`role="status"` / `aria-live="polite"` for saves; `role="alert"` for errors)
- [ ] Works via keyboard and at 200% browser zoom, meeting WCAG 2.2 AA contrast (4.5:1 text; 3:1 UI parts and large text ≥24 CSS px regular or ~18.7 CSS px bold)

See: [references/human-error.md](references/human-error.md) for error prevention patterns.

## The Seven Stages of Action

**Norman's model for how humans interact with products:**

```
1. GOAL      → "I want to adjust the temperature"
2. PLAN      → "I'll use the thermostat"
3. SPECIFY   → "I'll press the up arrow"
4. PERFORM   → (presses button)
   ─── Gulf of Execution ───
5. PERCEIVE  → (sees display change)
6. INTERPRET → "The number went up"
7. COMPARE   → "Is this what I wanted?"
   ─── Gulf of Evaluation ───
```

**Design implications:** support stages 1-3 with signifiers, mappings, and constraints; stage 4 with good affordances; stages 5-7 with feedback and visible state. Walk any interaction through each stage to find where users get stuck.

See: [references/seven-stages.md](references/seven-stages.md) for stage-by-stage analysis.

## Human-Centered Design (HCD) Process

```
Observation → Idea Generation → Prototyping → Testing → (iterate)
```

Two specifics that change how you run this loop: in **Observation**, watch for workarounds and frustrations in real contexts rather than relying only on what users say they want. In **Testing**, test with real users rather than designers—Jakob Nielsen's model (not Norman's) estimates that 5 users reveal roughly 85% of usability problems when testing a single user group on comparable tasks, a conditional estimate that depends on how detectable issues are—so observe behavior iteratively.

## Common Mistakes (rule of thumb, not from the book)

| Mistake | Why It Fails | Fix |
|---------|-------------|------|
| **No signifiers** | Users can't find features | Add visual cues and accessible names for interactive elements |
| **Unexplained disabled Submit** | Users can't tell which field blocks submission | Show visible helper text (`aria-describedby`) explaining what is missing, or validate inline on submit |
| **No feedback or live announcements** | Users and screen readers miss save/error results | Give prompt visual feedback (~0.1 s per Nielsen for direct manipulation; progress for longer waits) and announce results (`role="status"` / `role="alert"`) |
| **Blaming users** | Ignores design flaws | Look for design factors behind every "user error" |
| **Feature creep** | Complexity overwhelms | Apply constraints, progressive disclosure |
| **Inconsistency** | Breaks mental models | Same action = same result everywhere |
| **Fails keyboard, zoom, or target size** | Keyboard, touch, and low-vision users get blocked | Test Tab order, `:focus-visible`, 200% zoom, and WCAG 2.2 AA 24×24 CSS px target minimum (WCAG 2.2, 2.5.8; smaller targets pass if they have enough spacing, or if an equivalent larger control exists, or for inline text links); 44×44 CSS px comfortable |
| **Ignoring context** | Designed for ideal conditions | Observe real usage environments |

## Quick Diagnostic (rule of thumb, not from the book)

Audit any design:

| Question | If No | Action |
|----------|-------|--------|
| Can users figure out what to do? | Poor discoverability | Add signifiers, improve affordances, test keyboard focus |
| Do users understand what happened? | Gulf of evaluation too wide | Add visible feedback, show system state, announce saves (`role="status"`) |
| Can users recover from errors? | No error tolerance | Prefer undo where reversible; confirm only irreversible actions; link inline fixes to invalid fields |
| Does the control layout match the output? | Poor mapping | Reorganize controls to match spatial layout |
| Are invalid actions constrained without hiding why? | Missing constraints or hidden blockers | Constrain invalid inputs, and state why any disabled Submit or control is unavailable |

## Further Reading

For the complete frameworks and standards referenced above:

- [*"The Design of Everyday Things"*](https://www.amazon.com/Design-Everyday-Things-Revised-Expanded/dp/0465050654?tag=wondelai00-20) by Don Norman (Revised & Expanded Edition, 2013)
- [*"Emotional Design"*](https://www.amazon.com/Emotional-Design-Love-Everyday-Things/dp/0465051367?tag=wondelai00-20) by Don Norman (design and emotion)
- [*"Response Times: The 3 Important Limits"*](https://www.nngroup.com/articles/response-times-3-important-limits/) by Jakob Nielsen (Nielsen Norman Group)
- [*"Why You Only Need to Test with 5 Users"*](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/) by Jakob Nielsen (Nielsen Norman Group)
- [*WCAG 2.2*](https://www.w3.org/TR/WCAG22/) and [*Understanding Status Messages (4.1.3)*](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) (W3C)

## About the Author

**Don Norman, PhD** is co-founder of the Nielsen Norman Group, director of The Design Lab at UC San Diego, and a former VP of Advanced Technology at Apple, where he coined the term "user experience." *The Design of Everyday Things* (1988, revised 2013) is widely considered the most influential design book ever written and is required reading in design programs worldwide.
