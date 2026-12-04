// Real-browser tests for `goodui check`: every rule must fire on the page built to show it, and the clean page
// must come back clean. Run: node test/check.test.mjs
import { check } from "../skills/goodui/scripts/lib/check.mjs"
import { RULES } from "../skills/goodui/scripts/lib/rules.mjs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const here = dirname(fileURLToPath(import.meta.url))
const fx = (f) => join(here, "fixtures", f)
const out = join(here, "out")
let pass = 0
let fail = 0
const ok = (cond, msg) => {
  if (cond) pass++
  else {
    fail++
    console.log("  FAIL", msg)
  }
}

const cases = [
  {
    file: "slop.html",
    must: ["focus-invisible", "contrast", "tiny-text", "img-alt", "broken-image", "img-distorted", "no-name", "click-div", "placeholder-copy", "console-error", "request-failed", "overflow-x", "long-lines", "heading-order", "text-clipped", "tap-target",
      "uniform-entrance", "ai-purple", "section-numbers", "dot-meta", "transition-all", "glow", "arrow-suffix", "gray-on-color", "gradient-text", "side-stripe", "pill-kicker", "eyebrow", "emoji-icon", "default-font", "icon-cards", "nested-card", "unverified-claim", "stale-year"],
    never: [],
  },
  { file: "slop-cream.html", must: ["cream-serif", "centered-paragraph", "cut-off", "tap-target", "no-role", "eyebrow"], never: ["overflow-x"] },
  { file: "slop-dark.html", must: ["dark-neon", "caps-labels", "default-font", "tiny-text", "unverified-claim"], never: ["contrast", "overflow-x"] },
  { file: "clean.html", must: [], never: Object.keys(RULES) },
  // The last control the Tab walk reaches has a ring that fades in: still a visible focus.
  { file: "focus-last.html", must: [], never: ["focus-invisible"] },
  // A theme switched by a class on <html>: only --dark sees the broken contrast.
  { file: "dark-class.html", must: [], never: ["contrast"] },
  { file: "dark-class.html", opts: { dark: true }, name: "dark-class-dark", must: ["contrast"], never: [] },
]

const t0 = Date.now()
for (const c of cases) {
  const t = Date.now()
  const r = await check(fx(c.file), { out, name: c.name || c.file.replace(".html", ""), ...(c.opts || {}) })
  const got = new Set(r.findings.map((f) => f.rule))
  console.log(`${c.name || c.file}:${[...got].join(", ") || "(clean)"}  [${((Date.now() - t) / 1000).toFixed(1)}s]`)
  for (const m of c.must) ok(got.has(m), `${c.file} should report ${m}`)
  for (const n of c.never) ok(!got.has(n), `${c.file} should not report ${n}: ${JSON.stringify(r.findings.find((f) => f.rule === n)?.examples?.slice(0, 2))}`)
  ok(r.shots.length >= 3, `${c.file} should save screenshots`)
  for (const f of r.findings) ok(RULES[f.rule], `${f.rule} has words in rules.mjs`)
}
console.log(`\n${pass} passed, ${fail} failed  (${((Date.now() - t0) / 1000).toFixed(1)}s)`)
process.exitCode = fail ? 1 : 0
