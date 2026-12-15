# Casefile schema

The canonical frontmatter contract for `content/casefiles/*.md`. hellofriend
owns this schema; jankesec.com adopts it in its own `casefiles` collection.

## Frontmatter fields

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | string | yes | Display title |
| `description` | string | yes | Used for meta description and listings |
| `season` | number | yes | Season number |
| `episode` | string | no | Episode ID, e.g. `eps1.4_3xpl0its.wmv` |
| `date` | date | yes | Publication date |
| `tags` | string[] | no | Subject tags |
| `draft` | boolean | no | Default `false`; unpublished until `published` |
| `verified` | boolean | no | Claims have passed fact-check |
| `verifiedDate` | string | no | `YYYY-MM-DD` |
| `attack` | string[] | no | ATT&CK IDs, `T\d{4}` (Enterprise or ICS) |
| `cwe` | string[] | no | `CWE-\d+` |

## jankesec.com mapping

| hellofriend | jankesec `casefiles` |
|---|---|
| `title`, `description`, `date` | `title`, `description`, `pubDate` |
| `season`, `episode` | `season`, `episode` |
| `tags` | `tags` (from `CONTENT_TAGS`) |
| `attack[]` | `attack[]` |
| `cwe[]` | `weaknesses[]` |
| `verified` + `verifiedDate` | `provenance.status: owner-reviewed` + `sourceReviewedAt` |
| `references` (in body) | `provenance.references[]` |
| `draft` | `draft` |
| — | `series: { name: "hellofriend", part, total }` |

## Invariants

- `verified: true` requires a populated `verifiedDate`.
- A casefile cannot be `published` on jankesec.com without
  `provenance.status: owner-reviewed` (the mapped form of `verified`).
- `attack` and `cwe` values must be real, resolvable IDs; they render as links.

## Body structure

The casefile body follows `docs/editorial-standards.md` §6: TL;DR, The scene,
The reality, Attack chain, Detection, Defense, Lab/walkthrough, References,
Verification.
