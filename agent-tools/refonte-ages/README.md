# Refonte ages

Design tools of the seven-age rework; pages and data stay in `documents/refonte-ages/`. Some write `iso-config/game-rules/`: read [../skills/refonte-ages.md](../skills/refonte-ages.md) first.

| Path | Purpose | Command | State |
|---|---|---|---|
| `modifier.ts` | applies the rework to a copy of the rules | `deno run -A --no-check --config deno.json agent-tools/refonte-ages/modifier.ts` | not tried |
| `generer.ts` | remakes the pages of `documents/refonte-ages/` | `deno run -A --no-check --config deno.json agent-tools/refonte-ages/generer.ts` | not tried |
| `brancher.ts` | writes the rework into the game rules (done once) | `deno run -A --no-check --config deno.json agent-tools/refonte-ages/brancher.ts` | not tried |
| `equilibre.ts` | balance settings written into the rules | `deno run -A --no-check --config deno.json agent-tools/refonte-ages/equilibre.ts [folder]` | not tried |
| `mecaniques.ts` | what each quarter block brings | imported | not tried |
| `regles.ts, simuler.ts, gisements.ts` | read rules, play a game in 10 s steps, deposits | imported | not tried |
| `modele.js, textes.json, robot.json, images.json` | model and data of generer.ts | imported | not tried |
