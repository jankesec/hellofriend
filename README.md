# hellofriend

Sourced security casefiles that turn the attacks in *Mr. Robot* into real
techniques — a content site, a CLI, and a runnable lab, all fed from one data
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
# 1) Site (in-browser labs: /lab/steel-mountain/ and /lab/deus-group/, Turkish under /tr/lab/)
cd site
npm install
npm run dev        # http://localhost:4321
npm test           # simulator + CLI tests

# 2) CLI (zero dependencies, Node 22+; or `npm link` in tool/ for `hello`)
node tool/src/cli.ts list
node tool/src/cli.ts show steel-mountain
node tool/src/cli.ts lab deus-group --up        # local lab, no Docker
node tool/src/cli.ts lab deus-group --check     # prints the flag, then --reset
node tool/src/cli.ts lab steel-mountain --up    # Docker lab

# 3) Steel Mountain lab (Docker required)
cd lab/steel-mountain
docker compose up -d --build
docker compose exec attacker python /app/attacker/solve.py
```

## Labs

| Casefile | Lab | Runtime | Objective |
|---|---|---|---|
| `steel-mountain` | `lab/steel-mountain` | Docker (Modbus PLC + attacker) | Raise the HVAC setpoint to 32.0 °C and stop the fan |
| `deus-group` | `lab/deus-group` | Local Python only | Divert the Deus Group funds and lock the owners out |

`hello-friend`, `zer0-day`, and `femtocell` ship a walkthrough and a detection
rule without a container.

## Directories

| Path | Contents |
|---|---|
| `content/casefiles/` | Canonical casefile markdown (the submodule target for jankesec.com) |
| `data/episodes.json` | Casefile metadata, techniques, ATT&CK mapping, lab and detection paths |
| `site/` | Astro-based English content site |
| `tool/` | `hello` CLI: list, show, start/stop labs |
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

MIT — see `LICENSE`.
