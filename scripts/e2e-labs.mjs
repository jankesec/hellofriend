#!/usr/bin/env node
// Real-browser E2E for the five browser labs (EN + TR).
// Serves site/dist on an ephemeral port, drives headless Chrome over CDP and
// asserts each lab reaches its flag and completes every attack-chain step.
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIST = join(ROOT, "site", "dist");

if (!existsSync(join(DIST, "index.html"))) {
  console.error("site/dist is missing. Run: npm --prefix site run build");
  process.exit(1);
}

const chromeCandidates = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);
const chromePath = chromeCandidates.find((candidate) => existsSync(candidate));
if (!chromePath) {
  console.error("No Chrome or Chromium binary found. Set CHROME_PATH.");
  process.exit(1);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

const LABS = [
  {
    id: "steel-mountain",
    prefix: "sim",
    flagId: "s-flag",
    stepsId: "sim-steps",
    steps: 5,
    cmds: [
      "nmap plc",
      "modbus read hr 0 2",
      "modbus write hr 0 320",
      "modbus write coil 0 0",
      "check",
    ],
  },
  {
    id: "deus-group",
    prefix: "deus",
    flagId: "d-flag",
    stepsId: "deus-steps",
    steps: 5,
    cmds: [
      "enumerate",
      "transfer deus_zhang fsociety_escrow 275000000",
      "inbox",
      "confirm 482913",
      "solve",
      "check",
    ],
  },
  {
    id: "hello-friend",
    prefix: "hello",
    flagId: "hello-flag",
    stepsId: "hello-steps",
    steps: 4,
    cmds: ["scan", "capture", "crack", "check"],
  },
  {
    id: "zer0-day",
    prefix: "wiper",
    flagId: "w-flag",
    stepsId: "wiper-steps",
    steps: 4,
    cmds: ["ls", "encrypt", "destroy-key", "check"],
  },
  {
    id: "femtocell",
    prefix: "femto",
    flagId: "femto-flag",
    stepsId: "femto-steps",
    steps: 4,
    cmds: ["scan", "inspect 42", "inspect 77777", "flag 77777", "check"],
  },
];

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    let file = join(DIST, pathname);
    if (!file.startsWith(DIST)) {
      res.writeHead(403).end();
      return;
    }
    if (!existsSync(file) && existsSync(`${file}.html`)) file = `${file}.html`;
    if (!existsSync(file)) {
      res.writeHead(404).end("not found");
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": MIME[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch (error) {
    res.writeHead(500).end(String(error));
  }
});

await new Promise((resolvePromise) => server.listen(0, "127.0.0.1", resolvePromise));
const port = server.address().port;

const profile = await mkdtemp(join(tmpdir(), "hf-e2e-"));
const debugPort = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--no-first-run",
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profile}`,
    "--window-size=1440,1400",
    "about:blank",
  ],
  { stdio: "ignore" },
);

async function waitForTarget() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const list = await res.json();
      if (list.length > 0) return list[0].webSocketDebuggerUrl;
    } catch {
      /* not up yet */
    }
    await sleep(150);
  }
  throw new Error("Chrome DevTools endpoint did not start");
}

let ws;
let messageId = 0;
const pending = new Map();
let failures = 0;

const send = (method, params = {}) =>
  new Promise((resolvePromise, reject) => {
    const id = ++messageId;
    pending.set(id, { resolvePromise, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

async function evaluate(expression) {
  const response = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  return response.result?.result?.value;
}

try {
  const wsUrl = await waitForTarget();
  ws = new WebSocket(wsUrl);
  await new Promise((resolvePromise, reject) => {
    ws.onopen = resolvePromise;
    ws.onerror = reject;
  });
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolvePromise, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolvePromise(message);
    }
  };
  await send("Page.enable");
  await send("Runtime.enable");

  for (const lang of ["en", "tr"]) {
    for (const lab of LABS) {
      const path = lang === "en" ? `/lab/${lab.id}/` : `/tr/lab/${lab.id}/`;
      await send("Page.navigate", { url: `http://127.0.0.1:${port}${path}` });
      let ready = false;
      for (let attempt = 0; attempt < 60; attempt++) {
        const ok = await evaluate(
          `Boolean(document.getElementById(${JSON.stringify(lab.prefix + "-input")}) && document.getElementById(${JSON.stringify(lab.flagId)}))`,
        );
        if (ok) {
          ready = true;
          break;
        }
        await sleep(150);
      }
      if (!ready) {
        failures += 1;
        console.error(`FAIL ${lang} ${lab.id}: page or simulator never initialized`);
        continue;
      }
      // Element markup is server-rendered; give the module script time to attach listeners.
      await sleep(900);

      await evaluate(`(() => {
        const input = document.getElementById(${JSON.stringify(lab.prefix + "-input")});
        const form = document.getElementById(${JSON.stringify(lab.prefix + "-form")});
        for (const cmd of ${JSON.stringify(lab.cmds)}) {
          input.value = cmd;
          form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        }
        return true;
      })()`);
      await sleep(250);

      const flagText = await evaluate(
        `document.getElementById(${JSON.stringify(lab.flagId)}).textContent`,
      );
      const doneSteps = await evaluate(
        `document.querySelectorAll("#${lab.stepsId} li.is-done").length`,
      );
      const expectedFlag = lang === "en" ? "flag: captured" : "flag: alındı";
      const ok = flagText === expectedFlag && doneSteps === lab.steps;
      if (ok) {
        console.log(`PASS ${lang} ${lab.id}: ${flagText}, ${doneSteps}/${lab.steps} steps`);
      } else {
        failures += 1;
        console.error(
          `FAIL ${lang} ${lab.id}: flag="${flagText}" (expected "${expectedFlag}"), steps=${doneSteps}/${lab.steps}`,
        );
      }
    }
  }
} finally {
  try {
    ws?.close();
  } catch {
    /* ignore */
  }
  chrome.kill("SIGTERM");
  server.close();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}

if (failures > 0) {
  console.error(`${failures} browser lab checks failed`);
  process.exit(1);
}
console.log(`PASS all ${LABS.length * 2} browser lab runs reached their flag`);
