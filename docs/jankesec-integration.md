# jankesec.com integration plan

How **hellofriend** (open-source repo) becomes part of **jankesec.com** (the
authoritative publication surface) without forking the editorial discipline
either side already has.

## 0. Current state

**hellofriend** — open-source repo:
`site/` (Astro demo) + `tool/` (hello CLI) + `lab/` + `data/episodes.json`.
English-only. Each casefile is fully sourced (`verified`, ATT&CK, CWE,
references, detection rules, lab or walkthrough).

**jankesec.com** — private Astro monolith (`Documents/01_Projects/jankesec`):
- Content collections: `blog`, `research` (strict zod schemas, `provenance`
  owner-/source-reviewed, `sourceReviewedAt`, `draft` gate, `series`).
- EN + TR i18n with parity and translation-drift checks.
- `projects.json` (public projects carry `url` + `writeup`), `cves/`, `topics/`,
  RSS + sitemap + OG covers, and a `check:*` pre-publish pipeline.

## 1. Principles

1. **One canonical source** for casefiles — hellofriend owns the markdown and
   the schema.
2. **jankesec.com is the publication surface** (SEO, authority, cross-links,
   the project page).
3. **hellofriend repo is the open-source product** (demo site, CLI, labs).
4. **Reuse jankesec's checks** — provenance, editorial, publishing, links —
   never re-implement them.

## 2. How content is shared (decision)

| Option | How | Pros | Cons |
|---|---|---|---|
| **A. Submodule / sync** (recommended) | hellofriend keeps `content/casefiles/*.md`; jankesec imports it at build via a git submodule or a `sync` script into `src/content/casefiles/` | One source, no drift, both build from same markdown | Needs a sync step and submodule hygiene |
| B. npm package | publish casefiles + schema as `@jankesec/hellofriend-content`; jankesec depends on it | Clean dependency, versioned | More moving parts for quick edits |
| C. Dual-maintain | copy markdown into both repos | None | Drift guaranteed |

Recommend **A** (submodule), with B as a later upgrade when the casefile set
is stable.

**Decided:** A — git submodule. `hellofriend/content/casefiles/*.md` is
canonical; jankesec pulls it in at build into `src/content/casefiles/`.

## 3. Section & routing on jankesec.com

- New collection `casefiles` + section `/casefiles/` and `/casefiles/<id>/`.
  **Decided:** route is `/casefiles/`.
- Nav: add "Casefiles" (between Posts and Research).
- Register hellofriend in `projects.json` (public, `url` → GitHub repo,
  `writeup` → the casefiles index).
- RSS feed `casefiles/rss.xml` (mirror the `research/rss.xml.js` pattern).
- Sitemap inclusion; OG cover images through the existing `images:covers`
  pipeline.

## 4. Schema mapping (hellofriend → jankesec)

Define one canonical casefile frontmatter in hellofriend. jankesec's
`casefiles` collection adopts it and adds the site's own gates.

| hellofriend | jankesec `casefiles` | Notes |
|---|---|---|
| `title`, `description`, `date` | `title`, `description`, `pubDate` | direct |
| `season`, `episode` | new `season`, `episode` | casefile-only |
| `tags` | `tags` | must use `CONTENT_TAGS`; add `ics`, `building-automation`, `social-engineering`, `wiper` |
| `attack[]` | new `attack[]` | regex `T\d{4}` |
| `cwe[]` | `weaknesses[]` | reuse `research`'s `CWE-\d+` |
| `verified` + `verifiedDate` | `provenance.status: "owner-reviewed"` + `sourceReviewedAt` | gate `published` on this |
| `references[]` | `provenance.references[]` | URLs |
| `lab`, `walkthrough`, `detections[]` | new fields | rendered in the casefile layout |
| `draft` | `draft` | same |
| — | `series: { name: "hellofriend", part, total }` | group the casefiles |

## 5. Editorial pipeline wiring

- Extend `check:content`, `check:editorial`, `check:publishing`, `check:links`
  to cover `casefiles`.
- A casefile cannot be `published` without `provenance.status: owner-reviewed`
  — this is how hellofriend's `verified` maps onto the existing gate.
- Wire `check:locale` parity **only if** we translate (see §8).

## 6. Cross-linking & discovery

- Casefile page sidebar links to the GitHub repo, the CLI install, and the lab.
- Project page `/projects/hellofriend` aggregates repo, CLI, labs, and the
  casefile index.
- Each casefile links back to hellofriend's standalone demo and `hello CLI`.

## 7. Phased rollout

**Phase A — data contract**
- [ ] Publish the canonical casefile schema (in hellofriend).
- [ ] Add `casefiles` collection in jankesec, hidden behind `publication.json`.

**Phase B — content sync**
- [ ] Submodule or sync script brings `content/casefiles/*.md` in.
- [ ] Import the 3 existing casefiles; add nav, RSS, sitemap, covers.

**Phase C — pipeline**
- [ ] Wire checks, provenance, and Playwright tests for the new section.

**Phase D — launch**
- [ ] Flip the publication flag; add `projects.json` entry.
- [ ] Announcement post (`blog`, format `project`) + redirects if any.

## 8. Decisions (locked)

| Decision | Choice |
|---|---|
| Route/name | `/casefiles/` (new section) |
| Language | EN-only for now; exempt the section from locale-parity checks |
| Content sharing | git submodule (`hellofriend/content/casefiles/*.md` → `src/content/casefiles/`) |
| Standalone site | Keep both: hellofriend demo + jankesec.com as the publication surface |

These supersede the options discussed above.
