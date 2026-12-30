---
name: check-code
description: Use before you report any code change - types, module imports, tests of the area, configs.
---
# Check the code

## When to use / not
- After every code change. Not the full suite: once, at the end of a batch, by one agent.

## Commands
| Command | Does | State |
|---|---|---|
| `deno task configs:check` | **check the configs**: all of `iso-config/` | not tried |
| `deno task check [app...]` | types of the server and of each app page | tried, about 3 min for all |
| `deno check --no-lock <file.ts>` | one script (`agent-tools/` is not in `task check`) | tried |
| `deno run --allow-read --no-lock .agent/cleaner/check-deps.ts` | module import rules (`--all`, `-v`) | tried, 0 s |
| `deno test -A --no-check --reporter=dot <files>` | the test files of your change, by name | tried |
| `deno test -A --no-check --reporter=dot libs/tests/structure_test.ts libs/tests/no_3d_test.ts` | imports, 2D free of 3D | tried |
| `deno task building:check [ids] [--seeds 40]` | every building config | tried: over 5 min of CPU for all, stopped; name the ids |
| `deno run -A --no-lock --no-check --config deno.json agent-tools/checks/fingerprint.ts --save <file>` (before), `--compare <file>` (after) | refactor changed no drawing, rule or placeable | tried, about 1 min |
| `deno run --no-lock --allow-read agent-tools/checks/quarters.ts` | quarter graphs that differ (`--write` + `--allow-write=./iso-config` writes) | tried, 0 s |
| `deno run -A agent-tools/checks/quarterLooks.ts <grow_id>...` | **writes** pictures and kits in `iso-config/` | not tried |
| `python3 agent-tools/reports/importGraph.py [prefix]`, `duplicates.py` | unused files and exports, cycles, copies | tried, seconds |
| `deno task pages` | every page opens (needs `deno task start`, a browser) | not tried |
| `deno task test` | full suite | not tried |

## Memory
`AGENT.md` (import rules and guard tests), `.agent/cleaner/SKILL-clean-structure.md`,
catalogue of features `apps/home/web/docs/catalog.ts` (add new module folders, `apps/home/tests/catalog_test.ts` checks it).

## Pitfalls
- Some tests failed before your change. Run the same file on the untouched code, or ask the lead for the
  list; on 30/12: `no_3d_test` (demo-dungeon) and `docs_folders_test` (mayor folders).
- Never run a whole test folder: `apps/game-rules/tests/full_game_test.ts` holds a core for minutes.
- Other sessions may be editing: check `git status` before you blame your change.

## Hand back
Command, pass/fail counts, which failures are yours. No logs.
