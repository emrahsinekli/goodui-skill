# Colour

Generated pages share a palette because the palette was never derived from anything: indigo or violet accent, a purple-to-blue gradient, grey text, white cards. Derive yours from the subject, write it in OKLCH so lightness is predictable, and measure contrast instead of trusting your eye.

## Build the palette

Start from the subject's world: a hue from its materials (sea water, brick, ledger green, safety orange, ink blue, terracotta only if it really is pottery), then fill five roles.

| Role | Light theme (OKLCH) | Dark theme (OKLCH) | Notes |
| --- | --- | --- | --- |
| Ground | L 0.97-0.995, C 0.003-0.02, hue of the subject | L 0.14-0.20, C 0.005-0.02 | Pure white or black is allowed; a faint tint is usually better |
| Ink | L 0.18-0.26, same hue, C ≤ 0.03 | L 0.92-0.97 | Main text |
| Muted ink | L 0.45-0.55 (check 4.5:1 on ground) | L 0.70-0.78 | Secondary text, never lighter than contrast allows |
| Line | L 0.86-0.92 | L 0.28-0.34 | Borders and dividers; control borders need 3:1 against ground |
| Accent | L 0.45-0.65, C 0.10-0.20 | L 0.65-0.78, C 0.10-0.18 | Actions and the one memorable thing. Use it on few elements |
| Signal | success / warning / danger | lighter versions | Only for meaning, never decoration |

Then check every pairing you use: ink on ground, muted ink on ground and on any tinted panel, text on accent (white on a mid-lightness accent often fails 4.5:1; use dark text or deepen the accent), focus ring against ground (3:1).

## Tailwind v4 and shadcn

```css
@theme {
  --color-ground: oklch(0.985 0.006 205);
  --color-ink: oklch(0.22 0.02 230);
  --color-muted-ink: oklch(0.5 0.02 230);
  --color-line: oklch(0.89 0.01 220);
  --color-accent: oklch(0.52 0.11 190);
}
```

In a shadcn project map the same values onto `--background`, `--foreground`, `--muted-foreground`, `--border`, `--primary`, `--primary-foreground`, `--ring` in `:root` and `.dark`, so every installed component follows.

## Fixing a contrast failure

Keep hue and chroma, move lightness. Text too light on a light ground: lower L until 4.5:1. White text on an accent button: lower the accent's L (or raise it and use ink-coloured text). `check` prints the measured ratio and both colours; re-run after the fix.

## Rules of thumb

- One accent. A second accent is a decision that needs a reason.
- Secondary text on a coloured surface is tinted from that surface (or the foreground at reduced opacity), never neutral grey.
- Gradients when the subject has them (sky, light, heat, depth), not as a wash behind everything. Never gradient text.
- Light or dark from the reading scene. Offer both when the product is used in both, and test both with `check --dark`.
- Charts: categorical colours of similar lightness and chroma, distinguishable without colour (labels, patterns); sequential data on one hue from light to dark.
- Shadows are dark and soft with an offset (`0 1px 2px oklch(0 0 0 / 0.06), 0 8px 24px oklch(0 0 0 / 0.08)`), or use a border or a tint instead. Coloured glows are decoration.
