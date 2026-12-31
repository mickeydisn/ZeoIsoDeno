# Checks

Checks of the code, the configs and the picture of the page. From the root of the repo:
`deno run -A --no-lock --no-check --config deno.json agent-tools/checks/<script> [arguments]` (`python3 agent-tools/checks/<script>` for `.py`).

## Configs and rules

| Script and arguments | What it does |
|---|---|
| `quests.ts` | quests against the rules, all ages: order, numbers, names, ids |
| `quarters.ts [--write]` | graphs of the growing quarters: what differs; `--write` writes them |
| `quarterLooks.ts <grow_id>...` | pictures and kits of quarters, writes `iso-config/` (not tried) |
| `formatMap.ts <map folder>` | puts the files of a map back into the stable writing |

## Drawings

| Script and arguments | What it does |
|---|---|
| `kitModels.ts` | voxel kit models replaced by a later one, or named nowhere |
| `fingerprint.ts --save <file>`, then `--compare <file>` | a hash of every drawing, the rules and placeables, to prove a refactor changed none (about 1 min) |
| `pixelShift.ts <save.json>` | do blocks shift against one another while walking; needs `pixelShift.py` (numpy, Pillow), own server and headless browser (about 2 min) |
| `pixelShift.py <case> <frame.png>...` | the comparison of frames, run by `pixelShift.ts` |

## Code and repo

| Script and arguments | What it does |
|---|---|
| `importGraph.py [prefix] [--unreached] [--json=]` | files nobody imports, unused exports, cycles |
| `duplicates.py [folders]` | identical functions, repeated helpers, cloned blocks |
| `moveFiles.ts [--dry] <map.json>` | moves files from a JSON map and rewrites every path that names them |
| `agentTools.ts` | checks the links, paths, headers and index of agent-tools |
