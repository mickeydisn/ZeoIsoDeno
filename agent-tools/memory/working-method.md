# Working method

## Scope
- Do only what was asked. If it needs more, stop and report. Unrequested extras are removed fast (12-16:
  a roof option, "bad idea").
- Small batches, a first result early (12-28: wiring jobs took far too long, too much at once).
- A new visual or layout: one example, then wait for approval before variants, kits or tests.
- A second redesign of the same thing: stop and ask for a clearer spec (`CLAUDE.md`).
- A new app or demo: one mockup first; reuse what the game and editors already have.
- One story step at a time; tick a step only when really done.
- Do not remove items (buildings, kits, pieces) unasked, even apparent duplicates (12-29).
- When a name or a wish is ambiguous, say what you guessed, or ask. Wrong guesses cost redos.

## Delegation
- One agent, one bounded task, then a fresh agent. Never resume an old one for a new task.
  Why: 12-27, Opus agents ran 105 to 171 turns and re-read up to 37 M tokens.
- Budget for an Opus lead: about 25 turns. Before stopping: hand-off note of 300 words (state, files,
  commands, what is left), report of 8 to 10 lines.
- Model: Sonnet for implementation (effort low for redraws, renames, config; medium for planners, kits,
  layout), Haiku for searches, test runs and small mechanical work. Opus only when the owner names it for
  that task (12-25). Why: cost and usage limits.
- A lead that is Opus organises and checks; it does not code or measure. Make Haiku mandatory in the brief
  and check midway that it is used (12-27: two leads used none).
- At most 3 subagents, never two on the same files (`CLAUDE.md`). Heavy processes one at a time.
- Copy limits (test runs, browser runs, balance, saves) into every brief, helpers included, with numbers.
  Why: helpers ignore limits they never saw.
- Stop idle agents once their work is merged. Keep agent output small (about ten numbers, not thirty).
- A check that stops half-way is not a pass: report it.

## Brief checklist
Goal; files to touch; expected result; test command (one or two files); no browser or picture unless asked;
no rule or balance change; no old saves; `nice -n 15`; no process left running; report length.

## Reports
- 10 lines: what changed, test result, open questions. No code, diffs or logs.
- Say what was not seen on screen. Do not claim a look works because tests pass.
- Do not claim "nothing is wrong" without checking a real case (12-29: an "impossible rule" existed).
- A measured before/after beats a guess.

## Git and shared tree
- Work branch: `noel-2026`. Main branch: `main`. Other sessions often edit the same tree at the same time.
- Never `checkout`, `stash`, `restore`, `reset` or `clean`: others have uncommitted work.
- Commit only your own files and say which were left out.
- Commit and push when the owner says so (or inside an autonomous batch that says so); then check the push.
- Never delete or overwrite the owner's local files without a clear choice and a backup.
- Ask before renaming folders (git history).

## The machine
- The owner plays and works while agents run: `nice -n 15`, short renders, no process left; stop your own
  by pid. A core at 100 % is noticed.
- Never copy the repo with its images to scratch (12-29: 3.4 GB; later about 130 GB of old copies had to be
  removed). Export code and JSON only, or a sparse git worktree removed right away.

## With the owner
- Writes in French or short rough English. Answer short and plain.
- Judges looks by eye and corrects fast (direction, zoom, left/right).
- Game text is French; editor apps and code comments are English.
