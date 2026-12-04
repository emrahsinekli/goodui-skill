// Drives the Chrome, Edge, Chromium or Brave that is already on the machine through the DevTools protocol over a pipe.
// No npm install, no browser download, no Python: Node 18+ and a Chromium browser are all it needs.

import { spawn, execFileSync } from "node:child_process"
import { existsSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir, homedir } from "node:os"
import { join } from "node:path"

const CANDIDATES = {
  win32: [
    "%PROGRAMFILES%\\Google\\Chrome\\Application\\chrome.exe",
    "%PROGRAMFILES(X86)%\\Google\\Chrome\\Application\\chrome.exe",
    "%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe",
    "%PROGRAMFILES(X86)%\\Microsoft\\Edge\\Application\\msedge.exe",
    "%PROGRAMFILES%\\Microsoft\\Edge\\Application\\msedge.exe",
    "%PROGRAMFILES%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
    "%LOCALAPPDATA%\\Chromium\\Application\\chrome.exe",
  ],
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "~/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ],
  linux: ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "brave-browser"],
}

const expand = (p) =>
  p.replace(/%([^%]+)%/g, (_, v) => process.env[v] ?? process.env[v.toUpperCase()] ?? "").replace(/^~/, homedir())

export function findBrowser() {
  if (process.env.GOODUI_CHROME) return process.env.GOODUI_CHROME
  for (const c of CANDIDATES[process.platform] ?? CANDIDATES.linux) {
    if (c.includes("/") || c.includes("\\")) {
      const p = expand(c)
      if (existsSync(p)) return p
    } else {
      try {
        const p = execFileSync("which", [c], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()
        if (p) return p
      } catch {}
    }
  }
  return null
}

/** Starts a headless browser and returns a small DevTools client: send(method, params, sessionId), on(event, fn), close(). */
export async function launch() {
  const exe = findBrowser()
  if (!exe)
    throw new Error(
      "No Chrome, Edge, Chromium or Brave found. Install one, or point GOODUI_CHROME at its executable.",
    )
  const profile = mkdtempSync(join(tmpdir(), "goodui-check-"))
  const child = spawn(
    exe,
    [
      "--headless=new",
      "--remote-debugging-pipe",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--disable-component-update",
      "--hide-scrollbars",
      "--mute-audio",
      "--force-color-profile=srgb",
      "--font-render-hinting=none",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"], windowsHide: true },
  )
  const toBrowser = child.stdio[3]
  const fromBrowser = child.stdio[4]
  let id = 0
  let buf = ""
  const waiting = new Map()
  const listeners = new Map()
  let dead = null

  fromBrowser.setEncoding("utf8")
  fromBrowser.on("data", (chunk) => {
    buf += chunk
    let end
    while ((end = buf.indexOf("\0")) !== -1) {
      const raw = buf.slice(0, end)
      buf = buf.slice(end + 1)
      let msg
      try {
        msg = JSON.parse(raw)
      } catch {
        continue
      }
      if (msg.id && waiting.has(msg.id)) {
        const { resolve, reject, method } = waiting.get(msg.id)
        waiting.delete(msg.id)
        if (msg.error) reject(new Error(`${method}: ${msg.error.message}`))
        else resolve(msg.result)
      } else if (msg.method) {
        for (const fn of listeners.get(msg.method) ?? []) fn(msg.params ?? {}, msg.sessionId)
      }
    }
  })
  const fail = (why) => {
    dead = why
    for (const { reject } of waiting.values()) reject(new Error(why))
    waiting.clear()
  }
  child.on("exit", (code) => fail(`The browser exited (${code}).`))
  child.on("error", (e) => fail(`The browser could not start: ${e.message}`))

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      if (dead) return reject(new Error(dead))
      const msg = { id: ++id, method, params }
      if (sessionId) msg.sessionId = sessionId
      waiting.set(msg.id, { resolve, reject, method })
      toBrowser.write(JSON.stringify(msg) + "\0")
    })
  const on = (event, fn) => {
    if (!listeners.has(event)) listeners.set(event, new Set())
    listeners.get(event).add(fn)
    return () => listeners.get(event).delete(fn)
  }
  const close = async () => {
    try {
      await Promise.race([send("Browser.close"), new Promise((r) => setTimeout(r, 1500))])
    } catch {}
    child.kill()
    await new Promise((r) => setTimeout(r, 200))
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
    } catch {}
  }

  // The pipe is ready once the browser answers its first command.
  const version = await Promise.race([
    send("Browser.getVersion"),
    new Promise((_, rej) => setTimeout(() => rej(new Error(`${exe} did not answer on the DevTools pipe.`)), 20000)),
  ])
  return { send, on, close, exe, product: version.product }
}

/** Opens a tab and returns helpers bound to its session. */
export async function openTab(browser) {
  // Its own window, so it is the visible tab: background tabs get paused timers and animation frames.
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank", newWindow: true })
  const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true })
  const send = (method, params) => browser.send(method, params, sessionId)
  const on = (event, fn) => browser.on(event, (p, s) => s === sessionId && fn(p))
  const evaluate = async (expression, awaitPromise = true) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true })
    if (r.exceptionDetails) {
      const d = r.exceptionDetails
      throw new Error(`In the page: ${d.exception?.description ?? d.text}`)
    }
    return r.result.value
  }
  const close = () => browser.send("Target.closeTarget", { targetId }).catch(() => {})
  return { send, on, evaluate, close, sessionId }
}
