# hellofriend

[![CI](https://github.com/jankesec/hellofriend/actions/workflows/ci.yml/badge.svg)](https://github.com/jankesec/hellofriend/actions/workflows/ci.yml)
[![Live casefiles](https://img.shields.io/badge/live-jankesec.com%2Fcasefiles-111111)](https://jankesec.com/casefiles/)

Sourced Mr. Robot casefiles, five browser labs in English and Turkish, and a zero-dependency CLI. The casefiles and labs are published at [jankesec.com/casefiles](https://jankesec.com/casefiles/) and [jankesec.com/lab](https://jankesec.com/lab/).

Sourced security casefiles that turn the attacks in *Mr. Robot* into real
techniques, a content site, a CLI, and a runnable lab, all fed from one data
source.

> Educational use only. Labs run in your own isolated environment and never
> touch a real system.

## One source, three surfaces

```
data/episodes.json  ──►  site/   (Astro static site with casefiles)
        │
        ├──────────►  tool/   (hello CLI: show a casefile, start a lab)
        │
        └──────────►  lab/    (Docker-isolated scenarios)
```

Canonical casefile prose lives in `content/casefiles/*.md` (see
`docs/casefile-schema.md`). `data/episodes.json` is the machine-readable
metadata mirror.

## Quick start

```bash
# 1) Site: browser labs under /lab/<id>/ (TR: /tr/lab/<id>/), see docs/browser-labs.md
cd site
npm install
npm run dev        # http://localhost:4321

# 2) CLI (zero dependencies, Node 22+; or `npm link` in tool/ for `hello`)
node tool/src/cli.ts list
node tool/src/cli.ts show steel-mountain
node tool/src/cli.ts lab deus-group --up        # local lab, no Docker
node tool/src/cli.ts lab deus-group --check     # prints the flag, then --reset
node tool/src/cli.ts lab steel-mountain --up    # Docker lab
node tool/src/cli.ts lab deus-group --check --json   # debrief JSON
node tool/src/cli.ts verify                     # files, ids, casefile sync

# 3) Checks (from the repo root)
npm test           # tool + site tests
npm run check      # verify + style guard + tests + site build + link check + browser E2E
```

## Labs

Every casefile has an in-browser simulator (EN + TR) at `/lab/<id>/`; two also
ship runnable local labs.

| Casefile | Browser lab | Local lab | Objective |
|---|---|---|---|
| `steel-mountain` | `/lab/steel-mountain/` · `/tr/lab/steel-mountain/` | `lab/steel-mountain` (Docker: `pymodbus` PLC + attacker) | Raise the HVAC setpoint to 32.0 °C and stop the fan |
| `deus-group` | `/lab/deus-group/` · `/tr/lab/deus-group/` | `lab/deus-group` (Python, no Docker) | Divert the Deus Group funds and lock the owners out |
| `hello-friend` | `/lab/hello-friend/` · `/tr/lab/hello-friend/` | manual walkthrough (`aircrack-ng`) | Capture the WPA2 handshake, crack the passphrase, capture the flag |
| `zer0-day` | `/lab/zer0-day/` · `/tr/lab/zer0-day/` | scratch script `lab/zer0-day/wiper.py` | Encrypt the records, destroy the key, verify the wiper |
| `femtocell` | `/lab/femtocell/` · `/tr/lab/femtocell/` | passive walkthrough (`gr-gsm` / annotated sample) | Identify the rogue base station among passive cell broadcasts |

## Directories

| Path | Contents |
|---|---|
| `content/casefiles/` | Canonical casefile markdown (the submodule target for jankesec.com) |
| `data/episodes.json` | Casefile metadata, techniques, ATT&CK mapping, lab and detection paths |
| `site/` | Astro site: casefiles, EN/TR browser labs, 404, sitemap, OG image |
| `tool/` | `hello` CLI: list, show, start/check labs, JSON/debrief, verify |
| `lab/` | Docker Compose scenarios, detection rules, debrief |
| `docs/` | Editorial standards, fact-check template, schema, plan, jankesec integration |

## Editorial standard

Every casefile is fully sourced: plot claims cite the episode or a reputable
secondary, technical claims cite specs/ATT&CK/CWE, and real-world incidents
cite primary reporting. See `docs/editorial-standards.md` and
`docs/fact-check.md`.

## jankesec.com integration

Casefiles publish on jankesec.com under `/casefiles/` (EN-only), consumed from
this repo via a git submodule. See `docs/jankesec-integration.md`.

## Roadmap

See `docs/plan.md`.

## Naming note

"Mr. Robot" and "fsociety" are trademarks. This is a fan/research project that
references the show without using its marks as its own brand.

## License

MIT, see `LICENSE`.
