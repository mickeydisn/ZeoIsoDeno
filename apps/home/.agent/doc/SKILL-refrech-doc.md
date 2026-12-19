---
name: refresh-doc
description: Refreshes the module docs of ZeoIsoDeno (the /home/docs.html page, feature list of libs/ and iso-game/ in apps/home/web/docs/catalog.ts). Finds what changed in the code since the last refresh, updates only the modules touched, checks, then marks the docs up to date. Use it when someone says "refresh the doc", "update the docs", "is the doc up to date?", after a refactor or a new feature in libs/ or iso-game/, or when apps/home/tests/catalog_test.ts fails.
---

# Refresh the module docs

The docs page (`/home/docs.html`) has two parts:

| Part | Source | Refresh |
|---|---|---|
| Feature list (rules, modules, features, recipes) | `apps/home/web/docs/catalog.ts`, written by hand | **this skill** |
| File list (header comment, exports, lines of each file) | read from the code by `apps/home/moduleIndex.ts` (`GET /home/api/modules`) | automatic |

So the work is to keep `catalog.ts` true. Header comments of the source
files also show on the page: a file with no header comment shows none.

## 1. What changed since the last refresh

```sh
deno run --allow-read apps/home/.agent/doc/docChanges.ts
```

It compares every file of `libs/` and `iso-game/` with the hashes kept in
`apps/home/.agent/doc/last-refresh.json` (the last refresh) and prints the
added (A), modified (M) and deleted (D) files, grouped by the catalog module
that owns them. Works with or without commits.

- "No change": the docs are up to date. Say so and stop.
- "No stamp yet": review the whole catalog (step 2 for every module), then step 4.

## 2. Update the catalog, module by module

For each module in the report, read only the changed files (their header
comment and exports first; `deno run --allow-read apps/home/moduleIndex.ts`
prints all of them in one go), then edit its entry in `catalog.ts`:

- **New feature** (a new file or a new main export that does something new):
  add a `{ name, what, where }` line. `what` is one sentence on what it does,
  `where` the files to open first.
- **Changed feature**: fix its `what` or its `where`.
- **Deleted or moved file**: remove it from `where`, or point to the new place.
- **`(no module)`**: a new folder. Add it to the module that owns the job, or
  add a new `DocModule` in the right group (`path`, `title`, `role`, `imports`,
  `features`).
- **New rule or recipe** (a new `define*` helper, a new registry, a new
  import rule in `.agent/cleaner/`, `iso-game/.agent/AGENT.md` or the root
  `AGENT.md`): update `RULES` or `RECIPES`.
- A modified file whose job did not change (a fix, a refactor inside)
  needs no edit.
- A new file with no header comment: add a short one (`/** What it does. */`)
  at the top of that file, since the page shows it.

Style: English, short, one line per feature, no history ("now", "was").
Do not list every file: the page already does.

## 3. Check

```sh
deno test -A apps/home/tests       # every catalog path exists, every code folder has a module
deno check apps/home/web/docs.ts
```

Both must pass. Then, if the server runs (`deno task start`), open
http://localhost:8090/home/docs.html: the "Folders no module covers" section
must not show.

## 4. Mark the docs up to date

Only after step 3 passes:

```sh
deno run --allow-read --allow-write apps/home/.agent/doc/docChanges.ts --stamp
```

Then report in a few lines: the modules updated, the features added, changed
or removed, and anything left (e.g. a module whose role is unclear, to ask the
owner about).
