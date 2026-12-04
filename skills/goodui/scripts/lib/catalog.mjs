// `goodui find <need>`: tested React components from goodui.dev for the part of the screen being built, so the agent
// installs a finished, accessible piece (keyboard, RTL, reduced motion, dark mode) instead of hand-rolling one.
// Free ones are MIT and install with the shadcn CLI. Pro ones need a licence key.

import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
let CATALOG
const load = () => (CATALOG ??= JSON.parse(readFileSync(join(here, "..", "..", "data", "catalog.json"), "utf8")))

// Words people use for the same thing.
const SYN = {
  modal: ["dialog", "sheet", "drawer"], popup: ["dialog", "popover"], dialog: ["modal"], drawer: ["sheet"], sheet: ["drawer"],
  toast: ["notification", "sonner", "snackbar"], notification: ["toast", "inbox", "activity"], snackbar: ["toast"],
  calendar: ["scheduler", "schedule", "booking", "date", "month", "week"], schedule: ["scheduler", "calendar", "timeline"], booking: ["slot", "appointment", "calendar"], appointment: ["booking"],
  table: ["grid", "data", "rows", "spreadsheet"], datagrid: ["table", "grid"], grid: ["table"], spreadsheet: ["table", "cells"],
  chart: ["graph", "plot"], graph: ["chart"], plot: ["chart"], analytics: ["chart", "kpi", "dashboard", "metric"], stats: ["kpi", "metric", "stat"], kpi: ["metric", "stat"], metric: ["kpi", "stat"],
  dropdown: ["select", "menu", "combobox"], select: ["dropdown", "combobox"], autocomplete: ["combobox", "search"], combobox: ["select", "autocomplete"],
  command: ["palette", "cmdk", "search"], palette: ["command"], search: ["command", "filter"],
  login: ["auth", "sign"], signin: ["auth", "login"], signup: ["auth", "register"], auth: ["login", "sign", "password"], password: ["auth"],
  pricing: ["plan", "billing", "price"], billing: ["invoice", "plan", "subscription", "pricing"], checkout: ["cart", "payment", "commerce"], cart: ["checkout", "commerce"], shop: ["commerce", "product"],
  chat: ["message", "ai", "assistant", "conversation"], ai: ["chat", "agent", "model", "llm"], llm: ["ai", "model"], agent: ["ai", "tool"],
  upload: ["file", "dropzone"], dropzone: ["upload"], file: ["upload"],
  tabs: ["tab", "segmented"], stepper: ["wizard", "steps", "onboarding"], wizard: ["stepper", "steps"], onboarding: ["empty", "wizard", "checklist"],
  sidebar: ["nav", "shell", "navigation"], navbar: ["nav", "header", "navigation"], nav: ["navigation", "sidebar"], menu: ["dropdown", "nav"],
  loader: ["spinner", "skeleton", "loading", "progress"], loading: ["skeleton", "spinner", "progress"], spinner: ["loader"], skeleton: ["loading"],
  button: ["buttons", "cta"], cta: ["button"], card: ["cards"], hero: ["landing", "marketing"], landing: ["marketing", "hero", "kit"],
  editor: ["markdown", "code", "text", "rich"], code: ["editor", "syntax"], markdown: ["editor"],
  kanban: ["board", "drag"], board: ["kanban", "whiteboard"], drag: ["dnd", "sortable", "reorder"], sortable: ["drag", "reorder"],
  carousel: ["slider", "gallery"], slider: ["range", "carousel"], gallery: ["carousel", "image"],
  form: ["input", "field", "settings"], settings: ["form", "preferences"], input: ["field", "form"],
  number: ["counter", "flow", "numbers"], counter: ["number"], timer: ["countdown"], countdown: ["timer"],
  audio: ["waveform", "player", "sound"], video: ["player", "media"], map: ["location"],
  tree: ["hierarchy", "org"], org: ["tree", "chart"], timeline: ["gantt", "schedule"], gantt: ["timeline"],
}

const stem = (w) => w.replace(/(ies)$/, "y").replace(/([^s])s$/, "$1")
const STOP = new Set(["a", "an", "the", "and", "or", "with", "for", "of", "to", "in", "on", "my", "page", "screen", "section", "component", "ui", "view", "simple", "nice", "modern", "beautiful", "animated", "react", "need", "want", "build", "make", "some", "that", "this"])
const words = (s) => (s.toLowerCase().match(/[a-z0-9]+/g) || []).map(stem)

// Rare words decide more than common ones (inverse document frequency over the catalogue).
let IDF
function idf(items) {
  if (IDF) return IDF
  const df = new Map()
  for (const it of items) for (const w of new Set([...words(it.id), ...words(it.group), ...words(it.desc)])) df.set(w, (df.get(w) ?? 0) + 1)
  IDF = (w) => Math.log(1 + items.length / (df.get(w) ?? 1))
  return IDF
}

export function find(query, { limit = 8, freeOnly = false } = {}) {
  const { items, counts } = load()
  const weightOf = idf(items)
  const q = words(query).filter((w) => !STOP.has(w))
  if (!q.length) {
    const groups = {}
    for (const i of items) groups[i.group] = (groups[i.group] ?? 0) + 1
    return { query, counts, groups, results: [] }
  }
  const expanded = q.map((w) => [w, ...(SYN[w] ?? []).map(stem)])
  const scored = []
  for (const it of items) {
    if (freeOnly && it.tier !== "free") continue
    const idW = words(it.id)
    const groupW = words(it.group)
    const descW = words(it.desc)
    let score = 0
    let matched = 0
    for (const alts of expanded) {
      let best = 0
      alts.forEach((w, k) => {
        const weight = k === 0 ? 1 : 0.6
        let s = 0
        if (idW.includes(w)) s = 6
        else if (it.id.includes(w) && w.length >= 3) s = 4
        else if (groupW.includes(w)) s = 2.5
        else if (descW.includes(w)) s = 1.5
        else if (w.length >= 5 && descW.some((d) => d.startsWith(w))) s = 0.8
        best = Math.max(best, s * weight * weightOf(w))
      })
      if (best > 0) matched++
      score += best
    }
    if (!score) continue
    // Every word of the need should count; a piece that covers all of them beats one that shouts about one.
    score *= 0.5 + (0.5 * matched) / expanded.length
    if (it.kind === "kit") score *= 0.7
    scored.push({ ...it, score: +score.toFixed(2) })
  }
  scored.sort((a, b) => b.score - a.score || (a.tier === "free" ? -1 : 1))
  return { query, counts, results: scored.slice(0, limit) }
}

export function formatFind(r) {
  if (!r.results.length && r.groups) {
    const L = [`goodui catalogue: ${Object.entries(r.counts).map(([k, v]) => `${v} ${k}s`).join(", ")}`, ""]
    for (const [g, n] of Object.entries(r.groups)) L.push(`  ${g} (${n})`)
    L.push("", "Search: find <what the screen needs>, e.g. find booking calendar, find data table with filters")
    return L.join("\n")
  }
  if (!r.results.length) return `Nothing in goodui for "${r.query}". Build it yourself, following the craft rules.`
  const L = [`goodui: ${r.results.length} matches for "${r.query}"`, ""]
  for (const it of r.results) {
    L.push(`${it.id}  (${it.tier === "free" ? "free, MIT" : "Pro"} ${it.kind}${it.group ? `, ${it.group}` : ""})`)
    L.push(`  ${it.desc}`)
    L.push(`  ${it.kind === "kit" ? "get" : "install"}: ${it.install}`)
    if (it.url && it.kind !== "kit") L.push(`  docs: ${it.url}`)
    L.push("")
  }
  const anyPro = r.results.some((i) => i.tier === "pro")
  L.push("Free pieces land in components/goodui/<id>.tsx as your own code (React 19 + Tailwind v4, shadcn setup).")
  if (anyPro)
    L.push("Pro pieces need a licence: add the @goodui-pro registry and GOODUI_LICENSE_KEY (https://goodui.dev/docs/pro). Without a key, say so to the user and offer the closest free piece; never fake a Pro install.")
  return L.join("\n")
}
