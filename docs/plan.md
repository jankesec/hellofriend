# Plan

Step-by-step plan for **hellofriend**. Each phase has an exit criterion;
nothing moves on until its criterion is met.

## Phase 0, Foundation (done)

- [x] One source of truth: `data/episodes.json`
- [x] Three surfaces: `site/`, `tool/` (hello CLI), `lab/`
- [x] Steel Mountain lab verified end-to-end
- [x] Editorial standards + fact-check template (`docs/`)

## Phase 1, Visual system (done)

- [x] Monochrome design system (#f5f5f4 on #050505), self-hosted fonts
- [x] Glitch hero, stats strip, numbered casefile list, grid texture
- **Exit:** build passes; pages render in the new system; no green remnants.

## Phase 2, Casefile production (done)

1. [x] `hello-friend`, weak Wi-Fi + OSINT + pretext
2. [x] `steel-mountain`, Modbus/BMS/HVAC lab
3. [x] `zer0-day`, the wiper (S1 finale): wiper vs ransomware, ATT&CK T1486/T1490
4. [x] `femtocell`, mobile/baseband, IMSI catcher
5. [x] `deus-group`, social engineering + account takeover + wire fraud

- **Exit:** five `published` + `verified` casefiles, each with at least one
  detection rule and a lab/walkthrough.

## Phase 3, Tool hardening (done)

- [x] `--json` output for `list` and `show`
- [x] `verify` + `stats` commands; `verify` validates paths, dates, ATT&CK id
      format, reference URLs, and casefile frontmatter ↔ JSON sync
- [x] Unit tests for the CLI and schema (19 `node:test` cases, fixture-based)
- [x] Installable bin: `npm link` in `tool/` exposes `hello`
- [x] `hello lab <id> --json` and `hello lab <id> --check --json` (debrief JSON)
- [x] Lab kinds: `docker`, `local`, `walkthrough`, all five casefiles wired
- [x] Root `package.json`: `npm test`, `npm run verify`, `npm run build`,
      `npm run check:links`, `npm run check`
- **Exit:** `npm test` green; `hello list --json` valid; CI runs both packages.

## Phase 4, Labs & browser simulators (done)

- [x] Container lab: `steel-mountain` (Modbus/TCP PLC + attacker)
- [x] Local lab: `deus-group` (bank ledger + forged transfer, no Docker)
- [x] In-browser simulators for all five casefiles (EN + TR): `/lab/<id>/` and
      `/tr/lab/<id>/`, steel-mountain, deus-group, hello-friend, zer0-day,
      femtocell. Each has a pure TS simulator, unit tests, a show briefing and
      a "what you will do" walkthrough
- [x] Lab index distinguishes browser, container, local and walkthrough labs
- [x] `hello lab <id> --check --json` provides a machine-readable debrief
- **Exit:** `site` tests + build + link check green; every casefile has a
  runnable page in both languages.

## Phase 5, Distribution (done)

Live on jankesec.com and public on GitHub. Canonical casefiles sync into
jankesec with `scripts/sync-casefiles.mjs` (`--check` drift guard in CI) and
the built browser labs sync to the same origin under `/lab/` and `/tr/lab/`.

- [x] `casefiles` collection in jankesec, synced from `content/casefiles/*.md`
- [x] `/casefiles/` section, `/casefiles/<id>/`, `/casefiles/rss.xml`
- [x] Nav, footer, sitemap, search index, series covers
- [x] Provenance and publishing-readiness checks extended to casefiles
- [x] `projects.json` entry and bilingual launch post
- [x] Public repository: https://github.com/jankesec/hellofriend
- [x] Per-casefile OG images (`/og/casefiles/<id>.png` on jankesec)

---

## Directional decisions (ask before doing)

1. New casefile order and scope.
2. Brand accent color, if you want a specific signature color.
3. Whether to self-host fonts or use system fonts (affects bundle size).
4. GitHub org/repo name for the eventual public release.
