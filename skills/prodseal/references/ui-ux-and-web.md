# Domain Playbook: UI/UX, Responsive Layout, Accessibility (WCAG 2.2 AA) & Web Performance

Load this module whenever the project renders a Web, SaaS, Storefront, Dashboard, or Hybrid Webview (Electron/Tauri/Capacitor) UI.

---

## 1. Responsive Breakpoints & Overflow Traps (`WCAG 1.4.10 Reflow`)

Audit every shell, navbar, sidebar, drawer/modal, data table, card grid, and form across:
- **Mobile:** `320px`, `375px`, `390px`
- **Tablet:** `768px`
- **Desktop / Ultra-wide:** `1024px`, `1280px`, `1440px`, `1920px`

### High-Frequency Layout Defects
- **Zero horizontal overflow (`WCAG 1.4.10`):** `document.documentElement.scrollWidth <= window.innerWidth` at every breakpoint from `320px` to `1920px`. Flag `html/body { overflow-x: hidden }` used as a band-aid (note: `overflow-x: clip` preserves `position: sticky`, but the overflowing descendant must still be fixed at its root).
- **`100vw` scrollbar trap:** Replace `w-screen` / `width: 100vw` inside vertically scrollable documents with `w-full` / `100%` so classic scrollbars never trigger a `15px` horizontal leak.
- **Flex & Grid blowout:** Flex/grid children holding dynamic text, URLs, emails, hashes, or localized strings MUST set `min-w-0` on the flex/grid container and use `truncate`, `break-words`, or `line-clamp-*`.
- **Rigid widths & wide tables:** Flag fixed widths (e.g. `w-[480px]`, `min-w-[640px]`) lacking responsive prefixes or an `overflow-x-auto` scroll container with accessible scroll cues.
- **Dynamic viewport height & safe areas:** Prefer `100dvh` (`min-h-dvh`) over `100vh` (with progressive `100vh` fallback only when immediately followed by `100dvh`); honor `env(safe-area-inset-*)` on notched/mobile viewports.
- **Sticky/fixed occlusion (`WCAG 2.4.11 Focus Not Obscured`):** Sticky headers, cookie banners, bottom navbars, floating action buttons (FABs), and toast stacks must NEVER cover focused inputs, links, or primary form submit buttons. Maintain a documented, bounded `z-index` token scale and set `scroll-margin-top` / `scroll-padding-top` to match sticky header height.

### Design Tokens, Dark Mode & Reduced Motion
- **Token hygiene:** Consolidate magic hex colors, spacing steps, radii, and shadows into design tokens—CSS custom properties, Tailwind v3 `tailwind.config.*`, or **Tailwind v4 `@theme` blocks** (`@theme { --color-brand: ...; --font-sans: ...; }`). Avoid unlayered `!important` overrides outside reduced-motion resets.
- **Visual hierarchy:** Enforce consistent container max-widths, page gutters, vertical section rhythm, equalized grid card heights (`h-full flex flex-col` + `mt-auto` on footer actions), and a single unmistakable primary CTA per view.
- **Dark mode & `color-scheme`:** Declare `color-scheme: light dark` (or explicit per-theme `color-scheme`) on `:root` so native form controls, scrollbars, and autofill never render dark-on-dark or white-on-light invisible text. Avoid relying on Tailwind `dark:` variants inside custom dark themes that do not toggle `.dark` on `<html>`; verify contrast and layout in **every** supported theme live.
- **CSS specificity & overlay width traps:** Audit utility merges where attribute selectors (e.g. `data-[side=right]:w-3/4`) override `sm:max-w-*`, and avoid negative margins (`-mx-4 -mb-4`) on `DialogFooter` inside `p-0 overflow-hidden` containers.
- **Motion & timer safety:** Wrap transitions, parallax, marquee loops, and auto-playing animations in `@media (prefers-reduced-motion: reduce)` fallbacks (or Tailwind `motion-reduce:*`). Ensure `useEffect` cleanup resets polling/active refs whenever clearing `setTimeout`/`setInterval` so React StrictMode double-mounts never stall state.

---

## 2. Typography, Locale & Font System

- **Font delivery & CLS:** Use `next/font`, self-hosted `.woff2` `@font-face` with `font-display: swap` / `optional`, or a single deduplicated `<link>` with `preconnect`. Remove duplicate imports and unused weights.
- **Family discipline:** Restrict to 1–2 intentional font families (+ monospace for code, IDs, metrics). Flag accidental fallback leaks (`Times New Roman` / unstyled system serif).
- **Scale, measure & line-height:** Maintain a clear scale (`h1 > h2 > h3 > body > caption`) using `clamp()` or clean responsive steps so mobile headings never clip. Keep long-form reading width within `55–75ch` (`max-w-prose`); body line-height `1.5–1.7`, headings `1.1–1.25`.
- **Minimum font sizes (`WCAG 1.4.4` & iOS Safari):** Essential UI copy `>= 12–14px` (body `14–16px`); mobile `<input>`, `<textarea>`, and `<select>` MUST be **`>= 16px`** to prevent iOS Safari forced auto-zoom.
- **Numeric precision:** Apply `font-variant-numeric: tabular-nums` (`tabular-nums`) to prices, counters, timers, tables, and live metrics so digits align cleanly without horizontal jitter.
- **Global i18n & RTL readiness:** Use logical properties (`ms-*`/`me-*`, `ps-*`/`pe-*`, `text-start`) where multi-locale or RTL languages are supported; format numbers, dates, and currencies via `Intl.NumberFormat` / `Intl.DateTimeFormat`; keep one consistent language per surface.

---

## 3. Complete UX State Matrix & Interactive Hardening

Every async screen, data view, widget, and form must implement all seven states:
1. **Loading:** Layout-matched skeleton or non-jumping spinner preserving container height (zero CLS).
2. **Empty:** Clear explanation + actionable next-step CTA (never an empty white/black box).
3. **Error:** Human-readable message + retry/recovery action (never raw HTTP codes, stack traces, or JSON dumps).
4. **Silent-failure prevention:** Submitting an empty or invalid form MUST render visible field-level or banner validation feedback—never silently no-op.
5. **Double-submit lock:** Disable or show pending state on submit buttons during async mutations; protect destructive actions with explicit confirmation.
6. **Interactive, Portal & Overlay Inventory Sweep:** Distinct `:hover`, `:focus-visible`, `:active`, and `:disabled` styles. Inventory every `Dialog`, `Sheet`, `Drawer`, and `Popover` and verify:
   - Inline alerts/status banners render *inside* the active modal surface (never behind backdrops).
   - Tall modals use bounded flex containers (`flex max-h-[90dvh] flex-col overflow-hidden p-0`) with sticky header/footer and an explicit Cancel action (without duplicate close buttons).
   - Zero native `<select>` elements inside custom popovers/datepickers; modals trap focus, close on `Escape`, restore focus, and release scroll lock on unmount.
7. **Not-found, settings 1:1 & zero-404 asset discipline:** Custom `404` page and error boundary (`error.tsx`, `ErrorBoundary`). Map every setting 1:1 to one canonical control (no duplicate settings cards), replace `DELETE`+`POST` edit chains with atomic `PATCH`, and use committed HTTP-200 status manifests (e.g. `status.json`) for optional client/vendor bundles so missing optional assets never emit console `404` noise.

### Frontend Async State, API Contract & Race Bugs
- **HTTP-200 soft-error payloads:** Never rely solely on `response.ok` or HTTP `200` status when an API returns structured soft-failure envelopes (`{ ok: false, recorded: false, partial: true, error, warning }`). Inspect envelope flags explicitly and surface inline error/partial-warning banners instead of rendering false green success states.
- **Conservative fail-closed UI:** While authentication session, role/entitlements, billing tier, or environment flags are still loading or failed to resolve, render conservative fail-closed placeholders—never flash privileged admin/paid actions or assume default-allowed access.
- **Sign-out query-cache & mutation reset races:** On logout, tenant switch, or account switch, cancel in-flight fetches (`AbortController` / `queryClient.cancelQueries()`), clear client query caches (TanStack Query, SWR, Apollo, Redux) and optimistic mutation queues, and clear cross-tab storage mirrors before routing so User A's cached records never flash for User B.
- **Out-of-order stale response races on filter/search/tab switches:** Rapid filter, search-as-you-type, pagination, or tab switches frequently resolve slower earlier responses after newer ones, overwriting current view state. Cancel superseded fetches via `AbortController` (`signal` passed to `fetch` / query clients) or guard state commits with a monotonic request sequence ID / active query key check.
- **StrictMode double-init ref cleanup & stale timers:** Every `useEffect` initializing `setTimeout`, `setInterval`, polling loops, WebSockets, or active-request `useRef` guards MUST clear timers/sockets AND reset the active/lock ref in its cleanup function so React StrictMode double-mounts never wedge loading states or spawn duplicate pollers.
- **`null` vs `0` vs `-0` filter & formatter traps:** Never guard numeric fields, offsets, prices, or percentages with truthy checks (`if (val)`) that drop valid `0` values (`val !== null && val !== undefined`). Normalize signed zero (`Object.is(n, -0) ? 0 : n`) before formatting so UI never renders `-$0.00` or `-0.00%`.
- **Optimistic rollback on failed `PATCH`:** Snapshot previous cache/entity state in `onMutate`, restore it deterministically inside `onError` with a visible recovery notice, and invalidate canonical server queries in `onSettled`.

---

## 4. Accessibility (`WCAG 2.2 Level AA`)

Map every accessibility finding to its WCAG 2.2 criterion:

| WCAG 2.2 Criterion | Requirement & Verification Check |
| :--- | :--- |
| **`1.1.1` Non-text Content** | Meaningful `alt` on content images; `alt=""` on decorative media; fallback (`onError`/placeholder) so broken remote URLs never render shattered icons. |
| **`1.3.1` Info & Relationships** | Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), single `<h1>` per route, sequential headings without skipped levels, explicit `<label htmlFor>` / `aria-describedby` / `aria-invalid` on form controls. |
| **`1.4.3` Contrast (Minimum)** | Normal text `>= 4.5:1`; large text (`>= 24px` or `>= 18.66px` bold) `>= 3.0:1` across both light and dark themes. |
| **`1.4.11` Non-text Contrast** | UI control boundaries (inputs, checkboxes, toggles, focus rings) and meaningful icons/chart elements `>= 3.0:1` against adjacent backgrounds. |
| **`2.4.7` Focus Visible** | Every keyboard-focusable control renders a clear `:focus-visible` indicator; never apply `outline: none` without a visible replacement. |
| **`2.4.11` Focus Not Obscured** | Sticky headers, bottom bars, banners, and FABs never completely cover focused controls or primary CTAs. |
| **`2.5.8` Target Size (Minimum)** | Minimum interactive target **`24×24px`** (WCAG 2.2 AA floor) with adequate spacing; **`>= 44×44px`** ergonomic target on mobile/touch viewports (`<= 768px`) and **`>= 48×48px`** on POS/kiosk touch surfaces, counting enclosing `<label>` hit areas for checkboxes/radios. |
| **`3.1.1` Language of Page** | Valid `<html lang="...">` matching primary page language; `lang` attribute on inline foreign-language passages where relevant. |
| **`4.1.2` Name, Role, Value** | Native `<button>`/`<a>` instead of clickable `<div>`/`<span>` (`nonSemanticClickables`); never put focusable controls inside `aria-hidden="true"` subtrees (`ariaHiddenFocusable`); `aria-label` on icon-only buttons; valid `aria-labelledby` targets; no duplicate `id`s; proper roles (`tab`, `menuitem`, `switch`, `dialog`). |

---

## 5. SSR/App-Router Hygiene, Core Web Vitals & SEO

### Modern SSR / App-Router Hygiene
- **Client boundary discipline:** Push `'use client'` (Next.js App Router) or client-hydration islands (Astro/Nuxt/SvelteKit) down to interactive leaves rather than making entire layouts client-only.
- **Zero hydration mismatches:** Never read `new Date()`, `Math.random()`, `window`, `document`, `matchMedia`, or `localStorage` synchronously during initial SSR render without safe client mounting.
- **Safe caching:** Verify personalized/authenticated responses set `Cache-Control: private, no-store` (or opt out of static ISR/CDN caching) so User A's HTML or RSC payload is never served to User B.

### Core Web Vitals Budgets
Verify via `npx prodseal dom-audit <url>` (buffered `PerformanceObserver` entries) or Chrome DevTools / Lighthouse traces:
- **`LCP <= 2.5s`:** Preload or mark the hero media `fetchPriority="high"` (`priority` in `next/image`); never set `loading="lazy"` on above-the-fold LCP images; eliminate render-blocking `<head>` scripts and client waterfall fetches before initial paint.
- **`CLS <= 0.1`:** Provide explicit `width`/`height` or CSS `aspect-ratio` (or properly sized positioned container for `fill` images) on every image, video, ad slot, and async embed; reserve height for dynamic banners.
- **`INP <= 200ms`:** Avoid long synchronous main-thread tasks on click/input; code-split heavy charts, rich editors, and modals; virtualize lists exceeding ~200 rows.
- **Asset budgets:** Flag unoptimized raster images `> 300 KB`; prefer WebP/AVIF, responsive `srcset`/`sizes`, and immutable cache headers (`Cache-Control: public, max-age=31536000, immutable`) on fingerprinted static assets.

### Public Web SEO & Social Metadata
- Unique `<title>` and `<meta name="description">` per route; canonical `<link rel="canonical">`.
- Complete OpenGraph (`og:title`, `og:description`, `og:image`, `og:type`, `og:url`) and Twitter/X Card tags (`twitter:card`, `twitter:image`).
- Valid `robots.txt`, XML `sitemap.xml`, favicon + Apple touch icon + web app manifest, and structured JSON-LD (`Organization`, `SoftwareApplication`, `Product`/`Offer`, `Article`, `BreadcrumbList`) validated against schema.org.

---

## 6. Client DOM Security, Focus Integrity & Edge Caching

- **`postMessage` strict origin verification (`CWE-346`):** Every `window.addEventListener("message", ...)` handler MUST check `event.origin === expectedOrigin` against an explicit origin allowlist (never `origin.includes(...)` or `startsWith(...)` without origin parsing) and validate payload structure before acting. Never pass `"*"` as `targetOrigin` when dispatching tokens, auth state, or private data (`postmessage-wildcard-target`).
- **Third-party CDN script SRI & CSP (`CWE-353`):** Pin external CDN scripts (`cdn.*`, `unpkg.com`, `jsdelivr.net`, `cdnjs.cloudflare.com`) to immutable version URLs with `integrity="sha384-..."` Subresource Integrity and `crossorigin="anonymous"` (`external-script-missing-sri`). Enforce a Content-Security-Policy free of `'unsafe-eval'`, wildcard `script-src *`, or broad `script-src https:` (`csp-unsafe-eval-or-wildcard-script`).
- **Runtime security & focus probe checks (`dom-audit-probe.js`):**
  - Zero `aria-hidden="true"` ancestors containing focusable controls (`ariaHiddenFocusable` — use `inert` + `hidden` on inactive drawers/slides instead).
  - Zero non-semantic clickable `<div>`/`<span>` (`onclick`, `data-clickable`, or `tabindex >= 0` lacking an interactive ARIA `role`; prefer native `<button>`/`<a>`).
  - Zero mixed-content `http://` scripts, styles, iframes, or media on `https://` pages, and explicit `autocomplete` attributes (`current-password` / `new-password`) on visible password inputs (`securitySignals`).
- **CDN Web Cache Deception & unkeyed header reflection:** Verify CDN/reverse-proxy cache rules never match dynamic or authenticated SSR handlers solely because a request ends in a static extension (e.g. `/account/profile/nonexistent.css` or `/settings.js` returning user HTML cached publicly). Ensure authenticated responses emit `Cache-Control: private, no-store` and strip/ignore unkeyed headers (`X-Forwarded-Host`, `X-Original-URL`, `X-Rewrite-URL`) when building canonical links, redirects, or asset URLs.

