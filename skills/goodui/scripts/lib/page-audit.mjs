// Runs inside the rendered page (injected as source). Measures what the reader actually gets: computed colours, sizes,
// boxes and fonts after CSS, JavaScript and web fonts have done their work. Returns raw groups; rules.mjs words them.
// Keep it self-contained: no imports, no closures over Node values.

export function audit(opts) {
  // The width asked for, not innerWidth: a phone zooms out to fit a page that overflows, so innerWidth grows with
  // the bug we are looking for. VW/H are the real layout viewport, for hit testing.
  const W = opts.width || innerWidth
  const VW = innerWidth
  const H = innerHeight
  const MOBILE = W < 600
  // Jumps must land where they are asked to, even on pages with scroll-behavior: smooth.
  document.documentElement.style.setProperty("scroll-behavior", "auto", "important")
  const DESKTOP = W >= 1024
  const groups = {}
  const MAX_EXAMPLES = 6

  // ---------- helpers ----------
  const short = (s, n = 70) => (s || "").replace(/\s+/g, " ").trim().slice(0, n)
  function sel(el) {
    const parts = []
    let n = el
    for (let i = 0; n && n.nodeType === 1 && i < 4; i++, n = n.parentElement) {
      let s = n.tagName.toLowerCase()
      if (n.id && !/\d{3,}|^radix|^:r/.test(n.id)) {
        parts.unshift(`${s}#${CSS.escape(n.id)}`)
        break
      }
      const cls = [...n.classList].filter((c) => c.length <= 28 && !/[:[\]/]/.test(c)).slice(0, 2)
      if (cls.length) s += "." + cls.map((c) => CSS.escape(c)).join(".")
      const p = n.parentElement
      if (p) {
        const same = [...p.children].filter((c) => c.tagName === n.tagName)
        if (same.length > 1) s += `:nth-of-type(${same.indexOf(n) + 1})`
      }
      parts.unshift(s)
      if (n === document.body) break
    }
    return parts.join(" > ")
  }
  function add(rule, el, extra = {}) {
    // data-goodui-ignore="rule-a rule-b" (or empty for every rule) on an element that quotes a tell on purpose:
    // a style guide showing "Trusted by 2,400+" as a bad example is not making that claim.
    const ig = el && el.closest ? el.closest("[data-goodui-ignore]") : null
    if (ig) {
      const v = (ig.getAttribute("data-goodui-ignore") || "").trim()
      if (!v || v.split(/[\s,]+/).includes(rule)) return
    }
    const g = (groups[rule] ??= { rule, count: 0, examples: [] })
    g.count++
    if (g.examples.length < MAX_EXAMPLES) {
      const ex = { ...extra }
      if (el) {
        ex.selector = sel(el)
        const r = el.getBoundingClientRect()
        ex.box = [Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)]
        if (ex.text === undefined) ex.text = short(el.innerText || el.getAttribute("aria-label") || el.getAttribute("alt") || "")
      }
      g.examples.push(ex)
    }
  }

  const cv = document.createElement("canvas")
  cv.width = cv.height = 1
  const cx = cv.getContext("2d", { willReadFrequently: true })
  const colorCache = new Map()
  /** Any CSS colour (oklch, lab, color(), hex, named…) to [r, g, b, a] in sRGB 0-255 / 0-1, through the canvas. */
  function rgba(css) {
    if (!css) return null
    if (colorCache.has(css)) return colorCache.get(css)
    let v = null
    if (css === "transparent") v = [0, 0, 0, 0]
    else {
      cx.fillStyle = "#010203"
      cx.fillStyle = css
      if (cx.fillStyle === "#010203" && !/^#010203$/i.test(css)) v = null
      else {
        cx.clearRect(0, 0, 1, 1)
        cx.fillRect(0, 0, 1, 1)
        const d = cx.getImageData(0, 0, 1, 1).data
        v = [d[0], d[1], d[2], d[3] / 255]
      }
    }
    colorCache.set(css, v)
    return v
  }
  const over = (top, bottom) => {
    const a = top[3] + bottom[3] * (1 - top[3])
    if (a === 0) return [0, 0, 0, 0]
    return [0, 1, 2].map((i) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / a).concat(a)
  }
  const lum = (c) => {
    const f = (v) => {
      v /= 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  const hsl = (c) => {
    const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    const l = (max + min) / 2
    if (max === min) return [0, 0, l]
    const d = max - min
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    return [h * 60, s, l]
  }
  const hex = (c) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")
  const COLOR_FN = /(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\([^()]*\)|#[0-9a-f]{3,8}\b/gi
  const px = (v) => parseFloat(v) || 0

  const csCache = new Map()
  const cs = (el) => {
    let s = csCache.get(el)
    if (!s) csCache.set(el, (s = getComputedStyle(el)))
    return s
  }
  function shown(el) {
    // checkVisibility also catches closed <details>, hidden="until-found" and content-visibility: hidden ancestors.
    if (el.checkVisibility && !el.checkVisibility({ checkVisibilityCSS: true })) return false
    for (let n = el, o = 1; n && n.nodeType === 1; n = n.parentElement) {
      const s = cs(n)
      if (s.display === "none" || s.visibility === "hidden" || s.contentVisibility === "hidden") return false
      o *= parseFloat(s.opacity)
      if (o < 0.05) return false
    }
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  }
  const isSrOnly = (el) => {
    const r = el.getBoundingClientRect()
    if (r.width <= 2 || r.height <= 2) return true
    const s = cs(el)
    return (s.position === "absolute" && (s.clip === "rect(0px, 0px, 0px, 0px)" || /inset\(50%\)/.test(s.clipPath)))
  }

  /** A picture of an interface rather than the interface: inside inert/aria-hidden, or drawn scaled down (product
   *  mockups on landing pages). Readers do not read or tap these, so reader rules skip them. */
  const illCache = new Map()
  function illustration(el) {
    if (illCache.has(el)) return illCache.get(el)
    let v = false
    if (el.closest("[inert], [aria-hidden=true]")) v = true
    else if (el.offsetWidth > 8) {
      const r = el.getBoundingClientRect()
      if (r.width / el.offsetWidth < 0.85) v = true
    }
    illCache.set(el, v)
    return v
  }

  /** The colours behind a point of an element: one colour, several (gradient stops) or unknown (image, video…). */
  function backdrop(el, x, y) {
    // What is painted under a point can only be asked inside the viewport; outside it, walk the ancestors.
    const inView = x >= 0 && y >= 0 && x < VW && y < H
    let stack = inView ? document.elementsFromPoint(x, y) : []
    let i = stack.findIndex((n) => n === el || n.contains(el) || el.contains(n))
    if (i < 0) {
      stack = []
      for (let n = el; n; n = n.parentElement) stack.push(n)
      i = 0
    }
    const layers = []
    for (let k = i; k < stack.length; k++) {
      const n = stack[k]
      if (n !== el && !n.contains(el) && ["IMG", "VIDEO", "CANVAS", "IFRAME", "PICTURE", "OBJECT", "EMBED"].includes(n.tagName)) return { unknown: "image" }
      if (n !== el && !n.contains(el) && n.tagName === "svg") {
        const r = n.getBoundingClientRect()
        if (r.width * r.height > 4000) return { unknown: "svg" }
      }
      const s = cs(n)
      if (s.backgroundImage && s.backgroundImage !== "none") {
        if (/url\(/.test(s.backgroundImage)) return { unknown: "image" }
        const stops = (s.backgroundImage.match(COLOR_FN) || []).map(rgba).filter(Boolean)
        if (!stops.length || stops.some((c) => c[3] < 0.9)) return { unknown: "gradient" }
        const bg = rgba(s.backgroundColor)
        return { colors: stops.map((c) => over(c, bg && bg[3] ? bg : [255, 255, 255, 1])), gradient: true }
      }
      const bg = rgba(s.backgroundColor)
      if (bg && bg[3] > 0) {
        layers.push(bg)
        if (bg[3] >= 0.99) break
      }
      if (s.backdropFilter && s.backdropFilter !== "none" && layers.length === 0) {
        // Glass over unknown content: the blur hides what is below, the panel's own tint decides.
      }
    }
    let base = [255, 255, 255, 1]
    // The root canvas takes the html or body background when they set one.
    const rootBg = rgba(cs(document.documentElement).backgroundColor)
    const bodyBg = document.body ? rgba(cs(document.body).backgroundColor) : null
    if (rootBg && rootBg[3] > 0) base = over(rootBg, base)
    else if (bodyBg && bodyBg[3] > 0) base = over(bodyBg, base)
    let c = base
    for (let k = layers.length - 1; k >= 0; k--) c = over(layers[k], c)
    return { colors: [c] }
  }

  // ---------- text: contrast, tiny text, long lines, gray on colour ----------
  const textEls = new Map()
  {
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT)
    let n
    while ((n = walker.nextNode()) && textEls.size < 4000) {
      if (!n.nodeValue || !n.nodeValue.trim()) continue
      const p = n.parentElement
      if (!p || textEls.has(p)) continue
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE|OPTION)$/.test(p.tagName)) continue
      textEls.set(p, n)
    }
  }
  const range = document.createRange()
  let bodyProbe = null
  let bodyProbeLen = 0
  // Walk the text top to bottom, scrolling a screen at a time, so the colour under each line can be read from
  // what is actually painted there (absolute backgrounds, overlays, sticky bars), not guessed from ancestors.
  const ordered = [...textEls].map(([el, node]) => {
    range.selectNodeContents(node)
    const r = range.getBoundingClientRect()
    return [el, node, r.top + scrollY]
  }).sort((a, b) => a[2] - b[2])
  const startY = scrollY
  for (const [el, node, absTop] of ordered) {
    if (!shown(el) || isSrOnly(el) || illustration(el)) continue
    if (absTop < scrollY || absTop > scrollY + H * 0.8) scrollTo(0, Math.max(0, absTop - H * 0.2))
    range.selectNodeContents(node)
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
    if (!rects.length) continue
    const s = cs(el)
    const size = px(s.fontSize)
    const text = node.nodeValue.trim()
    const disabled = el.closest("[disabled],[aria-disabled=true],fieldset[disabled]")

    if (size < 12 && size > 0 && text.length > 1 && !/^(SUP|SUB)$/.test(el.tagName) && !disabled) add("tiny-text", el, { size: `${size}px`, text: short(text) })

    const fg = rgba(s.color)
    const fill = s.webkitTextFillColor
    const clipText = s.backgroundClip === "text" || s.webkitBackgroundClip === "text"
    if (fg && !clipText && !disabled && !(fill && rgba(fill)?.[3] === 0)) {
      const r = rects[0]
      const bd = backdrop(el, r.left + Math.min(r.width, 40) / 2, r.top + r.height / 2)
      if (bd.colors) {
        const weight = parseInt(s.fontWeight) || 400
        const large = size >= 24 || (size >= 18.66 && weight >= 700)
        const need = large ? 3 : 4.5
        let worst = Infinity
        let worstBg = null
        for (const b of bd.colors) {
          const c = over(fg, b)
          const r2 = ratio(c, b)
          if (r2 < worst) {
            worst = r2
            worstBg = b
          }
        }
        if (worst < need - 0.005)
          add("contrast", el, { ratio: +worst.toFixed(2), needs: need, fg: hex(over(fg, worstBg)), bg: hex(worstBg), text: short(text) })
        // Grey text on a coloured surface reads dirty; tint it from the surface instead.
        const [, fs, fl] = hsl(fg)
        const [, bs, bl] = hsl(worstBg)
        if (fs < 0.1 && fl > 0.25 && fl < 0.75 && bs > 0.35 && bl > 0.15 && bl < 0.85 && fg[3] > 0.5) add("gray-on-color", el, { fg: hex(fg), bg: hex(worstBg) })
      }
    }

    // Body text: the longest paragraph wins over any div or span (those are often code, labels or demo content).
    const rank = (el.tagName === "P" ? 100000 : el.tagName === "LI" || el.tagName === "DD" ? 50000 : 0) + text.length
    if (/^(P|LI|DD|BLOCKQUOTE|DIV|SPAN)$/.test(el.tagName) && rank > bodyProbeLen && size >= 13 && size <= 22 && !el.closest("pre, code, kbd, samp")) {
      bodyProbe = el
      bodyProbeLen = rank
    }
  }
  scrollTo(0, startY)

  // Long lines and centred paragraphs, per block.
  if (DESKTOP) {
    for (const el of document.querySelectorAll("p, li, dd, blockquote")) {
      if (!shown(el) || illustration(el)) continue
      const text = (el.innerText || "").trim()
      if (text.length < 180) continue
      const s = cs(el)
      // Clamped on purpose (line-clamp, or a box that hides the rest): the hidden text is not on any line.
      if ((s.webkitLineClamp && s.webkitLineClamp !== "none") || (s.overflowY !== "visible" && el.scrollHeight > el.clientHeight + 2)) continue
      const lh = s.lineHeight === "normal" ? px(s.fontSize) * 1.2 : px(s.lineHeight)
      const r = el.getBoundingClientRect()
      const lines = Math.max(1, Math.round((r.height - px(s.paddingTop) - px(s.paddingBottom)) / lh))
      const cpl = Math.round(text.length / lines)
      if (lines >= 2 && cpl > 92) add("long-lines", el, { charsPerLine: cpl })
      if (s.textAlign === "center" && lines >= 3) add("centered-paragraph", el, { lines })
    }
  }

  // ---------- layout: horizontal overflow, clipped text, distorted images ----------
  {
    const docW = document.documentElement.scrollWidth
    const rootClips = ["hidden", "clip"].includes(cs(document.documentElement).overflowX) || (document.body && ["hidden", "clip"].includes(cs(document.body).overflowX))
    const clippedByAncestor = (el) => {
      for (let n = el.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
        const s = cs(n)
        if (s.overflowX !== "visible" || s.contain.includes("paint")) return true
        if (s.position === "fixed") return false
      }
      return false
    }
    const wide = []
    for (const el of document.body ? document.body.querySelectorAll("*") : []) {
      const r = el.getBoundingClientRect()
      if (r.right <= W + 1 || r.width === 0 || r.height === 0) continue
      if (r.left >= W) {
        if (cs(el).position === "fixed") continue
      }
      if (clippedByAncestor(el) || !shown(el)) continue
      const s = cs(el)
      if (s.position === "fixed" && r.left >= W) continue
      wide.push(el)
    }
    const outer = wide.filter((el) => !wide.includes(el.parentElement))
    if (docW > W + 1) for (const el of outer.slice(0, 20)) add("overflow-x", el, { pageWidth: docW, viewport: W, right: Math.round(el.getBoundingClientRect().right) })
    else if (rootClips) for (const el of outer.filter((e) => (e.innerText || "").trim()).slice(0, 20)) add("cut-off", el, { right: Math.round(el.getBoundingClientRect().right), viewport: W })
  }
  for (const el of document.querySelectorAll("button, a, label, h1, h2, h3, h4, h5, h6, p, span, td, th, li, dt, dd, div, [role=button], [role=tab]")) {
    const s = cs(el)
    const hidX = ["hidden", "clip"].includes(s.overflowX)
    const hidY = ["hidden", "clip"].includes(s.overflowY)
    if (!hidX && !hidY) continue
    // Layout boxes and cards clip on purpose; only boxes that hold their own words are checked. Digit columns that
    // roll (odometers) are clipped by design.
    if (![...el.childNodes].some((c) => c.nodeType === 3 && c.nodeValue.trim())) continue
    if (s.display === "inline" || !shown(el) || isSrOnly(el) || illustration(el)) continue
    const txt = (el.innerText || "").trim()
    if (!txt || /^[\d\s.,:+-]+$/.test(txt)) continue
    const xCut = hidX && el.scrollWidth > el.clientWidth + 2 && s.textOverflow !== "ellipsis"
    const yCut = hidY && el.scrollHeight > el.clientHeight + 3 && (s.webkitLineClamp === "none" || !s.webkitLineClamp) && !/^(LI|P|TD)$/.test(el.tagName)
    if (xCut || yCut) add("text-clipped", el, { axis: xCut ? "width" : "height" })
  }
  for (const img of document.images) {
    if (!shown(img) || illustration(img)) continue
    const file = (img.currentSrc || img.src || "").startsWith("data:") ? "data: URL" : (img.currentSrc || img.src || "").split(/[?#]/)[0].split("/").pop()
    if (!img.hasAttribute("alt")) add("img-alt", img, { src: file })
    if (img.complete && img.naturalWidth === 0 && (img.currentSrc || img.src)) add("broken-image", img, { src: file })
    else if (img.naturalWidth && img.naturalHeight) {
      const s = cs(img)
      if (s.objectFit === "fill" || s.objectFit === "") {
        const r = img.getBoundingClientRect()
        const want = img.naturalWidth / img.naturalHeight
        const got = r.width / r.height
        if (r.width > 24 && Math.abs(got / want - 1) > 0.06) add("img-distorted", img, { natural: `${img.naturalWidth}x${img.naturalHeight}`, shown: `${Math.round(r.width)}x${Math.round(r.height)}` })
      }
    }
  }

  // ---------- controls: names and tap targets ----------
  const CONTROLS = "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=tab], [role=checkbox], [role=switch], [role=menuitem], [role=radio], [role=option], [role=slider], [tabindex]:not([tabindex='-1'])"
  const controls = [...document.querySelectorAll(CONTROLS)].filter((el) => shown(el) && !isSrOnly(el) && !illustration(el))
  const nameOf = (el) => {
    const label = el.getAttribute("aria-label")
    if (label && label.trim()) return label.trim()
    const by = el.getAttribute("aria-labelledby")
    if (by) {
      const t = by.split(/\s+/).map((id) => document.getElementById(id)?.textContent || "").join(" ").trim()
      if (t) return t
    }
    if (el.labels && el.labels.length) {
      const t = [...el.labels].map((l) => l.textContent).join(" ").trim()
      if (t) return t
    }
    if (el.tagName === "INPUT" && ["submit", "button", "reset"].includes(el.type) && el.value) return el.value
    if (el.tagName === "INPUT" && el.type === "image" && el.alt) return el.alt
    const t = (el.textContent || "").trim()
    if (t) return t
    const img = el.querySelector("img[alt]:not([alt=''])")
    if (img) return img.alt
    const svgTitle = el.querySelector("svg title")
    if (svgTitle && svgTitle.textContent.trim()) return svgTitle.textContent.trim()
    return (el.getAttribute("title") || el.getAttribute("placeholder") || "").trim()
  }
  for (const el of controls) {
    if (el.matches("[tabindex]") && !el.matches("a[href],button,input,select,textarea,summary,[role]")) {
      // A focusable box without a role: keyboard users land on something that announces nothing useful.
      if (!/^(DIV|SPAN|SECTION|ARTICLE|LI|TD|PRE|CODE|TABLE|MAIN|DIALOG|UL|OL|IMG|P|FORM|HTML|BODY)$/.test(el.tagName)) continue
      if (el.scrollHeight > el.clientHeight + 4 || el.scrollWidth > el.clientWidth + 4) continue // scrollable regions are fine
      if (el.matches("[contenteditable],[contenteditable] *")) continue
      if (el.onclick || el.getAttribute("onclick")) add("no-role", el)
      continue
    }
    if (!nameOf(el)) add("no-name", el, { tag: el.tagName.toLowerCase(), html: el.outerHTML.slice(0, 120) })
  }
  // Clickable boxes that are not buttons (React onClick leaves no attribute; the cursor gives it away).
  {
    let n = 0
    for (const el of document.querySelectorAll("div, span, li, td, img, svg, p")) {
      if (n > 400) break
      const s = cs(el)
      if (s.cursor !== "pointer") continue
      if (el.closest("a[href], button, label, summary, [role], input, select, textarea") || illustration(el)) continue
      if (el.parentElement && cs(el.parentElement).cursor === "pointer" && !el.parentElement.closest("a[href], button, label, summary, [role]")) continue
      if (!shown(el)) continue
      n++
      if (el.tabIndex < 0) add("click-div", el)
    }
  }
  if (MOBILE) {
    const rects = controls.map((el) => ({ el, r: el.getBoundingClientRect() }))
    for (const { el, r } of rects) {
      if (r.width >= 24 && r.height >= 24) continue
      // Links inside running text are exempt (WCAG 2.5.8).
      if (el.tagName === "A") {
        const s = cs(el)
        const parentText = (el.parentElement?.innerText || "").trim().length
        if (s.display === "inline" && parentText > (el.innerText || "").trim().length + 8) continue
      }
      if (el.matches("input[type=checkbox], input[type=radio]") && el.labels && el.labels.length) {
        const lr = el.labels[0].getBoundingClientRect()
        if (lr.height >= 24) continue
      }
      // Spacing exception (WCAG 2.5.8): a 24px circle centred on it meets no other target and no other small
      // target's circle.
      const cxm = r.left + r.width / 2
      const cym = r.top + r.height / 2
      const crowded = rects.some(({ el: o, r: q }) => {
        if (o === el || o.contains(el) || el.contains(o)) return false
        const dx = Math.max(q.left - cxm, 0, cxm - q.right)
        const dy = Math.max(q.top - cym, 0, cym - q.bottom)
        if (dx * dx + dy * dy < 144) return true
        if (q.width < 24 || q.height < 24) {
          const ox = q.left + q.width / 2 - cxm
          const oy = q.top + q.height / 2 - cym
          return ox * ox + oy * oy < 576
        }
        return false
      })
      if (crowded) add("tap-target", el, { size: `${Math.round(r.width)}x${Math.round(r.height)}` })
    }
  }

  // ---------- structure ----------
  {
    const heads = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6, [role=heading]")].filter((h) => shown(h) && !illustration(h))
    const level = (h) => (h.getAttribute("role") === "heading" ? parseInt(h.getAttribute("aria-level") || "2") : parseInt(h.tagName[1]))
    const h1s = heads.filter((h) => level(h) === 1)
    if (!h1s.length) add("heading-order", null, { problem: "no h1 on the page" })
    if (h1s.length > 1) add("heading-order", h1s[1], { problem: `${h1s.length} h1 elements` })
    let prev = 0
    for (const h of heads) {
      const l = level(h)
      if (prev && l > prev + 1) add("heading-order", h, { problem: `h${prev} is followed by h${l}` })
      prev = l
    }
  }
  if (document.body) {
    // "TODO:" only in capitals with a colon: "Todo" is a real status in task apps.
    const PLACEHOLDER = /lorem ipsum|dolor sit amet|john doe|jane doe|acme (inc|corp)|your (company|logo|name) here|\[(placeholder|insert)[^\]]*\]|example@example\.com/i
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const v = n.nodeValue || ""
      const m = v.match(PLACEHOLDER) || v.match(/\bTODO:/)
      const el = n.parentElement
      if (!m || !el || el.closest("script, style, template, noscript") || !shown(el)) continue
      const before = groups["placeholder-copy"]?.count || 0
      add("placeholder-copy", el, { text: m[0] })
      if ((groups["placeholder-copy"]?.count || 0) > before) break
    }
  }

  // ---------- taste: the tells of a page nobody decided on ----------
  const cardLike = (el, s = cs(el)) => {
    const bw = px(s.borderTopWidth) + px(s.borderRightWidth) + px(s.borderBottomWidth) + px(s.borderLeftWidth)
    const bc = rgba(s.borderTopColor)
    const hasBorder = bw >= 2 && bc && bc[3] > 0.05
    const hasShadow = s.boxShadow && s.boxShadow !== "none"
    const bg = rgba(s.backgroundColor)
    const hasBg = bg && bg[3] > 0.02
    const radius = px(s.borderTopLeftRadius)
    return (hasBorder || hasShadow || hasBg) && radius >= 6
  }
  const all = document.body ? [...document.body.querySelectorAll("*")] : []
  const visibleBlocks = all.filter((el) => {
    const r = el.getBoundingClientRect()
    return r.width >= 40 && r.height >= 16 && shown(el)
  })

  for (const el of visibleBlocks) {
    const s = cs(el)
    // Gradient text
    if ((s.backgroundClip === "text" || s.webkitBackgroundClip === "text") && /gradient/.test(s.backgroundImage) && (el.innerText || "").trim()) add("gradient-text", el)
    // Purple / indigo / violet gradients and default-indigo buttons
    if (/gradient/.test(s.backgroundImage)) {
      const stops = (s.backgroundImage.match(COLOR_FN) || []).map(rgba).filter((c) => c && c[3] > 0.25)
      const purple = stops.some((c) => {
        const [h, sat, l] = hsl(c)
        return h >= 245 && h <= 320 && sat > 0.35 && l > 0.2 && l < 0.85
      })
      const r = el.getBoundingClientRect()
      if (purple && (r.width * r.height > W * H * 0.02 || el.matches("a, button, h1, h2, h3, span"))) add("ai-purple", el, { kind: "gradient", stops: stops.slice(0, 3).map(hex).join(" → ") })
    }
    // A coloured bar down one side of a box
    {
      const l = px(s.borderLeftWidth), r = px(s.borderRightWidth), t = px(s.borderTopWidth), b = px(s.borderBottomWidth)
      const side = Math.max(l, r)
      const other = Math.max(Math.min(l, r), t, b)
      const sideColor = rgba(l >= r ? s.borderLeftColor : s.borderRightColor)
      const bg = rgba(s.backgroundColor)
      // Diff and code gutters mark lines this way on purpose.
      if (side >= 2 && other <= side / 3 && sideColor && sideColor[3] > 0.3 && (px(s.borderTopLeftRadius) + px(s.borderTopRightRadius) > 0 || (bg && bg[3] > 0.03)) && el.getBoundingClientRect().height >= 24 && (el.innerText || "").trim() && !el.closest("pre, code, table"))
        add("side-stripe", el, { color: hex(sideColor) })
    }
    // Glow: a coloured shadow with no offset
    for (const sh of [s.boxShadow, s.textShadow]) {
      if (!sh || sh === "none") continue
      for (const part of sh.split(/,(?![^(]*\))/)) {
        const col = (part.match(COLOR_FN) || [])[0]
        const nums = part.replace(COLOR_FN, "").trim().split(/\s+/).filter((t) => /px$|^0$/.test(t)).map(px)
        if (!col || nums.length < 3 || /inset/.test(part)) continue
        const c = rgba(col)
        const [, sat, light] = hsl(c)
        if (nums[0] === 0 && nums[1] === 0 && nums[2] >= 10 && c[3] > 0.15 && sat > 0.35 && light > 0.2 && light < 0.9) {
          add("glow", el, { shadow: short(part, 60) })
          break
        }
      }
    }
  }

  // Default indigo/violet as the main button colour
  for (const el of controls) {
    if (!el.matches("a, button, [role=button], input[type=submit]")) continue
    const bg = rgba(cs(el).backgroundColor)
    if (!bg || bg[3] < 0.9) continue
    const [h, sat, l] = hsl(bg)
    if (h >= 238 && h <= 290 && sat > 0.55 && l > 0.35 && l < 0.7) add("ai-purple", el, { kind: "button", color: hex(bg) })
  }

  // Eyebrow labels and pill kickers above headings. Sentence-case kickers (small accent or bold label right above
  // a section heading) count only when they repeat on three or more headings: one is a choice, one per section is chrome.
  const kickers = []
  for (const h of document.querySelectorAll("h1, h2, h3")) {
    if (!shown(h)) continue
    const hs = px(cs(h).fontSize)
    if (hs < 20) continue
    let prev = h.previousElementSibling
    let host = h
    for (let i = 0; !prev && i < 2 && host.parentElement; i++) {
      host = host.parentElement
      prev = host.previousElementSibling
    }
    while (prev && (!shown(prev) || !(prev.innerText || "").trim())) prev = prev.previousElementSibling
    if (!prev) continue
    const leaf = prev.children.length === 1 && !(prev.childNodes.length > 1) ? prev.firstElementChild : prev
    const t = (leaf.innerText || "").trim()
    if (!t || t.length > 60) continue
    const s = cs(leaf)
    const size = px(s.fontSize)
    const caps = s.textTransform === "uppercase" || (t === t.toUpperCase() && /[A-Z]{3}/.test(t))
    const ls = s.letterSpacing === "normal" ? 0 : px(s.letterSpacing) / size
    const r = leaf.getBoundingClientRect()
    if (size <= Math.min(15, hs * 0.6) && caps && ls >= 0.04) add("eyebrow", leaf, { above: short(h.innerText, 40) })
    else if (h.tagName === "H1" && r.height <= 40 && t.length <= 60 && (px(s.borderTopLeftRadius) >= r.height / 2 - 1) && cardLike(leaf, s)) add("pill-kicker", leaf, { above: short(h.innerText, 40) })
    else if (h.tagName !== "H3" && hs >= 26 && size <= Math.min(16, hs * 0.5) && t.length <= 40 && t.split(/\s+/).length <= 5 && !/[.!?:]$/.test(t) && /[a-z]/i.test(h.innerText || "")) {
      const c = rgba(s.color)
      const [, sat, l] = c ? hsl(c) : [0, 0, 0]
      const accent = c && sat > 0.3 && l > 0.12 && l < 0.85
      const gap = h.getBoundingClientRect().top - r.bottom
      if ((accent || Number(s.fontWeight) >= 600) && gap >= -2 && gap <= 28 && !cardLike(leaf, s)) kickers.push([leaf, h])
    }
  }
  if (kickers.length >= 3) for (const [leaf, h] of kickers) add("eyebrow", leaf, { above: short(h.innerText, 40), kind: "sentence-case kicker", total: kickers.length })
  // Small tracked capitals used as labels everywhere
  {
    let n = 0
    const seen = []
    for (const [el] of textEls) {
      if (!shown(el)) continue
      const s = cs(el)
      const size = px(s.fontSize)
      const t = (el.innerText || "").trim()
      if (!t || t.length > 40 || size > 14) continue
      const ls = s.letterSpacing === "normal" ? 0 : px(s.letterSpacing) / size
      if (s.textTransform === "uppercase" && ls >= 0.05) {
        n++
        if (seen.length < 4) seen.push(el)
      }
    }
    if (n >= 6) for (const el of seen) add("caps-labels", el, { total: n })
  }

  // Identical icon cards as the page structure
  {
    const parents = new Set()
    for (const el of visibleBlocks) if (el.children.length >= 3) parents.add(el)
    for (const p of parents) {
      const kids = [...p.children].filter((k) => shown(k))
      if (kids.length < 3) continue
      const cards = kids.filter((k) => {
        const r = k.getBoundingClientRect()
        if (r.width < 140 || r.height < 100) return false
        if (!cardLike(k)) return false
        const icon = k.querySelector("svg, img, [class*=icon]")
        if (!icon) return false
        const ir = icon.getBoundingClientRect()
        if (ir.width > 80 || ir.width < 12) return false
        const head = k.querySelector("h2, h3, h4, h5, strong, b, [class*=title]")
        if (!head) return false
        return ir.top <= head.getBoundingClientRect().top + 4
      })
      if (cards.length < 3) continue
      const ws = cards.map((c) => c.getBoundingClientRect().width)
      if (Math.max(...ws) / Math.min(...ws) > 1.2) continue
      add("icon-cards", p, { cards: cards.length, text: short(cards.map((c) => (c.querySelector("h2,h3,h4,h5,strong,b,[class*=title]")?.innerText || "").trim()).join(" / "), 90) })
    }
  }
  // Cards inside cards
  {
    for (const el of visibleBlocks) {
      if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA|IMG|PRE|CODE|svg|LABEL|KBD)$/.test(el.tagName)) continue
      const r = el.getBoundingClientRect()
      if (r.width < 160 || r.height < 80) continue
      const s = cs(el)
      if (!cardLike(el, s) || px(s.paddingTop) < 10) continue
      for (let a = el.parentElement, i = 0; a && a !== document.body && i < 4; a = a.parentElement, i++) {
        const as = cs(a)
        const ar = a.getBoundingClientRect()
        if (ar.width >= VW * 0.97 || /^(DIALOG)$/.test(a.tagName) || a.getAttribute("role") === "dialog") break
        if (cardLike(a, as) && px(as.paddingTop) >= 10 && ar.width - r.width < 200 + r.width) {
          add("nested-card", el, { inside: sel(a) })
          break
        }
      }
    }
  }
  // Emoji standing in for icons, arrows glued to buttons, section numbers, dot-joined meta
  {
    const EMOJI = /\p{Extended_Pictographic}/u
    const NOT_ICON = /^[©®™‼⁉↔↕↖↗↘↙]+$/
    let nums = []
    let dots = 0
    const dotEls = []
    for (const [el, node] of textEls) {
      if (!shown(el)) continue
      const t = node.nodeValue.trim()
      const emoji = [...t].filter((ch) => EMOJI.test(ch) && !NOT_ICON.test(ch))
      if (emoji.length && (t.length <= 3 || el.closest("h1,h2,h3,h4,button,li,[role=button],a,dt"))) add("emoji-icon", el, { emoji: emoji.join("") })
      if (/^\(?0\d\)?[.):]?$/.test(t) || /^0\d\s*[/—–-]\s/.test(t)) nums.push(el)
      if ((t.match(/\s·\s/g) || []).length >= 1 && t.length < 80) {
        dots++
        if (dotEls.length < 3) dotEls.push(el)
      }
    }
    if (nums.length >= 3) for (const el of nums.slice(0, 4)) add("section-numbers", el, { total: nums.length })
    // Social proof a model writes when nobody gave it any: user counts, "trusted by", star ratings.
    {
      const WHO = "(?:happy\\s+|active\\s+)?(?:users|customers|teams|companies|designers|developers|freelancers|businesses|people|creators|clients|members|brands|startups|agencies|students|makers)"
      const CLAIM = new RegExp(`trusted by\\s+(?:over\\s+|more than\\s+)?[\\d,.]+\\s*[kKmM]?\\+?|\\b\\d{1,3}(?:[,.]\\d{3})+\\+?\\s+${WHO}|\\b\\d+(?:\\.\\d+)?\\s*[kKmM]\\+?\\s+${WHO}|\\b\\d{3,}\\+\\s+${WHO}|\\b4\\.\\d\\s*\\/\\s*5\\b|\\brated\\s+4\\.\\d|★★★★|\\bfree for \\d+ days\\b|\\b\\d+[- ]day (?:free )?trial\\b|\\bno (?:credit )?card (?:required|needed)\\b|\\b(?:\\d+[- ]day )?money[- ]back guarantee\\b|\\b\\d+(?:\\.\\d+)?% uptime\\b`, "i")
      const seen = new Set()
      for (const [el] of textEls) {
        if (!shown(el) || illustration(el)) continue
        let host = el
        const t0 = (el.innerText || "").trim()
        const p = el.parentElement
        if (p && !seen.has(p) && (p.innerText || "").length <= 200 && !CLAIM.test(t0) && CLAIM.test(p.innerText || "")) host = p
        const t = (host.innerText || "").trim()
        if (seen.has(host) || t.length > 200 || !CLAIM.test(t)) continue
        seen.add(host)
        add("unverified-claim", host, { claim: (t.match(CLAIM) || [""])[0] })
      }
    }
    // A copyright year from the past: models write the year they were trained in.
    {
      const now = new Date().getFullYear()
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const m = /(?:©|&copy;|\(c\)|copyright)\s*(?:\d{4}\s*[–—-]\s*)?(\d{4})\b/i.exec(n.nodeValue || "")
        const el = n.parentElement
        if (!m || !el || !shown(el) || illustration(el)) continue
        const y = Number(m[1])
        if (y >= 1990 && y < now) {
          add("stale-year", el, { year: y, now })
          if (groups["stale-year"]) break
        }
      }
    }
    if (dots >= 4) for (const el of dotEls) add("dot-meta", el, { total: dots })
    for (const el of controls) {
      if (!el.matches("a, button, [role=button]")) continue
      const t = (el.innerText || "").trim()
      if (t.length > 1 && /(→|⟶|➜|➔|->)$/.test(t)) add("arrow-suffix", el)
    }
  }
  // transition: all
  {
    let n = 0
    const ex = []
    for (const el of all) {
      const s = cs(el)
      if (!s.transitionProperty.split(",").some((p) => p.trim() === "all")) continue
      if (!s.transitionDuration.split(",").some((d) => parseFloat(d) > 0)) continue
      n++
      if (ex.length < 3) ex.push(el)
    }
    if (n >= 3) for (const el of ex) add("transition-all", el, { total: n })
  }
  // Page-wide looks that models fall into
  const headingEl = [...document.querySelectorAll("h1, h2")].find(shown) || null
  const pageBg = (() => {
    const bd = backdrop(document.body || document.documentElement, W / 2, Math.min(H - 2, 2))
    return bd.colors ? bd.colors[0] : null
  })()
  const familyOf = (el) => (el ? cs(el).fontFamily.split(",")[0].replace(/["']/g, "").trim() : "")
  const SERIFS = /serif|playfair|fraunces|instrument serif|cormorant|garamond|dm serif|baskerville|lora|newsreader|source serif|georgia|times|crimson|libre caslon|merriweather|spectral|literata|young serif|gloock|bodoni/i
  if (pageBg && headingEl) {
    const [h, s, l] = hsl(pageBg)
    const hf = cs(headingEl).fontFamily
    const serif = SERIFS.test(hf) && !/^\s*["']?[^,]*sans/i.test(hf.split(",")[0])
    if (h >= 25 && h <= 60 && s >= 0.15 && l >= 0.86 && l < 0.985 && serif) add("cream-serif", headingEl, { bg: hex(pageBg), font: familyOf(headingEl) })
    if (l < 0.1) {
      const acid = controls.find((el) => {
        const c = rgba(cs(el).backgroundColor)
        if (!c || c[3] < 0.9) return false
        const [ch, cs2, cl] = hsl(c)
        return ((ch >= 60 && ch <= 160) || ch <= 15 || ch >= 345) && cs2 > 0.7 && cl > 0.4
      })
      if (acid) add("dark-neon", acid, { bg: hex(pageBg), accent: hex(rgba(cs(acid).backgroundColor)) })
    }
  }

  // Probes for the font check outside (DevTools reads which font file actually drew the glyphs).
  if (headingEl) headingEl.setAttribute("data-goodui-probe", "heading")
  if (bodyProbe && bodyProbe !== headingEl) bodyProbe.setAttribute("data-goodui-probe", "body")

  // Entrance animations recorded while the page loaded and scrolled (see the init script in check.mjs).
  const anims = []
  if (window.__gooduiAnims) {
    for (const [el, a] of window.__gooduiAnims) {
      if (!el.isConnected || illustration(el)) continue
      const r = el.getBoundingClientRect()
      // Which page block it belongs to: the same entrance inside one chat demo is one moment, across blocks a habit.
      let block = el.closest("section, article, header, footer, aside")
      if (!block) for (block = el; block.parentElement && !/^(BODY|MAIN)$/.test(block.parentElement.tagName); block = block.parentElement);
      anims.push({ sig: a.sig, y: Math.round(r.top + scrollY), selector: sel(el), text: short(el.innerText, 40), block: sel(block) })
    }
  }

  return {
    width: W,
    height: H,
    title: document.title,
    lang: document.documentElement.lang || "",
    pageHeight: document.documentElement.scrollHeight,
    h1: short(document.querySelector("h1")?.innerText || "", 90),
    headingFamily: headingEl ? cs(headingEl).fontFamily : "",
    bodyFamily: bodyProbe ? cs(bodyProbe).fontFamily : document.body ? cs(document.body).fontFamily : "",
    headingSize: headingEl ? cs(headingEl).fontSize : "",
    bodySize: bodyProbe ? cs(bodyProbe).fontSize : "",
    pageBg: pageBg ? hex(pageBg) : null,
    controls: controls.length,
    groups: Object.values(groups),
    anims,
  }
}
