// `goodui lint [path]`: the same tells, read from source (JSX, TSX, HTML, CSS, Vue, Svelte, Astro), with file:line.
// Cheaper than a render and works before anything runs; `check` stays the judge of what the reader gets.

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, extname, resolve } from "node:path"

const EXT = new Set([".tsx", ".jsx", ".ts", ".js", ".mjs", ".html", ".htm", ".css", ".scss", ".vue", ".svelte", ".astro", ".mdx"])
const SKIP = new Set(["node_modules", ".next", "dist", "build", "out", ".git", "coverage", ".goodui", "vendor", ".turbo", ".vercel", ".svelte-kit", ".astro", ".output", ".nuxt", "storybook-static"])
const MARKUP = /\.(tsx|jsx|html|htm|vue|svelte|astro|mdx)$/

const DEFAULT_FONT_NAMES = "Inter|Roboto|Poppins|Montserrat|Open_Sans|Open Sans|Lato|Space_Grotesk|Space Grotesk|Plus_Jakarta_Sans|Plus Jakarta Sans|DM_Sans|DM Sans|Geist|Manrope|Outfit|Nunito|Raleway"

const FONT_RES = [
  new RegExp(`import\\s*\\{[^}]*\\b(${DEFAULT_FONT_NAMES.replace(/ /g, "_")})\\b[^}]*\\}\\s*from\\s*["']next/font/google`),
  /from\s*["']geist\/font/,
  new RegExp(`fonts\\.googleapis\\.com/css2?\\?family=(${DEFAULT_FONT_NAMES.replace(/ /g, "\\+")})\\b`),
  new RegExp(`font-family\\s*:\\s*["']?(${DEFAULT_FONT_NAMES})\\b`, "i"),
  new RegExp(`--font-(sans|heading|display)\\s*:\\s*["']?(${DEFAULT_FONT_NAMES})\\b`, "i"),
]

/** Each rule: id, level, test(line, ctx) → truthy, or a whole-file `scan(text)` returning line numbers. */
const RULES = [
  // ---------- fix ----------
  {
    id: "img-alt",
    level: "fix",
    title: "Image without alt",
    markup: true,
    scan: (text) => tagsWithout(text, /<(img|Image)\b/g, /\balt\s*=/),
  },
  {
    id: "click-div",
    level: "fix",
    title: "div/span with onClick and no role (keyboard users cannot use it)",
    markup: true,
    scan: (text) => tagsWithout(text, /<(div|span|li|td)\b(?=[^>]*\bonClick\s*=)/g, /\brole\s*=|\bonKeyDown\s*=/),
  },
  {
    id: "focus-removed",
    level: "fix",
    title: "Focus outline removed without a visible replacement",
    // Inner fields often drop their outline while the wrapper rings on focus-within; such files are skipped.
    skipFile: (text) => /focus-within:/.test(text),
    test: (l) => /\b(focus:)?outline-none\b/.test(l) && !/focus-visible:|focus:ring|focus-within:ring|data-\[focus|outline-(?!none)/.test(l) && /class(Name)?=|cn\(|clsx\(|cva\(/.test(l),
  },
  {
    id: "focus-removed",
    level: "fix",
    title: "Focus outline removed without a visible replacement",
    css: true,
    scan: (text) => (/:focus-visible/.test(text) ? [] : linesOf(text, /:focus[^{]*\{[^}]*outline\s*:\s*(none|0)\b/g)),
  },
  { id: "no-zoom", level: "fix", title: "Viewport blocks pinch zoom", test: (l) => /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(l) },
  { id: "positive-tabindex", level: "fix", title: "Positive tabIndex breaks the keyboard order", test: (l) => /tab[iI]ndex\s*=\s*\{?["']?[1-9]/.test(l) },
  { id: "fixed-vh", level: "fix", title: "Fixed 100vh height (cut off under phone browser bars); use min-h-dvh / 100dvh", test: (l) => /(^|[\s"'`])h-screen\b/.test(l) || /(^|[^-])height\s*:\s*100vh/.test(l) },
  { id: "placeholder-copy", level: "fix", title: "Placeholder copy left in", test: (l) => /lorem ipsum|dolor sit amet|john doe|jane doe|your (company|logo) here/i.test(l) },

  // ---------- taste ----------
  { id: "default-font", level: "taste", title: "Default font every generated page uses", test: (l) => FONT_RES.some((re) => re.test(l)) },
  { id: "gradient-text", level: "taste", title: "Gradient-filled text", test: (l) => (/\bbg-clip-text\b/.test(l) && /\btext-transparent\b/.test(l)) || /background-clip\s*:\s*text/.test(l) },
  { id: "ai-purple", level: "taste", title: "Indigo/violet/purple gradient or button as the default accent", test: (l) => /\b(from|via|to)-(purple|violet|indigo|fuchsia)-\d{2,3}\b/.test(l) || /\bbg-(indigo|violet|purple)-(500|600|700)\b/.test(l) },
  { id: "transition-all", level: "taste", title: "transition: all", test: (l) => /\btransition-all\b/.test(l) || /transition\s*:\s*all\b/.test(l) },
  { id: "eyebrow", level: "taste", title: "Tracked uppercase micro-label (eyebrow)", test: (l) => /\buppercase\b/.test(l) && /\btracking-(wide|wider|widest|\[0?\.\d+em\])\b/.test(l) && /\btext-(xs|sm|\[1[0-3]px\])\b/.test(l) },
  { id: "glow", level: "taste", title: "Coloured glow shadow", test: (l) => /\bshadow-(purple|violet|indigo|fuchsia|pink|cyan|blue|emerald|lime)-\d{3}(\/\d+)?\b/.test(l) || /shadow-\[0_0_\d+px/.test(l) || /box-shadow\s*:\s*0(px)?\s+0(px)?\s+\d{2,}px\s+(rgba?\((?!0,\s*0,\s*0)|#(?!000))/.test(l) },
  { id: "scale-from-zero", level: "taste", title: "Entrance from scale(0) (start at 0.95 with opacity instead)", test: (l) => /\bscale-0\b/.test(l) || /scale\(0\)/.test(l) || /initial=\{\{[^}]*\bscale\s*:\s*0\s*[,}]/.test(l) },
  { id: "ease-in", level: "taste", title: "ease-in on UI motion (feels sluggish; use ease-out)", test: (l) => /\bease-in\b(?!-out)/.test(l) || /ease\s*:\s*["']easeIn["']/.test(l) || /transition[^;]*\bease-in\b(?!-out)/.test(l) },
  { id: "hover-scale", level: "taste", title: "hover:scale on cards", test: (l) => /\bhover:scale-1(05|10)\b/.test(l) && /\b(rounded|card|border|shadow)/.test(l) },
  { id: "arrow-suffix", level: "taste", title: "Arrow glued to button/link text", markup: true, test: (l) => /(→|&rarr;)\s*<\/(a|button|Link|Button)\b/.test(l) || /\s(→|->)\s*<\/(a|button|Link|Button)>/.test(l) },
  { id: "emoji-icon", level: "taste", title: "Emoji used as icons", markup: true, test: (l) => /\p{Extended_Pictographic}/u.test(l.replace(/[©®™‼⁉]/g, "")) && !/^\s*(\/\/|\*|<!--|\{\/\*)/.test(l) },
  {
    id: "stale-year",
    level: "taste",
    title: "Copyright year from the past (print the current year)",
    markup: true,
    test: (l) => {
      const m = /(?:©|&copy;|copyright)\s*(?:\d{4}\s*[–—-]\s*)?(\d{4})\b/i.exec(l)
      return !!m && Number(m[1]) >= 1990 && Number(m[1]) < new Date().getFullYear()
    },
  },
  { id: "glass", level: "taste", title: "Glass blur as decoration", count: 6, test: (l) => /\bbackdrop-blur(-\w+)?\b/.test(l) || /backdrop-filter\s*:\s*blur/.test(l) },
]

function linesOf(text, re) {
  const out = []
  for (const m of text.matchAll(re)) out.push(text.slice(0, m.index).split("\n").length)
  return out
}
/** Line numbers of tags (matched by `open`) whose attributes, up to the closing >, lack `need`. */
function tagsWithout(text, open, need) {
  const out = []
  for (const m of text.matchAll(open)) {
    let i = m.index + m[0].length
    let depth = 0
    let end = i
    for (; end < text.length && end < i + 4000; end++) {
      const ch = text[end]
      if (ch === "{") depth++
      else if (ch === "}") depth--
      else if (ch === ">" && depth <= 0) break
    }
    const attrs = text.slice(m.index, end)
    if (!need.test(attrs) && !/\{\s*\.\.\./.test(attrs)) out.push(text.slice(0, m.index).split("\n").length)
  }
  return out
}

function walk(dir, files = []) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return files
  }
  for (const e of entries) {
    if (e.name.startsWith(".") && e.name !== ".") {
      if (SKIP.has(e.name) || e.isDirectory()) continue
    }
    const p = join(dir, e.name)
    if (e.isDirectory()) {
      if (!SKIP.has(e.name)) walk(p, files)
    } else if (EXT.has(extname(e.name)) && !/\.min\.(js|css)$|\.d\.ts$|\.test\.|\.spec\.|\.stories\./.test(e.name)) files.push(p)
  }
  return files
}

export function lint(target = ".") {
  const root = resolve(target)
  const files = statSync(root).isDirectory() ? walk(root) : [root]
  const hits = new Map()
  let scanned = 0
  for (const file of files) {
    let text
    try {
      if (statSync(file).size > 400_000) continue
      text = readFileSync(file, "utf8")
    } catch {
      continue
    }
    scanned++
    const rel = relative(process.cwd(), file) || file
    const isMarkup = MARKUP.test(file)
    const isCss = /\.(s?css)$/.test(file)
    const lines = text.split("\n")
    for (const r of RULES) {
      if (r.markup && !isMarkup) continue
      if (r.css && !isCss) continue
      if (r.skipFile && r.skipFile(text)) continue
      let found = []
      if (r.scan) found = r.scan(text)
      else lines.forEach((l, i) => l.length < 2000 && r.test(l) && found.push(i + 1))
      for (const n of found) {
        if (!hits.has(r.id)) hits.set(r.id, { rule: r.id, level: r.level, title: r.title, count: 0, min: r.count ?? 1, places: [] })
        const h = hits.get(r.id)
        h.count++
        if (h.places.length < 8) h.places.push({ file: rel, line: n, code: (lines[n - 1] || "").trim().slice(0, 140) })
      }
    }
  }
  const findings = [...hits.values()].filter((h) => h.count >= h.min).sort((a, b) => (a.level === b.level ? b.count - a.count : a.level === "fix" ? -1 : 1))
  return { root, scanned, findings }
}

export function formatLint(r) {
  const L = [`goodui lint  ${r.root}  (${r.scanned} files)`, ""]
  const fix = r.findings.filter((f) => f.level === "fix")
  const taste = r.findings.filter((f) => f.level === "taste")
  const block = (f) => {
    L.push(`- [${f.rule}] ${f.title} (${f.count})`)
    for (const p of f.places.slice(0, 5)) L.push(`    ${p.file}:${p.line}  ${p.code}`)
  }
  L.push(fix.length ? `FIX (${fix.length})` : "FIX: none found")
  fix.forEach(block)
  L.push("")
  L.push(taste.length ? `TASTE (${taste.length}): keep one only if the brief chose it` : "TASTE: none of the known tells found")
  taste.forEach(block)
  L.push("")
  L.push("Source can't show what renders. Run `check <url>` on the running page and look at the screenshots.")
  return L.join("\n")
}
