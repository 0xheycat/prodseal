/**
 * ProdSeal Browser Runtime DOM, Overflow, WCAG 2.2 AA Contrast, Occlusion,
 * Touch-Target, Core Web Vitals, Accessibility & Metadata Probe.
 *
 * Self-contained IIFE (no trailing semicolon so CDP `(${probeSource})` and
 * Playwright/DevTools `evaluate` both execute cleanly).
 */
(() => {
  const win = window;
  const doc = document;
  const docEl = doc.documentElement;
  const body = doc.body || null;
  const vw = win.innerWidth || (docEl ? docEl.clientWidth : 0);
  const vh = win.innerHeight || (docEl ? docEl.clientHeight : 0);
  const scrollWidth = docEl ? docEl.scrollWidth : vw;
  const clientWidth = docEl ? docEl.clientWidth : vw;
  const isMobile = vw <= 768;

  function escapeCssIdent(str) {
    if (typeof CSS !== "undefined" && CSS && typeof CSS.escape === "function") {
      return CSS.escape(str);
    }
    return String(str).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }

  function getClassString(el) {
    if (!el) return "";
    if (typeof el.className === "string") return el.className;
    if (el.className && typeof el.className.baseVal === "string") {
      return el.className.baseVal;
    }
    if (typeof el.getAttribute === "function") {
      return el.getAttribute("class") || "";
    }
    return "";
  }

  function selectorFor(el, prefix = "") {
    if (!el || el.nodeType !== 1) return "unknown";
    const tag = String(el.tagName || "el").toLowerCase();
    const id = el.id ? `#${escapeCssIdent(el.id)}` : "";
    const rawClass = getClassString(el).trim();
    const cls = rawClass
      ? "." +
        rawClass
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 3)
          .map((c) => escapeCssIdent(c))
          .join(".")
      : "";
    return `${prefix}${tag}${id}${cls}`;
  }

  function getStyle(el) {
    const view = el && el.ownerDocument && el.ownerDocument.defaultView ? el.ownerDocument.defaultView : win;
    return view.getComputedStyle(el);
  }

  function getParentAcrossShadow(el) {
    if (!el) return null;
    if (el.parentElement) return el.parentElement;
    if (typeof el.getRootNode === "function") {
      const root = el.getRootNode();
      if (root && root.host && root.host !== el) {
        return root.host;
      }
    }
    return null;
  }

  function isElementHiddenSelf(el, style) {
    if (!el || !style) return true;
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse" ||
      parseFloat(style.opacity) === 0
    ) {
      return true;
    }
    if (typeof el.hasAttribute === "function") {
      if (el.hasAttribute("hidden") || el.hasAttribute("inert")) return true;
      if (el.getAttribute("aria-hidden") === "true") return true;
      if (String(el.tagName || "").toUpperCase() === "DIALOG" && !el.hasAttribute("open")) {
        return true;
      }
    }
    return false;
  }

  function isActuallyVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    const rect = typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
    if (!rect || rect.width <= 0 || rect.height <= 0) return false;

    let cur = el;
    let guard = 0;
    while (cur && cur.nodeType === 1 && guard < 120) {
      guard += 1;
      const st = getStyle(cur);
      if (isElementHiddenSelf(cur, st)) return false;
      cur = getParentAcrossShadow(cur);
    }
    return true;
  }

  // --- Recursive DOM + Open Shadow DOM + Same-Origin <iframe> Collection ---
  const collected = [];
  const MAX_NODES = 4000;

  function collectTree(rootNode, prefix, depth) {
    if (!rootNode || depth > 8 || collected.length >= MAX_NODES) return;
    let nodes;
    try {
      nodes = typeof rootNode.querySelectorAll === "function" ? rootNode.querySelectorAll("*") : [];
    } catch (err) {
      return err && null;
    }

    for (let i = 0; i < nodes.length && collected.length < MAX_NODES; i += 1) {
      const el = nodes[i];
      if (!el || el.nodeType !== 1) continue;
      const tag = String(el.tagName || "").toUpperCase();
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "META" || tag === "LINK" || tag === "NOSCRIPT") {
        continue;
      }
      collected.push({ el, prefix });

      if (el.shadowRoot) {
        collectTree(el.shadowRoot, `${selectorFor(el, prefix)} >>> `, depth + 1);
      }

      if (tag === "IFRAME") {
        try {
          const frameDoc = el.contentDocument;
          if (frameDoc && frameDoc.body) {
            collectTree(frameDoc.body, `${selectorFor(el, prefix)} [iframe] `, depth + 1);
          }
        } catch (err) {
          // Cross-origin iframe cannot be inspected; skip safely.
          void err;
        }
      }
    }
  }

  if (body) {
    collectTree(body, "", 0);
  }

  // --- WCAG 2.2 Color Parsing, Alpha Compositing & Relative Luminance ---
  let canvasCtx = null;
  try {
    if (typeof doc.createElement === "function") {
      const c = doc.createElement("canvas");
      if (c && typeof c.getContext === "function") {
        c.width = 1;
        c.height = 1;
        canvasCtx = c.getContext("2d", { willReadFrequently: true });
      }
    }
  } catch (err) {
    void err;
  }

  function parseColor(raw) {
    if (!raw || typeof raw !== "string") return null;
    const s = raw.trim().toLowerCase();
    if (!s || s === "transparent" || s === "none") {
      return { r: 0, g: 0, b: 0, a: 0 };
    }

    const rgbMatch = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(s);
    if (rgbMatch) {
      let a = 1;
      if (rgbMatch[4] !== undefined) {
        a = rgbMatch[4].endsWith("%") ? parseFloat(rgbMatch[4]) / 100 : parseFloat(rgbMatch[4]);
      }
      return {
        r: Math.min(255, Math.max(0, Math.round(parseFloat(rgbMatch[1])))),
        g: Math.min(255, Math.max(0, Math.round(parseFloat(rgbMatch[2])))),
        b: Math.min(255, Math.max(0, Math.round(parseFloat(rgbMatch[3])))),
        a: Number.isFinite(a) ? Math.min(1, Math.max(0, a)) : 1,
      };
    }

    const hexMatch = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
    if (hexMatch) {
      const h = hexMatch[1];
      if (h.length === 3 || h.length === 4) {
        return {
          r: parseInt(h[0] + h[0], 16),
          g: parseInt(h[1] + h[1], 16),
          b: parseInt(h[2] + h[2], 16),
          a: h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1,
        };
      }
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
      };
    }

    if (canvasCtx) {
      try {
        canvasCtx.clearRect(0, 0, 1, 1);
        canvasCtx.fillStyle = "rgba(0,0,0,0)";
        canvasCtx.fillStyle = raw;
        canvasCtx.fillRect(0, 0, 1, 1);
        const data = canvasCtx.getImageData(0, 0, 1, 1).data;
        return { r: data[0], g: data[1], b: data[2], a: data[3] / 255 };
      } catch (err) {
        void err;
      }
    }
    return null;
  }

  function compositeOver(fg, bg) {
    const a = fg.a;
    if (a >= 1) return { r: fg.r, g: fg.g, b: fg.b, a: 1 };
    const outA = a + bg.a * (1 - a);
    if (outA <= 0) return { r: 255, g: 255, b: 255, a: 1 };
    return {
      r: Math.round((fg.r * a + bg.r * bg.a * (1 - a)) / outA),
      g: Math.round((fg.g * a + bg.g * bg.a * (1 - a)) / outA),
      b: Math.round((fg.b * a + bg.b * bg.a * (1 - a)) / outA),
      a: outA,
    };
  }

  function resolveEffectiveBackground(el, startAtParent = false) {
    const layers = [];
    let cur = startAtParent ? getParentAcrossShadow(el) : el;
    let guard = 0;
    while (cur && cur.nodeType === 1 && guard < 80) {
      guard += 1;
      const st = getStyle(cur);
      const bg = parseColor(st.backgroundColor);
      if (bg && bg.a > 0) {
        layers.push(bg);
        if (bg.a >= 0.999) break;
      }
      cur = getParentAcrossShadow(cur);
    }
    let resolved = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i -= 1) {
      resolved = compositeOver(layers[i], resolved);
    }
    return resolved;
  }

  function channelLuminance(v255) {
    const s = v255 / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  function relativeLuminance(rgb) {
    return (
      0.2126 * channelLuminance(rgb.r) +
      0.7152 * channelLuminance(rgb.g) +
      0.0722 * channelLuminance(rgb.b)
    );
  }

  function contrastRatio(c1, c2) {
    const l1 = relativeLuminance(c1);
    const l2 = relativeLuminance(c2);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function formatRgb(c) {
    return `rgb(${c.r}, ${c.g}, ${c.b})`;
  }

  function hasDirectTextNode(el) {
    if (!el || !el.childNodes) return false;
    for (let i = 0; i < el.childNodes.length; i += 1) {
      const n = el.childNodes[i];
      if (n && n.nodeType === 3 && String(n.nodeValue || "").trim().length > 0) {
        return true;
      }
    }
    return false;
  }

  // --- 1. Root-Culprit Horizontal Overflow Deduplication ---
  const rawOverflowSet = new Set();
  const rawOverflowEntries = [];

  for (const item of collected) {
    const { el, prefix } = item;
    if (!isActuallyVisible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1.5 || r.left < -1.5) {
      let parent = getParentAcrossShadow(el);
      let insideBoundedScroller = false;
      while (parent && parent !== body && parent !== docEl) {
        const ox = getStyle(parent).overflowX;
        if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") {
          const pr = parent.getBoundingClientRect();
          if (pr.right <= vw + 1.5 && pr.left >= -1.5) {
            insideBoundedScroller = true;
            break;
          }
        }
        parent = getParentAcrossShadow(parent);
      }
      if (!insideBoundedScroller) {
        rawOverflowSet.add(el);
        rawOverflowEntries.push({ el, prefix, rect: r });
      }
    }
  }

  // Collapse descendants: keep only the outermost overflowing ancestor
  const overflowCulprits = [];
  for (const entry of rawOverflowEntries) {
    let anc = getParentAcrossShadow(entry.el);
    let hasOverflowingAncestor = false;
    while (anc && anc !== body && anc !== docEl) {
      if (rawOverflowSet.has(anc)) {
        hasOverflowingAncestor = true;
        break;
      }
      anc = getParentAcrossShadow(anc);
    }
    if (!hasOverflowingAncestor && overflowCulprits.length < 15) {
      overflowCulprits.push({
        selector: selectorFor(entry.el, entry.prefix),
        rightPx: Math.round(entry.rect.right),
        leftPx: Math.round(entry.rect.left),
        widthPx: Math.round(entry.rect.width),
        overflowRightPx: Math.max(0, Math.round(entry.rect.right - vw)),
        overflowLeftPx: Math.max(0, Math.round(-entry.rect.left)),
        textPreview: String(entry.el.textContent || "").trim().slice(0, 40),
      });
    }
  }

  // --- 2. WCAG 2.2 AA Contrast Audit (1.4.3 Text & 1.4.11 Non-Text UI Controls) ---
  const contrastFailures = [];
  const CONTROL_TAGS = new Set(["BUTTON", "INPUT", "SELECT", "TEXTAREA"]);

  for (const { el, prefix } of collected) {
    if (contrastFailures.length >= 25) break;
    if (!isActuallyVisible(el)) continue;
    const st = getStyle(el);
    const tag = String(el.tagName || "").toUpperCase();

    // 1.4.3 Text Contrast
    if (hasDirectTextNode(el) || (CONTROL_TAGS.has(tag) && String(el.value || "").trim())) {
      const fgParsed = parseColor(st.color);
      if (fgParsed) {
        const bg = resolveEffectiveBackground(el, false);
        const fg = compositeOver(fgParsed, bg);
        const ratio = contrastRatio(fg, bg);
        const fontSizePx = parseFloat(st.fontSize) || 16;
        const fontWeight = parseInt(st.fontWeight, 10) || (st.fontWeight === "bold" ? 700 : 400);
        const isLargeText = fontSizePx >= 24 || (fontSizePx >= 18.66 && fontWeight >= 700);
        const requiredRatio = isLargeText ? 3.0 : 4.5;
        if (ratio < requiredRatio) {
          contrastFailures.push({
            selector: selectorFor(el, prefix),
            criterion: "WCAG 2.2 1.4.3",
            ratio: Math.round(ratio * 100) / 100,
            requiredRatio,
            fontSizePx: Math.round(fontSizePx * 10) / 10,
            fontWeight,
            fg: formatRgb(fg),
            bg: formatRgb(bg),
            textPreview: String(el.textContent || el.value || "").trim().slice(0, 40),
          });
          continue;
        }
      }
    }

    // 1.4.11 Non-text contrast for form controls & buttons (border or fill vs parent bg)
    if (CONTROL_TAGS.has(tag) && st.borderStyle && st.borderStyle !== "none") {
      const borderWidth = parseFloat(st.borderTopWidth || st.borderWidth) || 0;
      if (borderWidth > 0) {
        const parentBg = resolveEffectiveBackground(el, true);
        const fillParsed = parseColor(st.backgroundColor);
        const borderParsed = parseColor(st.borderTopColor || st.borderColor);
        const fillRatio =
          fillParsed && fillParsed.a > 0.1
            ? contrastRatio(compositeOver(fillParsed, parentBg), parentBg)
            : 1;
        const borderRatio =
          borderParsed && borderParsed.a > 0.1
            ? contrastRatio(compositeOver(borderParsed, parentBg), parentBg)
            : 1;
        const bestBoundaryRatio = Math.max(fillRatio, borderRatio);
        if (bestBoundaryRatio < 3.0) {
          contrastFailures.push({
            selector: selectorFor(el, prefix),
            criterion: "WCAG 2.2 1.4.11",
            ratio: Math.round(bestBoundaryRatio * 100) / 100,
            requiredRatio: 3.0,
            fg: borderParsed ? formatRgb(compositeOver(borderParsed, parentBg)) : "none",
            bg: formatRgb(parentBg),
            textPreview: String(el.getAttribute("aria-label") || el.getAttribute("name") || tag).slice(0, 40),
          });
        }
      }
    }
  }

  // --- 3. Sticky / Fixed Layer CTA & Focus Occlusion (WCAG 2.2 2.4.11) ---
  const stickyLayers = [];
  for (const { el, prefix } of collected) {
    if (!isActuallyVisible(el)) continue;
    const st = getStyle(el);
    if (st.position === "fixed" || st.position === "sticky") {
      const r = el.getBoundingClientRect();
      if (r.width >= 20 && r.height >= 20 && st.pointerEvents !== "none") {
        stickyLayers.push({
          el,
          prefix,
          position: st.position,
          rect: r,
          zIndex: parseInt(st.zIndex, 10) || 0,
        });
      }
    }
  }

  function isInteractiveControl(el) {
    const tag = String(el.tagName || "").toUpperCase();
    const role = (typeof el.getAttribute === "function" && el.getAttribute("role")) || "";
    if (tag === "BUTTON" || tag === "SELECT" || tag === "TEXTAREA") return true;
    if (tag === "A" && el.hasAttribute("href")) return true;
    if (tag === "INPUT" && el.getAttribute("type") !== "hidden") return true;
    if (role === "button" || role === "tab" || role === "menuitem" || role === "switch") return true;
    const tabIdx = typeof el.getAttribute === "function" ? el.getAttribute("tabindex") : null;
    return tabIdx !== null && tabIdx !== "-1";
  }

  function isRelatedNode(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (typeof a.contains === "function" && a.contains(b)) return true;
    if (typeof b.contains === "function" && b.contains(a)) return true;
    return false;
  }

  function rectsIntersect(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  const stickyOcclusions = [];
  if (stickyLayers.length > 0) {
    for (const { el, prefix } of collected) {
      if (stickyOcclusions.length >= 15) break;
      if (!isInteractiveControl(el) || !isActuallyVisible(el)) continue;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (cx < 0 || cx > vw || cy < 0 || cy > vh) continue;

      let occluder = null;
      if (typeof doc.elementFromPoint === "function" && !prefix) {
        const topEl = doc.elementFromPoint(cx, cy);
        if (topEl && !isRelatedNode(topEl, el)) {
          for (const layer of stickyLayers) {
            if (!isRelatedNode(layer.el, el) && isRelatedNode(layer.el, topEl)) {
              occluder = layer;
              break;
            }
          }
        }
      } else {
        for (const layer of stickyLayers) {
          if (isRelatedNode(layer.el, el)) continue;
          if (rectsIntersect(r, layer.rect)) {
            const targetZ = parseInt(getStyle(el).zIndex, 10) || 0;
            if (layer.zIndex >= targetZ) {
              occluder = layer;
              break;
            }
          }
        }
      }

      if (occluder) {
        stickyOcclusions.push({
          criterion: "WCAG 2.2 2.4.11",
          targetSelector: selectorFor(el, prefix),
          occluderSelector: selectorFor(occluder.el, occluder.prefix),
          occluderPosition: occluder.position,
          targetText: String(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40),
        });
      }
    }
  }

  // --- 4. Touch Targets (WCAG 2.2 2.5.8 >=24x24 & Mobile Ergonomic >=44x44) ---
  const smallTouchTargets = [];
  const wcag258Violations = [];

  function resolveEffectiveHitRect(el) {
    const r = el.getBoundingClientRect();
    const tag = String(el.tagName || "").toUpperCase();
    const type = (el.getAttribute && el.getAttribute("type")) || "";
    if (tag === "INPUT" && (type === "checkbox" || type === "radio")) {
      const wrappedLabel = typeof el.closest === "function" ? el.closest("label") : null;
      const id = el.id;
      const forLabel =
        !wrappedLabel && id && doc.querySelector
          ? doc.querySelector(`label[for="${escapeCssIdent(id)}"]`)
          : null;
      const labelEl = wrappedLabel || forLabel;
      if (labelEl && isActuallyVisible(labelEl)) {
        const lr = labelEl.getBoundingClientRect();
        return {
          width: Math.max(r.width, lr.width),
          height: Math.max(r.height, lr.height),
        };
      }
    }
    return { width: r.width, height: r.height };
  }

  for (const { el, prefix } of collected) {
    if (!isInteractiveControl(el) || !isActuallyVisible(el)) continue;
    const tag = String(el.tagName || "").toUpperCase();
    const st = getStyle(el);
    if (tag === "A" && st.display === "inline" && typeof el.closest === "function" && el.closest("p, li")) {
      continue;
    }

    const hit = resolveEffectiveHitRect(el);
    const labelText = String(
      el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || ""
    )
      .trim()
      .slice(0, 40);

    if ((hit.width < 24 || hit.height < 24) && wcag258Violations.length < 20) {
      wcag258Violations.push({
        selector: selectorFor(el, prefix),
        criterion: "WCAG 2.2 2.5.8",
        size: `${Math.round(hit.width)}x${Math.round(hit.height)}`,
        label: labelText,
      });
    }

    if (isMobile && (hit.width < 44 || hit.height < 44) && smallTouchTargets.length < 20) {
      smallTouchTargets.push({
        selector: selectorFor(el, prefix),
        size: `${Math.round(hit.width)}x${Math.round(hit.height)}`,
        label: labelText,
      });
    }
  }

  // --- 5. iOS Safari Auto-Zoom Inputs (< 16px on mobile) ---
  const iosAutoZoomInputs = [];
  if (isMobile) {
    for (const { el, prefix } of collected) {
      if (iosAutoZoomInputs.length >= 15) break;
      const tag = String(el.tagName || "").toUpperCase();
      if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") continue;
      if (tag === "INPUT") {
        const type = String(el.getAttribute("type") || "text").toLowerCase();
        if (type === "hidden" || type === "checkbox" || type === "radio" || type === "range") {
          continue;
        }
      }
      if (!isActuallyVisible(el)) continue;
      const fs = parseFloat(getStyle(el).fontSize);
      if (Number.isFinite(fs) && fs < 16) {
        iosAutoZoomInputs.push({
          selector: selectorFor(el, prefix),
          fontSizePx: fs,
        });
      }
    }
  }

  // --- 6. Broken Images, Next.js `fill`-aware CLS Dimension Check & Lazy Hero Images ---
  const brokenImages = [];
  const imagesWithoutDimensions = [];
  const aboveFoldLazyImages = [];

  for (const { el, prefix } of collected) {
    if (String(el.tagName || "").toUpperCase() !== "IMG") continue;
    const src = el.getAttribute("src") || "";

    if (el.complete && el.naturalWidth === 0 && src && brokenImages.length < 15) {
      brokenImages.push({
        selector: selectorFor(el, prefix),
        src: src.slice(0, 120),
      });
    }

    if (!isActuallyVisible(el)) continue;
    const st = getStyle(el);
    const hasAttrDims = el.hasAttribute("width") && el.hasAttribute("height");
    const hasAspect = Boolean(st.aspectRatio && st.aspectRatio !== "auto");

    // Next.js <Image fill /> / absolute-fill inside a sized parent container
    let isAbsoluteFill = false;
    if (st.position === "absolute") {
      const parent = getParentAcrossShadow(el);
      if (parent) {
        const pr = parent.getBoundingClientRect();
        if (pr.width > 0 && pr.height > 0) {
          isAbsoluteFill = true;
        }
      }
    }

    if (!hasAttrDims && !hasAspect && !isAbsoluteFill && imagesWithoutDimensions.length < 15) {
      imagesWithoutDimensions.push({
        selector: selectorFor(el, prefix),
        src: src.slice(0, 80),
      });
    }

    const r = el.getBoundingClientRect();
    if (
      String(el.getAttribute("loading") || "").toLowerCase() === "lazy" &&
      r.top < vh &&
      r.width * r.height >= 25000 &&
      aboveFoldLazyImages.length < 10
    ) {
      aboveFoldLazyImages.push({
        selector: selectorFor(el, prefix),
        src: src.slice(0, 80),
      });
    }
  }

  // Synchronous render-blocking scripts in <head>
  const renderBlockingScripts = [];
  if (doc.head && typeof doc.head.querySelectorAll === "function") {
    for (const s of doc.head.querySelectorAll("script[src]")) {
      const isAsync = s.hasAttribute("async");
      const isDefer = s.hasAttribute("defer");
      const isModule = String(s.getAttribute("type") || "").toLowerCase() === "module";
      if (!isAsync && !isDefer && !isModule && renderBlockingScripts.length < 10) {
        renderBlockingScripts.push((s.getAttribute("src") || "").slice(0, 120));
      }
    }
  }

  // --- 7. Buffered Core Web Vitals & Navigation Timing ---
  const performanceMetrics = {
    lcpMs: null,
    cls: null,
    fcpMs: null,
    ttfbMs: null,
  };
  try {
    if (typeof performance !== "undefined" && typeof performance.getEntriesByType === "function") {
      const lcpEntries = performance.getEntriesByType("largest-contentful-paint") || [];
      if (lcpEntries.length > 0) {
        const lastLcp = lcpEntries[lcpEntries.length - 1];
        performanceMetrics.lcpMs = Math.round(lastLcp.startTime || lastLcp.renderTime || 0);
      }

      const clsEntries = performance.getEntriesByType("layout-shift") || [];
      if (clsEntries.length > 0) {
        let clsSum = 0;
        for (const entry of clsEntries) {
          if (!entry.hadRecentInput && typeof entry.value === "number") {
            clsSum += entry.value;
          }
        }
        performanceMetrics.cls = Math.round(clsSum * 10000) / 10000;
      }

      const paintEntries = performance.getEntriesByType("paint") || [];
      for (const p of paintEntries) {
        if (p.name === "first-contentful-paint") {
          performanceMetrics.fcpMs = Math.round(p.startTime);
        }
      }

      const navEntries = performance.getEntriesByType("navigation") || [];
      if (navEntries.length > 0 && typeof navEntries[0].responseStart === "number") {
        performanceMetrics.ttfbMs = Math.round(navEntries[0].responseStart);
      }
    }
  } catch (err) {
    void err;
  }

  // --- 8. Accessibility Essentials (Visible Headings, Valid aria-labelledby, Duplicate IDs) ---
  function resolveAriaLabelledBy(el) {
    const idsRaw = el.getAttribute("aria-labelledby");
    if (!idsRaw) return "";
    const root = typeof el.getRootNode === "function" ? el.getRootNode() : doc;
    const parts = [];
    for (const id of idsRaw.trim().split(/\s+/)) {
      if (!id) continue;
      const ref =
        (root && typeof root.getElementById === "function" && root.getElementById(id)) ||
        (typeof doc.getElementById === "function" && doc.getElementById(id));
      if (ref && String(ref.textContent || "").trim()) {
        parts.push(String(ref.textContent).trim());
      }
    }
    return parts.join(" ");
  }

  const missingAltImages = [];
  const unnamedControls = [];
  const unlabeledInputs = [];
  const visibleHeadingLevels = [];
  const idCounts = Object.create(null);

  for (const { el, prefix } of collected) {
    const tag = String(el.tagName || "").toUpperCase();

    if (el.id && !prefix) {
      idCounts[el.id] = (idCounts[el.id] || 0) + 1;
    }

    if (tag === "IMG" && !el.hasAttribute("alt") && isActuallyVisible(el)) {
      if (missingAltImages.length < 15) {
        missingAltImages.push({
          selector: selectorFor(el, prefix),
          src: (el.getAttribute("src") || "").slice(0, 60),
        });
      }
    }

    if (
      (tag === "BUTTON" ||
        (tag === "A" && el.hasAttribute("href")) ||
        el.getAttribute("role") === "button") &&
      isActuallyVisible(el)
    ) {
      const imgWithAlt = typeof el.querySelector === "function" ? el.querySelector("img[alt]") : null;
      const accessibleName =
        String(el.textContent || "").trim() ||
        String(el.getAttribute("aria-label") || "").trim() ||
        resolveAriaLabelledBy(el) ||
        String(el.getAttribute("title") || "").trim() ||
        (imgWithAlt ? String(imgWithAlt.getAttribute("alt") || "").trim() : "");
      if (!accessibleName && unnamedControls.length < 15) {
        unnamedControls.push(selectorFor(el, prefix));
      }
    }

    if (
      (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") &&
      isActuallyVisible(el)
    ) {
      const type = String(el.getAttribute("type") || "").toLowerCase();
      if (type !== "hidden" && type !== "submit" && type !== "button" && type !== "reset") {
        const id = el.id;
        const hasForLabel =
          id && typeof doc.querySelector === "function"
            ? Boolean(doc.querySelector(`label[for="${escapeCssIdent(id)}"]`))
            : false;
        const wrappedLabel = typeof el.closest === "function" ? Boolean(el.closest("label")) : false;
        const hasAria =
          Boolean(String(el.getAttribute("aria-label") || "").trim()) ||
          Boolean(resolveAriaLabelledBy(el));
        if (!hasForLabel && !wrappedLabel && !hasAria && unlabeledInputs.length < 15) {
          unlabeledInputs.push({
            selector: selectorFor(el, prefix),
            placeholder: el.getAttribute("placeholder") || "",
          });
        }
      }
    }

    if (/^H[1-6]$/.test(tag) && isActuallyVisible(el)) {
      visibleHeadingLevels.push(Number(tag[1]));
    }
  }

  const h1Count = visibleHeadingLevels.filter((n) => n === 1).length;
  const skippedHeadings = [];
  for (let i = 1; i < visibleHeadingLevels.length; i += 1) {
    if (visibleHeadingLevels[i] > visibleHeadingLevels[i - 1] + 1) {
      skippedHeadings.push(`h${visibleHeadingLevels[i - 1]} -> h${visibleHeadingLevels[i]}`);
    }
  }

  const duplicateIds = Object.keys(idCounts)
    .filter((id) => idCounts[id] > 1)
    .slice(0, 20);

  // --- 9. SEO & Shareability Metadata ---
  const getMeta = (sel) => {
    const node = typeof doc.querySelector === "function" ? doc.querySelector(sel) : null;
    return node ? node.getAttribute("content") || null : null;
  };
  const canonicalNode =
    typeof doc.querySelector === "function" ? doc.querySelector('link[rel="canonical"]') : null;
  const hasMainLandmark =
    typeof doc.querySelector === "function" ? Boolean(doc.querySelector('main, [role="main"]')) : false;
  const hasJsonLd =
    typeof doc.querySelector === "function"
      ? Boolean(doc.querySelector('script[type="application/ld+json"]'))
      : false;

  // --- 10. Open Dialog / Overlay / Portal Health ---
  const dialogIssues = [];
  const openDialogs = [];
  for (const { el, prefix } of collected) {
    if (!isActuallyVisible(el)) continue;
    const tag = String(el.tagName || "").toUpperCase();
    const role = (typeof el.getAttribute === "function" && el.getAttribute("role")) || "";
    if (role === "dialog" || role === "alertdialog" || (tag === "DIALOG" && el.hasAttribute("open"))) {
      openDialogs.push({ el, prefix });
      const r = el.getBoundingClientRect();
      if (r.bottom > vh + 2 || r.top < -2 || r.right > vw + 2 || r.left < -2) {
        if (dialogIssues.length < 20) {
          dialogIssues.push({
            kind: "dialog-viewport-overflow",
            selector: selectorFor(el, prefix),
            overflowBottomPx: Math.max(0, Math.round(r.bottom - vh)),
            overflowRightPx: Math.max(0, Math.round(r.right - vw)),
          });
        }
      }
    }
  }

  for (const { el, prefix } of collected) {
    if (dialogIssues.length >= 20) break;
    if (!isActuallyVisible(el)) continue;
    const tag = String(el.tagName || "").toUpperCase();
    const role = (typeof el.getAttribute === "function" && el.getAttribute("role")) || "";

    if (tag === "SELECT") {
      const parentDlg = openDialogs.find((d) => d.el.contains(el));
      let insideOverlay = Boolean(parentDlg);
      if (!insideOverlay) {
        let cur = getParentAcrossShadow(el);
        let guard = 0;
        while (cur && cur.nodeType === 1 && guard < 30) {
          guard += 1;
          const curRole = (typeof cur.getAttribute === "function" && cur.getAttribute("role")) || "";
          if (curRole === "listbox" || (typeof cur.hasAttribute === "function" && cur.hasAttribute("data-radix-popper-content-wrapper"))) {
            insideOverlay = true;
            break;
          }
          cur = getParentAcrossShadow(cur);
        }
      }
      if (insideOverlay) {
        dialogIssues.push({
          kind: "native-select-in-overlay",
          selector: selectorFor(el, prefix),
          dialogSelector: parentDlg ? selectorFor(parentDlg.el, parentDlg.prefix) : null,
        });
      }
    }

    if (openDialogs.length > 0 && (role === "alert" || role === "status")) {
      if (!openDialogs.some((d) => d.el.contains(el))) {
        dialogIssues.push({
          kind: "feedback-outside-dialog",
          selector: selectorFor(el, prefix),
          textPreview: String(el.textContent || "").trim().slice(0, 40),
        });
      }
    }
  }

  // --- 11. ARIA-Hidden Focusable Descendant Traps ---
  const prefixByEl = new WeakMap();
  for (const item of collected) prefixByEl.set(item.el, item.prefix);

  function attr(el, name) {
    return el && typeof el.getAttribute === "function" ? el.getAttribute(name) : null;
  }

  function isHiddenFromFocus(el) {
    let cur = el;
    let guard = 0;
    while (cur && cur.nodeType === 1 && guard < 120) {
      guard += 1;
      const st = getStyle(cur);
      if (!st || st.display === "none" || st.visibility === "hidden" || st.visibility === "collapse") return true;
      if (typeof cur.hasAttribute === "function") {
        if (cur.hasAttribute("hidden") || cur.hasAttribute("inert")) return true;
        if (String(cur.tagName || "").toUpperCase() === "DIALOG" && !cur.hasAttribute("open")) return true;
      }
      cur = getParentAcrossShadow(cur);
    }
    return false;
  }

  function isFocusableControlForAria(el) {
    if (el.disabled === true || (typeof el.hasAttribute === "function" && el.hasAttribute("disabled"))) return false;
    const rawTab = attr(el, "tabindex");
    const tabTrim = rawTab !== null ? String(rawTab).trim() : null;
    const tabNum = tabTrim !== null && /^-?\d+$/.test(tabTrim) ? parseInt(tabTrim, 10) : NaN;
    if (tabTrim === "-1" || (!Number.isNaN(tabNum) && tabNum < 0)) return false;

    const tag = String(el.tagName || "").toUpperCase();
    if (tag === "BUTTON" || tag === "SELECT" || tag === "TEXTAREA") return true;
    if (tag === "A" && typeof el.hasAttribute === "function" && el.hasAttribute("href")) return true;
    if (tag === "INPUT") return String(attr(el, "type") || "text").trim().toLowerCase() !== "hidden";
    return tabTrim !== null && !Number.isNaN(tabNum) && tabNum >= 0;
  }

  const ariaHiddenFocusable = [];
  for (const { el, prefix } of collected) {
    if (ariaHiddenFocusable.length >= 20) break;
    if (!isFocusableControlForAria(el) || isHiddenFromFocus(el)) continue;

    let cur = el;
    let guard = 0;
    let ariaHiddenAnc = null;
    while (cur && cur.nodeType === 1 && guard < 120) {
      guard += 1;
      if (attr(cur, "aria-hidden") === "true") {
        ariaHiddenAnc = cur;
        break;
      }
      cur = getParentAcrossShadow(cur);
    }
    if (ariaHiddenAnc) {
      ariaHiddenFocusable.push({
        selector: selectorFor(el, prefix),
        ariaHiddenAncestorSelector: selectorFor(ariaHiddenAnc, prefixByEl.get(ariaHiddenAnc) || ""),
        tag: String(el.tagName || "").toLowerCase(),
      });
    }
  }

  // --- 12. Non-Semantic Clickable <div> / <span> Elements ---
  const INTERACTIVE_ROLES = new Set([
    "button", "link", "tab", "menuitem", "switch",
    "checkbox", "radio", "option", "combobox", "slider", "textbox",
  ]);
  const nonSemanticClickables = [];
  for (const { el, prefix } of collected) {
    if (nonSemanticClickables.length >= 20) break;
    const tag = String(el.tagName || "").toUpperCase();
    if ((tag !== "DIV" && tag !== "SPAN") || !isActuallyVisible(el)) continue;

    const roleRaw = String(attr(el, "role") || "").trim().toLowerCase();
    if (roleRaw && roleRaw.split(/\s+/).some((r) => INTERACTIVE_ROLES.has(r))) continue;

    const hasOnclick = (typeof el.hasAttribute === "function" && el.hasAttribute("onclick")) || typeof el.onclick === "function";
    const hasDataClickable = typeof el.hasAttribute === "function" && el.hasAttribute("data-clickable");
    const rawTab = attr(el, "tabindex");
    const tabTrim = rawTab !== null ? String(rawTab).trim() : null;
    const tabNum = tabTrim !== null && /^-?\d+$/.test(tabTrim) ? parseInt(tabTrim, 10) : NaN;
    const hasNonNegTabindex = tabTrim !== null && tabTrim !== "-1" && !Number.isNaN(tabNum) && tabNum >= 0;

    if (hasOnclick || hasDataClickable || hasNonNegTabindex) {
      const reasons = [];
      if (hasOnclick) reasons.push("onclick");
      if (hasDataClickable) reasons.push("data-clickable");
      if (hasNonNegTabindex) reasons.push(`tabindex=${tabTrim}`);
      nonSemanticClickables.push({
        selector: selectorFor(el, prefix),
        reason: reasons.join(", "),
        textPreview: String(el.textContent || "").trim().slice(0, 40),
      });
    }
  }

  // --- 13. Browser Security Signals (Mixed Content, Missing SRI, Password Autocomplete) ---
  let pageUrl = null;
  try {
    if (win.location && win.location.href) pageUrl = new URL(String(win.location.href));
  } catch (err) {
    void err;
  }

  function queryAllSafe(rootNode, selector) {
    if (!rootNode || typeof rootNode.querySelectorAll !== "function") return [];
    try {
      return Array.from(rootNode.querySelectorAll(selector) || []);
    } catch (err) {
      return err ? [] : [];
    }
  }

  const rawScriptNodes = [];
  const seenScriptNodes = new Set();
  for (const s of [...queryAllSafe(doc, "script[src]"), ...queryAllSafe(doc.head, "script[src]")]) {
    if (s && !seenScriptNodes.has(s)) {
      seenScriptNodes.add(s);
      rawScriptNodes.push(s);
    }
  }

  const mixedContentUrls = [];
  const seenMixedKeys = new Set();
  const MEDIA_MIXED_TAGS = new Set(["IMG", "IFRAME", "VIDEO", "AUDIO", "SOURCE"]);

  function recordMixedUrl(el, attrName, prefix = "") {
    if (!el || mixedContentUrls.length >= 15) return;
    const raw = attr(el, attrName);
    const trimmed = raw ? String(raw).trim() : "";
    if (!/^http:\/\//i.test(trimmed)) return;
    const sel = selectorFor(el, prefix);
    const key = `${sel}|${trimmed}`;
    if (!seenMixedKeys.has(key)) {
      seenMixedKeys.add(key);
      mixedContentUrls.push({ selector: sel, url: trimmed.slice(0, 200) });
    }
  }

  if (pageUrl && pageUrl.protocol === "https:") {
    for (const { el, prefix } of collected) {
      if (mixedContentUrls.length >= 15) break;
      if (!MEDIA_MIXED_TAGS.has(String(el.tagName || "").toUpperCase())) continue;
      recordMixedUrl(el, "src", prefix);
      recordMixedUrl(el, "href", prefix);
    }
    for (const s of rawScriptNodes) recordMixedUrl(s, "src");
    const linkCandidates = [
      ...queryAllSafe(doc, 'link[rel="stylesheet"]'),
      ...queryAllSafe(doc, "link[href]"),
      ...queryAllSafe(doc.head, 'link[rel="stylesheet"]'),
      ...queryAllSafe(doc.head, "link[href]"),
    ];
    for (const lnk of linkCandidates) {
      if (mixedContentUrls.length >= 15) break;
      const rel = String(attr(lnk, "rel") || "").toLowerCase().split(/\s+/);
      if (rel.includes("stylesheet")) recordMixedUrl(lnk, "href");
    }
  }

  const externalScriptsMissingSri = [];
  for (const s of rawScriptNodes) {
    if (externalScriptsMissingSri.length >= 15) break;
    const rawSrc = String(attr(s, "src") || "").trim();
    if (!rawSrc) continue;
    let resolved = null;
    try {
      resolved = pageUrl ? new URL(rawSrc, pageUrl.href) : new URL(rawSrc);
    } catch (err) {
      void err;
    }
    if (!resolved || (resolved.protocol !== "http:" && resolved.protocol !== "https:")) continue;
    if (pageUrl && (pageUrl.protocol === "http:" || pageUrl.protocol === "https:") && resolved.origin === pageUrl.origin) {
      continue;
    }
    if (!String(attr(s, "integrity") || "").trim()) {
      externalScriptsMissingSri.push({ src: rawSrc.slice(0, 200), crossorigin: attr(s, "crossorigin") || null });
    }
  }

  const passwordInputsMissingAutocomplete = [];
  for (const { el, prefix } of collected) {
    if (passwordInputsMissingAutocomplete.length >= 15) break;
    if (String(el.tagName || "").toUpperCase() !== "INPUT") continue;
    if (String(attr(el, "type") || "").trim().toLowerCase() !== "password") continue;
    if (!isActuallyVisible(el)) continue;
    if (!String(attr(el, "autocomplete") || "").trim()) {
      passwordInputsMissingAutocomplete.push({ selector: selectorFor(el, prefix), name: attr(el, "name") || null });
    }
  }

  const securitySignals = { mixedContentUrls, externalScriptsMissingSri, passwordInputsMissingAutocomplete };

  const rootOverflowX = docEl ? getStyle(docEl).overflowX : "visible";
  const bodyOverflowX = body ? getStyle(body).overflowX : "visible";
  const hasHorizontalOverflow = scrollWidth > vw + 1 || overflowCulprits.length > 0;
  const maskedRootOverflow = overflowCulprits.length > 0 && scrollWidth <= vw + 1;

  const a11yIssueCount =
    missingAltImages.length +
    unnamedControls.length +
    unlabeledInputs.length +
    skippedHeadings.length +
    duplicateIds.length +
    (docEl && docEl.getAttribute("lang") ? 0 : 1) +
    (hasMainLandmark ? 0 : 1);

  return {
    url: win.location ? win.location.href : "",
    viewport: {
      width: vw,
      height: vh,
      innerWidth: vw,
      innerHeight: vh,
      clientWidth,
      scrollWidth,
      hasHorizontalOverflow,
      maskedRootOverflow,
      rootOverflowX,
      bodyOverflowX,
    },
    summary: {
      hasHorizontalOverflow,
      maskedRootOverflow,
      overflowCulprits: overflowCulprits.length,
      contrastFailures: contrastFailures.length,
      stickyOcclusions: stickyOcclusions.length,
      wcag258Violations: wcag258Violations.length,
      smallTouchTargets: smallTouchTargets.length,
      iosAutoZoomInputs: iosAutoZoomInputs.length,
      brokenImages: brokenImages.length,
      imagesWithoutDimensions: imagesWithoutDimensions.length,
      aboveFoldLazyImages: aboveFoldLazyImages.length,
      renderBlockingScripts: renderBlockingScripts.length,
      dialogIssues: dialogIssues.length,
      a11yIssues: a11yIssueCount,
      ariaHiddenFocusable: ariaHiddenFocusable.length,
      nonSemanticClickables: nonSemanticClickables.length,
      securitySignals:
        mixedContentUrls.length +
        externalScriptsMissingSri.length +
        passwordInputsMissingAutocomplete.length,
      lcpMs: performanceMetrics.lcpMs,
      cls: performanceMetrics.cls,
    },
    overflowCulprits,
    contrastFailures,
    stickyOcclusions,
    wcag258Violations,
    smallTouchTargets,
    iosAutoZoomInputs,
    brokenImages,
    imagesWithoutDimensions,
    aboveFoldLazyImages,
    renderBlockingScripts,
    dialogIssues,
    ariaHiddenFocusable,
    nonSemanticClickables,
    securitySignals,
    performance: performanceMetrics,
    a11y: {
      htmlLang: docEl ? docEl.getAttribute("lang") || null : null,
      hasMainLandmark,
      h1Count,
      skippedHeadings,
      missingAltImages,
      unnamedControls,
      unlabeledInputs,
      duplicateIds,
    },
    seoMeta: {
      title: doc.title || null,
      description: getMeta('meta[name="description"]'),
      robots: getMeta('meta[name="robots"]'),
      viewportMeta: getMeta('meta[name="viewport"]'),
      canonical: canonicalNode ? canonicalNode.getAttribute("href") || null : null,
      ogTitle: getMeta('meta[property="og:title"]'),
      ogDescription: getMeta('meta[property="og:description"]'),
      ogImage: getMeta('meta[property="og:image"]'),
      twitterCard: getMeta('meta[name="twitter:card"]'),
      hasJsonLd,
    },
  };
})()
