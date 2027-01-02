---
name: notebook
description: Use every time an HTML page is generated for the owner (report, audit, archive, plan), by a script or by hand, to file it in agent-tools/notebook/, update its index and archive the older one; also to bring the notebook up to date (« le carnet », « les rapports »).
---
# The notebook of reports

Every HTML page made for the owner lives in `agent-tools/notebook/<subject>/`. `index.html` there lists them all, with
the skill and the script of each. Run from the root of the repo.

## Every HTML generation ends here
Whatever the skill or the script, once a page for the owner is written or rewritten:
1. It is in `agent-tools/notebook/<subject>/`, never elsewhere.
2. `reports.json` knows it (a new kind only).
3. Its script runs `build.ts` (else run it): it updates the index and moves the older pages of the kind to `archive/`.
4. It prints "not in reports.json: none"; else list that page or put it in `archive/`.

## One page per kind
The index is one full-width list sorted by date, newest first (no sections, no cards side by side), each with a button that copies the request to have it
made again, and one for all. It lists only the latest page of each kind: one balance report, one round, one town plan. A new one replaces the
old one (same file name: Git keeps the old), or has a higher number (`rounds/tournee-18.html`): `build.ts` then moves the
older one to `archive/<subject>/`. Never add a second entry in `reports.json` for a kind that has one. A page that is
finished for good goes to `archive/<subject>/` by hand, its entry removed.

## Bring the index up to date
```bash
deno run --no-lock --allow-read --allow-write agent-tools/notebook/build.ts
```
It reads [reports.json](reports.json) and prints what is not made yet and what is in no list. It does not remake the
reports: do that only when asked, with the skill of the report.

## One report, one script
- A report = one skill, one script, one page. No scripts that each write a piece to be glued together.
- The script stays in the folder of its subject and uses the shared pieces of [page.ts](page.ts): `publish` (writes
  the page, renews the index), `table`, `tiles`, `bars`, `pairs`, `fold`, `markdown`. No CSS of its own.
- Figures come from the script. The words of the agent (what it means, what to do) go in a Markdown file given with
  `--notes=<file.md>` (or as the file of the report): never write HTML by hand.

| Report | Script (`deno run -A --no-lock --no-check --config deno.json agent-tools/...`) | Runs by itself |
|---|---|---|
| round of the mayor | `mayor/read/roundReport.ts <round> [<last>] [--notes=]` | at the end of `goalRound.ts` |
| town council | `mayor/read/councilReport.ts <folder> [--against=] [--notes=]` | at the end of `council.ts` |
| speed | `display/speedReport.ts <notes.md> [--lag=<folder>]` | no |
| panels | `panels/run.ts` | no |
| dungeon games (words: `dungeon/audit/notes.md`) | `dungeon/audit/run.ts` | no |
| balance | `mayor/balance/report3.ts [--notes=]` | no |
| decor | `pictures/walkable-decor/build.ts [--notes=]` | no |
| plan of a town | `mayor/plan/page.ts [<land>]` | no |
| pictures | `pictures/archivePictures.py` (python3), then `build.ts` | no |

All but the last renew the index by themselves. The outposts page has no script: it was written by hand, once.

```ts
import { publish, table } from "../../notebook/page.ts";
await publish("subject/page.html", "Titre", `<h1>Titre</h1>${table(["Ville", "Âge"], [["Vallée", 7]])}`);
```

## What the AI adds stays apart
The owner must see what a script worked out and what an AI wrote.
- Anything you judge, explain, audit or advise goes in a `.md` given to the script (`--notes=`), or in the sections
  written by hand of the panels. `page.ts` puts it in the violet frame "Analyse de l'IA" (`analysis`, `aiFrame`).
- Never type it in the generated page, in a text of the script or among its figures. A page with no script is all
  yours: put all of it in `aiFrame`.
- A run without `--notes` writes the page without the analysis: give the file again.

## Where each report goes
| Folder | Report | Skill | In Git |
|---|---|---|---|
| `panels/` | audit of the panels | [check-panels](../skills/check-panels.md) | no |
| `dungeons/` | audit of the dungeon games | [audit](../skills/audit.md) | no |
| `picture-archive/` | pictures of the sessions | [update-picture-archive](../skills/update-picture-archive.md) | no |
| `speed/` | speed measures | [measure-speed](../skills/measure-speed.md) | yes |
| `council/` | town council | [town-council](../skills/town-council.md) | no |
| `plans/` | town plans of the mayor | [update-mayor](../skills/update-mayor.md) | no |
| `balance/` | balance of the rules | [check-balance](../skills/check-balance.md) | yes |
| `rounds/` | rounds of the mayor | [update-mayor](../skills/update-mayor.md) | yes |
| `outposts/` | trading outposts | [update-mayor](../skills/update-mayor.md) | yes |
| `archive/` | older pages, folded at the bottom of the index | | yes |
| `decor/` | decor the player walks over | [make-pictures](../skills/make-pictures.md) | yes |

## A new report
1. One script, in the folder of its subject, that calls `publish` of `page.ts` with `<subject>/<page>.html`; the words in
   French, links relative to the folder of the page.
2. If it is a new kind, one entry in `reports.json`: `group`, `title`, `about`, `file` (from `notebook/`), and `skill`, `tool`, `command`
   (from `agent-tools/`) when they exist; `local: true` when it stays out of Git (then also `.gitignore` and `LOCAL` in
   `../checks/agentTools.ts`).
3. Run `build.ts`.

## Close a job
Memory, leftovers and older pages put away: [archive](../skills/archive.md).

## Hand back
The link to `agent-tools/notebook/index.html`, and what `build.ts` found missing.
