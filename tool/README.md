# hello CLI

Reads `data/episodes.json` — the same source the site and labs use.

```bash
node tool/src/cli.ts list
node tool/src/cli.ts show steel-mountain
node tool/src/cli.ts lab deus-group --up
node tool/src/cli.ts lab deus-group --check
node tool/src/cli.ts verify
```

Install it as a global `hello` command:

```bash
cd tool && npm link      # then: hello list
```

- Zero dependencies; Node 22+ required.
- Lab kinds: `docker` (Compose, e.g. `steel-mountain`), `local` (scripts in
  place, e.g. `deus-group`) and `walkthrough` (guide-only, e.g. `femtocell`).
- `--up` / `--check` / `--reset` / `--down` depend on the lab kind;
  `hello lab <id>` prints which commands apply.
- Machine-readable output: `hello lab <id> --json` returns the lab record,
  and `hello lab <id> --check --json` returns `{ id, command, ok, exitCode, output }`
  for debrief tooling.
- `hello verify` checks files, dates, ATT&CK id format (`T\\d{4}`), reference
  URLs, and that each casefile's frontmatter (`verified`, `verifiedDate`,
  `attack`) matches `data/episodes.json`.
- Disable color with `NO_COLOR=1`.
