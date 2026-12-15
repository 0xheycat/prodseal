# Domain Playbook: AI Agents, MCP Servers, CLI/SDKs, 3D/WebGL & Native Apps

Load the applicable sections of this module when auditing AI/LLM systems, MCP servers, CLI tools, reusable libraries/SDKs, 3D/Canvas/WebGL apps, or Desktop/Mobile native and hybrid apps.

---

## 1. AI Agents, LLM Workflows & MCP Servers (`OWASP LLM Top 10:2025`)

Map findings to **OWASP LLM Top 10:2025** criteria:

| Risk ID | Audit Requirement |
| :--- | :--- |
| **`LLM01` Prompt Injection** | Isolate untrusted external content (web scrapes, emails, tickets, user uploads, DB rows, tool outputs, subagent outputs) as structured data—never concatenate it straight into privileged system instructions. Enforce deterministic policy checks outside the model before privileged actions execute. |
| **`LLM02` Sensitive Info Disclosure** | Redact secrets, tokens, internal credentials, and cross-tenant PII before sending context to models and before returning/logging model outputs. Enforce tenant filtering in RAG/vector retrieval queries (never rely on prompt instructions to hide another tenant's chunks). |
| **`LLM05` Improper Output Handling** | Treat model output as untrusted input. Validate structured JSON/tool arguments with deterministic runtime schemas (`Zod`, `Pydantic`, JSON Schema) before acting; sanitize before rendering in HTML/Markdown, executing SQL, or calling shell APIs. |
| **`LLM06` Excessive Agency** | Apply least privilege to every tool exposed to an agent. Gate destructive, financial, external-comms, or irreversible tools behind deterministic allowlists, argument validation, idempotency, and explicit human confirmation. |
| **`LLM10` Unbounded Consumption** | **P0 if unbounded:** every agent loop, tool-calling cycle, retry wrapper, or background routine MUST enforce hard `maxSteps`/`maxTurns`, `maxOutputTokens`, spend/rate budgets, and per-request timeouts (`AbortSignal.timeout(...)` / HTTP client timeouts). |

### Additional Agent & MCP Engineering Checks
- **Change-checked crons & pollers:** Flag scheduled or polling LLM jobs that invoke models unconditionally when upstream data has not changed—gate them with deterministic hash/diff/timestamp checks first.
- **Stream cancellation & malformed outputs:** Forward client disconnect signals (`request.signal`) to upstream LLM streams so abandoned requests stop burning tokens. Handle `finish_reason: "length"`, refusals, empty tool payloads, and rate limits (`429`) gracefully without crashing or looping forever.
- **MCP Server Safety:**
  - Every MCP tool MUST define strict JSON Schema input types, accurate descriptions, and bounded output sizes (pagination, byte/line caps, or file spill paths) so caller context cannot explode.
  - Annotate read-only vs mutating/destructive tools clearly; enforce authentication, origin validation, and per-tool authorization on remote HTTP/SSE MCP transports (never bind an unauthenticated mutating MCP server to `0.0.0.0`).
  - Never expose arbitrary shell/filesystem/SQL passthrough tools without workspace root path canonicalization (`path.resolve` + prefix check preventing `../` traversal).

---

## 2. CLI Tools, Libraries & SDKs

### CLI Production Ergonomics
- **Discoverability & exit codes:** Implement accurate `--help` and `--version`; return deterministic non-zero exit codes on errors (`process.exitCode = 1` or `2` for usage errors) and `0` only on real success. Reject unknown flags cleanly instead of silently ignoring them.
- **Strict stdout / stderr separation:** Machine-readable output (`--json`, `--format json|sarif`, piped data) goes exclusively to `stdout`; banners, spinners, warnings, and progress logs go to `stderr` so pipes (`cmd --format json | jq`) never break.
- **Non-interactive & CI safety:** Detect `CI=true`, `--yes`, or non-TTY `stdin` (`!process.stdin.isTTY`) and fail fast with an actionable flag hint rather than hanging forever on interactive prompts.
- **Cross-platform paths & signal cleanup:** Use `path.join`, `path.resolve`, and OS temp directories (`os.tmpdir()`)—never assume `/` vs `\` or case-sensitive filesystems across Windows, macOS, and Linux. Register `SIGINT`/`SIGTERM` handlers to kill spawned child processes and clean up temporary files.

### SDK & Package Publishing Hygiene
- **Strict package surface:** Define explicit `exports`, `types`, `engines`, and a strict `files` allowlist in `package.json` (or `pyproject.toml` / `Cargo.toml`) so `.env*`, tests, fixtures, and scratch artifacts are never published. Verify with `npm pack --dry-run`.
- **Tree-shaking & runtime isolation:** Declare `sideEffects` accurately; never import Node-only built-ins (`node:fs`, `node:child_process`) inside browser or edge entrypoints; minimize transitive dependencies.
- **Backwards-compatible contracts:** Document semantic versioning, typed errors, and explicit timeouts/cancellation (`AbortSignal`) on every async SDK method.

---

## 3. 3D, Canvas, WebGL & Interactive Apps (R3F / Three.js / Pixi / Canvas2D)

- **GPU & memory disposal (P1 if leaking):** Explicitly dispose Three.js `BufferGeometry`, `Material`, `Texture`, `WebGLRenderTarget`, post-processing composers, `AudioContext`, `requestAnimationFrame` handles, and resize/pointer listeners on unmount or scene transition.
- **SSR & capability fallbacks:** Guard WebGL/Canvas trees behind client-only dynamic boundaries (`ssr: false` + `<Suspense>` fallback) in SSR frameworks. Listen for `webglcontextlost` / `webglcontextrestored` and render a clean static fallback when WebGL is unavailable or software-throttled.
- **Frame-rate & asset discipline:**
  - Never allocate `new THREE.Vector3()`, `Matrix4`, `Color`, arrays, or closures inside `useFrame` / 60fps render loops—reuse pre-allocated scratch objects.
  - Compress `.glb`/`.gltf` meshes and textures (Draco, Meshopt, KTX2/WebP), cap `dpr` (e.g. `[1, 2]`), and pause/throttle rendering when `document.hidden` is true or `prefers-reduced-motion` is enabled.

---

## 4. Desktop (Electron / Tauri) & Mobile (Android / iOS / React Native / Expo)

### Electron & Tauri IPC Security
- **Electron (`P0` if misconfigured):** Enforce `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, and `webSecurity: true` on every `BrowserWindow` / `WebView`. Expose only minimal, validated channels through `contextBridge` in preload scripts—never pass raw `ipcRenderer` to the renderer. Validate `shell.openExternal` URLs strictly (`https:`/`mailto:` allowlist—never arbitrary `file:`, `javascript:`, or OS protocol handlers). Lock down `setWindowOpenHandler` and `will-navigate`.
- **Tauri:** Enforce least-privilege capabilities and filesystem/HTTP scopes in `tauri.conf.json` and `capabilities/*.json`; validate IPC command arguments in Rust with strict types and path canonicalization.

### .NET Desktop (WPF / WinUI / WinForms) & Native Packaging Hardening
- **Environment & IPC Security (`P0` if bypassed):** Never default production builds to `StagingOrigin`; fail closed on non-2xx responses from authenticated loopback maintenance IPC (`x-*-secret` headers); require signed revocation responses and DPAPI/Keychain-bound tamper-resistant offline grace state rather than single deletable cache files; ensure child backends cannot be launched directly to bypass launcher license gates.
- **Safe Installers & Uninstallers:** Destructive checkboxes (`RemoveLocalData`, wipe DB) MUST default to `IsChecked="False"` with explicit opt-in; scope uninstaller cleanup strictly to app-owned directories (never user Desktop/Documents) and surface retry/file-lock recovery actions; keep OS/disk preflight floors accurate.
- **Native UI Parity:** Replace raw `MessageBox.Show()` popups with themed non-blocking dialogs; avoid sub-10pt `FontSize` values (`>= 12px`) and duplicate `Themes/*.xaml` resource dictionaries.

### Mobile Lifecycle, Main Thread & Store Readiness
- **Network & transport security:** Disallow cleartext traffic in release builds (Android `android:usesCleartextTraffic="false"` + Network Security Config; iOS disallow global `NSAllowsArbitraryLoads` in `Info.plist`). Store tokens in Keychain / Android Keystore (never plain `AsyncStorage` / `SharedPreferences`).
- **Main-thread & battery hygiene:** Never run synchronous disk I/O, large JSON parsing, image decoding, or crypto on the UI thread. Unregister sensors, location listeners, timers, BLE/WebSocket connections, and animation loops on background/unmount.
- **Lifecycle & release readiness:** Verify production bundle ID / applicationId, release signing and ProGuard/R8 keep rules, permission rationale strings, deep-link/Universal-Link URL validation, offline/poor-network states, keyboard avoidance, and notch/home-indicator safe-area insets.
