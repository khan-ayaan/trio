---
name: steve-jobs-design-review
description: 'Review designs, products, and features with Steve Jobs'' design themes: ruthless simplicity, focus, and end-to-end quality. Use when the user mentions "Steve Jobs review", "design review", "product review", "what would Steve do", "insanely great", "this feels too complicated", "too many features", "product taste", "saying no", or "is this good enough to ship". Also trigger when critiquing a UI, feature, or roadmap for focus and simplicity, cutting scope to the essential, or pressure-testing the whole experience from first run to daily use. Covers simplicity audits, the no list, behavior-over-appearance checks, end-to-end ownership, demo culture, and a structured review protocol (rule of thumb). For visual design fundamentals, see refactoring-ui. For usability audits, see ux-heuristics. For detail polish, see microinteractions.'
license: MIT
metadata:
  author: wondelai
  version: "1.2.0"
  changes: "Fact-checked and edited for Trio, 2026-12"
---

# Steve Jobs Design Review

Run design and product reviews inspired by accounts of how Steve Jobs worked: start from the customer experience, subtract until only the essential remains, and refuse to call anything done that isn't insanely great. The fixed sequence and the binary verdict are this skill's own method `(rule of thumb, not from the book)`, not Jobs's documented process.

## Core Principle

**Start with the customer experience and work backward to the technology.** Review every product from what a customer sees, feels, and accomplishes—never from a feature list, an org chart, or whatever technology happened to be available. Design is defined by how a product actually behaves and works in use, not merely by surface appearance (see the [Walker interview](https://originalheuss.de/de/privat/Download/TheGutsOfANewMachine_TheNewYorkTimes.pdf)).

## Scoring (rule of thumb, not from the book)

**Goal: 10/10.** Count how many of the 7 Quick Diagnostic rows the product passes, then map to 0-10 (`7/7 = 10, 6/7 = 9, 5/7 = 7, 4/7 = 6, 3/7 = 4, ≤2/7 ≤ 3`). Bands: **9-10** = insanely great, ships; **5-8** = real cuts and fixes required; **≤4** = not done, back to demos. This numeric rubric, band mapping, and binary ship/not-done threshold are a `(rule of thumb, not from the book)` (unverified as documented Jobs practices); state the score, the failed rows, and the concrete cuts or fixes required.

## Framework

### 1. Simplicity and Conquered Complexity (Apple II Brochure Slogan)

**Core concept:** The well-known phrase *simplicity is the ultimate sophistication* comes from Apple's [1977 Apple II marketing brochure](https://archive.computerhistory.org/resources/text/Apple/Apple.II.1977.102637933.pdf), not a Steve Jobs book quote. In practice, simplicity is not the absence of features—it is complexity conquered. Keep subtracting until removing one more element would break the product's purpose.

**Why it works:** Every element a user must perceive, parse, or decide about taxes attention and erodes confidence. Simplicity that survives deep understanding of the problem feels inevitable; simplicity achieved by hiding things feels broken.

**Key insights:**
- "It takes a lot of hard work to make something simple, to truly understand the underlying challenges and come up with elegant solutions." — Steve Jobs, in [Walter Isaacson's account](https://hbr.org/2012/04/the-real-leadership-lessons-of-steve-jobs)
- The iPod shipped with no on/off switch — the need was designed away, not the button hidden
- Measure steps and effort to value: accounts say Jobs wanted any song on the iPod in about three presses, and pitched iDVD as one drag-and-drop window with a Burn button. Turning that into a universal `≤3 steps` gate is a `(rule of thumb, not from the book)` that lacks a defined task baseline; per Steve Krug (`ux-heuristics`), judge clicks by user effort rather than raw step count
- Prefer one sound default over a preference toggle wherever user needs do not genuinely diverge `(rule of thumb, not from the book)`
- If a common flow requires instructions, look for ways to make the UI self-explanatory first—while recognizing genuinely complex tools may still need contextual help

**Review applications:**

| Context | Application | Example |
|---------|-------------|---------|
| Feature audit | Map effort and steps to core value; cut dead-end detours | Example target: signup to first value in `≤3 steps` `(rule of thumb, not from the book; lacks a task baseline — judge clicks by effort, not raw count)` |
| UI critique | Remove elements until the screen states one intent | Focus each view on one primary action `(rule of thumb, not from the book)` |
| Settings review | Replace options with opinionated defaults | Auto-save on by default where safe `(rule of thumb, not from the book)` |

**Review prompts:**
- "What can we remove and have this still work better?"
- "Why is this here? Who asked for it, and does the core user need it?"
- "Explain this screen in one sentence. Can't? It's two screens — or none."

**Ethical boundary:** Simplify by solving complexity for the user, never by burying necessary controls or costs (pricing, privacy, cancellation) where they can't be found.

See [references/simplicity-and-focus.md](references/simplicity-and-focus.md) when running a simplicity audit — the 5-step subtraction method, steps-to-value measurement, and the surface-vs-deep simplicity table.

### 2. Focus Means Saying No

**Core concept:** Focus means saying no (Jobs, WWDC 1997): choosing what not to build is as decisive as choosing what to build, because pursuing too many good ideas dilutes the essential ones.

**Why it works:** Effort spread across many decent things produces nothing great. Killing good ideas concentrates the team's best people and attention on the few products that matter, and protects the product from becoming a committee's wish list.

**Key insights:**
- In 1997 Jobs cut dozens of Apple products to a 2×2 matrix: consumer/pro × desktop/portable — focus saved the company
- At retreats, Jobs narrowed the leadership team's top-10 priority list down to three core bets (Isaacson)
- Jobs emphasized taking as much pride in what Apple left out of the roadmap as in what it shipped (Isaacson)
- A roadmap with no recently killed items isn't focused, it's unexamined
- Saying no includes features already shipped — deletion is a feature

**Review applications:**

| Context | Application | Example |
|---------|-------------|---------|
| Roadmap review | Force-rank, then cut everything below #3 | Q3 plan: 3 bets, not 14 backlog items |
| Scope creep | Require a kill for every add `(rule of thumb, not from the book)` | New dashboard widget = retire one |
| Product line | Collapse overlapping SKUs/tiers | One plan per customer type |

**Review prompts:**
- "If we could ship only one thing this quarter, which — and why isn't the rest cut?"
- "What is this product deliberately bad at?"
- "What did we say no to this cycle? Nothing? Then we said yes to mediocrity."

**Ethical boundary:** Say no to scope, never to evidence — killing a feature is strategy; ignoring user pain that contradicts your vision is vanity.

See [references/review-protocol.md](references/review-protocol.md) for the saying-no rituals — the force-rank-to-three exercise, the kill-for-every-add rule, and how to run a no list in a live review.

### 3. Design Is How It Works

**Core concept:** Design is not a veneer applied at the end — it is the architecture of how the product behaves. Judge flows, speed, and failure states, not just the mockup's beauty.

**Why it works:** Users don't experience screenshots; they experience latency, errors, interruptions, and sequences. A beautiful product that stutters, loses work, or confuses on failure is badly designed no matter how it looks.

**Key insights:**
- The iPhone keyboard succeeded through behavior (aggressive autocorrect), not visuals — engineering and design are one discipline
- Review the slowest moment, not the happy path: cold start, empty state, offline, and error recovery. For web apps, inspect these directly in a real browser at desktop (`1440 CSS px`) and mobile (`390 CSS px`), zoomed to `200%`, using keyboard navigation, checking HTML accessible names, status announcements, WCAG 2.2 contrast (`4.5:1` text; `3:1` large text at `24 CSS px` regular or `~18.7 CSS px` bold, and UI parts), and `24×24 CSS px` minimum target size (WCAG 2.2, 2.5.8; smaller targets pass if they have enough spacing, or if an equivalent larger control exists, or for inline text links) — `44×44 CSS px` comfortable
- Zero ceremony in setup: automate configuration and eliminate avoidable manuals wherever possible
- Beauty that fights function is decoration; reject it
- Latency is a design property — multi-second stalls (e.g., a 2-second wait, `rule of thumb, not from the book`) degrade flow wherever they live in the stack

**Review applications:**

| Context | Application | Example |
|---------|-------------|---------|
| Mockup review | Demand interaction when judging behavior, not static stills | Click through states or run a live browser build (use paper prototypes only for early concept/flow questions) |
| Performance | Set explicit experience budgets tied to a defined device, connection, and task baseline | Example target: first screen `< 1s` on a stated baseline `(rule of thumb, not from the book — unverified as a Jobs practice and invalid without a baseline)` |
| Failure design | Walk error/empty/offline paths | Payment fails → user sees clear HTML/screen-reader status and knows what to do next |

**Review prompts:**
- "Show me what happens when it fails."
- "How does this feel after the 100th use, not the demo?"
- "Where does the user wait, and what did we do about it?"

See [references/end-to-end-experience.md](references/end-to-end-experience.md) when reviewing behavior over visuals — the daily-use and failure/support stages cover how to walk the slow moments, error paths, and offline states most demos skip.

### 4. Own the Whole Experience

**Core concept:** The product is every touchpoint: discovery, purchase, unboxing or first run, onboarding, daily use, failure, support, billing, and leaving. Review the whole widget, not the app in isolation.

**Why it works:** Customers judge the experience as one thing. Apple built unboxing rituals, its own stores, and the Genius Bar because a great device sold badly or supported rudely becomes a bad product in memory.

**Key insights:**
- Packaging got design-lab treatment at Apple — first impressions are part of the product
- The first run is your unboxing: what users see at minute zero deserves hero-screen care
- Support tickets, invoices, and cancellation flows are product surfaces — usually nobody designed them
- Every handoff between teams (marketing → onboarding → product → support) is where experience seams show
- Map the journey end to end; the worst touchpoint sets the perceived quality

**Review applications:**

| Context | Application | Example |
|---------|-------------|---------|
| Launch review | Audit every touchpoint as one journey | Ad promise matches first-run reality |
| Onboarding | Treat first session as theater | First 60 seconds rehearsed like a keynote |
| Lifecycle | Review billing, support, offboarding | Cancellation takes one screen, keeps dignity |

**Review prompts:**
- "Walk me from hearing about this to recommending it — where does it crack?"
- "Who designed the invoice? The error email? The cancel flow?"
- "Does the experience keep its promise after the sale?"

**Ethical boundary:** Owning the whole experience means owning failures too — never design a polished entrance and a hostile exit.

See [references/end-to-end-experience.md](references/end-to-end-experience.md) when mapping the journey — the 7-stage touchpoint map from discovery to offboarding, the worst-touchpoint rule, and the org seams that produce undesigned surfaces.

### 5. Demo or It Doesn't Exist

**Core concept:** Review working artifacts, not specs or slideware. Concrete demos expose truth that documents hide; decisions are made by a decider reacting to the real thing.

**Why it works:** Abstractions let everyone imagine a different product and agree on nothing. A demo at real size on the real device forces specific feedback, surfaces dealbreakers early, and converges by decision rather than committee drift.

**Key insights:**
- Apple's software culture (Kocienda's *Creative Selection*): build a demo, show a decision-maker, get direct feedback, iterate — that loop is the process
- The iPhone keyboard was chosen by a derby of competing working demos, not a requirements doc
- Review on the target device at realistic data scale — for web apps, inspect in a real browser at `1440 CSS px` (desktop) and `390 CSS px` (mobile) widths, at `200%` zoom, and with keyboard navigation
- Match artifact fidelity to the question: **a paper prototype counts as valid evidence for an early concept or flow question** (see `lean-ux`), whereas interaction feel, latency, and web accessibility require a working build
- Prototype the riskiest moment first; a demo of the easy 80% proves nothing
- Shipping discipline: demos exist to force concrete decisions toward launch, not to delay them

**Review applications:**

| Context | Application | Example |
|---------|-------------|---------|
| Design review | Match artifact to the question | Paper prototype for early flow questions; interactive/browser build for interaction, latency, and accessibility |
| Competing ideas | Run a demo derby, pick one `(rule of thumb, not from the book)` | Two nav models built, one verdict |
| Stakeholder alignment | Demo to the decider regularly | 30-min demo replaces status decks `(rule of thumb, not from the book)` |

**Review prompts:**
- "Don't tell me — show me. On the device."
- "Which of these two demos wins? Pick one; we're not shipping a compromise of both."
- "What's the riskiest assumption, and where's the demo that tests it?"

**Ethical boundary:** Demos must show honest state — a staged demo that hides known breakage is a lie with a UI.

See [references/demo-culture.md](references/demo-culture.md) when setting up a demo-driven review — the creative-selection loop, how to run a demo derby, the decider role, and honest-demo rules.

### 6. Taste and the Back of the Fence

**Core concept:** Craftsmanship applies to hidden surfaces just as much as visible hero screens. In [Walter Isaacson's account](https://hbr.org/2012/04/the-real-leadership-lessons-of-steve-jobs), Jobs drew on his father's carpentry standard—finishing the unseen back of a cabinet or fence properly rather than cutting corners where nobody looks—to insist on care in every part of a product.

**Why it works:** Users sense craft subliminally: aligned pixels, coherent copy, graceful edge cases add up to trust. Teams that cut corners where "nobody looks" train themselves to cut corners everywhere; excellence is a habit enforced by standards, not inspections.

**Key insights:**
- The original Mac team signed the inside of the case; Jobs made engineers redo the circuit board layout for beauty no customer would see
- Pair technology with human-centered craft and the liberal arts rather than treating engineering as sufficient on its own (Isaacson)
- Audit the back-of-fence surfaces: empty states, error copy, settings pages, loading screens, emails—and for web apps, keyboard focus rings, HTML accessible names, and `404` states
- Hold an uncompromising quality bar so strong teammates raise each other's standards instead of tolerating mediocrity (Isaacson)
- Taste is trainable: study great products, articulate why they're great, apply the standard consistently

**Review applications:**

| Context | Application | Example |
|---------|-------------|---------|
| Detail audit | Review the screens nobody demos | 404 page, focus states, and error banners held to homepage standard |
| Copy review | Read every string aloud | Error messages sound human, specific, and announce cleanly to screen readers |
| Team standard | Critique against the best work, not the average | Ask whether this represents the team's best craft |

**Review prompts:**
- "Show me the ugliest screen in the product — that's our real quality bar."
- "Would you sign your name inside this?"
- "Where did we use plywood?"

See [references/case-studies.md](references/case-studies.md) for worked examples of the standard in action — the original Mac circuit board redone for unseen beauty, the iMac's opinionated subtraction, plus the MobileMe and antenna-gate failure reviews and what each teaches a reviewer.

### 7. Running the Review (protocol is a rule of thumb, not from the book)

**Core concept:** Structure the review `(rule of thumb, not from the book)`: experience the product cold as a customer, name the One Thing it must do, audit against principles 1-6, then deliver a binary verdict — insanely great, or not done — with a specific cut list and fix list. Note that this fixed walkthrough sequence, scoring rubric, and binary-verdict protocol are unverified as literal Jobs practices.

**Why it works:** Reviews fail through vagueness and politeness. A fixed walkthrough order, concrete specificity, and a binary verdict prevent "good enough" from shipping while giving the team an exact path to 10/10 `(rule of thumb, not from the book)`. Products are judged against their own stated promise—when a product fails to do what it claims, that gap is the defect (as in the MobileMe review recounted by Isaacson).

**Key insights:**
- Always experience the product cold before the meeting — first impressions can't be re-run
- Open with the promise: state what the product claims, then test only that
- Feedback must be specific and actionable: "this is confusing" fails review too — say what, where, why, and the fix direction
- End binary `(rule of thumb, not from the book)`: ship-worthy or a ranked fix list; never "polish it a bit"
- One decider owns the verdict; input is wide, decision is narrow

ALWAYS output reviews in this format `(rule of thumb, not from the book)`:

```
# Design Review: [Product/Feature]
**Verdict:** INSANELY GREAT / NOT DONE (score X/10, rule of thumb)
**The One Thing:** [what this must do]
**Keeps its promise?** [yes/no — evidence]
**Cut list:** [what to remove]
**Fix list:** [ranked, specific, with fix direction]
**Back of the fence:** [unseen surfaces that fail the bar]
```

See [references/review-protocol.md](references/review-protocol.md) when running an actual review session — the timed 5-step agenda `(rule of thumb)`, the fix-item specificity test, the candor rules (brutal on work, decent on people), review cadence, and how to adapt the protocol for solo or async reviews.

## Common Mistakes

| Mistake | Why It Fails | Fix |
|---------|-------------|-----|
| Reviewing only aesthetics | Design is how it works; pretty-but-clunky still fails users | Walk flows, latency, accessibility, and failure states |
| Fixing problems by adding | Each addition taxes attention and breeds more complexity | Subtract first; additions need a kill `(rule of thumb, not from the book)` |
| Consensus verdicts | Committees average ideas into mush | One decider, wide input, narrow decision |
| Reviewing specs and slides for interaction decisions | Abstractions hide dealbreakers; everyone imagines a different product | Accept a paper prototype for an early concept/flow question, or demand a working demo on the target device/viewport for interaction and latency |
| "Good enough" verdicts | Mediocrity compounds into brand damage | Use the binary ship/not-done verdict `(rule of thumb, not from the book)` |
| Skipping unseen surfaces | Users sense plywood; teams learn to cut corners | Audit empty/error/settings/email/keyboard/404 states |
| Cosplaying cruelty | Fear stops demos and candor, killing the feedback loop | Be brutal about work, decent to people |

## Quick Diagnostic (rule of thumb, not from the book)

This checklist and its numeric/binary gates are `(rule of thumb, not from the book)` (unverified as literal Jobs rules):

| Question | If No | Action |
|----------|-------|--------|
| Can you state the One Thing this product must do in one sentence? | No focus — everything is the priority | Write it; cut what doesn't serve it |
| Does a new user reach core value without wasted effort (example target: `≤3 steps`, `rule of thumb, not from the book`)? | Complexity or high click effort | Note `≤3 steps` lacks a task baseline; per Krug (`ux-heuristics`), judge clicks by effort rather than raw three-step count, and remove friction |
| Did the reviewer experience it cold, as a customer? | You reviewed the team's story, not the product | Use it before the meeting, no walkthrough |
| Is there evidence fitting the question (paper prototype for an early question, or a working demo on the real device/browser viewport)? | Approving an imagined interaction | **A paper prototype counts as valid evidence for an early question**; require a working build at `1440`/`390 CSS px` for interaction, latency, and accessibility |
| Was anything removed this cycle? | Roadmap is accreting, not focusing | Add a cut list to every review |
| Do error, empty, and edge states match hero-screen quality? | Back of the fence is plywood | Audit unseen states (including keyboard, accessible names, status announcements, and WCAG 2.2 contrast/targets) |
| Would the team proudly use it daily and sign it? | The bar is "acceptable", not "insanely great" | Hold the binary verdict `(rule of thumb, not from the book)` until craft is real |

## About the Author

Steve Jobs (1955-2011) co-founded Apple and led it to create the Mac, iPod, iPhone, and iPad, building the most valuable company in the world on design-led product development. This skill distills themes from accounts of his product and design reviews in Walter Isaacson's biography and HBR article, Ken Segall's *Insanely Simple*, and Ken Kocienda's *Creative Selection*, paired with structured review rules of thumb.

## Further Reading

This skill is based on documented accounts of Steve Jobs' product and design review practices and primary historical sources:

- [Walker interview — New York Times (PDF)](https://originalheuss.de/de/privat/Download/TheGutsOfANewMachine_TheNewYorkTimes.pdf)
- [Apple II brochure — 1977 (PDF)](https://archive.computerhistory.org/resources/text/Apple/Apple.II.1977.102637933.pdf)
- [Walter Isaacson — The Real Leadership Lessons of Steve Jobs (HBR)](https://hbr.org/2012/04/the-real-leadership-lessons-of-steve-jobs)
- [*"Steve Jobs"*](https://www.amazon.com/Steve-Jobs-Walter-Isaacson/dp/1451648537?tag=wondelai00-20) by Walter Isaacson
- [*"Insanely Simple: The Obsession That Drives Apple's Success"*](https://www.amazon.com/Insanely-Simple-Obsession-Drives-Success/dp/1591846218?tag=wondelai00-20) by Ken Segall
- [*"Creative Selection: Inside Apple's Design Process During the Golden Age of Steve Jobs"*](https://www.amazon.com/Creative-Selection-Inside-Apples-Process/dp/1250194466?tag=wondelai00-20) by Ken Kocienda
