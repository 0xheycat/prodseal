import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { VIEWPORT_PRESETS, createViewportNetworkTracker, parseViewportSpecs } from "../src/dom-runner.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const PROBE_PATH = path.join(REPO_ROOT, "skills", "prodseal", "scripts", "dom-audit-probe.js");
const PROBE_SOURCE = fs.readFileSync(PROBE_PATH, "utf8");

function makeNode(spec) {
  const attrs = { ...(spec.attrs || {}) };
  if (spec.id) attrs.id = spec.id;
  if (spec.className) attrs.class = spec.className;

  const node = {
    nodeType: 1,
    tagName: (spec.tag || "div").toUpperCase(),
    id: spec.id || "",
    className: spec.className || "",
    textContent: spec.text || "",
    value: spec.value || "",
    complete: spec.complete !== undefined ? spec.complete : true,
    naturalWidth: spec.naturalWidth !== undefined ? spec.naturalWidth : 100,
    parentElement: null,
    children: [],
    childNodes: [],
    shadowRoot: null,
    ownerDocument: null,
    _rect: spec.rect || { left: 0, top: 0, right: 100, bottom: 50, width: 100, height: 50 },
    _style: {
      display: "block",
      visibility: "visible",
      opacity: "1",
      position: "static",
      overflowX: "visible",
      color: "rgb(0, 0, 0)",
      backgroundColor: "rgba(0, 0, 0, 0)",
      fontSize: "16px",
      fontWeight: "400",
      borderStyle: "none",
      borderWidth: "0px",
      zIndex: "0",
      pointerEvents: "auto",
      aspectRatio: "auto",
      ...(spec.style || {}),
    },
    getBoundingClientRect() {
      return this._rect;
    },
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name) && attrs[name] !== false && attrs[name] !== null;
    },
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name) ? String(attrs[name]) : null;
    },
    getRootNode() {
      return this._rootNode || this.ownerDocument;
    },
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentElement;
      }
      return false;
    },
    closest(selector) {
      const tags = selector.split(",").map((s) => s.trim().toUpperCase());
      let cur = this;
      while (cur) {
        if (tags.includes(cur.tagName)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelector(sel) {
      if (sel === "img[alt]") {
        return this.children.find((c) => c.tagName === "IMG" && c.hasAttribute("alt")) || null;
      }
      return null;
    },
  };

  if (spec.directText) {
    node.childNodes.push({ nodeType: 3, nodeValue: spec.directText });
    if (!node.textContent) node.textContent = spec.directText;
  }

  return node;
}

function appendChild(parent, child, doc) {
  child.parentElement = parent;
  child.ownerDocument = doc;
  parent.children.push(child);
  parent.childNodes.push(child);
  return child;
}

function runProbeInMockDom({ viewportWidth = 375, viewportHeight = 812, url = "https://example.com/test", setup }) {
  const allNodes = [];
  const docEl = makeNode({
    tag: "html",
    attrs: { lang: "en" },
    rect: { left: 0, top: 0, right: viewportWidth, bottom: viewportHeight, width: viewportWidth, height: viewportHeight },
    style: { backgroundColor: "rgb(255, 255, 255)", overflowX: "visible" },
  });
  docEl.clientWidth = viewportWidth;
  docEl.scrollWidth = viewportWidth;

  const body = makeNode({
    tag: "body",
    rect: { left: 0, top: 0, right: viewportWidth, bottom: viewportHeight, width: viewportWidth, height: viewportHeight },
    style: { backgroundColor: "rgb(255, 255, 255)", overflowX: "visible" },
  });
  body.parentElement = docEl;

  const metaTags = {};
  const headScripts = [];
  const headLinks = [];
  let elementFromPointImpl = () => null;
  let hasMain = true;
  let hasJsonLd = true;
  let canonicalHref = "https://example.com/";

  const matchesLinkSelector = (node, sel) => {
    if (node.tagName !== "LINK") return false;
    if (sel === 'link[rel="stylesheet"]') {
      return String(node.getAttribute("rel") || "")
        .toLowerCase()
        .split(/\s+/)
        .includes("stylesheet");
    }
    if (sel === "link[href]") return node.hasAttribute("href");
    return false;
  };

  const doc = {
    title: "ProdSeal Test Page",
    documentElement: docEl,
    body,
    head: {
      querySelectorAll(sel) {
        if (sel === "script[src]") return headScripts;
        if (sel === 'link[rel="stylesheet"]' || sel === "link[href]") {
          return headLinks.filter((l) => matchesLinkSelector(l, sel));
        }
        return [];
      },
    },
    getElementById(id) {
      return allNodes.find((n) => n.id === id) || null;
    },
    querySelectorAll(sel) {
      if (sel === "script[src]") {
        return [...headScripts, ...allNodes.filter((n) => n.tagName === "SCRIPT" && n.hasAttribute("src"))];
      }
      if (sel === 'link[rel="stylesheet"]' || sel === "link[href]") {
        return [...headLinks, ...allNodes.filter((n) => n.tagName === "LINK")].filter((l) =>
          matchesLinkSelector(l, sel)
        );
      }
      return [];
    },
    querySelector(sel) {
      if (sel === 'main, [role="main"]') return hasMain ? body : null;
      if (sel === 'script[type="application/ld+json"]') return hasJsonLd ? {} : null;
      if (sel === 'link[rel="canonical"]') {
        return canonicalHref ? { getAttribute: () => canonicalHref } : null;
      }
      if (sel.startsWith('label[for="')) {
        const id = sel.slice('label[for="'.length, -2);
        return allNodes.find((n) => n.tagName === "LABEL" && n.getAttribute("for") === id) || null;
      }
      if (Object.prototype.hasOwnProperty.call(metaTags, sel)) {
        const val = metaTags[sel];
        return val ? { getAttribute: () => val } : null;
      }
      return null;
    },
    elementFromPoint(x, y) {
      return elementFromPointImpl(x, y);
    },
  };

  docEl.ownerDocument = doc;
  body.ownerDocument = doc;

  body.querySelectorAll = (sel) => (sel === "*" ? allNodes : []);

  const helpers = {
    doc,
    docEl,
    body,
    add(spec, parent = body) {
      const node = makeNode(spec);
      appendChild(parent, node, doc);
      allNodes.push(node);
      return node;
    },
    setMeta(sel, content) {
      metaTags[sel] = content;
    },
    setElementFromPoint(fn) {
      elementFromPointImpl = fn;
    },
    setMainLandmark(val) {
      hasMain = val;
    },
    setCanonical(href) {
      canonicalHref = href;
    },
    addHeadScript(attrs) {
      headScripts.push(makeNode({ tag: "script", attrs }));
    },
    addHeadLink(attrs) {
      headLinks.push(makeNode({ tag: "link", attrs }));
    },
  };

  if (setup) setup(helpers);

  const win = {
    innerWidth: viewportWidth,
    innerHeight: viewportHeight,
    location: { href: url },
    getComputedStyle(el) {
      return el._style;
    },
  };
  doc.defaultView = win;

  const sandbox = {
    window: win,
    document: doc,
    URL,
    CSS: { escape: (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, "\\$&") },
    performance: {
      getEntriesByType(type) {
        if (type === "largest-contentful-paint") return [{ startTime: 1240 }];
        if (type === "layout-shift") return [{ hadRecentInput: false, value: 0.04 }, { hadRecentInput: true, value: 0.5 }];
        if (type === "paint") return [{ name: "first-contentful-paint", startTime: 610 }];
        if (type === "navigation") return [{ responseStart: 120 }];
        return [];
      },
    },
  };

  return JSON.parse(JSON.stringify(vm.runInNewContext(`(${PROBE_SOURCE})`, sandbox)));
}

describe("dom-audit-probe.js: syntax, contrast, overflow, occlusion, touch, inputs, a11y & SEO", () => {
  it("passes node --check and wraps cleanly in CDP expression form", () => {
    const check = spawnSync(process.execPath, ["--check", PROBE_PATH], { encoding: "utf8" });
    assert.equal(check.status, 0, check.stderr);
    assert.equal(PROBE_SOURCE.trim().endsWith(";"), false, "probe IIFE must not end with trailing semicolon");
  });

  it("computes WCAG 2.2 AA relative luminance contrast accurately for normal vs large text and alpha compositing", () => {
    const result = runProbeInMockDom({
      setup({ add }) {
        // #777777 on #ffffff => ~4.48:1 -> FAILS normal 16px (4.5:1)
        add({
          tag: "p",
          id: "fail-normal",
          directText: "Borderline gray normal text",
          style: { color: "#777777", fontSize: "16px", fontWeight: "400" },
        });
        // #777777 on #ffffff at 24px large text -> PASSES 3.0:1
        add({
          tag: "h2",
          id: "pass-large",
          directText: "Borderline gray large heading",
          style: { color: "#777777", fontSize: "24px", fontWeight: "400" },
        });
        // #000000 on #ffffff => 21:1 -> PASSES
        add({
          tag: "p",
          id: "pass-black",
          directText: "Crisp black text",
          style: { color: "rgb(0, 0, 0)", fontSize: "16px" },
        });
        // rgba(0, 0, 0, 0.25) over #ffffff => light gray -> FAILS
        add({
          tag: "span",
          id: "fail-alpha",
          directText: "Faint alpha text",
          style: { color: "rgba(0, 0, 0, 0.25)", fontSize: "14px" },
        });
      },
    });

    const selectors = result.contrastFailures.map((c) => c.selector);
    assert.ok(selectors.includes("p#fail-normal"), "4.48:1 normal text must fail WCAG 1.4.3");
    assert.ok(!selectors.includes("h2#pass-large"), "4.48:1 large 24px text must pass WCAG 1.4.3 (3.0:1)");
    assert.ok(!selectors.includes("p#pass-black"), "21:1 text must pass WCAG 1.4.3");
    assert.ok(selectors.includes("span#fail-alpha"), "low-alpha foreground over white must fail WCAG 1.4.3");

    const normalFail = result.contrastFailures.find((c) => c.selector === "p#fail-normal");
    assert.ok(normalFail.ratio >= 4.4 && normalFail.ratio <= 4.5, `expected ~4.48 ratio, got ${normalFail.ratio}`);
  });

  it("deduplicates overflow to outermost root culprit and ignores hidden off-canvas drawers", () => {
    const result = runProbeInMockDom({
      viewportWidth: 375,
      setup({ add }) {
        // Overflowing parent + overflowing child -> only parent should be reported
        const wideSection = add({
          tag: "section",
          id: "wide-root",
          rect: { left: 0, top: 0, right: 440, bottom: 100, width: 440, height: 100 },
        });
        add(
          {
            tag: "div",
            id: "wide-child",
            rect: { left: 20, top: 10, right: 430, bottom: 90, width: 410, height: 80 },
          },
          wideSection
        );

        // Hidden off-canvas drawer inside opacity: 0 wrapper -> MUST NOT false-positive
        const hiddenWrapper = add({
          tag: "div",
          id: "drawer-wrap",
          style: { opacity: "0" },
          rect: { left: 0, top: 0, right: 375, bottom: 812, width: 375, height: 812 },
        });
        add(
          {
            tag: "aside",
            id: "closed-drawer",
            rect: { left: 375, top: 0, right: 700, bottom: 812, width: 325, height: 812 },
          },
          hiddenWrapper
        );
      },
    });

    assert.equal(result.viewport.hasHorizontalOverflow, true);
    assert.equal(result.overflowCulprits.length, 1);
    assert.equal(result.overflowCulprits[0].selector, "section#wide-root");
    assert.equal(result.overflowCulprits[0].overflowRightPx, 65);
  });

  it("detects sticky/fixed CTA occlusion (WCAG 2.2 2.4.11)", () => {
    const result = runProbeInMockDom({
      setup({ add, setElementFromPoint }) {
        const fab = add({
          tag: "div",
          id: "sticky-bar",
          style: { position: "fixed", zIndex: "50" },
          rect: { left: 0, top: 700, right: 375, bottom: 812, width: 375, height: 112 },
        });
        const cta = add({
          tag: "button",
          id: "checkout-cta",
          directText: "Checkout Now",
          rect: { left: 20, top: 720, right: 355, bottom: 770, width: 335, height: 50 },
        });
        setElementFromPoint((x, y) => {
          if (x >= 20 && x <= 355 && y >= 720 && y <= 770) return fab;
          return cta;
        });
      },
    });

    assert.equal(result.stickyOcclusions.length, 1);
    assert.equal(result.stickyOcclusions[0].criterion, "WCAG 2.2 2.4.11");
    assert.equal(result.stickyOcclusions[0].targetSelector, "button#checkout-cta");
    assert.equal(result.stickyOcclusions[0].occluderSelector, "div#sticky-bar");
  });

  it("audits mobile touch targets (<44px / <24px), label-wrapped checkboxes, <16px inputs, Next.js fill images, a11y, CWV, and SEO", () => {
    const result = runProbeInMockDom({
      viewportWidth: 375,
      setup({ add, setMeta, setMainLandmark, addHeadScript }) {
        setMainLandmark(false);
        setMeta('meta[name="description"]', "Production hardening suite");
        setMeta('meta[property="og:title"]', "ProdSeal");
        setMeta('meta[name="twitter:card"]', "summary_large_image");
        addHeadScript({ src: "/blocking.js" });

        // Small icon button (20x20) -> fails BOTH WCAG 2.5.8 (<24) AND mobile (<44) AND unnamed control
        add({
          tag: "button",
          id: "tiny-icon",
          rect: { left: 10, top: 10, right: 30, bottom: 30, width: 20, height: 20 },
        });

        // Checkbox (16x16) wrapped inside 48x48 <label> -> MUST PASS touch target check
        const bigLabel = add({
          tag: "label",
          id: "terms-label",
          directText: "Accept terms",
          rect: { left: 10, top: 50, right: 200, bottom: 98, width: 190, height: 48 },
        });
        add(
          {
            tag: "input",
            id: "terms-cb",
            attrs: { type: "checkbox" },
            rect: { left: 16, top: 66, right: 32, bottom: 82, width: 16, height: 16 },
          },
          bigLabel
        );

        // Mobile <16px text input without label -> triggers iosAutoZoomInputs AND unlabeledInputs
        add({
          tag: "input",
          id: "email-in",
          attrs: { type: "email", placeholder: "Email" },
          style: { fontSize: "14px" },
          rect: { left: 10, top: 110, right: 300, bottom: 158, width: 290, height: 48 },
        });

        // Next.js <Image fill /> (position: absolute inside sized parent) -> MUST NOT trigger imagesWithoutDimensions
        const fillParent = add({
          tag: "div",
          id: "hero-wrap",
          rect: { left: 0, top: 180, right: 375, bottom: 380, width: 375, height: 200 },
        });
        add(
          {
            tag: "img",
            id: "fill-img",
            attrs: { src: "/hero.webp", alt: "Hero" },
            style: { position: "absolute" },
            rect: { left: 0, top: 180, right: 375, bottom: 380, width: 375, height: 200 },
          },
          fillParent
        );

        // Broken image missing alt & dimensions
        add({
          tag: "img",
          id: "broken-img",
          attrs: { src: "/missing.png" },
          complete: true,
          naturalWidth: 0,
          rect: { left: 0, top: 400, right: 100, bottom: 500, width: 100, height: 100 },
        });

        // Skipped heading hierarchy: h1 -> h3
        add({ tag: "h1", id: "h-one", directText: "Title", rect: { left: 0, top: 0, right: 200, bottom: 40, width: 200, height: 40 } });
        add({ tag: "h3", id: "h-three", directText: "Sub", rect: { left: 0, top: 50, right: 200, bottom: 80, width: 200, height: 30 } });

        // Duplicate ID
        add({ tag: "div", id: "dup-id", rect: { left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10 } });
        add({ tag: "div", id: "dup-id", rect: { left: 0, top: 20, right: 10, bottom: 30, width: 10, height: 10 } });
      },
    });

    assert.ok(result.wcag258Violations.some((v) => v.selector === "button#tiny-icon"));
    assert.ok(result.smallTouchTargets.some((v) => v.selector === "button#tiny-icon"));
    assert.ok(!result.smallTouchTargets.some((v) => v.selector === "input#terms-cb"), "label-wrapped checkbox must use label hit rect");
    assert.ok(!result.wcag258Violations.some((v) => v.selector === "input#terms-cb"));
    assert.equal(result.iosAutoZoomInputs.length, 1);
    assert.equal(result.iosAutoZoomInputs[0].selector, "input#email-in");
    assert.equal(result.brokenImages.length, 1);
    assert.equal(result.imagesWithoutDimensions.length, 1, "Next.js fill image must not false-positive");
    assert.equal(result.imagesWithoutDimensions[0].selector, "img#broken-img");
    assert.equal(result.renderBlockingScripts.length, 1);
    assert.equal(result.performance.lcpMs, 1240);
    assert.equal(result.performance.cls, 0.04);
    assert.deepEqual(result.a11y.skippedHeadings, ["h1 -> h3"]);
    assert.deepEqual(result.a11y.duplicateIds, ["dup-id"]);
    assert.equal(result.a11y.hasMainLandmark, false);
    assert.ok(result.a11y.unnamedControls.includes("button#tiny-icon"));
    assert.ok(result.a11y.unlabeledInputs.some((u) => u.selector === "input#email-in"));
    assert.equal(result.seoMeta.title, "ProdSeal Test Page");
    assert.equal(result.seoMeta.description, "Production hardening suite");
    assert.equal(result.seoMeta.ogTitle, "ProdSeal");
    assert.equal(result.seoMeta.twitterCard, "summary_large_image");
    assert.equal(result.seoMeta.hasJsonLd, true);
  });

  it("detects open dialog overflow, native <select> inside overlays, and feedback alerts outside open dialogs", () => {
    const overflowing = runProbeInMockDom({
      viewportWidth: 375,
      viewportHeight: 600,
      setup({ add }) {
        const dlg = add({
          tag: "div",
          id: "tall-modal",
          attrs: { role: "dialog" },
          rect: { left: 16, top: 20, right: 359, bottom: 720, width: 343, height: 700 },
        });
        add(
          {
            tag: "select",
            id: "native-sel",
            rect: { left: 24, top: 60, right: 200, bottom: 100, width: 176, height: 40 },
          },
          dlg
        );
        add({
          tag: "div",
          id: "outside-alert",
          attrs: { role: "alert" },
          directText: "Saved behind backdrop",
          rect: { left: 10, top: 10, right: 250, bottom: 40, width: 240, height: 30 },
        });
      },
    });

    const kinds = overflowing.dialogIssues.map((d) => d.kind);
    assert.ok(kinds.includes("dialog-viewport-overflow"));
    assert.ok(kinds.includes("native-select-in-overlay"));
    assert.ok(kinds.includes("feedback-outside-dialog"));

    const clean = runProbeInMockDom({
      viewportWidth: 375,
      viewportHeight: 812,
      setup({ add }) {
        const dlg = add({
          tag: "div",
          id: "clean-modal",
          attrs: { role: "dialog" },
          rect: { left: 16, top: 40, right: 359, bottom: 540, width: 343, height: 500 },
        });
        add(
          {
            tag: "div",
            id: "inside-alert",
            attrs: { role: "status" },
            directText: "Saved",
            rect: { left: 24, top: 60, right: 240, bottom: 90, width: 216, height: 30 },
          },
          dlg
        );
      },
    });
    assert.equal(clean.summary.dialogIssues, 0);
  });

  it("detects focusable controls inside [aria-hidden=\"true\"] while ignoring disabled, display:none, and [inert] elements", () => {
    const result = runProbeInMockDom({
      setup({ add }) {
        const hiddenWrap = add({
          tag: "div",
          id: "hidden-panel",
          attrs: { "aria-hidden": "true" },
        });
        add({ tag: "button", id: "trap-btn", directText: "Dismiss" }, hiddenWrap);
        add({ tag: "a", id: "trap-link", attrs: { href: "/docs" }, directText: "Docs" }, hiddenWrap);
        add({ tag: "button", id: "disabled-btn", attrs: { disabled: "" }, directText: "Disabled" }, hiddenWrap);
        add({
          tag: "button",
          id: "none-btn",
          style: { display: "none" },
          directText: "Hidden",
        }, hiddenWrap);

        const inertWrap = add({
          tag: "div",
          id: "inert-panel",
          attrs: { "aria-hidden": "true", inert: "" },
        });
        add({ tag: "button", id: "inert-btn", directText: "Inert" }, inertWrap);
      },
    });

    assert.equal(result.summary.ariaHiddenFocusable, 2);
    const selectors = result.ariaHiddenFocusable.map((item) => item.selector);
    assert.deepEqual(selectors, ["button#trap-btn", "a#trap-link"]);
    assert.equal(result.ariaHiddenFocusable[0].ariaHiddenAncestorSelector, "div#hidden-panel");
  });

  it("detects visible non-semantic clickable div/span controls while ignoring interactive role controls", () => {
    const result = runProbeInMockDom({
      setup({ add }) {
        add({
          tag: "div",
          id: "clickable-div",
          attrs: { onclick: "openDrawer()" },
          directText: "Open Drawer",
        });
        add({
          tag: "span",
          id: "tabbable-span",
          attrs: { tabindex: "0" },
          directText: "Tabbable Span",
        });
        add({
          tag: "div",
          id: "semantic-role-btn",
          attrs: { role: "button", tabindex: "0", onclick: "save()" },
          directText: "Save",
        });
        add({
          tag: "div",
          id: "hidden-clickable",
          attrs: { onclick: "noop()" },
          style: { display: "none" },
        });
      },
    });

    assert.equal(result.summary.nonSemanticClickables, 2);
    assert.equal(result.nonSemanticClickables[0].selector, "div#clickable-div");
    assert.match(result.nonSemanticClickables[0].reason, /onclick/);
    assert.equal(result.nonSemanticClickables[1].selector, "span#tabbable-span");
    assert.match(result.nonSemanticClickables[1].reason, /tabindex=0/);
  });

  it("audits browser securitySignals (mixedContentUrls, externalScriptsMissingSri, passwordInputsMissingAutocomplete)", () => {
    const insecureHttp = ["http", "://", "insecure.example.com"].join("");
    const result = runProbeInMockDom({
      url: "https://app.example.com/login",
      setup({ add, addHeadScript }) {
        // Mixed content on HTTPS page vs clean HTTPS media
        add({
          tag: "img",
          id: "mixed-img",
          attrs: { src: `${insecureHttp}/banner.png`, alt: "Banner", width: "100", height: "40" },
        });
        add({
          tag: "iframe",
          id: "mixed-iframe",
          attrs: { src: `${insecureHttp}/widget.html` },
        });
        add({
          tag: "img",
          id: "clean-img",
          attrs: { src: "https://cdn.example.com/banner.png", alt: "Safe", width: "100", height: "40" },
        });

        // External CDN script without integrity vs with integrity vs same-origin
        addHeadScript({ src: "https://cdn.example.net/tracker.js", defer: "" });
        addHeadScript({
          src: "https://cdn.example.net/sdk.js",
          integrity: "sha384-validhash",
          crossorigin: "anonymous",
          defer: "",
        });
        addHeadScript({ src: "/assets/main.js", defer: "" });

        // Password input without autocomplete vs with autocomplete="current-password" vs hidden
        add({
          tag: "input",
          id: "pw-missing",
          attrs: { type: "password", name: "secret", "aria-label": "Password" },
          style: { fontSize: "16px" },
        });
        add({
          tag: "input",
          id: "pw-valid",
          attrs: { type: "password", name: "pw", autocomplete: "current-password", "aria-label": "Current Password" },
          style: { fontSize: "16px" },
        });
        add({
          tag: "input",
          id: "pw-hidden",
          attrs: { type: "password", name: "hiddenPw" },
          style: { display: "none", fontSize: "16px" },
        });
      },
    });

    assert.equal(result.securitySignals.mixedContentUrls.length, 2);
    assert.deepEqual(
      result.securitySignals.mixedContentUrls.map((m) => m.selector),
      ["img#mixed-img", "iframe#mixed-iframe"]
    );

    assert.equal(result.securitySignals.externalScriptsMissingSri.length, 1);
    assert.equal(result.securitySignals.externalScriptsMissingSri[0].src, "https://cdn.example.net/tracker.js");

    assert.equal(result.securitySignals.passwordInputsMissingAutocomplete.length, 1);
    assert.equal(result.securitySignals.passwordInputsMissingAutocomplete[0].selector, "input#pw-missing");

    assert.equal(result.summary.securitySignals, 4);
  });
});

describe("dom-runner: viewport presets and custom WxH spec parsing", () => {
  it("defines 375x812 mobile, 768x1024 tablet, 1280x800 laptop, and 1440x900 desktop presets", () => {
    assert.deepEqual(VIEWPORT_PRESETS.mobile, {
      name: "mobile",
      width: 375,
      height: 812,
      deviceScaleFactor: 2,
      mobile: true,
    });
    assert.deepEqual(VIEWPORT_PRESETS.tablet, {
      name: "tablet",
      width: 768,
      height: 1024,
      deviceScaleFactor: 2,
      mobile: true,
    });
    assert.deepEqual(VIEWPORT_PRESETS.laptop, {
      name: "laptop",
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    assert.deepEqual(VIEWPORT_PRESETS.desktop, {
      name: "desktop",
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
  });

  it("parses both, all, comma-separated presets, and custom WxH viewports cleanly", () => {
    assert.deepEqual(
      parseViewportSpecs("both").map((v) => v.name),
      ["mobile", "desktop"]
    );
    assert.deepEqual(
      parseViewportSpecs("all").map((v) => v.name),
      ["mobile", "tablet", "laptop", "desktop"]
    );
    assert.deepEqual(
      parseViewportSpecs("mobile,laptop,desktop,mobile").map((v) => v.name),
      ["mobile", "laptop", "desktop"]
    );

    const custom = parseViewportSpecs("375x812,1280x800");
    assert.deepEqual(custom, [
      { name: "375x812", width: 375, height: 812, deviceScaleFactor: 2, mobile: true },
      { name: "1280x800", width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
    ]);
  });

  it("rejects invalid viewport strings and out-of-range dimensions with exit code 2 on CLI", () => {
    for (const bad of ["", "ultrawide", "100x800", "5000x900", "375xabc"]) {
      assert.throws(() => parseViewportSpecs(bad), /Invalid --viewport/);
    }

    const cliPath = path.join(REPO_ROOT, "bin", "cli.mjs");
    const badCli = spawnSync(
      process.execPath,
      [cliPath, "dom-audit", "https://example.com", "--viewport", "100x100"],
      { encoding: "utf8" }
    );
    assert.equal(badCli.status, 2);
    assert.match(badCli.stderr, /Invalid --viewport/);
  });

  it("tracks console errors, uncaught exceptions, and HTTP >= 400 / failed network requests cleanly", () => {
    const tracker = createViewportNetworkTracker();
    tracker.onConsole({ type: "log", args: [{ value: "ignore info" }] });
    tracker.onConsole({ type: "error", args: [{ value: "Failed to hydrate" }] });
    tracker.onException({ exceptionDetails: { text: "ReferenceError: x is not defined" } });
    tracker.onResponse({ response: { url: "http://127.0.0.1:3000/ok", status: 200 }, type: "XHR" });
    tracker.onResponse({ response: { url: "http://127.0.0.1:3000/vendor/missing.json", status: 404 }, type: "Fetch" });
    tracker.onLoadingFailed({ canceled: true, errorText: "net::ERR_ABORTED" });
    tracker.onLoadingFailed({ canceled: false, errorText: "net::ERR_CONNECTION_REFUSED", type: "Fetch" });

    const out = tracker.result();
    assert.equal(out.consoleErrors.length, 2);
    assert.equal(out.failedRequests.length, 2);
    assert.equal(out.failedRequests[0].status, 404);
    assert.equal(out.failedRequests[1].errorText, "net::ERR_CONNECTION_REFUSED");
  });
});
