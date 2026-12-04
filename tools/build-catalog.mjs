// Rebuilds skills/goodui/data/catalog.json from goodui's llms.txt (the public index of every component, block and kit).
//   node tools/build-catalog.mjs                 fetches https://goodui.dev/llms.txt
//   node tools/build-catalog.mjs path/llms.txt   reads a local copy
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const src = process.argv[2]
const text = src ? readFileSync(src, "utf8") : await (await fetch("https://goodui.dev/llms.txt")).text()

const items = []
let section = ""
let group = ""
let kit = null
const clip = (s, n = 260) => (s.length > n ? s.slice(0, s.lastIndexOf(" ", n)) + "…" : s)

for (const raw of text.split("\n")) {
  const line = raw.trim()
  if (line.startsWith("# ")) {
    section = line.slice(2)
    group = ""
    kit = null
    continue
  }
  if (line.startsWith("## ")) {
    group = line.slice(3)
    kit = null
    const k = group.match(/^(.+?):\s*(https:\/\/goodui\.dev\/kits\/([a-z0-9-]+))$/)
    if (k && /^Design kits/.test(section)) {
      kit = { id: `kit-${k[3]}`, name: k[1], tier: "pro", kind: "kit", group: "Design kits", url: k[2], desc: "", install: `${k[2]}.zip (download with a licence key)` }
      items.push(kit)
    }
    continue
  }
  if (kit && line && !line.startsWith("-") && !line.startsWith("Download")) {
    kit.desc = clip((kit.desc + " " + line).trim())
    continue
  }
  if (kit && line.startsWith("- ")) {
    const m = line.match(/^- (.+?) \(([^)]*)\): (\S+) — (.*)$/)
    if (m) (kit.pages ??= []).push(`${m[1]} (${m[2]})`)
    continue
  }
  const m = line.match(/^- ([a-z0-9-]+) \((free|Pro)\)(?::\s*(\S+))?\s*—\s*(.*)$/)
  if (!m) continue
  const [, id, tierRaw, url, desc] = m
  const tier = tierRaw === "free" ? "free" : "pro"
  const kind = /^Blocks/.test(section) ? "block" : "component"
  const grp = group || (/^Pro components/.test(section) ? "Pro components" : "")
  items.push({
    id,
    tier,
    kind,
    group: grp,
    url: url ?? (tier === "pro" && kind === "block" ? "https://goodui.dev/blocks" : null),
    desc: clip(desc),
    install: tier === "free" ? `npx shadcn@latest add https://goodui.dev/r/${id}.json` : `npx shadcn@latest add @goodui-pro/${id}`,
  })
}

for (const i of items) if (i.pages) {
  i.desc = clip(`${i.desc} Pages: ${i.pages.join(", ")}.`, 420)
  delete i.pages
}

const out = join(here, "..", "skills", "goodui", "data", "catalog.json")
mkdirSync(dirname(out), { recursive: true })
const counts = items.reduce((a, i) => ((a[`${i.tier} ${i.kind}`] = (a[`${i.tier} ${i.kind}`] ?? 0) + 1), a), {})
writeFileSync(out, JSON.stringify({ source: "https://goodui.dev/llms.txt", built: new Date().toISOString().slice(0, 10), counts, items }, null, 0))
console.log(`${items.length} items → ${out}`, counts)
