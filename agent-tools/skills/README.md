# Skills for agents

One file per kind of job: when to use it, the commands, what they read and write, and where the memory is.
Run every command from the root of the repo. `tried` / `not tried` says what was run when the file was written (30/12/2026).
Gathered memory of past agents: [../memory/README.md](../memory/README.md).

| Skill | One line | File |
|---|---|---|
| simulate-game | let the robot play the game, make the kept games again | [simulate-game.md](simulate-game.md) |
| town-council | improve the simulated mayor: play, ask the inhabitants, change, compare | [town-council.md](town-council.md) |
| check-balance | rules analysis, needs, waits, empty moments, reports | [check-balance.md](check-balance.md) |
| try-interface | try the 2D page and its drawing in a headless browser | [try-interface.md](try-interface.md) |
| make-pictures | pictures and comparison boards without a browser | [make-pictures.md](make-pictures.md) |
| check-code | types, imports, structure, tests, configs | [check-code.md](check-code.md) |
| measure-speed | smoothness, ticks, stutter, shaders | [measure-speed.md](measure-speed.md) |
| refonte-ages | the design tools of the seven ages | [refonte-ages.md](refonte-ages.md) |

Skills that already exist elsewhere: refresh the module docs (`apps/home/.agent/doc/SKILL-refrech-doc.md`), the
big plan (`apps/home/.agent/big-plan/SKILL-refrech-big-plan.md`), where a file goes
(`.agent/cleaner/SKILL-clean-structure.md`).

## Rules for every skill

- Read `CLAUDE.md` first: small scope, no browser or screenshot unless asked, short report.
- One heavy run at a time, with `nice -n 15` (the owner plays while agents work). Stop your own processes before you end.
- Write run outputs outside the repo (scratchpad or a temp folder), unless the file says where they go.
- Keep what you learnt in the place named under "Memory". The auto-memory of the lead agent
  (`~/.claude/projects/<this project>/memory/MEMORY.md`) holds the owner's decisions: read, do not edit from a task.
