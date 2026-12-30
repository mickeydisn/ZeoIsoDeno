---
name: refonte-ages
description: Use for the design of the seven ages - change the draft rules, remake the design pages, or write the draft into the game rules.
---
# Refonte ages tools

## When to use / not
- Use for design work in `documents/refonte-ages/`.
- The game rules are already written from it: do **not** rerun `brancher.ts` without the owner's yes, it
  overwrites `iso-config/game-rules/`.

## Commands (`deno run -A --no-check --config deno.json agent-tools/refonte-ages/...`, none tried: they all write)
| Script | Reads | Writes |
|---|---|---|
| `modifier.ts` | `documents/refonte-ages/avant/` | `regles/` and `regles/changements.json` |
| `generer.ts` | `regles/` | pages, icons and some JSON in `documents/refonte-ages/` |
| `brancher.ts` | `regles/`, `avant/` | **`iso-config/game-rules/`** |
| `equilibre.ts [folder]` | game rules | **`iso-config/game-rules/`**, or the folder given |

`mecaniques.ts` is the source of what each block does; `simuler.ts`, `gisements.ts`, `regles.ts`, `modele.js`
are used by `generer.ts`. To try a balance change safely: `equilibre.ts <folder>` with a copy of the rules,
then `REGLES=<folder>` with the simulations.

## Memory
`documents/refonte-ages/`: `index.html`, `contrat.md`, `commerce.md`, `regles/changements.json` (each change
and why). Plan: `apps/home/.agent/big-plan-equilibre/plan.json`. Decisions: `../memory/rules-and-balance.md`.

## Pitfalls
- Hand edits of `iso-config/game-rules/` made since may be lost by `brancher.ts`: compare with `git diff`.
- `type errors` in `generer.ts` and `brancher.ts`: run with `--no-check`.

## Hand back
The files changed, `deno task rules:analyze` result, open design questions.
