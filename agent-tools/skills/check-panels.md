---
name: check-panels
description: Use to see every panel of the game (HUD, bars, windows, tabs, menus, creation mode), where its code is, what goes wrong on it; or after changing the interface.
---
# Check the panels

Use for an overview of the interface, a redesign, a check after UI changes. No AI is needed to build the page.
Not to check one rule of code ([check-code](check-code.md)).
The games of `apps/demo-dungeon` are never read here (a guard in `catalog.ts` and `code.ts`): they have their own [audit](audit.md).

It opens a headless Chrome: allowed without asking when the task is about panels. Like every script, it uses
`launchBrowser` of `agent-tools/shared/browser.ts`, which closes Chrome by itself.

## Command
```bash
deno run -A --no-lock --no-check --config deno.json agent-tools/panels/run.ts
```
| Option | Does |
|---|---|
| `--code-only` | code and alerts again, pictures kept (1 s) |
| `--only=town,bag` | only these panels photographed again |
| `--family=bâtiments` | only the families whose name has this word |

A full run takes about 5 minutes: run it in the background. It starts its own server on a free port, refuses
every write, and closes everything.

## Read the page
`agent-tools/notebook/panels/index.html` (not in Git; listed by the [notebook](../notebook/skill.md)), opened as a file: figures, map of the code, all alerts, one
card per panel (pictures, how to open, files, kit pieces, styles, tests, alerts). Search and filters on top.
- "Panneau qui ne s'ouvre pas": the reason is said; run `--only=<id>` to see if it happens again.
- "Absent du catalogue" / "rattaché à aucun panneau": add it to the catalog.
- Sections written by hand (changes since last audit, smoothness, interactions): `agent-tools/panels/sections/*.html`, in name order,
  each starting `<section id="…" data-nav="…">` (its link). Never edit `notebook/panels/index.html`: a run rewrites it. Their pictures: `notebook/panels/fluidite/`.

## Add a panel
One line in `agent-tools/panels/catalog/<family>.json` (the only hand-written part): `id`, `name`, `use`, `files`
(`U/` = `apps/game-iso2/web/js/ui/`, `G/` = `libs/web/gameUi/`), `how`, `age`, `covers` (`frame:x`, `window:x`,
`tab:x`, `block:x`, `modal:x`), then `shot`: `save` (`title`, `title2` = a game exists, `a5`, `a7` = kept games,
`a7-loupe`, `a7-tel` = phone 844 × 390, `a7-maire` and `a7-fin` = pages apart for what stays on screen, `create`), `do` (scripts run in the page; helpers `A.*` in `inpage.js`, `hover`, `key:X`, `reload`,
`A.wait(ms)`), `sel` (what is photographed), `tabs` (selector: one picture each), `last` (breaks the page).
No picture: `why`. A new tab of a window: its sentence in `catalog/tabs.json`.

## Traps
- Needs Chrome or Edge and the reference games of `agent-tools/mayor/games/runs/metiers-6cartes-2027-01-02/` (ages 5 and 7, read only);
  without them those pictures are missing and the page says why.
- The editor (creation mode) freezes a headless browser: its dialogs and small map have no picture.
- Launch and travel are photographed with a launch pad or an end added to the trial copy only.

## The report page
`run.ts` writes `panels/index.html` and renews the index. Your words go in `agent-tools/panels/sections/*.html` only (the run
frames them); the rest of the page is the script's.
Rules of every report (one page, older one archived, the words of the agent in the violet frame): [notebook](../notebook/skill.md).
