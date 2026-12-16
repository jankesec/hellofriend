import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = fileURLToPath(new URL("../dist/", import.meta.url));
const built = existsSync(join(DIST, "index.html"));
const opts = { skip: built ? false : "dist/ not built yet, run npm run build first" };

const LABS = ["steel-mountain", "deus-group", "hello-friend", "zer0-day", "femtocell"];
const DEBRIEF_IDS = {
  "steel-mountain": "sim-debrief",
  "deus-group": "deus-debrief",
  "hello-friend": "hello-debrief",
  "zer0-day": "wiper-debrief",
  femtocell: "femto-debrief",
};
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

test("every lab page ships a hidden debrief panel with a copy button (EN + TR)", opts, () => {
  for (const id of LABS) {
    const debriefId = DEBRIEF_IDS[id];
    for (const route of [`/lab/${id}/`, `/tr/lab/${id}/`]) {
      const html = page(route);
      const match = new RegExp(`<section[^>]*id="${debriefId}"[^>]*>`).exec(html);
      assert.ok(match, `${route} missing debrief container ${debriefId}`);
      assert.ok(/\shidden(?=[\s>])/.test(match[0]), `${route} ${debriefId} should start hidden`);
      assert.ok(html.includes(`${debriefId}-copy`), `${route} missing copy button for ${debriefId}`);
    }
  }
});

test("lab index links every browser lab in both languages", opts, () => {
  const index = page("/lab/");
  for (const id of LABS) {
    assert.ok(index.includes(`/lab/${id}/`), `lab index missing EN link for ${id}`);
    assert.ok(index.includes(`/tr/lab/${id}/`), `lab index missing TR link for ${id}`);
  }
});

test("/tr/lab/ exists with lang=tr and links every TR lab", opts, () => {
  const index = page("/tr/lab/");
  assert.ok(index.includes('<html lang="tr"'), "TR lab index lang missing");
  for (const id of LABS) {
    assert.ok(index.includes(`/tr/lab/${id}/`), `TR lab index missing link for ${id}`);
  }
  assert.ok(index.includes('href="/lab/"'), "TR lab index missing link back to EN lab");
});

test("every lab page includes LabNav links to the other labs and all labs", opts, () => {
  for (let i = 0; i < LABS.length; i++) {
    const id = LABS[i];
    const prev = LABS[(i - 1 + LABS.length) % LABS.length];
    const next = LABS[(i + 1) % LABS.length];
    for (const [lang, base] of [["en", "/lab/"], ["tr", "/tr/lab/"]]) {
      const route = lang === "en" ? `/lab/${id}/` : `/tr/lab/${id}/`;
      const html = page(route);
      const nav = /<nav[^>]*class="lab-nav"[^>]*>[\s\S]*?<\/nav>/.exec(html);
      assert.ok(nav, `${route} missing LabNav`);
      assert.ok(nav[0].includes(`href="${base}"`), `${route} LabNav missing all labs link`);
      assert.ok(nav[0].includes(`href="${base}${prev}/"`), `${route} LabNav missing link to ${prev}`);
      assert.ok(nav[0].includes(`href="${base}${next}/"`), `${route} LabNav missing link to ${next}`);
    }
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
