---
name: ios-hig-design
description: 'Design and audit native iOS apps (iPhone and iPad only, not web pages) following Apple Human Interface Guidelines. Use only for native iOS work when the user mentions "iPhone app", "iPad layout", "SwiftUI", "UIKit", "Dynamic Island", "safe areas", "HIG compliance", "SF Symbols", "haptic feedback", "iOS accessibility", "make my app feel native", or "follow Apple design guidelines". Also trigger when building native iOS tab bars, navigation stacks, sheets, or modals, implementing iOS Dark Mode, or adapting native layouts across Apple screen sizes. For web pages or general UI polish, see refactoring-ui and web-typography; for affordance design, see design-everyday-things.'
license: MIT
metadata:
  author: wondelai
  version: "1.5.1"
  changes: "Fact-checked and edited for Trio, 2026-12"
---

# iOS Human Interface Guidelines Design Skill

Framework for designing and auditing **native iOS apps** (SwiftUI and UIKit) aligned with Apple's Human Interface Guidelines. Use this skill for iPhone and iPad native apps, not web pages; for browser audits, see [Web Equivalents](#web-equivalents).

## Core Principle

Apple's iOS design philosophy rests on three pillars: **clarity** (every element legible and purposeful), **deference** (the interface never overshadows the content it presents), and **depth** (layering, transitions, and realistic motion convey hierarchy and spatial relationships).

**The foundation:** The best iOS apps internalize this philosophy rather than following HIG rules mechanically. Native components, system conventions, and platform consistency aren't constraints---they're the reason iOS users trust and enjoy apps that feel like they belong.

## Scoring (rule of thumb, not from Apple HIG)

**Goal: 10/10** *(skill scoring rubric, not from Apple HIG)* for native iOS app audits. Score 1 point per satisfied row of the Quick Diagnostic (6 rows), plus up to 4 points for native idiom: +1 semantic colors/text styles throughout (no hardcoded values), +1 system controls over custom reimplementations, +1 standard gestures and meaningful haptics, +1 SF Symbols and square app icon for system masking. Bands *(rule of thumb, not from Apple HIG)*: **9-10** = native, accessible, adapts to Dark Mode and Dynamic Type, zero foreign patterns; **5-6** = works but leaks Android idioms or hardcodes color/size; **<=3** = fails safe areas, touch targets, or VoiceOver. Always state the score and the specific improvements needed to reach 10/10.

## iOS Design Framework

### 1. Layout & Safe Areas

**Core concept:** iOS devices have specific screen dimensions, safe area insets, and hardware intrusions (notch, Dynamic Island, home indicator) that every layout must respect.

**Key insights (native iOS points):**
- Design for the smallest iPhone screen first, such as 375 pt width (rule of thumb, not from Apple HIG)
- Apple HIG: safe areas protect content from hardware intrusions (notch, Dynamic Island, home indicator)---never place interactive elements under them
- Standard content margins (16-20 pt) and 8 / 16 / 24 pt spacing increments (rule of thumb, not from Apple HIG)
- Apple HIG minimum touch target and list row height: 44 x 44 pt (native iOS points; see [Web Equivalents](#web-equivalents) for CSS px targets)

**Product applications:**

| Context | Layout Pattern | Example |
|---------|---------------|---------|
| **Status bar** | 20pt classic, 44-54pt on Dynamic Island devices | Time, signal, battery area |
| **Navigation bar** | 44pt standard row + ~52pt large title (~96pt total) | Back button, title, actions |
| **Content area** | Flexible, scrollable, respects safe area | Main app content |
| **Tab bar** | 49pt height, translucent with blur | 2-5 primary destinations |
| **Home indicator** | 34pt inset at bottom | System gesture area |

**Copy patterns (native SwiftUI):**
- Use `VStack { }`, which respects safe areas by default
- Use `.ignoresSafeArea()` only for backgrounds and decoration, never interactive content
- Test on multiple iOS device sizes, including compact iPhones and Pro Max

See [references/navigation.md](references/navigation.md) when laying out chrome---exact nav bar and tab bar dimensions, large-title behavior, and split-view rules.

### 2. Typography & Dynamic Type (Native iOS)

**Core concept:** In native iOS apps, Apple HIG specifies the San Francisco (SF Pro) typeface with semantic text styles that automatically scale for accessibility via Dynamic Type. Semantic styles give consistent platform hierarchy; Dynamic Type lets users read at their preferred size without breaking layouts.

**Key insights:**
- Default iOS sizes ([Apple typography](https://developer.apple.com/design/human-interface-guidelines/typography?changes=_2.)): **Large Title** is 34 pt regular (with a bold emphasized variant), **Title 1** is 28 pt regular, and **Body** is 17 pt regular; use semantic styles (`.subheadline`, `.footnote`, `.caption`) and `Color(.secondaryLabel)` instead of hardcoding sizes
- Avoid text smaller than 11 pt for readable content (Apple HIG; system tab bar labels excepted)
- Line height at least 1.3x font size and 35-50 characters per line on mobile (rule of thumb, not from Apple HIG)
- Prefer leading-aligned (left-aligned in LTR), non-justified text (rule of thumb, not from Apple HIG)

**Product applications:**

| Context | Typography Pattern | Example |
|---------|-------------------|---------|
| **Screen titles** | `.largeTitle` (34 pt regular baseline; bold emphasized) or `.title` (Title 1, 28 pt regular) | Large title collapses on scroll |
| **Body content** | `.body` style, 17 pt regular | List items, descriptions |
| **Secondary info** | `.subheadline` or `.footnote` | Timestamps, metadata |
| **Tab labels** | System tab bar label style | Tab bar item labels |
| **Buttons** | `.body` weight semibold | Primary action text |

**Copy patterns (native iOS / SwiftUI):**
- Use `.font(.title)`, `.font(.body)`, `.font(.caption)` instead of hardcoded sizes; `@ScaledMetric` for custom spacing that scales with Dynamic Type
- In native iOS app UIs, prefer weight and color variation over extreme size differences for hierarchy (Apple HIG). *Scope note:* this applies to native app UIs; marketing-only display rules (such as `top-design`'s 10:1 minimum ratio) apply only to marketing/landing pages, never app screens.
- Test all native iOS layouts at the largest Dynamic Type size (for browser zoom, see [Web Equivalents](#web-equivalents))

See [references/typography.md](references/typography.md) when matching a design to exact specs---per-style hex values and the Dark Mode text-color mapping.

### 3. Color & Dark Mode

**Core concept:** iOS provides semantic system colors that automatically adapt between light and dark appearances while preserving contrast and hierarchy.

**Key insights:**
- Use `Color(.label)`, `Color(.secondaryLabel)`, `Color(.systemBackground)` instead of hardcoded colors
- `Color(.systemBlue)` is the default tint; `.systemRed` for destructive actions; `.systemGreen` for success
- Dark Mode inverts text colors and shifts backgrounds darker while keeping relative hierarchy; accent colors need lower brightness and higher saturation to pop
- Maintain WCAG contrast minimums in both modes (4.5:1 for normal text; 3:1 for large text and UI components) and test with Increase Contrast enabled

**Product applications:**

| Context | Color Pattern | Example |
|---------|--------------|---------|
| **Primary text** | `Color(.label)` | Adapts white/black per mode |
| **Secondary text** | `Color(.secondaryLabel)` | Adapts per mode; check contrast and Increase Contrast |
| **Backgrounds** | `Color(.systemBackground)` / `.secondarySystemBackground` | Layered depth |
| **Destructive actions** | `Color(.systemRed)` | Delete buttons, warnings |
| **Interactive tint** | App accent color or `.systemBlue` | Links, toggle states |

**Copy patterns:**
- Use `.preferredColorScheme(.light)` and `.dark` in previews to test both modes side by side
- Define custom colors in the Asset Catalog with light/dark variants, not in code
- Never assume a background is white or black; test with Increase Contrast enabled

See [references/colors-depth.md](references/colors-depth.md) when checking contrast---the full WCAG ratio table (normal text, large text, UI components) and the tertiary/grouped-background tokens.

### 4. Navigation Patterns

**Core concept:** iOS uses a layered navigation model: tab bars for primary destinations, navigation stacks for hierarchical drilling, and modals for focused tasks. Users rely on these patterns to know where they are and how to get back; reinventing them makes the app feel foreign.

**Key insights:**
- Tab bar: 2-5 primary destinations, always visible, remembers state per tab
- Navigation bar: back button (top-left), title (center or large), actions (top-right); large title collapses on scroll
- Modals for focused tasks; dismiss via swipe-down or explicit close button
- Never use hamburger menus---iOS users expect tab bars
- Search bar can sit below the nav bar, hidden until pulled down

**Product applications:**

| Context | Navigation Pattern | Example |
|---------|-------------------|---------|
| **App structure** | Tab bar with 3-5 tabs | Home, Search, Profile |
| **Content hierarchy** | Push navigation (drill-down) | List > Detail > Edit |
| **Focused tasks** | Modal presentation | Compose, settings, filters |
| **Search** | Pull-down search bar | Spotlight-style search |
| **Split view** | iPad sidebar + detail | Mail, Notes on iPad |

**Copy patterns:**
- Back button text should be the previous screen's title, not "Back"
- Tab labels are single words ("Home", "Search"); modal titles describe the task ("New Message", "Edit Profile")
- Use `NavigationStack` (not deprecated `NavigationView`) in SwiftUI

### 5. Controls & Inputs

**Core concept:** iOS provides a rich library of native controls (buttons, lists, toggles, pickers, menus, text fields) that users already understand and expect.

**Why it works:** Native controls ship with built-in accessibility, haptics, and learned interaction patterns; custom controls create friction and miss edge cases Apple already solved.

**Key insights:**
- Page-level actions go in the nav bar (top) or action bar (bottom)
- Primary buttons are filled with the theme color; secondary are outlined or text-only
- Destructive actions use red and require confirmation when irreversible
- Lists (table views) are the fundamental iOS content pattern
- Match keyboard type to input (`.emailAddress`, `.phonePad`, `.URL`); use `.textContentType` for autofill

**Product applications:**

| Context | Control Pattern | Example |
|---------|----------------|---------|
| **Forms** | Native text fields with proper keyboard types | Email field with @ keyboard |
| **Settings** | Grouped list with toggles, disclosure | iOS Settings style |
| **Selection** | Picker, segmented control, or action sheet | Date picker, sort options |
| **Destructive actions** | Red button + confirmation alert | "Delete Account" flow |
| **Context actions** | Long press menu or swipe actions | Edit, share, delete on row |

**Copy patterns:**
- Pair `.keyboardType(.emailAddress)` with `.textContentType(.emailAddress)`
- Prefer system confirmations: `.alert()` or `.confirmationDialog()`; use `.swipeActions` on list rows
- Place primary action buttons at the bottom of the screen within thumb reach

**Ethical boundary:** Never disguise ads as native controls or make destructive actions easy to trigger accidentally.

See [references/components.md](references/components.md) when building a specific control---button styles, list/section variants, picker vs segmented-control choice, and confirmation-dialog wiring. See [references/keyboard-input.md](references/keyboard-input.md) when building forms---keyboard-type table, input accessory views, and hardware-keyboard shortcuts.

### 6. Accessibility (Native iOS)

**Core concept:** Native iOS apps have platform accessibility features (VoiceOver, Dynamic Type, Switch Control, Voice Control) that must be supported as a first-class concern. App Store review can reject native apps that are unusable with assistive technologies. *(The SwiftUI, Dynamic Type, VoiceOver, and Xcode checks below apply only to native iOS apps; for browser web pages, use [Web Equivalents](#web-equivalents).)*

**Key insights (native iOS / SwiftUI):**
- Every native interactive element needs `.accessibilityLabel` (or UIKit `accessibilityLabel`); use `.accessibilityValue` for state and `.accessibilityHint` for effect
- Group related native elements with `.accessibilityElement(children: .combine)`
- Support Dynamic Type at all sizes in native iOS views; test at the largest setting
- Honor Apple HIG's 44 x 44 pt native iOS touch target (Section 1) and WCAG contrast minimums (Section 3: 4.5:1 normal text; 3:1 large text and UI components) as accessibility requirements
- Never convey meaning through color alone

**Product applications (native SwiftUI):**

| Context | Native iOS Pattern | Example |
|---------|-------------------|---------|
| **Icons** | `.accessibilityLabel("Favorite")` | Heart icon with label |
| **Sliders** | `.accessibilityValue("\(Int(volume * 100))%")` | Volume control |
| **Buttons** | `.accessibilityHint("Shares this item")` | Share button |
| **Groups** | `.accessibilityElement(children: .combine)` | Avatar + name row |
| **Images** | Decorative: `.accessibilityHidden(true)` | Background patterns |

**Copy patterns (native iOS & Xcode):**
- Write VoiceOver labels as nouns ("Favorite", "Settings"); write hints as actions ("Shares this item with others")
- Test the complete native iOS app flow using only VoiceOver
- Use Xcode's Accessibility Inspector to audit native iOS contrast and accessibility labels

See [references/accessibility.md](references/accessibility.md) before sign-off---the full VoiceOver-implementation patterns and a pre-ship accessibility checklist to run the app against.

### 7. Icons & Images

**Core concept:** Native iOS apps use SF Symbols as the standard icon system and supply square app icons to which iOS applies system masking automatically ([Apple app icons](https://developer.apple.com/design/human-interface-guidelines/app-icons/)). SF Symbols align optically with San Francisco text and scale with Dynamic Type, so they stay aligned and crisp at every weight and size.

**Key insights:**
- Use SF Symbols (`Image(systemName:)`) for all standard icons---they scale with text
- App icons: export a square asset (e.g., 1024x1024 px); Apple specifies system masking, so let iOS apply the rounded mask automatically rather than pre-rounding corners ([Apple app icons](https://developer.apple.com/design/human-interface-guidelines/app-icons/))
- iOS 18+ supports light, dark, and tinted icon variants
- Avoid text in app icons; keep designs simple with recognizable silhouettes

**Product applications:**

| Context | Icon Pattern | Example |
|---------|-------------|---------|
| **Tab bar** | SF Symbols, filled variant for selected | `house.fill`, `magnifyingglass` |
| **Navigation bar** | SF Symbols at regular weight | `gear`, `plus`, `ellipsis` |
| **List accessories** | SF Symbols, secondary color | `chevron.right`, `checkmark` |
| **App icon** | 1024px square, simple bold design | Single recognizable glyph |

**Copy patterns:**
- Use `Image(systemName: "heart.fill")`; apply `.symbolRenderingMode(.hierarchical)` for multi-color depth
- Size symbols relative to text with `.imageScale(.large)` or `.font()`
- Browse symbols in the free SF Symbols app from Apple

**Ethical boundary:** Never use icons that suggest functionality that doesn't exist or contradict iOS conventions (trash = delete, not archive).

See [references/app-icons.md](references/app-icons.md) when exporting the app icon---per-context size table, system masking guidance, and the iOS 18 light/dark/tinted variant requirements.

### 8. Gestures & Haptics

**Core concept:** iOS defines standard gestures (swipe back, pull to refresh, long press for context menu) and haptic feedback patterns that must be respected and never overridden. Gestures are muscle memory---repurposing swipe-back or pull-to-refresh disorients users; haptics give invisible confirmation that an action registered.

**Key insights:**
- Never override: swipe-right-from-edge (back), swipe-down on modal (dismiss), pull-down on list (refresh)
- Swipe-left on rows reveals actions; long press shows context menus; pinch zooms images and maps
- Three haptic types: impact (physical actions), notification (outcomes), selection (UI changes)
- Haptics should be subtle and meaningful---never constant or annoying

**Product applications:**

| Context | Gesture/Haptic Pattern | Example |
|---------|----------------------|---------|
| **Navigation** | Swipe right from left edge | System back gesture |
| **Modals** | Swipe down to dismiss | Sheet dismissal |
| **Lists** | Pull to refresh, swipe for actions | Refresh content, delete row |
| **Confirmation** | `.success` haptic on completion | Payment confirmed |
| **Selection** | Selection haptic on toggle/pick | Picker wheel scroll |

**Copy patterns:**
- `UIImpactFeedbackGenerator(style: .medium)` for physical interactions; `UISelectionFeedbackGenerator()` for UI state changes
- `UINotificationFeedbackGenerator()` with `.success`, `.warning`, `.error` for outcomes
- Call `.prepare()` before triggering haptics to minimize latency

See [references/gestures.md](references/gestures.md) when wiring gestures or animation---the full reserved-gesture table, haptic-generator recipes, and standard animation timing/curves.

## Common Mistakes (Native iOS)

| Mistake | Why It Fails | Fix |
|---------|-------------|-----|
| **Overriding standard gestures** | Breaks muscle memory for swipe-back, pull-refresh | Use system gestures as intended; custom gestures only for supplementary actions |
| **Touch targets under 44pt** | Mis-taps, frustration, accessibility failures on iOS | Make all native interactive elements at least 44 x 44 pt (Apple HIG) |
| **Ignoring safe areas** | Content hidden behind notch, Dynamic Island, home indicator | Respect safe area insets; `.ignoresSafeArea()` only for backgrounds |
| **Using Android patterns on iOS** | Hamburger menus, top tabs, FABs feel foreign | Use tab bars, bottom sheets, native iOS components |
| **Skipping Dark Mode** | Broken layouts, unreadable text for Dark Mode users | Use semantic colors; test both appearances |
| **Hardcoding font sizes** | Breaks Dynamic Type, excludes low-vision users | Use semantic text styles (`.title`, `.body`, `.caption`) throughout |
| **Low contrast text** | Fails contrast minimums; unreadable in sunlight | Maintain 4.5:1 normal text (3:1 large text and UI parts); test with Increase Contrast |
| **Not testing on real devices** | Simulator misses performance, haptics, safe area edge cases | Test on physical iOS devices at smallest and largest sizes |

## Quick Diagnostic (rule of thumb, not from Apple HIG)

Audit any **native iOS app** interface *(the 6-row diagnostic checklist format is a skill rule of thumb, not from Apple HIG; underlying requirements such as 44 x 44 pt targets, safe areas, Dynamic Type, and VoiceOver come from Apple HIG)*. For web pages, skip this table and use [Web Equivalents](#web-equivalents) below.

| Question | If No | Action (Native iOS) |
|----------|-------|--------|
| Does the layout respect safe areas on all iOS device sizes? | Content hidden behind hardware | Audit on compact iPhone and Pro Max; fix SwiftUI/UIKit insets |
| Are all native touch targets at least 44 x 44 pt? | Mis-taps and accessibility failures | Increase tap areas; SwiftUI `.frame(minWidth: 44, minHeight: 44)` |
| Does the native app work fully in Dark Mode? | Broken/unreadable UI for Dark Mode users | Replace hardcoded colors with semantic system colors |
| Does text scale properly with Dynamic Type? | Excludes low-vision users | Use semantic SwiftUI/UIKit text styles; test at largest setting |
| Can a VoiceOver user complete every task? | App inaccessible to blind users | Add native accessibility labels, values, hints to all interactive elements |
| Are navigation patterns native iOS? | App feels foreign | Replace hamburger menus with tab bars; standard push/modal navigation |

## Web Equivalents

This skill is for **native iOS apps**, not web pages. When auditing a web page in a browser, drop native SwiftUI, Dynamic Type, and Xcode Accessibility Inspector checks and apply these [WCAG 2.2](https://www.w3.org/TR/WCAG22/) equivalents instead:

- **HTML accessible names:** Replace SwiftUI `.accessibilityLabel`/`.accessibilityValue`/`.accessibilityHint` with native HTML semantics (`<button>`, `<a href>`, `<label for="...">`), `aria-label`/`aria-labelledby`, `aria-describedby`, and `alt=""` on decorative images.
- **Keyboard navigation:** Test every task using Tab/Shift+Tab, Enter/Space, and Escape, and verify a visible focus indicator on every interactive element.
- **Zoom to 200%:** Replace iOS Dynamic Type checks with zooming the browser page to 200% and verifying no clipped text, overlap, or horizontal overflow.
- **Target size (CSS pixels):** Measure targets in CSS pixels (`CSS px`), not iOS points. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) AA minimum is `24 x 24 CSS px` (with inline/spacing exceptions); `44 x 44 CSS px` is a recommended comfortable size, not the AA minimum.
- **Contrast (WCAG 2.2):** Maintain `4.5:1` minimum for normal text and `3:1` for large text (`24 CSS px` regular, or about `18.7 CSS px` bold) and UI parts ([WCAG contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum)).

## Beyond Core UI

The eight framework sections above each link their deep-dive reference inline at the point of need. Three further references cover system surfaces that sit outside the on-screen UI:

- See [references/privacy-permissions.md](references/privacy-permissions.md) when the app requests camera, location, contacts, or any protected resource---request timing, pre-permission priming screens, usage-string wording, and the denied-permission recovery path.
- See [references/widgets-extensions.md](references/widgets-extensions.md) when building a Home Screen widget, App Clip, Live Activity, or share/action extension---supported sizes and per-surface design constraints.
- See [references/system-integration.md](references/system-integration.md) when wiring the app into the OS---Siri/Shortcuts intents, Handoff, drag-and-drop, universal links, and Spotlight indexing.

## Further Reading

For the complete guidelines, platform-specific guidance, and latest updates:

- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) --- the definitive reference for all Apple platforms
- [SF Symbols](https://developer.apple.com/sf-symbols/) --- Apple's icon system, 5,000+ configurable symbols
- [Apple Design Resources](https://developer.apple.com/design/resources/) --- official Figma/Sketch templates and UI kits
- [WWDC Design Sessions](https://developer.apple.com/videos/design/) --- videos on design principles and new features
- *"Designed by Apple in California"* --- photo book of Apple's design process (out of print; Apple no longer sells it)
- [*"The Design of Everyday Things"*](https://www.amazon.com/Design-Everyday-Things-Revised-Expanded/dp/0465050654?tag=wondelai00-20) by Don Norman --- the human-centered design text that influenced Apple
- [*"Universal Principles of Design"*](https://www.amazon.com/Universal-Principles-Design-Revised-Updated/dp/1592535879?tag=wondelai00-20) by William Lidwell, Kritina Holden, and Jill Butler --- 125 principles applicable to iOS

## About the Author

The **Apple Human Interface Guidelines** are written and maintained by Apple's Human Interface Design team, one of the most influential design organizations in technology. First published in 1984 alongside the original Macintosh, the HIG established principles---direct manipulation, consistency, user control---that defined graphical interface design and have evolved through iPhone, iPad, Apple Watch, and Vision Pro. It remains freely available at developer.apple.com as the essential reference for Apple platforms.
