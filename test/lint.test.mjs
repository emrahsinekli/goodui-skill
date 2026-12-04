// `goodui lint`: the bad fixture trips every source rule it was written for, the good one trips none.
import { lint } from "../skills/goodui/scripts/lib/lint.mjs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
const here = dirname(fileURLToPath(import.meta.url))
let pass = 0, fail = 0
const ok = (c, m) => (c ? pass++ : (fail++, console.log("  FAIL", m)))

const bad = lint(join(here, "fixtures", "lint", "Hero.tsx"))
const got = new Set(bad.findings.map((f) => f.rule))
for (const r of ["img-alt", "click-div", "focus-removed", "positive-tabindex", "fixed-vh", "default-font", "gradient-text", "ai-purple", "transition-all", "eyebrow", "glow", "hover-scale", "arrow-suffix", "emoji-icon", "stale-year"]) ok(got.has(r), `Hero.tsx should report ${r}`)
for (const f of bad.findings) ok(f.places.every((p) => p.line > 0 && p.file.endsWith("Hero.tsx")), `${f.rule} points at Hero.tsx lines`)
const good = lint(join(here, "fixtures", "lint", "Good.tsx"))
ok(good.findings.length === 0, `Good.tsx should be clean, got ${good.findings.map((f) => f.rule)}`)
const html = lint(join(here, "fixtures", "slop.html"))
ok(html.findings.some((f) => f.rule === "img-alt"), "slop.html img without alt is found in HTML too")
ok(html.findings.some((f) => f.rule === "gradient-text"), "CSS background-clip:text is found")
console.log(`${pass} passed, ${fail} failed`)
process.exitCode = fail ? 1 : 0
