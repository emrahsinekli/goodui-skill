# Motion

Motion should answer a person's action or explain a change. Motion that plays because a section scrolled into view is decoration, and the same fade-up on every section is the most common tell of a generated page. Several numbers here follow Emil Kowalski's published animation guidance, which is worth reading in full.

## Decide per element

| How often a person sees it | Motion |
| --- | --- |
| Many times a minute (typing, keyboard shortcuts, list navigation, command palette open) | None |
| Many times a session (hover, tabs, toggles) | Colour and opacity only, 100-150ms |
| Occasionally (menus, popovers, dialogs, drawers, toasts) | 150-300ms enter, faster exit |
| Once (first visit, onboarding, a success moment, the page's one authored moment) | May be richer and longer |

Ask what it is for: feedback (a press), continuity (where did that panel come from), state (loading became done), explanation (how the product works). No answer, no animation.

## Values

```css
--ease-out: cubic-bezier(0.22, 1, 0.36, 1);       /* entering, responding */
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);    /* moving on screen */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);    /* sheets, drawers */
```

| Element | Duration |
| --- | --- |
| Press feedback (`scale(0.97)` on `:active`) | 100-160ms |
| Tooltip, small popover | 120-200ms |
| Dropdown, select, menu | 150-250ms |
| Dialog, drawer, sheet | 200-400ms |
| Toast | 300-400ms |
| Explanatory or hero moment | as long as the story needs, once |

- Never `ease-in` for UI: it starts slow exactly when the eye is watching.
- Exit faster than enter (enter 220ms, exit 160ms).
- Enter from `opacity: 0; transform: scale(0.96)` or a small translate, never from `scale(0)`.
- Popovers and menus grow from their trigger (`transform-origin` at the trigger); dialogs from the centre.
- Stagger groups by 30-60ms, at most 6-8 items, once.

## Properties and performance

- Animate `transform`, `opacity`, `filter`, `clip-path`. Never `transition: all`; list the properties.
- Height and width: use `grid-template-rows: 0fr → 1fr`, `interpolate-size: allow-keywords` where supported, or FLIP, not raw height animation on big blocks.
- CSS transitions for state changes that can be interrupted; keyframes for one-shot sequences; springs (Motion) for drag and gestures that must keep velocity.
- `@starting-style` animates elements entering the DOM without JavaScript.
- The View Transitions API (`document.startViewTransition`, or the framework's wrapper) for page and large state changes.

## Respect the reader

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}
```

Reduced motion means no movement, not no feedback: keep opacity and colour changes that show state. Gate hover motion with `@media (hover: hover) and (pointer: fine)`. Nothing loops forever except a loading indicator, and only one looping thing per screen.
