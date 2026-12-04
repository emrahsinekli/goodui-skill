---
name: goodui
description: Builds web UI that looks decided instead of generated, and proves it in a real browser. Use for any frontend work - landing pages, dashboards, app screens, components, redesigns, polish passes, UI reviews - in React, Next.js, Tailwind, Vue, Svelte or plain HTML. Sets a direction from the subject, installs tested components instead of hand-rolling hard ones, then renders the page in the local Chrome or Edge at phone, tablet and desktop widths, saves screenshots, measures contrast, overflow, tap targets, keyboard focus, fonts and 22 tells of AI-made UI, and fixes until clean.
---

# goodui

You can write UI faster than anyone can review it. That is why generated pages look alike: nobody decided anything, and nobody looked. This skill makes you do both. Decide a direction from the subject before the first line of code, use finished parts where they exist, then look at what you built in a real browser and fix what the measurements and the screenshots show.

`<skill>` below means the folder that holds this file. The script needs Node 18+ and any Chromium browser already on the machine (Chrome, Edge, Chromium, Brave). Nothing to install.

## The loop

Run it for every UI task, small ones included. A button restyle still gets step 4.

1. **Direction.** Read [references/direction.md](references/direction.md), then write five lines before code: the subject and its world (materials, documents, vocabulary you can borrow), who reads the page and where, the one job of the page, the one memorable thing, and the refusal: one concrete sentence describing the page a model would make for this brief with no direction ("centred 'Get paid faster' headline, purple gradient, three icon cards, fake testimonials"), which you will not build. Then the tokens: two faces, 4-6 OKLCH colours, density, radius, the one moving moment. If the brief pins a look, a font or a palette, that wins over everything here.
2. **Parts.** For anything with real behaviour (calendar, scheduler, data table, charts, command palette, toasts, combobox, date picker, rich or code editor, chat, kanban, file upload, carousel), look for a finished piece first:
   `node <skill>/scripts/goodui.mjs find "booking calendar"`
   Free goodui pieces are MIT and install with the shadcn CLI in React + Tailwind projects; see [references/components.md](references/components.md) for when to install and how Pro licences work. Outside React, or when nothing fits, build it yourself to the floor below.
3. **Build** to the floor below, spending boldness in one place.
4. **Look.** Start the dev server (or use the built .html file) and run
   `node <skill>/scripts/goodui.mjs check http://localhost:3000`
   It renders at 390, 768 and 1440 px, prints findings with selectors and saves screenshots. Open the `-fold.png` shots at 390 and 1440 with your image-reading tool, then the slices (`-01.png`, `-02.png` ...) for the rest of the page. The numbers cannot see hierarchy, rhythm or whether the page fits the brief; your eyes on the screenshots can.
5. **Fix.** Every FIX item gets fixed. Every TASTE item goes unless your direction chose it on purpose; say which ones you kept and why. Re-run `check` until FIX is empty, then look once more and remove one thing that does not earn its place.
6. **Report** in a few lines: the direction, the parts you installed, the check result before and after (counts of FIX and TASTE), and every fact on the page the brief did not give you (prices, plans, trial terms, dates, sample names), so the user can confirm or replace them. Never report a check you did not run.

Without a browser, `node <skill>/scripts/goodui.mjs lint src/` reads the source for the same tells with file:line. It is a fallback, not the judge.

## The floor

These hold on every surface. Numbers are minimums, not targets.

**Type.** One family, or two that are clearly different. Read [references/type.md](references/type.md) and pick them for the subject. Inter, Roboto, Arial, system-ui, Geist, DM Sans, Plus Jakarta Sans, Manrope, Outfit, Poppins, Montserrat and Space Grotesk are what models reach for (`check` reports the font that actually rendered), so use them only when the brand already does. Body 16px or more (never under 12px anywhere), line height 1.45-1.7 for body and 1.0-1.2 for display, 60-75 characters per line (`max-width: 65ch`). A clear scale with few steps (for example 14 / 16 / 20 / 28 / 44 / 72). Headings use `text-wrap: balance`, body `text-wrap: pretty`. Tabular numbers in tables and prices.

**Colour.** Build the palette from the subject in OKLCH ([references/color.md](references/color.md)): tinted neutrals, one accent used sparingly, semantic colours only for meaning. Text contrast 4.5:1 (3:1 at 24px+ or 18.7px+ bold), focus rings and control borders 3:1. Light or dark from where and when the product is used, not from the category. Define both themes when the product needs them and test both (`check --dark`).

**Space and layout.** One spacing scale (4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96). Related things close, groups far apart, more space above a heading than below it. Content width capped (about 64-72rem for pages, 65ch for text). No horizontal scroll at 320px wide: `min-w-0` on flex and grid children, `minmax(0, 1fr)` columns, `max-w-full` on media. Use `min-h-dvh`, never a fixed `h-screen`.

**Controls.** Real `<button>` and `<a href>`. Every control has a name a screen reader can say. Tap targets 44px on phones for primary actions, never under 24px. A visible `:focus-visible` ring on everything focusable (2px, offset, accent colour). Hover styles inside `@media (hover: hover)`. States designed, not left to defaults: hover, active (`scale(0.97)` for 100-160ms), disabled, loading, empty, error.

**Motion.** Decide per element: frequent actions (typing, keyboard shortcuts, list navigation) get none; occasional ones (menus, dialogs, toasts) get 150-300ms; one authored moment per page may run longer. Ease-out for things entering, ease-in-out for things moving, never ease-in. Animate transform, opacity, filter, clip-path; name properties instead of `transition: all`. Enter from `scale(0.95)` + opacity, not `scale(0)`. Honour `prefers-reduced-motion`. Details in [references/motion.md](references/motion.md).

**Images and icons.** Real images or none: never a grey box with "Image" in it. `alt` on every image (`alt=""` for decoration), fixed aspect ratio, `object-fit: cover`. One icon set at one stroke weight; never emoji as icons.

**Words.** The product's own words: name the action on the button ("Book a table", not "Submit"), keep that name through the flow ("Publish" → "Published"), errors say what happened and how to fix it. No lorem ipsum, no "John Doe", no invented numbers, logos, reviews, customer counts, trial lengths or guarantees: if the brief has none, leave the slot out or mark it clearly for the user. Prices and terms ("free", "14-day trial", "cancel anytime") come only from the brief; without them the button names the action ("Start tracking") and says nothing about money. The current year in footers, printed by code, not typed. [references/copy.md](references/copy.md).

## Refuse unless the brief asks

These are defaults, not choices: they appear on generated pages whatever the subject. `check` and `lint` flag them by these names.

- `gradient-text`, `ai-purple` (purple/indigo/violet gradients, indigo-600 buttons), `glow` (coloured zero-offset shadows)
- `eyebrow` (tiny tracked capitals above a heading, or a small accent label above every section heading), `pill-kicker` ("New · ..." pill above the h1), `caps-labels`
- `icon-cards` (three or more identical icon + heading + text cards as the page structure), `nested-card`, `side-stripe`
- `emoji-icon`, `arrow-suffix` ("Get started →" on every button), `section-numbers` (01 / 02 / 03 without a real sequence), `dot-meta` ("A · B · C" everywhere)
- `uniform-entrance` (the same fade-up on every section), `transition-all`
- `cream-serif` (cream page, high-contrast serif, terracotta accent) and `dark-neon` (near-black page, one acid accent): the two "tasteful" defaults
- `default-font`, `centered-paragraph`, `gray-on-color`, `stale-year` (© a past year: the model's training year)
- `unverified-claim`: user counts, "Trusted by 2,400+", star ratings, "14-day free trial, no card required", money-back guarantees: promises the brief never gave you

Also refuse what no detector sees: a hero that is a big centred headline over a gradient blob, a stats row of round numbers nobody gave you, testimonials from invented people, a logo wall of fake companies, "Trusted by thousands", and a page that could be for any product if you swapped the name.

## Surfaces

Pick from the surface, not the product. A developer tool's landing page is a landing page.

- **Landing, pricing, campaign**: the page has to earn attention and one action. Open with the most characteristic thing of the subject: the product working, a real picture, a sentence only this product can say. One primary action, repeated at the end. Full commitment to the direction.
- **App screens, dashboards, settings, admin**: the reader is doing a task, often for hours. Density, scanability, consistency and keyboard speed beat expression; the brand lives in precise details (type, one accent, states). Prefer tables and lists to cards, and installed parts to hand-rolled widgets.
- **Docs, articles, help**: comprehension first: measure, hierarchy, code blocks, anchors, search. Quiet.
- **Portfolio, gallery, showcase**: the work leads from the first screen and the interface steps back.

## Commands

```
node <skill>/scripts/goodui.mjs check <url | file.html | folder>   render, measure, screenshot
    --widths 390,1440   --dark   --fold-only   --out .goodui   --json     (exit 2 = something to fix)
node <skill>/scripts/goodui.mjs lint [path]                          source scan, file:line   (--json)
node <skill>/scripts/goodui.mjs find <need>                          tested components        (--free --limit 8 --json)
```

- `check` needs the page reachable: a running dev server URL, a deployed URL, or a built `.html` file. Screenshots and `<name>-report.json` go to `.goodui/` (add it to `.gitignore`).
- No browser found: install Chrome or Edge, or set `GOODUI_CHROME` to a Chromium executable.
- A finding inside a scaled-down product mockup, `inert` or `aria-hidden` region is skipped on purpose: it is a picture of UI, not UI.
- A page that quotes a tell on purpose (a style guide showing "Trusted by 2,400+" as a bad example) can mark that element `data-goodui-ignore="unverified-claim"` (rule ids separated by spaces; empty means every rule). Use it only for quotations, never to hide a real finding, and list every use in the report.
- Reviewing without building ("review this page", "why does this look generic"): run `check`, read [references/review.md](references/review.md), and answer with the findings ranked by what hurts the reader most, each with the fix.
