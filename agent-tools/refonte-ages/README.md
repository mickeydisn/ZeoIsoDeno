# Refonte ages

Design tools of the seven-age rework; pages and data stay in `documents/refonte-ages/`. Some write `iso-config/game-rules/`: read [../skills/refonte-ages.md](../skills/refonte-ages.md) first.

| Path | Purpose | Command | Opinion | State |
|---|---|---|---|---|
| `modifier.ts` | applies the rework to a copy of the rules | `deno run -A --no-check --config deno.json agent-tools/refonte-ages/modifier.ts` | keep | not tried |
| `generer.ts` | remakes the pages of `documents/refonte-ages/` | `deno run -A --no-check --config deno.json agent-tools/refonte-ages/generer.ts` | keep | not tried |
| `brancher.ts` | writes the rework into the game rules (done once) | `deno run -A --no-check --config deno.json agent-tools/refonte-ages/brancher.ts` | probably useless | not tried |
| `equilibre.ts` | balance settings written into the rules | `deno run -A --no-check --config deno.json agent-tools/refonte-ages/equilibre.ts [folder]` | keep | not tried |
| `mecaniques.ts` | what each quarter block brings | imported | keep | not tried |
| `regles.ts, simuler.ts, gisements.ts` | read rules, play a game in 10 s steps, deposits | imported | keep | not tried |
| `modele.js, textes.json, robot.json, images.json` | model and data of generer.ts | imported | keep | not tried |
