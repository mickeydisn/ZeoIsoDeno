---
name: update-mayor
description: Use for any change to the city mayor (libs/engine/game/mayor, its configs in mayor.json) and for any report of a full test round - separates the coding from the test games, played in one fixed round and reported in one fixed table.
---
# Update the mayor

One mayor (`libs/engine/game/mayor/`, README there), several configs (`iso-config/game-rules/mayor.json`), the same in the
game and in simulations. How it works today: `documents/maire-structure.md`. What was tried: `documents/maire-memoire.md`.

**The goal (owner, 31/12/2026): every game reaches age 7, without help.** Speed is reported, never optimised. The margin of
inhabitants (`demand.spare`) is always 10. No game rule, price or balance is changed for the mayor's sake.

The loop: round of 12 games → which towns stopped → cause proved on the save → one general rule → the stopped towns resumed
→ a new round on 12 **new** lands. Until 12 out of 12.

| Phase | Who | Never |
|---|---|---|
| 1. Cause | the lead, by script | starts from a guess, or sends an agent to search |
| 2. Circle check | the lead | is skipped because the fix looks small |
| 3. Code | the lead if tiny, else one agent | an exception for one good, block, land or age; a full game played by the coder |
| 4. Proof | the lead, by command | a commit before the stopped town has passed its block |
| 5. Round and report | the lead, by command | edits the mayor while it runs |

All commands start with `deno run -A --no-check agent-tools/maire-equilibre/`.

## 1. The cause, computed
- `goalRound.ts --read <round>`: who stopped, when, on what. `diagnose.ts <round> [--block=<n>]`: what blocks and why.
- `history.ts <save> [--item=a,b|--log|--around=<action> --item=<id>]`: what was made, used, ordered over time.
- `minesOf.ts <round>`: how far each quarter of mines stands from its deposit, how many mines it has and could have.
- `powerOf.ts <save>`: machines without current, distance to the nearest pole.
- Compute the figure that explains the stop (a distance, a missing piece, a count of refusals) **before** writing code. If
  the script cannot name it, extend the script.
- First suspect: the mayor and the game do not measure the same thing the same way (reach, room, stock). It was the cause of
  several stops. Second: an action refused is asked again for ever. Third: something is kept aside for a need that waits for it.
- A refusal that says "nothing to do" is itself a fault: a lever says what it tried and what lacked.

## 2. Are we going round in circles?
Read `documents/maire-memoire.md`. Then:
1. Same theme there twice: no third fix, look for the shared cause.
2. Who else writes the same thing (posts, stop figure, priority, quarters)? Two writers: first make one.
3. Does the figure come from what the mayor himself just caused? That is a loop: take it from the goals instead.
4. An "except when" added to a rule, or a rule that undoes another, is the sign of a circle.
5. Add the line (theme, change, problem). Effect and verdict come after the round. A loss is undone, not patched.

## 3. The code
One general rule: a wish, a lever or a setting. Can the player do it already? Then the mayor uses that action (the flag of a
quarter turned a pole the right way) rather than a new trick.
Brief of an agent: cause with its figures, files to open, rule wanted, checks below, about 10 calls and 15 minutes. It reads
the whole context again at each call: the number of calls is the cost. It says what it did not verify.

Checks, together in one command, before any commit:
- the towns once blocked: `frozen.ts`. Known alarm: `g8-montagne`, `m_lighthouse`; any other stops the commit;
- `T=($(ls libs/engine/game/tests/mayor_*test.ts)); deno test -A --no-check --reporter=dot --parallel $T` (no `--` before `$T`);
- `deno task check`, `deno task configs:check`;
- **tidying only**: `moments.ts --minutes=6 --out=<folder>` before, `--against=<folder>` after: same orders in the 13 towns.

## 4. The proof
Resume the stopped town from its block and from the start of its age, side by side, at most 180 game minutes:
`longGame.ts <land> <new folder> --from=<round>/<town>/fin.json --mayor=builder --blocked=0 --stuck=3 --lastAge=6 --minutes=180`
(`age6.json` for the start of the age). Past the block: commit, one commit per change. A resumed save keeps the old memory of
the mayor: it proves the block is solved, not that a new game never meets it. The round does.

## 5. The round
1. Commit first (`commit.txt` records it): code that changes meanwhile proves nothing.
2. `drawLands.ts <lands.json>`: 12 new lands, 3 of each sort. Never the lands of the last round.
3. `caffeinate -i deno run … goalRound.ts <lands.json> agent-tools/maire-equilibre/parties/runs/tournee-<n>`, in the background,
   30 to 50 minutes for 12 games at once. `caffeinate`: with the lid closed the Mac sleeps and the games stall.
4. Report in French: n out of 12, the table of `goalRound.ts --read`, then for each stopped town one line, cause and next step.
   For one town in detail, or if the owner asks for the long table: `roundTable.ts <round> [<last round>]`.
5. Write effect and verdict in the memory. Delete the older rounds, keep the last one. A stopped town, once solved, joins the
   frozen towns with the invariant that would have shown it.

The same land and setting vary by up to 90 minutes by chance: never compare speeds on one game per land.

## Pitfalls
- One game more "to be sure" is how a task lasts an hour. No sweeps of settings.
- Repairing only the last spectacular block: look at what comes back in several towns first.
- `longGame.ts` reads the code when it starts: a town started before an edit does not test it.
