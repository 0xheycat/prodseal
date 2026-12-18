import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, "..");
const PROBE_SCRIPT_PATH = path.join(PACKAGE_ROOT, "skills", "prodseal", "scripts", "dom-audit-probe.js");
const WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

export const VIEWPORT_PRESETS = {
  mobile: { name: "mobile", width: 375, height: 812, deviceScaleFactor: 2, mobile: true },
  tablet: { name: "tablet", width: 768, height: 1024, deviceScaleFactor: 2, mobile: true },
  laptop: { name: "laptop", width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
  desktop: { name: "desktop", width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
};

export function parseViewportSpecs(rawSpec = "both") {
  const input = String(rawSpec ?? "").trim();
  if (!input) {
    throw new Error(
      'Invalid --viewport "". Expected mobile, tablet, laptop, desktop, both, all, or comma-separated WxH (e.g. 375x812,1280x800).'
    );
  }
  const tokens = input
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) {
    throw new Error(`Invalid --viewport "${rawSpec}".`);
  }

  const out = [];
  const seen = new Set();
  const pushVp = (vp) => {
    if (!seen.has(vp.name)) {
      seen.add(vp.name);
      out.push(vp);
    }
  };

  for (const tok of tokens) {
    if (tok === "both") {
      pushVp(VIEWPORT_PRESETS.mobile);
      pushVp(VIEWPORT_PRESETS.desktop);
    } else if (tok === "all") {
      pushVp(VIEWPORT_PRESETS.mobile);
      pushVp(VIEWPORT_PRESETS.tablet);
      pushVp(VIEWPORT_PRESETS.laptop);
      pushVp(VIEWPORT_PRESETS.desktop);
    } else if (Object.prototype.hasOwnProperty.call(VIEWPORT_PRESETS, tok)) {
      pushVp(VIEWPORT_PRESETS[tok]);
    } else {
      const m = /^(\d{3,4})x(\d{3,4})$/.exec(tok);
      if (!m) {
        throw new Error(
          `Invalid --viewport "${tok}". Expected mobile, tablet, laptop, desktop, both, all, or WxH (240..4096).`
        );
      }
      const width = Number(m[1]);
      const height = Number(m[2]);
      if (width < 240 || width > 4096 || height < 240 || height > 4096) {
        throw new Error(
          `Invalid --viewport "${tok}". Custom WxH dimensions must be between 240 and 4096 pixels.`
        );
      }
      const isMobile = width <= 768;
      pushVp({
        name: `${width}x${height}`,
        width,
        height,
        deviceScaleFactor: isMobile ? 2 : 1,
        mobile: isMobile,
      });
    }
  }
  return out;
}

function isExecutableFile(filePath) {
  if (!filePath) return false;
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;
    if (process.platform !== "win32") {
      fs.accessSync(filePath, fs.constants.X_OK);
    }
    return true;
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "EACCES" || err.code === "ENOTDIR")) {
      return false;
    }
    return false;
  }
}

function searchPathForBinaries(names) {
  const pathEnv = process.env.PATH || "";
  const dirs = pathEnv.split(path.delimiter).filter(Boolean);
  for (const name of names) {
    for (const dir of dirs) {
      const candidate = path.join(dir, name);
      if (isExecutableFile(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

export function findBrowserBinary(overridePath) {
  const explicit = [overridePath, process.env.PRODSEAL_CHROME_PATH, process.env.CHROME_PATH].filter(Boolean);
  for (const candidate of explicit) {
    if (isExecutableFile(candidate)) {
      return candidate;
    }
  }

  if (process.platform === "win32") {
    const roots = [
      process.env.PROGRAMFILES,
      process.env["PROGRAMFILES(X86)"],
      process.env.LOCALAPPDATA,
    ].filter(Boolean);
    const relCandidates = [
      path.join("Google", "Chrome", "Application", "chrome.exe"),
      path.join("Microsoft", "Edge", "Application", "msedge.exe"),
      path.join("Chromium", "Application", "chrome.exe"),
      path.join("BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
    ];
    for (const root of roots) {
      for (const rel of relCandidates) {
        const full = path.join(root, rel);
        if (isExecutableFile(full)) {
          return full;
        }
      }
    }
    return searchPathForBinaries(["chrome.exe", "msedge.exe", "chromium.exe"]);
  }

  if (process.platform === "darwin") {
    const macCandidates = [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
      "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    ];
    for (const full of macCandidates) {
      if (isExecutableFile(full)) {
        return full;
      }
    }
    return searchPathForBinaries(["google-chrome", "chromium", "microsoft-edge"]);
  }

  const linuxAbs = [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge",
    "/snap/bin/chromium",
  ];
  for (const full of linuxAbs) {
    if (isExecutableFile(full)) {
      return full;
    }
  }
  return searchPathForBinaries([
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
    "microsoft-edge",
    "brave-browser",
  ]);
}

function encodeClientFrame(opcode, payloadBuffer) {
  const payload = Buffer.isBuffer(payloadBuffer) ? payloadBuffer : Buffer.from(payloadBuffer);
  const len = payload.length;
  let headerLen = 2;
  if (len >= 126 && len <= 65535) {
    headerLen = 4;
  } else if (len > 65535) {
    headerLen = 10;
  }
  const maskKey = crypto.randomBytes(4);
  const frame = Buffer.allocUnsafe(headerLen + 4 + len);
  frame[0] = 0x80 | (opcode & 0x0f);
  if (len < 126) {
    frame[1] = 0x80 | len;
  } else if (len <= 65535) {
    frame[1] = 0x80 | 126;
    frame.writeUInt16BE(len, 2);
  } else {
    frame[1] = 0x80 | 127;
    frame.writeBigUInt64BE(BigInt(len), 2);
  }
  maskKey.copy(frame, headerLen);
  for (let i = 0; i < len; i += 1) {
    frame[headerLen + 4 + i] = payload[i] ^ maskKey[i & 3];
  }
  return frame;
}

export function connectFallbackWebSocket(wsUrl, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(wsUrl);
    const key = crypto.randomBytes(16).toString("base64");
    const expectedAccept = crypto
      .createHash("sha1")
      .update(`${key}${WS_MAGIC_GUID}`)
      .digest("base64");

    const req = http.request({
      hostname: parsed.hostname,
      port: parsed.port || 80,
      path: `${parsed.pathname}${parsed.search}`,
      method: "GET",
      headers: {
        Connection: "Upgrade",
        Upgrade: "websocket",
        "Sec-WebSocket-Key": key,
        "Sec-WebSocket-Version": "13",
      },
    });

    const timer = setTimeout(() => {
      req.destroy();
      reject(new Error(`CDP WebSocket handshake timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    req.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    req.on("upgrade", (res, socket, head) => {
      clearTimeout(timer);
      const accept = res.headers["sec-websocket-accept"];
      if (accept !== expectedAccept) {
        socket.destroy();
        reject(new Error("Invalid Sec-WebSocket-Accept header during CDP handshake."));
        return;
      }

      const messageHandlers = new Set();
      const closeHandlers = new Set();
      let buffer = head && head.length > 0 ? Buffer.from(head) : Buffer.alloc(0);
      let fragmentedChunks = [];
      let closed = false;

      const emitClose = () => {
        if (closed) return;
        closed = true;
        for (const fn of closeHandlers) {
          fn();
        }
      };

      const processBuffer = () => {
        while (buffer.length >= 2) {
          const byte0 = buffer[0];
          const byte1 = buffer[1];
          const fin = (byte0 & 0x80) !== 0;
          const opcode = byte0 & 0x0f;
          const masked = (byte1 & 0x80) !== 0;
          let payloadLen = byte1 & 0x7f;
          let offset = 2;

          if (payloadLen === 126) {
            if (buffer.length < 4) return;
            payloadLen = buffer.readUInt16BE(2);
            offset = 4;
          } else if (payloadLen === 127) {
            if (buffer.length < 10) return;
            payloadLen = Number(buffer.readBigUInt64BE(2));
            offset = 10;
          }

          const maskLen = masked ? 4 : 0;
          if (buffer.length < offset + maskLen + payloadLen) return;

          const payload = Buffer.from(buffer.subarray(offset + maskLen, offset + maskLen + payloadLen));
          if (masked) {
            const mask = buffer.subarray(offset, offset + 4);
            for (let i = 0; i < payload.length; i += 1) {
              payload[i] ^= mask[i & 3];
            }
          }
          buffer = buffer.subarray(offset + maskLen + payloadLen);

          if (opcode === 0x9) {
            socket.write(encodeClientFrame(0x0a, payload));
          } else if (opcode === 0x8) {
            socket.end(encodeClientFrame(0x08, Buffer.alloc(0)));
            emitClose();
            return;
          } else if (opcode === 0x1 || opcode === 0x0) {
            fragmentedChunks.push(payload);
            if (fin) {
              const text = Buffer.concat(fragmentedChunks).toString("utf8");
              fragmentedChunks = [];
              for (const fn of messageHandlers) {
                fn(text);
              }
            }
          }
        }
      };

      socket.on("data", (chunk) => {
        buffer = buffer.length > 0 ? Buffer.concat([buffer, chunk]) : Buffer.from(chunk);
        processBuffer();
      });
      socket.on("close", emitClose);
      socket.on("error", emitClose);

      if (buffer.length > 0) {
        processBuffer();
      }

      resolve({
        send(text) {
          if (!closed) {
            socket.write(encodeClientFrame(0x1, Buffer.from(text, "utf8")));
          }
        },
        onMessage(fn) {
          messageHandlers.add(fn);
        },
        onClose(fn) {
          closeHandlers.add(fn);
        },
        close() {
          if (!closed) {
            closed = true;
            try {
              socket.end(encodeClientFrame(0x08, Buffer.alloc(0)));
            } catch (err) {
              if (err) {
                socket.destroy();
              }
            }
          }
        },
      });
    });

    req.end();
  });
}

export function connectCdpWebSocket(wsUrl, timeoutMs = 10000) {
  if (typeof globalThis.WebSocket === "function") {
    return new Promise((resolve, reject) => {
      const ws = new globalThis.WebSocket(wsUrl);
      const messageHandlers = new Set();
      const closeHandlers = new Set();
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          ws.close();
          reject(new Error(`CDP WebSocket connection timed out after ${timeoutMs}ms`));
        }
      }, timeoutMs);

      ws.addEventListener("open", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          send(text) {
            if (ws.readyState === 1) {
              ws.send(text);
            }
          },
          onMessage(fn) {
            messageHandlers.add(fn);
          },
          onClose(fn) {
            closeHandlers.add(fn);
          },
          close() {
            if (ws.readyState === 0 || ws.readyState === 1) {
              ws.close();
            }
          },
        });
      });

      ws.addEventListener("message", (event) => {
        const text = typeof event.data === "string" ? event.data : String(event.data);
        for (const fn of messageHandlers) {
          fn(text);
        }
      });

      ws.addEventListener("close", () => {
        for (const fn of closeHandlers) {
          fn();
        }
      });

      ws.addEventListener("error", () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          connectFallbackWebSocket(wsUrl, timeoutMs).then(resolve, reject);
        }
      });
    });
  }
  return connectFallbackWebSocket(wsUrl, timeoutMs);
}

class CdpSession {
  constructor(transport) {
    this.transport = transport;
    this.nextId = 1;
    this.pending = new Map();
    this.eventListeners = new Map();

    this.transport.onMessage((raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch (err) {
        if (err) return;
      }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject, timer } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        clearTimeout(timer);
        if (msg.error) {
          reject(new Error(`CDP error (${msg.error.code}): ${msg.error.message}`));
        } else {
          resolve(msg.result || {});
        }
        return;
      }
      if (msg.method && this.eventListeners.has(msg.method)) {
        for (const fn of this.eventListeners.get(msg.method)) {
          fn(msg.params || {}, msg.sessionId);
        }
      }
    });

    this.transport.onClose(() => {
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error("CDP connection closed before response."));
      }
      this.pending.clear();
    });
  }

  send(method, params = {}, sessionId = undefined, timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
      const id = this.nextId;
      this.nextId += 1;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP command "${method}" timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
      this.transport.send(JSON.stringify(payload));
    });
  }

  on(method, handler) {
    if (!this.eventListeners.has(method)) {
      this.eventListeners.set(method, new Set());
    }
    const set = this.eventListeners.get(method);
    set.add(handler);
    return () => set.delete(handler);
  }

  waitForEvent(method, sessionId, timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        off();
        reject(new Error(`Timed out waiting for CDP event "${method}"`));
      }, timeoutMs);
      const handler = (params, evtSessionId) => {
        if (sessionId && evtSessionId !== sessionId) return;
        clearTimeout(timer);
        off();
        resolve(params);
      };
      if (!this.eventListeners.has(method)) {
        this.eventListeners.set(method, new Set());
      }
      const set = this.eventListeners.get(method);
      set.add(handler);
      const off = () => {
        set.delete(handler);
      };
    });
  }

  close() {
    this.transport.close();
  }
}

function launchHeadlessBrowser(chromePath, userDataDir, timeoutMs) {
  return new Promise((resolve, reject) => {
    const args = [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--metrics-recording-only",
      "--mute-audio",
      "about:blank",
    ];
    const child = spawn(chromePath, args, {
      stdio: ["ignore", "ignore", "pipe"],
      shell: false,
    });

    let stderrBuf = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        reject(new Error(`Headless browser did not expose DevTools endpoint within ${timeoutMs}ms.`));
      }
    }, timeoutMs);

    child.stderr.on("data", (chunk) => {
      stderrBuf += chunk.toString("utf8");
      const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match && !settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ child, browserWsUrl: match[1] });
      }
    });

    child.on("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on("exit", (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Headless browser exited early with code ${code}.`));
      }
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validateTargetUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch (err) {
    throw new Error(`Invalid URL "${rawUrl}": ${err.message}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported URL protocol "${parsed.protocol}". Use http:// or https://.`);
  }
  return parsed.toString();
}

export function createViewportNetworkTracker(maxItems = 30) {
  const consoleErrors = [];
  const failedRequests = [];

  return {
    onConsole(params = {}) {
      if (params.type !== "error" || consoleErrors.length >= maxItems) return;
      const parts = Array.isArray(params.args)
        ? params.args.map((a) => (a && (a.value !== undefined ? String(a.value) : a.description)) || "").filter(Boolean)
        : [];
      consoleErrors.push({
        type: "console.error",
        text: (parts.join(" ") || "Console error").slice(0, 200),
      });
    },
    onException(params = {}) {
      if (consoleErrors.length >= maxItems) return;
      const det = params.exceptionDetails || {};
      const msg = det.exception?.description || det.text || "Uncaught exception";
      consoleErrors.push({
        type: "exception",
        text: String(msg).slice(0, 200),
      });
    },
    onResponse(params = {}) {
      if (!params.response || params.response.status < 400 || failedRequests.length >= maxItems) return;
      failedRequests.push({
        url: String(params.response.url || "").slice(0, 160),
        status: params.response.status,
        type: params.type || "Other",
      });
    },
    onLoadingFailed(params = {}) {
      if (params.canceled || failedRequests.length >= maxItems) return;
      failedRequests.push({
        url: "",
        status: 0,
        errorText: String(params.errorText || "net::ERR_FAILED").slice(0, 120),
        type: params.type || "Other",
      });
    },
    result() {
      return { consoleErrors, failedRequests };
    },
  };
}

export async function runDomAudit(url, options = {}) {
  const targetUrl = validateTargetUrl(url);
  const viewportMode = options.viewport || "both";
  const timeoutMs = Number(options.timeout || 30000);
  const chromePath = findBrowserBinary(options.chromePath);

  if (!chromePath) {
    return {
      ok: false,
      error: "NO_BROWSER_FOUND",
      url: targetUrl,
      guidance: [
        "Install Google Chrome, Microsoft Edge, or Chromium locally, OR set PRODSEAL_CHROME_PATH=/path/to/chrome.",
        "Alternatively, run the probe with Playwright or Chrome DevTools MCP using skills/prodseal/scripts/dom-audit-probe.js.",
      ],
      playwrightFallback:
        'node -e "const fs=require(\'node:fs\'); /* evaluate skills/prodseal/scripts/dom-audit-probe.js via page.evaluate() */"',
      probeScript: "skills/prodseal/scripts/dom-audit-probe.js",
    };
  }

  if (!fs.existsSync(PROBE_SCRIPT_PATH)) {
    throw new Error(`DOM probe script not found at ${PROBE_SCRIPT_PATH}`);
  }
  const probeSource = fs.readFileSync(PROBE_SCRIPT_PATH, "utf8");

  const selectedViewports = parseViewportSpecs(viewportMode);

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "prodseal-cdp-"));
  let child = null;
  let cdp = null;

  try {
    const launched = await launchHeadlessBrowser(chromePath, userDataDir, Math.min(timeoutMs, 15000));
    child = launched.child;
    const transport = await connectCdpWebSocket(launched.browserWsUrl, 10000);
    cdp = new CdpSession(transport);

    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    await cdp.send("Page.enable", {}, sessionId);
    await cdp.send("Runtime.enable", {}, sessionId);
    await cdp.send("Network.enable", {}, sessionId);

    const results = {};
    for (let vpIdx = 0; vpIdx < selectedViewports.length; vpIdx += 1) {
      const vp = selectedViewports[vpIdx];
      if (vpIdx > 0) {
        const blankTimeoutMs = Math.min(timeoutMs, 10000);
        const blankLoadPromise = cdp.waitForEvent("Page.loadEventFired", sessionId, blankTimeoutMs);
        await cdp.send("Page.navigate", { url: "about:blank" }, sessionId, blankTimeoutMs);
        await blankLoadPromise;
      }
      await cdp.send(
        "Emulation.setDeviceMetricsOverride",
        {
          width: vp.width,
          height: vp.height,
          deviceScaleFactor: vp.deviceScaleFactor,
          mobile: vp.mobile,
        },
        sessionId
      );

      const tracker = createViewportNetworkTracker();
      const unsubs = [
        cdp.on("Runtime.consoleAPICalled", (p, sid) => (!sid || sid === sessionId) && tracker.onConsole(p)),
        cdp.on("Runtime.exceptionThrown", (p, sid) => (!sid || sid === sessionId) && tracker.onException(p)),
        cdp.on("Network.responseReceived", (p, sid) => (!sid || sid === sessionId) && tracker.onResponse(p)),
        cdp.on("Network.loadingFailed", (p, sid) => (!sid || sid === sessionId) && tracker.onLoadingFailed(p)),
      ];

      let evalRes;
      try {
        const loadPromise = cdp.waitForEvent("Page.loadEventFired", sessionId, timeoutMs);
        await cdp.send("Page.navigate", { url: targetUrl }, sessionId, timeoutMs);
        await loadPromise;
        await sleep(600);

        evalRes = await cdp.send(
          "Runtime.evaluate",
          {
            expression: `(${probeSource})`,
            returnByValue: true,
            awaitPromise: true,
          },
          sessionId,
          timeoutMs
        );
      } finally {
        for (const off of unsubs) off();
      }

      if (evalRes.exceptionDetails) {
        const desc =
          evalRes.exceptionDetails.exception?.description ||
          evalRes.exceptionDetails.text ||
          "DOM probe evaluation failed";
        throw new Error(`DOM probe failed on ${vp.name} viewport: ${desc}`);
      }

      const probeVal = evalRes.result ? evalRes.result.value : null;
      const net = tracker.result();
      if (probeVal && typeof probeVal === "object") {
        probeVal.consoleErrors = net.consoleErrors;
        probeVal.failedRequests = net.failedRequests;
        if (probeVal.summary && typeof probeVal.summary === "object") {
          probeVal.summary.consoleErrors = net.consoleErrors.length;
          probeVal.summary.failedRequests = net.failedRequests.length;
        }
      }
      results[vp.name] = probeVal;
    }

    await cdp.send("Target.closeTarget", { targetId }).catch((err) => err);

    return {
      ok: true,
      url: targetUrl,
      browser: path.basename(chromePath),
      viewports: results,
    };
  } finally {
    if (cdp) {
      cdp.close();
    }
    if (child && !child.killed) {
      child.kill("SIGTERM");
      await sleep(150);
      if (child.exitCode === null) {
        child.kill("SIGKILL");
      }
    }
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch (err) {
      if (err && err.code !== "ENOENT") {
        // Temp directory cleanup may race briefly with browser process exit on Windows.
        process.stderr.write(`Note: temp profile cleanup deferred (${err.code}).\n`);
      }
    }
  }
}

function parseDomArgs(argv) {
  const opts = {
    url: null,
    viewport: "both",
    format: "text",
    timeout: 30000,
    chromePath: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      opts.help = true;
    } else if (arg === "--viewport" || arg === "-v") {
      const val = argv[i + 1];
      if (!val || val.startsWith("-")) {
        throw new Error(
          'Missing value for --viewport. Expected mobile|tablet|laptop|desktop|both|all|WxH,...'
        );
      }
      parseViewportSpecs(val);
      opts.viewport = val;
      i += 1;
    } else if (arg.startsWith("--viewport=")) {
      const val = arg.slice("--viewport=".length);
      parseViewportSpecs(val);
      opts.viewport = val;
    } else if (arg === "--format") {
      const val = argv[i + 1];
      if (val !== "text" && val !== "json") {
        throw new Error(`Invalid --format "${val || ""}". Expected text or json.`);
      }
      opts.format = val;
      i += 1;
    } else if (arg.startsWith("--format=")) {
      const val = arg.slice("--format=".length);
      if (val !== "text" && val !== "json") {
        throw new Error(`Invalid --format "${val}". Expected text or json.`);
      }
      opts.format = val;
    } else if (arg === "--json") {
      opts.format = "json";
    } else if (arg === "--timeout" || arg.startsWith("--timeout=")) {
      const raw = arg === "--timeout" ? argv[i + 1] : arg.slice("--timeout=".length);
      const val = raw !== undefined && String(raw).trim() !== "" ? Number(raw) : NaN;
      if (!Number.isFinite(val) || val < 1000) {
        throw new Error("Invalid --timeout value (minimum 1000ms).");
      }
      opts.timeout = val;
      if (arg === "--timeout") i += 1;
    } else if (arg === "--chrome-path" || arg.startsWith("--chrome-path=")) {
      const val = arg === "--chrome-path" ? argv[i + 1] : arg.slice("--chrome-path=".length);
      if (!val || val.trim() === "" || (arg === "--chrome-path" && val.startsWith("-"))) {
        throw new Error("Missing value for --chrome-path");
      }
      opts.chromePath = val;
      if (arg === "--chrome-path") i += 1;
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown flag "${arg}" for prodseal dom-audit`);
    } else if (!opts.url) {
      opts.url = arg;
    } else {
      throw new Error(`Unexpected positional argument "${arg}"`);
    }
  }
  return opts;
}

function formatViewportSummary(name, data) {
  if (!data || typeof data !== "object") {
    return [`[${name}] No probe payload returned.`];
  }
  const summary = data.summary || {};
  const lines = [
    `[${name}] ${data.viewport ? `${data.viewport.width}x${data.viewport.height}` : ""} — ${data.url || ""}`,
  ];
  for (const [key, val] of Object.entries(summary)) {
    lines.push(`  ${key}: ${typeof val === "object" ? JSON.stringify(val) : val}`);
  }
  if (Object.keys(summary).length === 0) {
    lines.push(`  keys: ${Object.keys(data).join(", ")}`);
  }
  return lines;
}

export async function runDomAuditCli(argv) {
  let opts;
  try {
    opts = parseDomArgs(argv);
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    return 2;
  }

  if (opts.help) {
    process.stdout.write(
      [
        "Usage: prodseal dom-audit <url> [options]",
        "Alias: prodseal dom-probe <url> [options]",
        "",
        "Run the ProdSeal live DOM, WCAG 2.2 AA contrast, occlusion, touch-target, and CWV probe via headless Chrome/Edge CDP.",
        "",
        "Options:",
        "  --viewport, -v <spec>            mobile|tablet|laptop|desktop|both|all|WxH,... (default: both; supports --viewport=<spec>)",
        "  --format text|json               Output format (default: text; supports --format=<fmt>)",
        "  --json                           Shorthand for --format json",
        "  --timeout <ms>                   Navigation and probe timeout in ms (default: 30000; supports --timeout=<ms>)",
        "  --chrome-path <path>             Explicit Chrome/Edge/Chromium executable path (supports --chrome-path=<path>)",
        "  -h, --help                       Show this help",
        "",
      ].join("\n")
    );
    return 0;
  }

  if (!opts.url) {
    process.stderr.write("Error: Missing <url> argument. Example: prodseal dom-audit https://example.com\n");
    return 2;
  }

  let report;
  try {
    report = await runDomAudit(opts.url, opts);
  } catch (err) {
    if (opts.format === "json") {
      process.stdout.write(`${JSON.stringify({ ok: false, error: err.message }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${err.message}\n`);
    }
    return 1;
  }

  if (opts.format === "json") {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return report.ok ? 0 : 2;
  }

  if (!report.ok) {
    process.stderr.write(`ProdSeal DOM Audit: ${report.error}\n`);
    for (const line of report.guidance || []) {
      process.stderr.write(`  - ${line}\n`);
    }
    if (report.probeScript) {
      process.stderr.write(`  Probe script: ${report.probeScript}\n`);
    }
    return 2;
  }

  process.stdout.write(`=== PRODSEAL LIVE DOM AUDIT (${report.browser}) ===\n`);
  for (const [vpName, data] of Object.entries(report.viewports)) {
    for (const line of formatViewportSummary(vpName, data)) {
      process.stdout.write(`${line}\n`);
    }
  }
  return 0;
}
