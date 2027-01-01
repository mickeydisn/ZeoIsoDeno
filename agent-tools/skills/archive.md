---
name: archive
description: Use to close or tidy a job (« archive », « range », « nettoie les outils », « fais le ménage »). Two ways - the work of a subject (memory, report, leftovers of its agent-tools folder), or the pictures (calls update-picture-archive).
---
# Archive the current work

Put away what is finished, correct what is no longer true, keep what still serves. Cleaning is **checking**, not emptying:
a tool that works, a true note and the latest report stay where they are.

| Asked | Do |
|---|---|
| a subject ("archive le maire", "range les panneaux"), or the job just done | section 1, on that subject only |
| the pictures ("archive les images") | [update-picture-archive](update-picture-archive.md), nothing else |
| everything ("fais le ménage") | section 1 on each subject, then the pictures |

Subject unclear: take the one this session worked on.

## 1. The work of a subject
First look (reads only), from the root:
```bash
git status --short agent-tools
find agent-tools/<subject> -not -path '*/mayor/games/runs/*' \( -name '*.log' -o -name '*.tmp' -o -name '*.bak' -o -name '*.patch' -o -name '__pycache__' -o -size 0 \)
deno run --no-lock --allow-read --allow-run=git agent-tools/checks/agentTools.ts
```
A file changed in Git that is not yours belongs to another session at work: leave it, name it in the report.

1. **Report.** Made by its script, listed once, older pages in `notebook/archive/`: the [notebook](../notebook/skill.md)
   does it with `build.ts`. A page finished for good goes to `notebook/archive/<subject>/`, its line in `reports.json` removed.
2. **Memory.** Read `agent-tools/memory/<subject>.md` and the `notes.md` of the folder, line by line:
   - check what can be: path, command, script, setting, figure ("State", "Open" and "Latest" age first);
   - no longer true: replace it, with the date; done: out of "Open"; said twice: keep one;
   - what the owner decided is never removed, only what a newer decision of theirs replaces;
   - a decision or a trap learned in the job and written nowhere: add it. Story of the job: to the archive, in short.
3. **Skill and README.** Each command and path of the skill of the subject still right; a script no longer there leaves the README.
4. **Folder.** Sort each leftover with the table below.

| What | Where |
|---|---|
| finished note, report in Markdown, script that must not run again | `agent-tools/archive/<subject>/`, a word in its README; scripts with `checks/moveFiles.ts`, which mends the paths |
| older page of the notebook | `notebook/archive/<subject>/` (by `build.ts`) |
| older tables and game reports | `agent-tools/mayor/games/archive/` (local) |
| test pictures | the picture archive, never here |
| logs, caches, copies, pictures already archived | the Trash: `trash <path>`, never `rm` |
| round of games (`mayor/games/runs/`), heavy data | stays: propose it to the owner, with its size |

5. **Check.** `build.ts` of the notebook, then `agentTools.ts`: "all in order". A moved script: `deno check` of what imported it.

## Traps
- What is not in Git (`mayor/games/`, `notebook/panels/`, `notebook/picture-archive/`, `notebook/plans/`) cannot be got back: move it, or Trash.
- Before moving a file, look for its name in the whole repo (`git grep <name>`): apps read `mayor/games/`.
- Frozen towns (`mayor/games/frozen/`) and the reference round named in [mayor](../memory/mayor.md) are never archived.
- Never the player's saves, the scratchpad of another session, a server that runs, or a commit unasked.

## Hand back
Put away (from, to), corrected in the memory, left and why, what the owner must decide. 10 lines.
