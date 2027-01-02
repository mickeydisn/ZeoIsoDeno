---
name: update-mayor
description: Use for any change to the city mayor (libs/engine/game/mayor, its configs in mayor.json) and for any report of a full test round - separates the coding from the test games, played in one fixed round and reported in one fixed table.
---
# Update the mayor

Use for any change to the mayor or report of a round. This loop is about reaching age 7 (12 games on 12 lands);
how towns look is the 3-game loop of [town-council](town-council.md).

One mayor (`libs/engine/game/mayor/`, README there), several configs (`iso-config/game-rules/mayor.json`), the same
in the game and in simulations. How it works: `documents/maire-structure.md`. What was tried:
`documents/maire-memoire.md`. What the owner wants: [mayor](../memory/mayor.md).

In the game he also advises: a new action of his needs its task in `cityMayor/task.ts` and its words (`mayor_do_*`, `mayor_why_*`).

**Goal (owner, 31/12/2026): every game reaches age 7, without help.** Speed is reported, never optimised.
`demand.spare` (margin of inhabitants) is always 10. No game rule, price or balance changes for the mayor's sake.

Loop, until 12 out of 12: round of 12 games → which towns stopped → cause proved on the save → one general rule →
stopped towns resumed → new round on 12 **new** lands. The lead does every phase by script or command, without
guessing or sending an agent to search; only phase 3 may go to one agent. No commit before the proof.

All commands start with `deno run -A --no-check agent-tools/mayor/`.

## 1. Cause
- `play/goalRound.ts --read <round>`: who stopped, when, on what. `read/diagnose.ts <round> [--block=<n>]`: why.
- `read/history.ts <save> [--item=a,b|--log|--around=<action> --item=<id>]`: made, used, ordered over time.
- `read/minesOf.ts <round>` (mines and their deposits); `read/powerOf.ts <save>` (machines without current).
- Compute the figure that explains the stop before writing code; if no script can, extend one.
- Suspects, in order: mayor and game measure differently (reach, room, stock); a refused action asked for ever;
  something kept aside for a need that waits for it. A refusal saying "nothing to do" is itself a fault.

## 2. Circle check (even for a small fix), in `documents/maire-memoire.md`
1. Same theme there twice: no third fix, find the shared cause.
2. Two writers of one thing (posts, stop figure, priority, quarters): first make one.
3. A figure coming from what the mayor just caused is a loop: take it from the goals.
4. An "except when", or a rule that undoes another, is the sign of a circle.
5. Add the line (theme, change, problem); effect and verdict after the round. A loss is undone, not patched.

## 3. Code
One general rule (wish, lever or setting), never an exception for a good, block, land or age. If the player has an
action for it, the mayor uses it. A coder gets: cause with figures, files, rule wanted, the checks, about 10 calls
and 15 minutes; it plays no full game and says what it did not verify.

Checks, in one command, before any commit:
- `check/frozen.ts` (towns once blocked). The old towns were removed on 01/01/2027: until a town blocks again and is
  frozen, it says "aucune ville gelée".
- `T=($(ls libs/engine/game/tests/mayor_*test.ts)); deno test -A --no-check --reporter=dot --parallel $T` (no `--` before `$T`)
- `deno task check`, `deno task configs:check`
- tidying only: `check/moments.ts --minutes=6 --out=<folder>` before, `--against=<folder>` after: same orders.
- speed, once a change touches the simulation or the mayor's think: `perf/timeAll.ts .` on the tree, then the same on a
  `git archive HEAD` export (never a checkout), one after the other: bench, 15 mayor tests, other engine tests, moments,
  and 120 game minutes on three lands (`--minutes=`). Compare the wall seconds per game minute. Ten to twelve minutes.

## 4. Proof

**Never whole games to try a change** (owner, 01/01/2027). In this order, stop as soon as there is no effect:
`play/slices.ts <folder> <round>... --n=18 --days=2` then `--against=<folder>` (same draw, both codes); an effect: `--n=10 --days=10`;
a whole round only to confirm what is kept. A change of foresight starts from `age<N>.json` saves (`play/ageWindows.ts`).
Look at the trials already written down (`games/*/journal.md`, reports) before replaying one.

Resume the stopped town from its block, and from the start of its age (`age6.json`), side by side:
`play/longGame.ts <land> <new folder> --from=<round>/<town>/fin.json --mayor=builder --blocked=0 --stuck=3 --lastAge=6 --minutes=180`
Past the block: commit, one per change. A resumed save keeps the mayor's old memory: only a round proves a new game.

## 5. Round and report
1. Commit first (`commit.txt` records it), and do not edit the mayor while it runs.
2. `play/drawLands.ts <lands.json>`: 12 new lands, 3 of each sort, not those of the last round.
3. A round only when the owner asks for it (01/01/2027; else no trial over 5 minutes). In the background, 30 to 50 min: `caffeinate -i deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/play/goalRound.ts <lands.json> agent-tools/mayor/games/runs/tournee-<n>` (else a closed Mac sleeps).
4. `goalRound.ts` writes the report page of the round by itself. Add your words to it:
   `read/roundReport.ts <round> [<last round>] --notes=<file.md>`. Report in French: n out of 12, the table of `--read`, one line per stopped town (cause, next step). Long table,
   if asked: `read/roundTable.ts <round> [<last round>]`.
5. Effect and verdict in the memory. A solved town joins the frozen towns with the invariant that would have shown
   it. Propose older rounds for deletion to the owner (not in Git);
   `runs/metiers-6cartes-2027-01-02` is the reference and is kept.

## Traps
- One game more "to be sure" makes a task last an hour. No sweeps of settings.
- Look at what comes back in several towns, not only the last spectacular block.
- One setting varies by up to 90 minutes by chance: never compare speeds on one game per land.
- `longGame.ts` reads the code when it starts: a town started before an edit does not test it.

## The report page
`goalRound.ts` writes `rounds/<round>.html` and renews the index. To add your words:
`deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/roundReport.ts <round> [<last>] --notes=<file.md>`.
The plan of a town (`mayor/plan/page.ts`) has its own page, `plans/`.
Rules of every report (one page, older one archived, the words of the agent in the violet frame): [notebook](../notebook/skill.md).
