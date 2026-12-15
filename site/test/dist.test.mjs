import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = fileURLToPath(new URL("../dist/", import.meta.url));
const built = existsSync(join(DIST, "index.html"));
const opts = { skip: built ? false : "dist/ not built yet — run npm run build first" };

const LABS = ["steel-mountain", "deus-group", "hello-friend", "zer0-day", "femtocell"];
const read = (rel) => readFileSync(join(DIST, rel), "utf8");
const page = (route) => read(route === "/" ? "index.html" : `${route.replace(/^\//, "")}index.html`);

test("all expected routes are built", opts, () => {
  const routes = [
    "/",
    "/about/",
    "/casefiles/",
    "/lab/",
    "/lab/steel-mountain/",
    "/lab/deus-group/",
    "/lab/hello-friend/",
    "/lab/zer0-day/",
    "/lab/femtocell/",
    ...LABS.map((id) => `/casefiles/${id}/`),
  ];
  for (const route of routes) {
    assert.ok(existsSync(join(DIST, route === "/" ? "index.html" : `${route.slice(1)}index.html`)), `missing ${route}`);
  }
  for (const id of LABS) {
    assert.ok(existsSync(join(DIST, `tr/lab/${id}/index.html`)), `missing TR lab ${id}`);
  }
  assert.ok(existsSync(join(DIST, "404.html")));
  assert.ok(existsSync(join(DIST, "robots.txt")));
  assert.ok(existsSync(join(DIST, "og.png")));
});

test("every lab page ships the briefing, a terminal and an i18n payload (EN + TR)", opts, () => {
  for (const id of LABS) {
    const en = page(`/lab/${id}/`);
    assert.ok(en.includes("Where it happens in the show"), `${id} EN briefing missing`);
    assert.ok(en.includes("What you will do here"), `${id} EN tasks missing`);
    assert.ok(en.includes('role="log"'), `${id} EN terminal missing`);
    assert.ok(en.includes("application/json"), `${id} EN i18n payload missing`);

    const tr = page(`/tr/lab/${id}/`);
    assert.ok(tr.includes('<html lang="tr"'), `${id} TR lang missing`);
    assert.ok(tr.includes("Dizide nerede geçiyor?"), `${id} TR briefing missing`);
    assert.ok(tr.includes("Burada ne yapacaksın?"), `${id} TR tasks missing`);
    assert.ok(tr.includes('role="log"'), `${id} TR terminal missing`);
    assert.ok(tr.includes("application/json"), `${id} TR i18n payload missing`);
    assert.ok(tr.includes(`/lab/${id}/`), `${id} TR switch to EN missing`);
  }
});

test("lab index links every browser lab in both languages", opts, () => {
  const index = page("/lab/");
  for (const id of LABS) {
    assert.ok(index.includes(`/lab/${id}/`), `lab index missing EN link for ${id}`);
    assert.ok(index.includes(`/tr/lab/${id}/`), `lab index missing TR link for ${id}`);
  }
});

test("home and metadata carry social image, robots and sitemap", opts, () => {
  const home = read("index.html");
  assert.ok(home.includes('property="og:image"'));
  assert.ok(home.includes("/og.png"));
  assert.ok(home.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(home.includes('rel="sitemap"'));

  const robots = read("robots.txt");
  assert.ok(robots.includes("Sitemap:"));

  const sitemap = read("sitemap.xml");
  for (const id of LABS) {
    assert.ok(sitemap.includes(`/lab/${id}/`), `sitemap missing ${id}`);
    assert.ok(sitemap.includes(`/tr/lab/${id}/`), `sitemap missing TR ${id}`);
  }
});

test("404 page renders with recovery links", opts, () => {
  const notFound = read("404.html");
  assert.ok(notFound.includes("signal lost"));
  assert.ok(notFound.includes('href="/casefiles/"'));
  assert.ok(notFound.includes('href="/lab/"'));
});

test("no page title contains undefined or empty output", opts, () => {
  for (const id of LABS) {
    for (const route of [`/lab/${id}/`, `/tr/lab/${id}/`]) {
      const html = page(route);
      const match = /<title>([^<]*)<\/title>/.exec(html);
      assert.ok(match && match[1].trim().length > 0, `empty title on ${route}`);
      assert.ok(!/undefined/.test(match[1]), `undefined title on ${route}`);
    }
  }
});
