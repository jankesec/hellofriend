#!/usr/bin/env node
// Style guard: no em dash characters in authored text. Use commas, colons,
// parentheses or periods instead.
import { readdir, readFile } from "node:fs/promises";
import { join, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const TARGETS = ["README.md", "docs", "content", "lab", "tool", "site/src", "site/test", "site/scripts"];
const EXTENSIONS = new Set([".md", ".mdx", ".astro", ".ts", ".js", ".mjs", ".py", ".yml", ".yaml", ".json", ".txt", ".css"]);
const SKIP_DIRS = new Set(["node_modules", "dist", ".astro", "__pycache__", ".git"]);

async function collect(path) {
  const full = join(ROOT, path);
  const out = [];
  let entries;
  try {
    entries = await readdir(full, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const next = join(full, entry.name);
    if (entry.isDirectory()) out.push(...(await collect(relative(ROOT, next))));
    else if (EXTENSIONS.has(extname(entry.name))) out.push(next);
  }
  return out;
}

const files = [];
for (const target of TARGETS) {
  if (target.endsWith(".md")) {
    files.push(join(ROOT, target));
  } else {
    files.push(...(await collect(target)));
  }
}

const hits = [];
for (const file of files) {
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch {
    continue;
  }
  if (!text.includes("\u2014")) continue;
  text.split("\n").forEach((line, index) => {
    if (line.includes("\u2014")) hits.push(`${relative(ROOT, file)}:${index + 1}`);
  });
}

if (hits.length > 0) {
  console.error("Em dash found in authored text:");
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}
console.log(`PASS no em dash in ${files.length} authored files`);
