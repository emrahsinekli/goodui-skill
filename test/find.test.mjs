// `goodui find`: plain-language needs land on the right piece in the top results.
import { find } from "../skills/goodui/scripts/lib/catalog.mjs"
let pass = 0, fail = 0
const ok = (c, m) => (c ? pass++ : (fail++, console.log("  FAIL", m)))
const top = (q, n = 4, o) => find(q, { limit: n, ...o }).results.map((r) => r.id)
const cases = [
  ["toast notifications", "toast-stack"],
  ["data table with filters", "data-grid"],
  ["command palette", "command-palette-morph"],
  ["date picker", "date-picker"],
  ["pricing page", "pricing-table"],
  ["ai chat streaming", "streaming-text"],
  ["kanban board drag", "kanban-board"],
  ["sign in screen", "sign-in-split"],
  ["week calendar", "scheduler-week", 6],
  ["area chart", "area-chart"],
]
for (const [q, want, n] of cases) {
  const ids = top(q, n ?? 4)
  ok(ids.includes(want), `"${q}" should find ${want}, got ${ids.join(", ")}`)
}
ok(find("calendar", { limit: 20, freeOnly: true }).results.every((r) => r.tier === "free"), "--free returns only free pieces")
ok(find("zzzz qqqq").results.length === 0, "nonsense finds nothing")
const all = find("")
ok(all.counts && Object.values(all.counts).reduce((a, b) => a + b) > 400, "catalogue has the full index")
for (const r of find("chart", { limit: 30 }).results) ok(r.tier === "free" ? r.install.startsWith("npx shadcn@latest add https://goodui.dev/r/") : r.install.includes("@goodui-pro/") || r.kind === "kit", `${r.id} has a usable install line`)
console.log(`${pass} passed, ${fail} failed`)
process.exitCode = fail ? 1 : 0
