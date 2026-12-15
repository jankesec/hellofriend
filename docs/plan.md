# Plan

Step-by-step plan for **hellofriend**. Each phase has an exit criterion;
nothing moves on until its criterion is met.

## Phase 0 — Foundation (done)

- [x] One source of truth: `data/episodes.json`
- [x] Three surfaces: `site/`, `tool/` (hello CLI), `lab/`
- [x] Steel Mountain lab verified end-to-end
- [x] Editorial standards + fact-check template (`docs/`)

## Phase 1 — Visual system (done)

- [x] Monochrome design system (#f5f5f4 on #050505), self-hosted fonts
- [x] Glitch hero, stats strip, numbered casefile list, grid texture
- **Exit:** build passes; pages render in the new system; no green remnants.

## Phase 2 — Casefile production

Order (each is a full sourced casefile with a detection rule):

1. [x] `hello-friend` — complete to `published` (weak Wi-Fi + OSINT + pretext)
2. [x] `5/9` — the wiper (S1 finale): ransomware/wiper mechanics, ATT&CK mapping
3. [x] `femtocell` — mobile/baseband, IMSI catcher (research first)
4. [x] `deus-group` — social engineering + account takeover + wire fraud

- **Exit:** four `published` + `verified` casefiles, each with at least one
  detection rule and a lab or a documented walkthrough.

## Phase 3 — Tool hardening

- [x] Add `--json` output for `list` and `show` (scriptable)
- [x] `verify` + `stats` commands
- [x] Unit tests for the data schema (15 node:test cases, fixture-based)
- [x] Package as an installable bin (`npm i -g` or a single binary) — `npm link` in `tool/` exposes `hello`
- **Exit:** `npm test` green; `hello list --json` returns valid JSON.

## Phase 4 — Lab ecosystem

- [x] Second lab: deus-group payment/wire fraud (bank ledger + forged transfer)
- [ ] Scoring + a machine-readable debrief report per lab
- **Exit:** two labs, both verified on a clean machine, both with detections.

## Phase 5 — Distribution

See `docs/jankesec-integration.md` for the full plan. Locked decisions:
`/casefiles/` section, EN-only, git-submodule content sharing, keep both sites.

- [x] Publish the canonical casefile schema (in hellofriend)
- [ ] Add a hidden `casefiles` collection in jankesec (gated by `publication.json`)
- [ ] Git submodule: `hellofriend/content/casefiles/*.md` → `src/content/casefiles/`
- [ ] Nav + RSS + sitemap + OG covers for `/casefiles/`
- [ ] Wire provenance + `check:*` pipeline for the new section
- [ ] `projects.json` entry + announcement post + launch
- **Exit:** casefiles reachable from jankesec.com; RSS valid; repo public.

---

## Directional decisions (ask before doing)

These are the points where I will stop and ask rather than assume:

1. New casefile order and scope (before starting Phase 2 items).
2. Brand accent color, if you want a specific signature color.
3. Whether to self-host fonts or use system fonts (affects bundle size).
4. GitHub org/repo name for the eventual public release.
