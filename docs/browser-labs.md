# Browser labs

Every casefile has an interactive simulator that runs entirely in the browser:
no install, no Docker, no network. The same pure TypeScript core also powers
the unit tests, so the pages and the tests agree on every state transition.

## Routes

| Casefile | English | Turkish |
|---|---|---|
| `steel-mountain` | `/lab/steel-mountain/` | `/tr/lab/steel-mountain/` |
| `deus-group` | `/lab/deus-group/` | `/tr/lab/deus-group/` |
| `hello-friend` | `/lab/hello-friend/` | `/tr/lab/hello-friend/` |
| `zer0-day` | `/lab/zer0-day/` | `/tr/lab/zer0-day/` |
| `femtocell` | `/lab/femtocell/` | `/tr/lab/femtocell/` |

The index lives at `/lab/` (English) and `/tr/lab/` (Turkish).

## Layout

```
site/src/lib/<lab>-sim.ts        pure state machine, no DOM, no imports
site/src/components/<Lab>Lab.astro  UI, terminal, briefing, status panel
site/src/pages/lab/<id>.astro       thin EN wrapper (Base + component)
site/src/pages/tr/lab/<id>.astro    thin TR wrapper (Base lang="tr" + component)
site/test/<lab>-sim.test.mjs     node:test unit tests for the state machine
```

Shared UI pieces: `site/src/components/LabNav.astro` adds previous/next/all
labs links to every lab page.

## Simulator contract

Each simulator module exports:

- `createInitialState()` returning a fresh clone of the initial state.
- `runCommand(raw, state)` returning `{ lines: string[], state, clear?: boolean }`.
  Commands never mutate the input state; they return the next state.
- Helpers used by the panel (`formatTemp`, `money`, `checkState`, ...).

Command output stays in technical English on both language versions (it mimics
a real terminal). UI chrome, briefing, status labels, cards and quick buttons
are localized through the `copy` object in each component and passed to the
client script as JSON (`<script type="application/json" id="...-i18n">`).

## Page anatomy

1. Language switch EN / TR and back link to `/lab/` or `/tr/lab/`.
2. `h1` and lead paragraph.
3. Briefing card: "Where it happens in the show" and "What you will do here"
   with numbered command chips.
4. Interactive terminal with a status panel and a step checklist.
5. Quick command buttons.
6. Debrief panel, hidden until the flag is captured: elapsed time, command
   count, completed steps, a lab-specific defender signal, a copy-result
   button that copies a short shareable summary, and a hint to reset.
7. "What you just did" cards (technique, real precedent, detection/defense).
8. Collapsible local lab instructions and disclaimer.
9. `LabNav` at the bottom of the page.

## Adding a lab

1. Write `site/src/lib/<lab>-sim.ts` and its `node:test` file in `site/test/`.
2. Create `site/src/components/<Lab>Lab.astro` from an existing component and
   keep its `copy` object in both languages.
3. Add the two thin pages under `site/src/pages/lab/` and `site/src/pages/tr/lab/`.
4. Add the routes to `site/src/pages/lab/index.astro`, `site/src/pages/tr/lab/index.astro`,
   `site/src/pages/sitemap.xml.js` and the `LABS` array in `site/test/dist.test.mjs`.
5. Run `npm test`, `npm run build` and `npm run check:links` from the repo root.
