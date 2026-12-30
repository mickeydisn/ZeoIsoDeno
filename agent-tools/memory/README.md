# Agent memory

What past agents learned on this project, gathered on 2026-12-30 from the auto-memory notes, the repo's
notes, the git log and the session history. Project rules stay in `CLAUDE.md` and `AGENT.md`; they win.

## Which file to read
| Job | Read first |
|---|---|
| any job | `behavior/working-method.md` |
| running tests or checks | `behavior/tests.md` |
| display speed, shaders, night | `behavior/rendering-and-speed.md`, `agents/display-speed.md` |
| drawings, kits, quarters, monuments | `behavior/drawings-and-kits.md`, `agents/buildings-and-quarters.md` |
| windows, panels, mobile screens | `behavior/interface.md`, `agents/interface.md` |
| rules, prices, ages, story | `behavior/balance-and-rules.md`, `agents/ages-rework.md`, `agents/balance-and-robot.md` |
| configs, editor apps | `behavior/configs.md`, `agents/configs-and-editors.md` |
| the simulated mayor | `behavior/city-mayor-and-council.md`, `agents/mayor.md` |
| saved games | `behavior/saves.md` |
| music, sounds | `behavior/sound.md`, `agents/sound.md` |
| trains | `agents/trains.md` |
| dungeons, demo games | `agents/dungeons-and-demo.md` |
| why something is the way it is | `story/timeline.md`, then the period file |

## Folders
- `behavior/`: how to work here (owner's preferences, methods that worked, pitfalls).
- `story/`: how the project grew, decisions and why, what was dropped. `story/replaced.md` holds old facts.
- `agents/`: one sheet per line of work: mission, results, commits, tools, open points.

## How to update
- One fact in one place only. Link to it from elsewhere.
- Add a dated line (`2026-12-30: ...`) with the reason. Simple English, short.
- The newest statement wins. Move the replaced one to `story/replaced.md` with both dates.
- Say when something is not verified ("unsure", "not seen on screen").
- No names, accounts, keys, home paths, private details or copied conversations: the repo may be public.
- Keep files under about 200 lines.

## Limits of this memory
- Session history covers 2026-12-12 to 2026-12-30 only; before that there is only git.
- Session digests were cut at about 40 KB and summarised by small agents: details of long sessions can be
  missing. Claims not tied to a commit or a file are second-hand.
- Scripts from past scratchpads were collected on 2026-12-30; what was left out and why: `agent-tools/to-decide/not-collected.md`.
