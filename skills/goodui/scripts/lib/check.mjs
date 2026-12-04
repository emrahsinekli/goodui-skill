// `goodui check <url | file | folder>`: renders the page in a real browser at phone, tablet and desktop widths,
// saves screenshots to look at, and measures what generated pages usually get wrong.

import { mkdirSync, writeFileSync, existsSync, statSync } from "node:fs"
import { resolve, join } from "node:path"
import { pathToFileURL } from "node:url"
import { launch, openTab } from "./browser.mjs"
import { audit } from "./page-audit.mjs"
import { RULES, DEFAULT_FONTS } from "./rules.mjs"

const HEIGHTS = { 390: 844, 768: 1024, 1024: 768, 1280: 800, 1440: 900, 1920: 1080 }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Recorded from the first byte of the page: which elements play an entrance animation, and what it looks like.
const RECORD_ANIMATIONS = `(() => {
  const seen = new Map(); window.__gooduiAnims = seen;
  const norm = (v) => String(v ?? '').replace(/(-?\\d*\\.?\\d+)/g, (n) => String(Math.round(parseFloat(n))));
  const tick = () => { try {
    for (const a of document.getAnimations()) {
      const e = a.effect; const t = e && e.target;
      if (!t || seen.has(t) || t.nodeType !== 1) continue;
      const timing = e.getTiming ? e.getTiming() : {};
      if (timing.iterations === Infinity) continue;
      let kf = []; try { kf = e.getKeyframes() } catch {}
      const f = kf[0] || {};
      const op = f.opacity; const tr = f.transform || f.translate || f.scale || '';
      const entering = (op !== undefined && parseFloat(op) < 0.2) || (/translate|scale/.test(tr) && tr !== 'none');
      if (!entering) continue;
      seen.set(t, { sig: 'opacity ' + norm(op) + ' ' + norm(tr) + ' ' + Math.round(Number(timing.duration) || 0) + 'ms' });
    }
  } catch {} };
  setInterval(tick, 40);
})();`

function toUrl(target) {
  if (/^(https?|file|data):/i.test(target)) return target
  let p = resolve(target)
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html")
  if (!existsSync(p)) throw new Error(`Nothing at ${p}. Pass a URL (http://localhost:3000) or an .html file.`)
  return pathToFileURL(p).href
}

const slugOf = (url) =>
  (url.replace(/^\w+:\/+/, "").replace(/[?#].*$/, "").replace(/\/$/, "").split("/").pop() || "page")
    .replace(/\.html?$/, "")
    .replace(/[^a-z0-9-]+/gi, "-")
    .slice(0, 40) || "page"

export async function check(target, opts = {}) {
  const url = toUrl(target)
  const widths = opts.widths ?? [390, 768, 1440]
  const outDir = resolve(opts.out ?? ".goodui")
  mkdirSync(outDir, { recursive: true })
  const slug = opts.name ?? slugOf(url)
  const browser = await launch()
  const report = { url, browser: browser.product, when: new Date().toISOString(), widths: [], shots: [], findings: [] }
  try {
    // All widths at once, each in its own window.
    report.widths = await Promise.all(widths.map((width) => checkWidth(browser, url, width, { ...opts, outDir, slug, focus: width === Math.max(...widths) })))
  } finally {
    await browser.close()
  }
  for (const w of report.widths) report.shots.push(...w.shots)
  report.findings = merge(report.widths)
  report.summary = {
    fix: report.findings.filter((f) => f.level === "fix").length,
    taste: report.findings.filter((f) => f.level === "taste").length,
  }
  writeFileSync(join(outDir, `${slug}-report.json`), JSON.stringify(report, null, 2))
  report.reportFile = join(outDir, `${slug}-report.json`)
  return report
}

async function checkWidth(browser, url, width, opts) {
  const tab = await openTab(browser)
  const errors = []
  const failed = []
  const pending = new Set()
  let lastNet = Date.now()
  const docOrigin = (() => {
    try {
      return new URL(url).origin
    } catch {
      return ""
    }
  })()
  try {
    await Promise.all([tab.send("Page.enable"), tab.send("Runtime.enable"), tab.send("Network.enable"), tab.send("Log.enable")])
    tab.on("Runtime.exceptionThrown", (p) => errors.push(p.exceptionDetails?.exception?.description?.split("\n")[0] ?? p.exceptionDetails?.text))
    tab.on("Runtime.consoleAPICalled", (p) => {
      if (p.type === "error") errors.push(p.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 200))
    })
    const types = new Map()
    tab.on("Network.requestWillBeSent", (p) => {
      lastNet = Date.now()
      types.set(p.requestId, { url: p.request.url, type: p.type })
      // Streams that never end (dev-server reload channels, server-sent events) don't count as loading.
      if (!/^data:/.test(p.request.url) && !["EventSource", "WebSocket", "Ping"].includes(p.type)) pending.add(p.requestId)
    })
    tab.on("Network.responseReceived", (p) => {
      if (p.response.status >= 400) failed.push(`${p.response.status} ${p.response.url.slice(0, 140)}`)
    })
    tab.on("Network.loadingFinished", (p) => {
      pending.delete(p.requestId)
      lastNet = Date.now()
    })
    tab.on("Network.loadingFailed", (p) => {
      pending.delete(p.requestId)
      lastNet = Date.now()
      const r = types.get(p.requestId)
      if (r && !p.canceled && !/^data:/.test(r.url) && p.errorText !== "net::ERR_ABORTED") failed.push(`${p.errorText} ${r.url.slice(0, 140)}`)
    })

    const height = HEIGHTS[width] ?? Math.round(width * 0.62)
    await tab.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 })
    if (width < 600) await tab.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 })
    if (opts.dark) {
      await tab.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] })
      // Many sites switch themes with a stored choice and a class on <html> (next-themes, shadcn), not the media query.
      await tab.send("Page.addScriptToEvaluateOnNewDocument", { source: "try { if (!localStorage.getItem('theme')) localStorage.setItem('theme', 'dark') } catch (e) {}" })
    }
    // Several windows run at once; each must believe it has focus or :focus-visible never applies.
    await tab.send("Emulation.setFocusEmulationEnabled", { enabled: true }).catch(() => {})
    await tab.send("Page.addScriptToEvaluateOnNewDocument", { source: RECORD_ANIMATIONS })

    const loaded = new Promise((r) => {
      const off = tab.on("Page.loadEventFired", () => {
        off?.()
        r()
      })
    })
    const nav = await tab.send("Page.navigate", { url })
    if (nav.errorText) throw new Error(`Could not open ${url}: ${nav.errorText}. Is the dev server running?`)
    await Promise.race([loaded, sleep(30000)])
    // Settled: nothing loading for 400ms, or nothing new for 1.5s (a request that hangs must not stall the check).
    const quiet = async (max) => {
      const until = Date.now() + max
      while (Date.now() < until) {
        const idle = Date.now() - lastNet
        if ((pending.size === 0 && idle > 400) || idle > 1500) return
        await sleep(80)
      }
    }
    await quiet(8000)
    await tab.evaluate("document.fonts ? document.fonts.ready.then(() => true) : true")
    if (opts.dark) await tab.evaluate("(() => { const h = document.documentElement; if (!h.classList.contains('dark')) h.classList.add('dark'); if (!h.dataset.theme) h.dataset.theme = 'dark'; return true })()")
    // Scroll through once so lazy images load and scroll-triggered entrances play, then settle at the top.
    // Smooth scrolling (scroll-behavior: smooth) would leave every jump below half-way; make jumps instant.
    await tab.evaluate(`(() => { const s = document.createElement('style'); s.setAttribute('data-goodui', ''); s.textContent = 'html, body, * { scroll-behavior: auto !important; }'; document.head.appendChild(s); return true })()`)
    await tab.evaluate(`(async () => {
      const step = Math.max(200, innerHeight * 0.8); let y = 0, n = 0;
      while (y < document.documentElement.scrollHeight && n++ < 40) { scrollTo(0, y); y += step; await new Promise(r => setTimeout(r, 140)); }
      scrollTo(0, document.documentElement.scrollHeight); await new Promise(r => setTimeout(r, 200));
      scrollTo(0, 0); await new Promise(r => setTimeout(r, 900)); return n;
    })()`)
    await quiet(4000)

    const groups = []
    if (opts.focus) groups.push(...(await focusCheck(tab)))
    await tab.evaluate("scrollTo(0, 0); document.activeElement && document.activeElement.blur && document.activeElement.blur(); true")
    await sleep(250)

    const page = await tab.evaluate(`(${audit.toString()})(${JSON.stringify({ width, height })})`)
    groups.push(...page.groups)

    // Which font files actually drew the heading and the body text.
    const fonts = await renderedFonts(tab)
    for (const [role, f] of Object.entries(fonts)) {
      // Optical-size and packaging suffixes ("DM Sans 9pt", "Inter Variable", "Roboto Flex") name the same family.
      let base = (f || "").trim()
      for (let i = 0; i < 3; i++) base = base.replace(/\s+(\d+(\.\d+)?pt|variable|var|vf|flex|display|text|regular|medium|light)$/i, "")
      if (base && DEFAULT_FONTS.test(base)) groups.push({ rule: "default-font", count: 1, examples: [{ role, font: f }] })
    }

    // Entrance animations: the same one on blocks spread down the page.
    const bySig = new Map()
    for (const a of page.anims) {
      if (!bySig.has(a.sig)) bySig.set(a.sig, [])
      bySig.get(a.sig).push(a)
    }
    for (const [sig, list] of bySig) {
      const ys = list.map((a) => a.y)
      const blocks = new Set(list.map((a) => a.block))
      if (list.length >= 4 && blocks.size >= 3 && Math.max(...ys) - Math.min(...ys) > page.height * 1.5)
        groups.push({ rule: "uniform-entrance", count: list.length, examples: list.slice(0, 4).map((a) => ({ animation: sig, selector: a.selector, text: a.text })) })
    }
    if (errors.length) groups.push({ rule: "console-error", count: errors.length, examples: [...new Set(errors)].slice(0, 5).map((e) => ({ text: e })) })
    const sameOriginFails = [...new Set(failed)].filter((f) => !docOrigin || docOrigin === "null" || f.includes(docOrigin) || !/https?:/.test(f) || /font|\.css|\.js|\.png|\.jpe?g|\.webp|\.svg|\.avif/.test(f))
    if (sameOriginFails.length) groups.push({ rule: "request-failed", count: sameOriginFails.length, examples: sameOriginFails.slice(0, 5).map((e) => ({ text: e })) })

    const shots = await screenshots(tab, width, height, opts)
    return { width, height, title: page.title, h1: page.h1, pageHeight: page.pageHeight, fonts, headingSize: page.headingSize, bodySize: page.bodySize, pageBg: page.pageBg, groups, shots }
  } finally {
    await tab.close()
  }
}

async function focusCheck(tab) {
  await tab.evaluate("window.__gooduiFocus = []; scrollTo(0,0); document.body && document.body.focus && document.body.focus(); true")
  const snap = `(() => {
    const el = document.activeElement; if (!el || el === document.body || el === document.documentElement) return null;
    const s = getComputedStyle(el);
    const look = [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor, s.color, s.textDecorationLine, s.transform].join('|');
    window.__gooduiFocus.push({ el, look });
    return true;
  })()`
  for (let i = 0; i < 16; i++) {
    await tab.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 })
    await tab.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 })
    await sleep(120)
    await tab.evaluate(snap)
  }
  // Transitions off while reading the resting look: right after blur() a transitioned ring still shows its focused
  // value, which made the last control of the Tab walk look as if focus changed nothing.
  const res = await tab.evaluate(`(() => {
    const out = []; const done = new Set();
    const still = document.createElement('style');
    still.textContent = '*, *::before, *::after { transition: none !important; }';
    document.head.appendChild(still);
    for (const { el, look } of window.__gooduiFocus) {
      if (done.has(el)) continue; done.add(el);
      el.blur(); const s = getComputedStyle(el);
      const rest = [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor, s.color, s.textDecorationLine, s.transform].join('|');
      const r = el.getBoundingClientRect();
      if (rest === look && r.width > 0) out.push({ tag: el.tagName.toLowerCase(), text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').trim().replace(/\\s+/g, ' ').slice(0, 50), id: el.id || '', cls: (el.getAttribute('class') || '').slice(0, 80) });
    }
    still.remove();
    return { tested: done.size, invisible: out };
  })()`)
  if (!res.invisible.length) return []
  return [{ rule: "focus-invisible", count: res.invisible.length, examples: res.invisible.slice(0, 6).map((e) => ({ selector: e.tag + (e.id ? "#" + e.id : ""), text: e.text, class: e.cls })), tested: res.tested }]
}

async function renderedFonts(tab) {
  const out = {}
  try {
    await tab.send("DOM.enable")
    await tab.send("CSS.enable")
    const { root } = await tab.send("DOM.getDocument", { depth: 0 })
    for (const role of ["heading", "body"]) {
      const { nodeId } = await tab.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-goodui-probe="${role}"]` })
      if (!nodeId) continue
      const { fonts } = await tab.send("CSS.getPlatformFontsForNode", { nodeId })
      const top = [...fonts].sort((a, b) => b.glyphCount - a.glyphCount)[0]
      if (top) out[role] = top.familyName
    }
  } catch {}
  return out
}

async function screenshots(tab, width, height, opts) {
  const shots = []
  const save = (name, data) => {
    const file = join(opts.outDir, name)
    writeFileSync(file, Buffer.from(data, "base64"))
    shots.push({ width, file })
  }
  const fold = await tab.send("Page.captureScreenshot", { format: "png" })
  save(`${opts.slug}-${width}-fold.png`, fold.data)
  if (opts.full === false) return shots
  const m = await tab.send("Page.getLayoutMetrics")
  const total = Math.min(Math.ceil((m.cssContentSize ?? m.contentSize).height), 16000)
  // Slices one screen tall: big enough to judge, small enough to stay sharp when an agent looks at them.
  const sliceH = Math.round(width < 600 ? height * 1.6 : height * 1.25)
  const slices = Math.min(Math.ceil(total / sliceH), opts.maxSlices ?? 8)
  for (let i = 0; i < slices; i++) {
    const y = i * sliceH
    const h = Math.min(sliceH, total - y)
    if (h < 40) break
    const shot = await tab.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y, width, height: h, scale: 1 } })
    save(`${opts.slug}-${width}-${String(i + 1).padStart(2, "0")}.png`, shot.data)
  }
  return shots
}

/** One finding per rule across widths, remembering at which widths it showed up. */
function merge(widths) {
  const by = new Map()
  for (const w of widths) {
    for (const g of w.groups) {
      const meta = RULES[g.rule] ?? { level: "taste", title: g.rule, fix: "" }
      if (!by.has(g.rule)) by.set(g.rule, { rule: g.rule, level: meta.level, title: meta.title, fix: meta.fix, widths: [], count: 0, examples: [] })
      const f = by.get(g.rule)
      if (!f.widths.includes(w.width)) f.widths.push(w.width)
      f.count = Math.max(f.count, g.count)
      const keyOf = (e) => JSON.stringify([e.selector ?? "", e.text ?? "", e.role ?? "", e.font ?? "", e.problem ?? ""])
      for (const ex of g.examples) {
        if (f.examples.length < 6 && !f.examples.some((e) => keyOf(e) === keyOf(ex))) f.examples.push({ at: w.width, ...ex })
      }
    }
  }
  const order = { fix: 0, taste: 1 }
  return [...by.values()].sort((a, b) => order[a.level] - order[b.level] || b.count - a.count)
}

export function formatReport(r) {
  const L = []
  L.push(`goodui check  ${r.url}`)
  L.push(`${r.browser}, widths ${r.widths.map((w) => w.width).join(" / ")}`)
  const d = r.widths[r.widths.length - 1]
  L.push(`h1: ${d.h1 || "(none)"}`)
  L.push(`fonts drawn: heading ${d.fonts.heading ?? "?"} ${d.headingSize}, body ${d.fonts.body ?? "?"} ${d.bodySize}; page background ${d.pageBg ?? "?"}`)
  L.push("")
  const fix = r.findings.filter((f) => f.level === "fix")
  const taste = r.findings.filter((f) => f.level === "taste")
  const block = (f) => {
    L.push(`- [${f.rule}] ${f.title} (${f.count}${f.count > 1 ? "x" : ""}, at ${f.widths.join("/")}px)`)
    for (const e of f.examples.slice(0, 4)) {
      const bits = Object.entries(e)
        .filter(([k, v]) => !["at", "selector", "text", "box"].includes(k) && v !== "" && v !== undefined)
        .map(([k, v]) => `${k} ${v}`)
      L.push(`    ${e.selector ? e.selector : ""}${e.text ? `  "${e.text}"` : ""}${bits.length ? `  (${bits.join(", ")})` : ""}${f.widths.length > 1 ? `  @${e.at}` : ""}`)
    }
    L.push(`    fix: ${f.fix}`)
  }
  L.push(fix.length ? `FIX (${fix.length}): a reader is hurt by these` : "FIX: none found")
  fix.forEach(block)
  L.push("")
  L.push(taste.length ? `TASTE (${taste.length}): defaults nobody chose; keep one only if the brief asked for it` : "TASTE: none of the known generated-page tells found")
  taste.forEach(block)
  L.push("")
  L.push("Screenshots (look at them; the numbers above cannot see composition, hierarchy or whether it fits the brief):")
  const byW = new Map()
  for (const s of r.shots) {
    if (!byW.has(s.width)) byW.set(s.width, [])
    byW.get(s.width).push(s.file)
  }
  for (const [w, files] of byW) L.push(`  ${w}px: ${files[0]}${files.length > 1 ? `  (+${files.length - 1} slices: ${files[1].replace(/-\d\d\.png$/, "-NN.png")})` : ""}`)
  L.push(`Full report: ${r.reportFile}`)
  return L.join("\n")
}
