// Every finding the checker can report, in words an agent can act on.
// level "fix": a reader is hurt by it (can't read, can't tap, can't reach, broken). Fix all of them.
// level "taste": a default that shows up on generated pages whatever the subject. Keep one only if the brief chose it.

export const RULES = {
  // ---------- fix ----------
  "overflow-x": {
    level: "fix",
    title: "Page is wider than the screen",
    fix: "Find the element that sticks out (listed) and let it shrink: min-w-0 on flex/grid children, max-w-full on media, break-words on long strings, minmax(0,1fr) for grid columns. Never hide it with overflow-x:hidden on body.",
  },
  "cut-off": {
    level: "fix",
    title: "Content is cut off at the right edge",
    fix: "body or html hides horizontal overflow, so these elements are silently cropped on this width. Make them fit (wrap, shrink, stack) instead of hiding the overflow.",
  },
  "text-clipped": {
    level: "fix",
    title: "Text is cut off inside its box",
    fix: "The box hides text that does not fit. Let it wrap, give it room, or truncate on purpose with text-overflow: ellipsis plus a title or tooltip for the full text.",
  },
  contrast: {
    level: "fix",
    title: "Text contrast is too low",
    fix: "Body text needs 4.5:1, large text (24px+, or 18.7px+ bold) 3:1. Darken or lighten the text colour (keep its hue; on coloured surfaces tint it from the surface) rather than changing the background.",
  },
  "tiny-text": {
    level: "fix",
    title: "Text smaller than 12px",
    fix: "12px is the floor for anything a person must read (16px for body text on phones). Raise the size; if space is the problem, cut words instead.",
  },
  "tap-target": {
    level: "fix",
    title: "Tap target too small and too close to another",
    fix: "Give the control at least 24x24 CSS px (44x44 for primary actions on phones), for example with padding or a ::before hit area, or space it 24px away from its neighbours.",
  },
  "no-name": {
    level: "fix",
    title: "Control without an accessible name",
    fix: "Screen readers announce it as just 'button' or 'link'. Add visible text, or aria-label on icon-only controls, or a <label> for inputs.",
  },
  "no-role": {
    level: "fix",
    title: "Focusable box with a click handler but no role",
    fix: "Use a real <button> or <a href>. If it must stay a div, add role, tabIndex and Enter/Space key handling.",
  },
  "click-div": {
    level: "fix",
    title: "Clickable element keyboard users cannot reach",
    fix: "It has a pointer cursor but is not a button, link or focusable control. Make it a <button> (or <a href> if it navigates).",
  },
  "img-alt": {
    level: "fix",
    title: "Image without alt",
    fix: "Add alt text that says what the image shows, or alt=\"\" if it is decoration.",
  },
  "broken-image": { level: "fix", title: "Image failed to load", fix: "The file is missing or the path is wrong. Fix the src or remove the image." },
  "img-distorted": {
    level: "fix",
    title: "Image is stretched",
    fix: "Its box has a different aspect ratio from the picture. Use object-fit: cover (or contain) or let height be auto.",
  },
  "heading-order": {
    level: "fix",
    title: "Heading structure is broken",
    fix: "One h1 per page, then h2, h3 in order without skipping levels. Pick the tag for structure; set the size with CSS.",
  },
  "long-lines": {
    level: "fix",
    title: "Lines are too long to read",
    fix: "Body text reads best at 60-75 characters per line. Set max-width: 65ch (Tailwind max-w-prose) on the text block.",
  },
  "focus-invisible": {
    level: "fix",
    title: "Keyboard focus is invisible",
    fix: "Pressing Tab lands here and nothing changes on screen. Add a :focus-visible style: a 2px outline or ring in the accent colour with an offset. Never remove the outline without replacing it.",
  },
  "console-error": { level: "fix", title: "JavaScript error on the page", fix: "Read the message and fix the code; a page that throws is often half-rendered." },
  "request-failed": { level: "fix", title: "A file the page needs failed to load", fix: "Fix the path or remove the reference (fonts, scripts, styles and images listed)." },
  "placeholder-copy": {
    level: "fix",
    title: "Placeholder text left in",
    fix: "Replace with the product's real words. Never ship lorem ipsum, John Doe or 'Your company here'.",
  },

  // ---------- taste ----------
  "default-font": {
    level: "taste",
    title: "The font every generated page uses",
    fix: "Inter, Roboto, Arial, system-ui, Poppins, Montserrat, Geist and friends say 'nobody chose this'. Pick a face whose character fits the subject (see references/type.md) and self-host it. Ignore only if it is the brand's own font.",
  },
  "gradient-text": {
    level: "taste",
    title: "Gradient-filled text",
    fix: "The most common tell of a generated hero. Make emphasis with size, weight or a single solid colour.",
  },
  "ai-purple": {
    level: "taste",
    title: "Indigo, violet or purple as the default accent",
    fix: "Purple-to-blue gradients and indigo-600 buttons are what models reach for when nothing was decided. Derive the accent from the subject (references/color.md).",
  },
  eyebrow: {
    level: "taste",
    title: "Kicker label above the heading",
    fix: "Small tracked capitals above a heading, or a small accent label above every section heading, is template chrome. Delete it and let the heading carry the meaning; move real information into the heading or the line under it.",
  },
  "pill-kicker": {
    level: "taste",
    title: "Pill badge above the h1",
    fix: "'New · Something launched' pills above the hero headline are on every generated landing page. Remove it unless it carries news the visitor needs.",
  },
  "caps-labels": {
    level: "taste",
    title: "Tracked all-caps labels everywhere",
    fix: "Uppercase micro-labels on every block read as costume. Keep them for at most one kind of element (for example table headers) and use sentence case elsewhere.",
  },
  "icon-cards": {
    level: "taste",
    title: "Row of identical icon + heading + text cards",
    fix: "The three-card feature grid is the default page structure. Show the thing itself instead: a real screenshot, a working demo, a comparison, a list with weight. If cards stay, make them unequal by importance.",
  },
  "nested-card": {
    level: "taste",
    title: "Card inside a card",
    fix: "Boxes in boxes add borders without adding meaning. Drop the inner box's border/shadow and separate with spacing or a divider.",
  },
  "side-stripe": {
    level: "taste",
    title: "Coloured bar down one side of a box",
    fix: "Use a full border, a tinted background or a leading icon instead of the one-sided stripe.",
  },
  glow: {
    level: "taste",
    title: "Coloured glow shadow",
    fix: "A zero-offset coloured halo is decoration, not depth. Real shadows have an offset and a soft, dark, low-opacity blur, or none at all.",
  },
  "emoji-icon": {
    level: "taste",
    title: "Emoji used as icons",
    fix: "Draw icons from one set with one stroke weight (lucide, phosphor, tabler, or authored SVG).",
  },
  "arrow-suffix": {
    level: "taste",
    title: "Arrow glued to button text",
    fix: "'Get started →' on every button is a tic. Let the label name the action; add an icon only where it carries meaning (external link, next step).",
  },
  "section-numbers": {
    level: "taste",
    title: "01 / 02 / 03 section numbers",
    fix: "Number things only when order matters to the reader (steps, a timeline).",
  },
  "dot-meta": {
    level: "taste",
    title: "Meta strings joined with middle dots everywhere",
    fix: "'A · B · C' on every line is template chrome. Use layout (columns, labels) or plain sentences.",
  },
  "transition-all": {
    level: "taste",
    title: "transition: all",
    fix: "Name the properties (transform, opacity, background-color) so layout and colour don't animate by accident and the compositor can do the work.",
  },
  "uniform-entrance": {
    level: "taste",
    title: "The same entrance animation on every section",
    fix: "Fade-and-slide-up on each block is the generic default. Keep one orchestrated moment (the hero, or one reveal that explains something) and let the rest simply be there.",
  },
  "cream-serif": {
    level: "taste",
    title: "Warm cream page with a serif display",
    fix: "Cream (#F4F1EA-ish) + high-contrast serif (+ terracotta accent) is the current default 'tasteful' look of generated pages. Keep it only if the brief asked for it; otherwise derive the world from the subject.",
  },
  "dark-neon": {
    level: "taste",
    title: "Near-black page with one acid accent",
    fix: "Black + a single lime, green or red accent is the other default look. Choose light/dark from where the product is used and the accent from the subject.",
  },
  "gray-on-color": {
    level: "taste",
    title: "Grey text on a coloured surface",
    fix: "Neutral grey on colour looks dirty. Tint secondary text from the surface's hue, or use the foreground colour at reduced opacity.",
  },
  "unverified-claim": {
    level: "taste",
    title: "Numbers, terms and praise nobody gave you",
    fix: "User counts, 'Trusted by 2,400+', star ratings, trial lengths ('14-day free trial', 'no card required'), money-back guarantees and uptime figures are promises. If the brief or the product did not supply this one, it is invented: remove it, or leave a clearly marked placeholder and tell the user.",
  },
  "stale-year": {
    level: "taste",
    title: "Copyright year from the past",
    fix: "Generated pages carry the year the model was trained in, and a stale year reads as an abandoned site. Print the current year (new Date().getFullYear() or the framework's build date), or drop the year.",
  },
  "centered-paragraph": {
    level: "taste",
    title: "Long centred paragraphs",
    fix: "Centre a line or two at most. Paragraphs of four lines and more read faster left-aligned (start-aligned in RTL).",
  },
}

export const DEFAULT_FONTS =
  /^(inter|inter variable|inter display|roboto|arial|helvetica|helvetica neue|segoe ui|segoe ui variable|open sans|poppins|montserrat|lato|geist|geist sans|space grotesk|plus jakarta sans|dm sans|noto sans|system-ui|-apple-system|blinkmacsystemfont|\.sf ns|sf pro|sf pro text|sf pro display|times new roman|liberation sans|liberation serif|dejavu sans|nunito|raleway|source sans pro|source sans 3|ubuntu|manrope|outfit)$/i
