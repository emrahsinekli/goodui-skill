# Type

Type carries most of a page's personality, and the default face is the loudest sign that nobody chose. Pick faces for the subject, load them properly, set a short scale and stick to it.

## Choosing

1. Name the voice the subject needs in two words: "precise, quiet", "warm, handmade", "loud, mechanical", "bookish, old".
2. Pick one family that can do the whole job, or a display face plus a text face that are clearly different (a condensed display with a humanist text face; a serif display with a grotesk interface). Two similar sans faces look like a mistake.
3. Check it covers every language the product ships (Turkish İ ı ş ğ, Vietnamese stacked marks, Cyrillic, Arabic) and has the weights you need. Variable fonts are best.
4. Ask whether a stranger would recognise it as "the AI font". Today that means Inter, Geist, Roboto, Arial, system-ui, DM Sans, Plus Jakarta Sans, Manrope and Outfit for sans; Playfair Display, Instrument Serif and Fraunces on cream for serif; Space Grotesk and JetBrains Mono as "technical" costume. They are fine when the brand already uses them; they are a tell when picked by reflex.

## A starting shelf (all free, open licence, on Google Fonts or Fontsource)

Starting points, not a menu to rotate through. If the subject suggests something better, use it.

| Voice | Families |
| --- | --- |
| Neutral grotesk, more character than Inter | Hanken Grotesk, Schibsted Grotesk, Instrument Sans, Albert Sans, Onest, Golos Text, Mona Sans |
| Humanist, warm, readable | Fira Sans, Alegreya Sans, Source Sans 3, Atkinson Hyperlegible Next, Lexend |
| Condensed, signage, sport, industrial | Barlow Condensed, Big Shoulders Display, Sofia Sans Condensed, Saira Condensed, Antonio, League Gothic |
| Expressive display | Bricolage Grotesque, Syne, Unbounded, Darker Grotesque, Epilogue, Bungee (sign painting) |
| Serif for reading | Source Serif 4, Literata, Newsreader, Spectral, Crimson Pro, Gelasio, Vollkorn |
| Serif for display | Young Serif, Gloock, DM Serif Display, Libre Bodoni, Bodoni Moda, Prata |
| Slab | Zilla Slab, Bitter, Aleo, Arvo |
| Mono (for code and data, not as costume) | IBM Plex Mono, Martian Mono, DM Mono, Fira Code |
| Arabic | IBM Plex Sans Arabic, Readex Pro, Noto Kufi Arabic, Tajawal |
| Japanese / Chinese | Zen Kaku Gothic New, M PLUS 1p, Noto Sans JP, Noto Serif SC |

## Loading

- **Next.js**: `next/font/google` or `next/font/local`. They self-host at build time and add a size-adjusted fallback so the page does not jump. Expose as a CSS variable (`variable: "--font-display"`) and map it in Tailwind v4: `@theme { --font-display: var(--font-display); }`.
- **Vite / other bundlers**: `npm i @fontsource-variable/<family>` and import it once.
- **Plain HTML**: download the woff2 files and self-host with `@font-face { font-display: swap; }`, preload the one used above the fold. Avoid third-party CSS requests on the critical path.
- Load only the weights and subsets you use.

## Setting

- **Scale.** Few steps, clear jumps. Apps: ratio about 1.2 (13 / 14 / 16 / 19 / 23 / 28). Landing pages: about 1.33-1.5 with a fluid display size, `font-size: clamp(2.5rem, 6vw, 5rem)`. Display above 6rem rarely reads better, it only gets wider.
- **Line height.** Body 1.45-1.7 (more for serif and long measures), headings 1.0-1.2, all-caps labels 1.2.
- **Measure.** 60-75 characters for body (`max-width: 65ch`), 20-35 for a hero line (`max-width: 18ch` on the h1 often improves it).
- **Tracking.** Body 0. Large display -0.01 to -0.03em (never tighter than -0.04em). All caps +0.04 to +0.08em, and use all caps rarely.
- **Weight.** Body 400, UI labels 500, emphasis 600-700. Hierarchy from size and weight steps, not from colour changes or italics on one word.
- **Wrapping.** `text-wrap: balance` on headings, `text-wrap: pretty` on paragraphs, `hyphens: auto` with a `lang` attribute for narrow columns.
- **Numbers.** `font-variant-numeric: tabular-nums` in tables, prices, timers and anything that updates. Real minus signs and en dashes in ranges (9–17).
- **Small text.** 12px is the floor for anything a person must read; 14px for secondary UI text on desktop, 16px for body on phones (inputs under 16px make iOS zoom on focus).
