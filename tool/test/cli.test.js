import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  computeStats,
  filterEpisodes,
  findEpisode,
  formatRow,
  idColumnWidth,
  isValidDate,
  labKind,
  labRecord,
  parseArgs,
  serializeEpisode,
  verifyEpisode,
  verifyEpisodes,
} from "../src/core.ts";

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/episodes.json", import.meta.url), "utf8"),
);
const episodes = fixture.episodes;
const allExist = { exists: () => true };

const JSON_KEYS = [
  "id",
  "season",
  "episode",
  "title",
  "subtitle",
  "summary",
  "status",
  "verified",
  "techniques",
  "lab",
  "walkthrough",
  "detections",
  "references",
];

test("parseArgs splits command, positionals, and flags", () => {
  assert.deepEqual(parseArgs(["list", "--json"]), {
    command: "list",
    args: [],
    flags: ["--json"],
    json: true,
  });
  assert.deepEqual(parseArgs(["show", "steel-mountain"]), {
    command: "show",
    args: ["steel-mountain"],
    flags: [],
    json: false,
  });
  assert.deepEqual(parseArgs(["lab", "steel-mountain", "--up"]), {
    command: "lab",
    args: ["steel-mountain"],
    flags: ["--up"],
    json: false,
  });
});

test("parseArgs accepts a leading global --json", () => {
  assert.deepEqual(parseArgs(["--json", "list", "published"]), {
    command: "list",
    args: ["published"],
    flags: ["--json"],
    json: true,
  });
  assert.equal(parseArgs([]).command, undefined);
});

test("idColumnWidth never goes below the ID header", () => {
  assert.equal(idColumnWidth(episodes), "steel-mountain".length);
  assert.equal(idColumnWidth([]), 2);
});

test("formatRow preserves the list column layout", () => {
  const width = idColumnWidth(episodes);
  assert.equal(
    formatRow(episodes[0], width),
    "steel-mountain  S1      published  Steel Mountain, Breaking in",
  );
  assert.equal(
    formatRow(episodes[2], width),
    "zer0-day        S1      draft      5/9, The wiper",
  );
});

test("findEpisode resolves id or title, case-insensitively", () => {
  assert.equal(findEpisode(episodes, "steel-mountain")?.id, "steel-mountain");
  assert.equal(findEpisode(episodes, "STEEL-MOUNTAIN")?.id, "steel-mountain");
  assert.equal(findEpisode(episodes, "Steel Mountain")?.id, "steel-mountain");
  assert.equal(findEpisode(episodes, "5/9")?.id, "zer0-day");
  assert.equal(findEpisode(episodes, "missing"), undefined);
});

test("filterEpisodes matches id, title, status, and season", () => {
  assert.equal(filterEpisodes(episodes, "published").length, 2);
  assert.equal(filterEpisodes(episodes, "STEEL").length, 1);
  assert.equal(filterEpisodes(episodes, "draft").length, 1);
  assert.equal(filterEpisodes(episodes, "s1").length, 3);
  assert.equal(filterEpisodes(episodes, "").length, 3);
  assert.notEqual(filterEpisodes(episodes, ""), episodes);
  assert.equal(filterEpisodes(episodes, "nope").length, 0);
});

test("serializeEpisode emits stable keys and null defaults", () => {
  const record = serializeEpisode({
    ...episodes[1],
    episode: undefined,
    walkthrough: undefined,
  });
  assert.deepEqual(Object.keys(record), JSON_KEYS);
  assert.equal(record.episode, null);
  assert.equal(record.walkthrough, null);
  assert.equal(record.lab, null);
  assert.equal(record.verified, true);
  assert.equal(record.references[0], "Plain string reference");

  const draft = serializeEpisode(episodes[2]);
  assert.equal(draft.verified, false);
});

test("isValidDate accepts real YYYY-MM-DD dates only", () => {
  assert.equal(isValidDate("2025-01-15"), true);
  assert.equal(isValidDate("2024-02-29"), true);
  assert.equal(isValidDate("2023-02-29"), false);
  assert.equal(isValidDate("2025-02-30"), false);
  assert.equal(isValidDate("2025-13-01"), false);
  assert.equal(isValidDate("2025-1-1"), false);
  assert.equal(isValidDate(undefined), false);
});

test("verifyEpisode checks every declared path", () => {
  const result = verifyEpisode(episodes[0], allExist);
  assert.equal(result.ok, true);
  assert.deepEqual(
    result.checks.map((check) => check.name),
    ["article", "verifiedDate", "detection", "detection", "lab", "techniques", "references"],
  );
});

test("verifyEpisode checks walkthroughs and skips absent optional paths", () => {
  const result = verifyEpisode(episodes[1], allExist);
  assert.equal(result.ok, true);
  assert.deepEqual(
    result.checks.map((check) => check.name),
    ["article", "verifiedDate", "detection", "walkthrough", "techniques", "references"],
  );

  const draft = verifyEpisode(episodes[2], allExist);
  assert.equal(draft.ok, true);
  assert.deepEqual(
    draft.checks.map((check) => check.name),
    ["article", "techniques", "references"],
  );
});

test("verifyEpisode rejects missing paths", () => {
  const result = verifyEpisode(episodes[0], {
    exists: (path) => path !== episodes[0].article,
  });
  assert.equal(result.ok, false);
  const article = result.checks.find((check) => check.name === "article");
  assert.equal(article.ok, false);
});

test("verifyEpisode rejects a missing article and bad verified dates", () => {
  assert.equal(verifyEpisode({ ...episodes[2], article: null }, allExist).ok, false);

  const badDate = verifyEpisode(
    { ...episodes[0], verifiedDate: "2025-02-30" },
    allExist,
  );
  assert.equal(badDate.ok, false);
  assert.equal(
    badDate.checks.find((check) => check.name === "verifiedDate").ok,
    false,
  );

  const unverified = verifyEpisode(
    { ...episodes[2], verified: false, verifiedDate: "not-a-date" },
    allExist,
  );
  assert.equal(unverified.ok, true);
});

test("verifyEpisodes reports one result per casefile", () => {
  const results = verifyEpisodes(episodes, allExist);
  assert.equal(results.length, episodes.length);
  assert.deepEqual(
    results.map((result) => result.id),
    episodes.map((ep) => ep.id),
  );
  assert.ok(results.every((result) => result.ok));
});

test("labKind defaults to docker and passes local/walkthrough through", () => {
  assert.equal(labKind({ path: "lab/x", difficulty: "easy", duration: "5 min", entry: "x" }), "docker");
  assert.equal(
    labKind({ path: "lab/x", kind: "local", difficulty: "easy", duration: "5 min", entry: "x" }),
    "local",
  );
  assert.equal(
    labKind({ path: "lab/x", kind: "walkthrough", difficulty: "easy", duration: "5 min", entry: "x" }),
    "walkthrough",
  );
});

test("labRecord shapes a machine-readable lab entry", () => {
  const record = labRecord(episodes[0]);
  assert.equal(record.id, "steel-mountain");
  assert.equal(record.lab.kind, "docker");
  assert.equal(record.walkthrough, null);
});

test("verifyEpisode rejects malformed ATT&CK ids and reference URLs", () => {
  const badTech = verifyEpisode(
    { ...episodes[0], techniques: [{ name: "x", attck: "BOGUS", tactic: "Impact" }] },
    allExist,
  );
  assert.equal(badTech.ok, false);
  assert.equal(badTech.checks.find((check) => check.name === "techniques").ok, false);

  const badRef = verifyEpisode(
    { ...episodes[0], references: [{ title: "x", url: "not-a-url" }] },
    allExist,
  );
  assert.equal(badRef.ok, false);
  assert.equal(badRef.checks.find((check) => check.name === "references").ok, false);
});

test("serializeEpisode carries lab kind and reset command", () => {
  const local = serializeEpisode({
    ...episodes[0],
    lab: {
      path: "lab/local",
      kind: "local",
      difficulty: "beginner",
      duration: "15 min",
      entry: "python3 attacker.py",
      check: "python3 check.py",
      reset: "python3 reset.py",
    },
  });
  assert.deepEqual(local.lab, {
    path: "lab/local",
    kind: "local",
    difficulty: "beginner",
    duration: "15 min",
    entry: "python3 attacker.py",
    check: "python3 check.py",
    reset: "python3 reset.py",
  });
  const docker = serializeEpisode(episodes[0]);
  assert.equal(docker.lab.kind, "docker");
  assert.equal(docker.lab.reset, null);
});

test("computeStats aggregates the fixture", () => {
  assert.deepEqual(computeStats(episodes), {
    casefiles: 3,
    published: 2,
    drafts: 1,
    techniques: 5,
    detections: 3,
    labs: 1,
  });
});

test("CLI --json output parses into the documented shape", () => {
  const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
  const call = (...args) =>
    execFileSync(process.execPath, [cli, ...args], { encoding: "utf8" });

  const list = JSON.parse(call("list", "--json"));
  assert.ok(Array.isArray(list));
  assert.ok(list.length > 0);
  assert.deepEqual(Object.keys(list[0]), JSON_KEYS);

  const show = JSON.parse(call("show", "steel-mountain", "--json"));
  assert.deepEqual(Object.keys(show), JSON_KEYS);
  assert.equal(show.id, "steel-mountain");

  const lab = JSON.parse(call("lab", "deus-group", "--json"));
  assert.equal(lab.id, "deus-group");
  assert.equal(lab.lab.kind, "local");
  assert.equal(lab.lab.reset, "python3 reset.py");

  const guide = JSON.parse(call("lab", "femtocell", "--json"));
  assert.equal(guide.lab.kind, "walkthrough");
  assert.equal(guide.walkthrough, "lab/femtocell/README.md");

  const labs = JSON.parse(call("labs", "--json"));
  assert.equal(labs.length, 5);
  assert.deepEqual(
    labs.map((row) => row.id).sort(),
    ["deus-group", "femtocell", "hello-friend", "steel-mountain", "zer0-day"],
  );
  const labsViaFlag = JSON.parse(call("lab", "--list", "--json"));
  assert.equal(labsViaFlag.length, 5);

  const report = JSON.parse(call("verify", "--json"));
  assert.equal(report.length, 5);
  assert.ok(report.every((row) => row.ok === true && Array.isArray(row.checks)));
});
