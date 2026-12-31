# ZeoIsoDeno
 
Isometric tile game (Deno, TypeScript) and its editor apps.
Architecture and import rules are in `AGENT.md`. Read it only if your task needs it.
 
## Dungeon games
 
- Any work in `apps/demo-dungeon`: first activate the skill `demo-dungeon` (`agent-tools/skills/demo-dungeon.md`). It says how to update the Wi-Fi version (port 8098), push the code and put the page online.
 
## Reading files
 
- Never read these in full: `iso-saves/`, `iso-config/asset-composer/`, any `grow_home4.json`. Use `jq`, `grep` or a script.
- In large files, search for the symbol first, then read only the relevant range.
- Do not explore beyond the files your task needs.
 
## Testing
 
- Run only the tests for the area you changed: `deno test -A --no-check --reporter=dot <folder>`
- The full suite (`deno task test`) runs once, at the end of a batch, by one agent.
- No screenshots or browser trials unless the task asks for them. If it does, produce one image.
- Pictures you make to test, compare or show something (game screenshots, before/after, trial boards) go in `agent-tools/picture-archive/` (local, not in Git): save them in your scratchpad, then run `python3 agent-tools/pictures/archivePictures.py` once at the end of the job, which files them (skill `agent-tools/skills/update-picture-archive.md`). Never the pictures the game uses: those stay in `img/`.
 
## Scope
 
- Do only what the task says. If it needs more, stop and report.
- New visuals or layouts: build one example, then wait for approval before making variants, kits or tests.
- If a second redesign of the same thing is needed, stop and ask for a clearer spec.
 
## Delegation (lead agent)
 
- Run at most 3 subagents at once, never two on the same files.
- Use Sonnet for implementation and Haiku for searches and test runs.
- Every task states: goal, files to touch, expected result, test command.
- Do not re-read full diffs or images that a subagent has already checked.
 
## Reports
 
- 10 lines maximum: what changed, test result, open questions.
- No pasted code, diffs or logs.
 