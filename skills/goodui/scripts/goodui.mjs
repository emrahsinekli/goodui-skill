#!/usr/bin/env node
// goodui: the eyes and the parts box for a coding agent that builds UI.
//
//   node goodui.mjs check <url|file.html> [--widths 390,768,1440] [--out .goodui] [--dark] [--fold-only] [--json]
//   node goodui.mjs lint [path]            static scan of JSX/TSX/HTML/CSS/Vue/Svelte for generated-UI tells
//   node goodui.mjs find <what you need>   real, tested React components from goodui.dev instead of hand-rolling
//
// No install step: Node 18+ and a Chrome, Edge, Chromium or Brave already on the machine.

const [cmd, ...rest] = process.argv.slice(2)

function flags(args) {
  const out = { _: [] }
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=")
      if (v !== undefined) out[k] = v
      else if (args[i + 1] && !args[i + 1].startsWith("--") && ["widths", "out", "name", "limit", "max-slices"].includes(k)) out[k] = args[++i]
      else out[k] = true
    } else out._.push(a)
  }
  return out
}

const HELP = `goodui — eyes and parts for a coding agent that builds UI

  check <url|file|folder>   render at 390/768/1440px in your Chrome/Edge, save screenshots, report
                            what hurts readers (contrast, overflow, tiny text, tap targets, focus,
                            names, broken images, errors) and the tells of generated UI
      --widths 390,1440     choose widths        --dark       dark theme (media query, .dark class, theme=dark)
      --out .goodui         where shots go       --fold-only  first screen only, no slices
      --json                machine-readable     exit code 2 when something must be fixed
  lint [path]               scan source files for the same tells, with file:line
      --json
  find <need...>            search goodui's tested React components (free MIT + Pro)
      --limit 8 --free --json
`

try {
  if (cmd === "check") {
    const f = flags(rest)
    if (!f._[0]) throw new Error("check needs a URL or an .html file, e.g. check http://localhost:3000")
    const { check, formatReport } = await import("./lib/check.mjs")
    const widths = f.widths ? String(f.widths).split(",").map((n) => parseInt(n)).filter(Boolean) : undefined
    const r = await check(f._[0], { widths, out: f.out, dark: !!f.dark, full: !f["fold-only"], name: f.name, maxSlices: f["max-slices"] ? parseInt(f["max-slices"]) : undefined })
    console.log(f.json ? JSON.stringify(r, null, 2) : formatReport(r))
    process.exitCode = r.summary.fix ? 2 : 0
  } else if (cmd === "lint") {
    const f = flags(rest)
    const { lint, formatLint } = await import("./lib/lint.mjs")
    const r = lint(f._[0] ?? ".")
    console.log(f.json ? JSON.stringify(r, null, 2) : formatLint(r))
    process.exitCode = r.findings.some((x) => x.level === "fix") ? 2 : 0
  } else if (cmd === "hook") {
    // Claude Code PostToolUse hook: after the agent writes a UI file, read it for the tells and hand the findings back
    // (exit 2 shows stderr to the agent). Silent for files that are clean or not UI.
    let input = ""
    for await (const chunk of process.stdin) input += chunk
    let file = ""
    try {
      const j = JSON.parse(input || "{}")
      file = j.tool_input?.file_path ?? j.tool_input?.path ?? ""
    } catch {}
    if (!/\.(tsx|jsx|html?|css|scss|vue|svelte|astro|mdx)$/i.test(file)) process.exit(0)
    const { lint } = await import("./lib/lint.mjs")
    let r
    try {
      r = lint(file)
    } catch {
      process.exit(0)
    }
    if (!r.findings.length) process.exit(0)
    const lines = [`goodui: ${r.findings.length} finding(s) in ${file}`]
    for (const f of r.findings) lines.push(`- ${f.level.toUpperCase()} [${f.rule}] ${f.title}: line ${f.places.map((p) => p.line).slice(0, 6).join(", ")}`)
    lines.push("Fix every FIX item. Drop TASTE items unless the direction chose them on purpose. Run `check` on the rendered page before calling the work done.")
    process.stderr.write(lines.join("\n") + "\n")
    process.exit(2)
  } else if (cmd === "find") {
    const f = flags(rest)
    const { find, formatFind } = await import("./lib/catalog.mjs")
    const r = find(f._.join(" "), { limit: f.limit ? parseInt(f.limit) : 8, freeOnly: !!f.free })
    console.log(f.json ? JSON.stringify(r, null, 2) : formatFind(r))
  } else {
    console.log(HELP)
    if (cmd && !["help", "--help", "-h"].includes(cmd)) process.exitCode = 1
  }
} catch (e) {
  console.error(`goodui ${cmd ?? ""}: ${e.message}`)
  process.exitCode = 1
}
