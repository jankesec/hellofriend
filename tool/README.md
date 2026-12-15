# hello CLI

Reads `data/episodes.json` — the same source the site and labs use.

```bash
node tool/src/cli.ts list
node tool/src/cli.ts show steel-mountain
node tool/src/cli.ts lab steel-mountain --up
```

- Zero dependencies; Node 22+ required.
- `--up` / `--down` run Docker Compose inside the lab directory.
- Disable color with `NO_COLOR=1`.
