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
3. Run `build.ts`: it updates the index and moves the older pages of the kind to `archive/`.
4. It prints "not in reports.json: none"; else list that page or put it in `archive/`.

## One page per kind
The index lists only the latest page of each kind: one balance report, one round, one town plan. A new one replaces the
old one (same file name: Git keeps the old), or has a higher number (`rounds/tournee-18.html`): `build.ts` then moves the
older one to `archive/<subject>/`. Never add a second entry in `reports.json` for a kind that has one. A page that is
finished for good goes to `archive/<subject>/` by hand, its entry removed.

## Bring the index up to date
```bash
deno run --no-lock --allow-read --allow-write agent-tools/notebook/build.ts
```
It reads [reports.json](reports.json) and prints what is not made yet and what is in no list. It does not remake the
reports: do that only when asked, with the skill of the report.

## Where each report goes
| Folder | Report | Skill | In Git |
|---|---|---|---|
| `panels/` | audit of the panels | [check-panels](../skills/check-panels.md) | no |
| `picture-archive/` | pictures of the sessions | [update-picture-archive](../skills/update-picture-archive.md) | no |
| `plans/` | town plans of the mayor | [update-mayor](../skills/update-mayor.md) | no |
| `balance/` | balance of the rules | [check-balance](../skills/check-balance.md) | yes |
| `rounds/` | rounds of the mayor | [update-mayor](../skills/update-mayor.md) | yes |
| `outposts/` | trading outposts | [update-mayor](../skills/update-mayor.md) | yes |
| `archive/` | older pages, folded at the bottom of the index | | yes |
| `decor/` | decor the player walks over | [make-pictures](../skills/make-pictures.md) | yes |

## A new report
1. Write it in `agent-tools/notebook/<subject>/`, French, with links relative to its own folder. The script that writes
   it stays in the folder of its subject, not here.
2. If it is a new kind, one entry in `reports.json`: `group`, `title`, `about`, `file` (from `notebook/`), and `skill`, `tool`, `command`
   (from `agent-tools/`) when they exist; `local: true` when it stays out of Git (then also `.gitignore` and `LOCAL` in
   `../checks/agentTools.ts`).
3. Run `build.ts`.

## Hand back
The link to `agent-tools/notebook/index.html`, and what `build.ts` found missing.
