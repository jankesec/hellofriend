#!/usr/bin/env node
// Checks that every internal href/src in the built site resolves to a file in dist/.
import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = fileURLToPath(new URL("../dist/", import.meta.url));

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

async function fileExists(path) {
  try {
    const s = await stat(path);
    return s.isFile();
  } catch {
    return false;
  }
}

const files = await walk(DIST);
const htmlFiles = files.filter((f) => f.endsWith(".html"));
const cache = new Map();

async function resolves(pathname) {
  if (cache.has(pathname)) return cache.get(pathname);
  const clean = decodeURIComponent(pathname.split("?")[0]);
  const candidates = clean.endsWith("/")
    ? [join(DIST, clean, "index.html")]
    : [join(DIST, clean), join(DIST, `${clean}.html`), join(DIST, clean, "index.html")];
  let ok = false;
  for (const candidate of candidates) {
    if (await fileExists(candidate)) {
      ok = true;
      break;
    }
  }
  cache.set(pathname, ok);
  return ok;
}

const attrPattern = /\b(?:href|src)="([^"]+)"/g;
const broken = [];
let checked = 0;

for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  const pagePath = "/" + relative(DIST, file).replace(/\\/g, "/").replace(/index\.html$/, "");
  for (const match of html.matchAll(attrPattern)) {
    const raw = match[1].replace(/&amp;/g, "&").trim();
    if (
      !raw ||
      raw.startsWith("#") ||
      raw.startsWith("mailto:") ||
      raw.startsWith("tel:") ||
      raw.startsWith("data:") ||
      raw.startsWith("javascript:") ||
      raw.startsWith("//") ||
      /^https?:\/\//i.test(raw)
    ) {
      continue;
    }
    let url;
    try {
      url = new URL(raw, `https://local.test${pagePath}`);
    } catch {
      broken.push(`${relative(DIST, file)} → ${raw} (unparseable)`);
      continue;
    }
    checked += 1;
    if (!(await resolves(url.pathname))) {
      broken.push(`${relative(DIST, file)} → ${raw}`);
    }
  }
}

console.log(`Ic baglanti denetimi: ${checked} link across ${htmlFiles.length} HTML files`);
if (broken.length > 0) {
  for (const item of broken) console.error(`  FAIL ${item}`);
  process.exit(1);
}
console.log("PASS every internal link resolves to a built file");
