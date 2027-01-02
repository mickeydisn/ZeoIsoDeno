# ZeoIsoDeno

Isometric tile game (Deno, TypeScript) and its editor apps.
Architecture and import rules are in `AGENT.md`. Read it only if your task needs it.

## Start with agent-tools

`agent-tools/` holds the scripts, skills and notes of the agents. Before you write a script or explore, look there:
1. `agent-tools/skills/main.md`: the job → its skill → its first command. Read the one skill of your job in full and follow it.
2. `agent-tools/memory/README.md`: what the owner wants, by subject. Read the note of your subject only.
3. `agent-tools/README.md`: every folder and command (`shared`, `display`, `mayor`, `panels`, `dungeon`, `pictures`, `checks`).
For the owner, the same guide as a page: `agent-tools/index.html` (skills, keywords, how to ask, why it is sorted so).

| Work on | Read first |
|---|---|
| any code change, before the report | `agent-tools/skills/check-code.md` |
| `apps/demo-dungeon` | activate the skill `demo-dungeon` (`agent-tools/skills/demo-dungeon.md`): Wi-Fi (port 8098), push, page online |
| the mayor, a round of games | `agent-tools/skills/update-mayor.md` |
| rules, prices, balance | `agent-tools/skills/check-balance.md` |
| panels, menus, windows | `agent-tools/skills/check-panels.md` |
| audit of the dungeon games (mechanics, loops, effects, panels) | `agent-tools/skills/audit.md` |
| smoothness, speed | `agent-tools/skills/measure-speed.md` |
| a picture of a building or place | `agent-tools/skills/make-pictures.md` |
| any HTML page generated for the owner, the list of reports | activate the skill `notebook` (`agent-tools/notebook/skill.md`) |
| archive or tidy finished work, or the pictures | activate the skill `archive` (`agent-tools/skills/archive.md`) |

- Use or extend the script that exists; never write a second one for the same thing.
- A new script goes in the folder of its subject, with a 3-line header (purpose, command, output) and a line in the `README.md` there.
  Never in `apps/`, `libs/` or `iso-game/`. A throwaway script stays in your scratchpad.
- A browser opens only through `launchBrowser` of `agent-tools/shared/browser.ts`.
- If your work makes a skill or a note wrong, correct it in the same job.
- After any change in `agent-tools/`: `deno run --no-lock --allow-read --allow-run=git agent-tools/checks/agentTools.ts` (1 s) must say "all in order".

## Reading files

- Never read these in full: `iso-saves/`, `iso-config/asset-composer/`, `agent-tools/mayor/games/`, any `grow_home4.json`. Use `jq`, `grep` or a script.
- In large files, search for the symbol first, then read only the relevant range.
- Do not explore beyond the files your task needs.

## Testing

- Run only the test files of what you changed, by name, never a whole folder: `deno test -A --no-check --reporter=dot <files>`
- The full suite (`deno task test`) runs once, at the end of a batch, by one agent.
- No screenshots or browser trials unless the task asks for them. If it does, produce one image.
- Pictures you make to test, compare or show something (game screenshots, before/after, trial boards) go in `agent-tools/notebook/picture-archive/` (local, not in Git): save them in your scratchpad, then run `python3 agent-tools/pictures/archivePictures.py` once at the end of the job, which files them (skill `agent-tools/skills/update-picture-archive.md`). Never the pictures the game uses: those stay in `img/`.

## Scope

- Do only what the task says. If it needs more, stop and report.
- New visuals or layouts: build one example, then wait for approval before making variants, kits or tests.
- If a second redesign of the same thing is needed, stop and ask for a clearer spec.

## Delegation (lead agent)

- Run at most 3 subagents at once, never two on the same files.
- Use Sonnet for implementation and Haiku for searches and test runs.
- Every task states: goal, files to touch, expected result, test command, and the skill of `agent-tools/skills/` to follow.
- Do not re-read full diffs or images that a subagent has already checked.

## Reports

- 10 lines maximum: what changed, test result, open questions.
- No pasted code, diffs or logs.
