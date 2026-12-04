# goodui skill

Your coding agent writes UI faster than anyone can review it. That is why generated pages look alike: nobody decided anything, and nobody looked.

This skill makes the agent do both. It decides a direction from the subject before the first line of code, installs tested components instead of hand-rolling the hard ones, and then **opens the page in your own Chrome or Edge at phone, tablet and desktop widths, takes screenshots, measures what hurts readers and what gives away AI-made UI, and fixes it until clean.**

## What it changes

Same prompt, same model (Claude Code with Opus, headless, one run each), with and without the skill in `.claude/skills/`. Both pages were then judged by the same `goodui check`.

![Without the skill: 3 FIX, 7 TASTE. With the goodui skill: 0 FIX, 0 TASTE](docs/landing-1440.png)

| Task | Without the skill | With the skill |
| --- | --- | --- |
| Landing page for a time-tracking tool for freelance designers | **3 FIX, 7 TASTE.** 20 text contrast failures (the main button's label at 2.31:1), the header wider than a 390px phone, a broken heading order; "Trusted by 2,400+" and "no credit card required" invented, a "Now in public beta" pill, eyebrow labels, three identical icon cards, the same fade-up on every section, `transition: all`, Segoe UI | **0 FIX, 0 TASTE.** Instrument Sans with Source Serif 4, the product shown as a real invoice in the first screen, no prices or terms the brief did not give |
| Order dashboard for a neighbourhood bakery | **4 FIX, 2 TASTE.** 75 contrast failures, 44 labels under 12px, the orders table wider than a phone, a broken heading order | **0 FIX, 1 TASTE** (DM Sans; this run used an earlier version of the skill) |

![The same two landing pages on a 390px phone](docs/landing-390.png)

![The bakery dashboard with and without the skill](docs/dashboard-1440.png)

With the skill the agent picked it up by itself, wrote a direction, ran `check`, opened its own screenshots, fixed what it found and ran `check` again. That took 4.8 to 6.6 minutes and $0.68 to $1.12 per run, against 2.1 to 3.2 minutes and $0.33 to $0.57 without. At the end it listed every fact it had to make up (invoice number, client name, rates) so a person can replace them.

Earlier versions of the skill passed their own check and still leaked things: one wrote "Free for 14 days, no card required", another put a small accent label over every section heading and "© 2024" in the footer. Each of those is now a rule, and the landing page above comes from the version in this repo. One run per task is a small sample: run it on your own prompts.

## What it adds to your agent

**Eyes.** `goodui check <url>` renders the page in the Chromium browser you already have (no Puppeteer, no download, no Python) at 390, 768 and 1440 px and reports:

- what hurts a reader, with the selector and the measured value: text contrast (against the colour actually painted under it), horizontal overflow and content cut off on phones, clipped text, text under 12px, tap targets under 24px that touch their neighbours (WCAG 2.5.8), controls without an accessible name, clickable divs keyboard users cannot reach, invisible keyboard focus (it presses Tab and compares), broken and stretched images, missing alt, broken heading order, lines over 90 characters, placeholder copy, JavaScript errors and failed requests;
- 22 tells of generated UI: the font that actually drew the text (read from the browser, not guessed from CSS) when it is Inter, Roboto, Arial, system-ui, Poppins, Geist, DM Sans and friends; gradient text; purple and indigo defaults; coloured glows; eyebrow labels (tracked caps, or a small accent label over every section heading) and "New ·" pills above headings; tracked caps everywhere; rows of identical icon cards; cards in cards; side stripes; emoji icons; arrows glued to buttons; 01/02/03 section numbers; "A · B · C" meta lines; the same fade-up entrance on every section; `transition: all`; the cream-and-serif and black-and-acid "tasteful" defaults; grey text on colour; long centred paragraphs; a copyright year from the past (the model's training year); and promises nobody gave the agent ("Trusted by 2,400+", "4.9/5", "14-day free trial, no card required");
- screenshots of the first screen and the whole page in slices, so the agent can look at composition and hierarchy, which no rule can judge.

Product mockups drawn scaled-down, `inert` and `aria-hidden` regions are skipped: they are pictures of UI, not UI. Text that quotes a tell on purpose (docs, style guides) can be marked `data-goodui-ignore="rule-id"`.

**Taste it can act on.** A short SKILL.md with a five-line direction (subject, reader, job, the one memorable thing, what to refuse), a floor of measurable rules (type, colour, space, controls, motion, words), and references for type, colour, motion, copy and review. Every rule names a number or a check.

**Parts.** `goodui find "booking calendar"` searches 472 tested React pieces (171 free MIT components and blocks, the rest Pro) and prints the shadcn install line, so the agent installs a calendar, data table, command palette or toast stack that already handles keyboard, focus, RTL and reduced motion instead of writing a fragile one.

**A hook (Claude Code plugin).** After every Write or Edit of a UI file the source is scanned and findings come back to the agent with line numbers, so it can't forget to check.

## Install

Any agent that reads skills (Claude Code, Codex, Cursor, Copilot, Gemini CLI, OpenCode, Windsurf and others):

```bash
npx skills add emrahsinekli/goodui-skill
```

Claude Code plugin, with the hook:

```
/plugin marketplace add emrahsinekli/goodui-skill
/plugin install goodui@goodui
```

Or copy `skills/goodui` into your project's `.claude/skills/` (or `.agents/skills/`, `.cursor/skills/`...).

Needs Node 18+ and Chrome, Edge, Chromium or Brave. Set `GOODUI_CHROME` if yours is somewhere unusual.

## Use

Ask for UI as usual: "build a landing page for ...", "redesign the settings screen", "review this page". The agent picks the skill up from its description.

Run the tools yourself too:

```bash
node .claude/skills/goodui/scripts/goodui.mjs check http://localhost:3000        # render, measure, screenshot
node .claude/skills/goodui/scripts/goodui.mjs check http://localhost:3000 --dark
node .claude/skills/goodui/scripts/goodui.mjs lint src/                           # source scan with file:line
node .claude/skills/goodui/scripts/goodui.mjs find "data table with filters"     # tested components
```

`check` exits with 2 when something must be fixed, so it works in CI. `--json` gives the full report. Screenshots go to `.goodui/`.

Everything runs on your machine. The only network traffic is the page you point it at.

## Tests

`npm test` renders purpose-built pages in a real browser and checks that every rule fires where it should and stays quiet on a clean page (plus source-scan and catalogue tests).

## Prior art

Built after reading what already works: Anthropic's `frontend-design` skill (the list of generated-page clusters), Impeccable (a detector in the loop), and Emil Kowalski's skills (motion numbers). goodui's addition is the real-browser check with screenshots and measured reader rules, and finished components to install.

MIT licence. Made by [goodui](https://goodui.dev).
