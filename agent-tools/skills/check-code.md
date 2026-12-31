---
name: check-code
description: Use before you report any code change - types, module imports, tests of the area, configs.
---
# Check the code

Use after every code change. Not the full suite: once, at the end of a batch, by one agent.

## Commands
| Command | Does |
|---|---|
| `deno test -A --no-check --reporter=dot <files>` | the test files of your change, by name |
| `deno test -A --no-check --reporter=dot libs/tests/structure_test.ts libs/tests/no_3d_test.ts` | imports, 2D free of 3D |
| `deno task check [app...]` | types of the server and of each app page (about 3 min for all) |
| `deno check --no-lock <file.ts>` | one script (`agent-tools/` is not in `task check`) |
| `deno task configs:check` | all of `iso-config/` |
| `deno run --allow-read --no-lock .agent/cleaner/check-deps.ts` | module import rules (`--all`, `-v`) |
| `deno task building:check <ids> [--seeds 40]` | building configs; name the ids, all takes over 5 min |
| `deno run -A --no-lock --no-check --config deno.json agent-tools/checks/fingerprint.ts --save <file>` (before), `--compare <file>` (after) | a refactor changed no drawing, rule or placeable (about 1 min) |
| `deno run --no-lock --allow-read agent-tools/checks/quarters.ts` | quarter graphs that differ (`--write` + `--allow-write=./iso-config` writes) |
| `deno run -A agent-tools/checks/quarterLooks.ts <grow_id>...` | **writes** pictures and kits in `iso-config/` |
| `python3 agent-tools/checks/importGraph.py [prefix]`, `python3 agent-tools/checks/duplicates.py` | unused files and exports, cycles, copies |
| `deno task pages` | every page opens (needs `deno task start`, a browser) |
| `deno task test` | full suite ([tests](../memory/tests.md)) |

## Traps
- Never run a whole test folder (one test holds a core for minutes): name the files.
- Some tests may fail before your change: run the same file on the untouched code, or ask the lead.
  Seen: `no_3d_test` (demo-dungeon), `docs_folders_test` (mayor folders), 30/12.
- Other sessions may be editing: check `git status` before you blame your change.
- A new module folder goes in the catalogue `apps/home/web/docs/catalog.ts` (`apps/home/tests/catalog_test.ts`).
  Import rules and guard tests: `AGENT.md`; where a file goes: `.agent/cleaner/SKILL-clean-structure.md`.

## Hand back
Command, pass/fail counts, which failures are yours. No logs.
