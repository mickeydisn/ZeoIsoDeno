---
name: check-panels
description: Use to see every panel of the game (HUD, bars, windows, tabs, menus, creation mode), where its code is, what goes wrong on it; or after changing the interface.
---
# Check the panels

## When to use / not
- An overview of the interface, a redesign, a check after UI changes. No AI needed to build the page.
- Not to check one rule of code: use [check-code](check-code.md).

## Command (from the repo root)
```bash
deno run -A --no-lock --no-check --config deno.json agent-tools/panels/run.ts
```
| Option | Does |
|---|---|
| `--code-only` | code and alerts again, pictures kept (1 s) |
| `--only=town,bag` | only these panels photographed again |
| `--family=bâtiments` | only the families whose name has this word |

A full run takes about 5 minutes: run it in the background. It starts its own server on a free port and its own
headless Chrome, refuses every write, and closes both.

## Read the page
`agent-tools/panels/out/index.html` (not in Git), opened as a file. Figures, map of the code, all alerts, then one
card per panel: pictures (tabs folded), how to open, files, kit pieces, styles, tests, alerts. Search and filters on top.
- "Panneau qui ne s'ouvre pas": the reason is said; run `--only=<id>` to see if it happens again.
- "Absent du catalogue" / "rattaché à aucun panneau": add it to the catalog.

- "Avis UI/UX" (top, and a note on each card): written once by hand, in `ux-review.json`; the tool never updates it.
  Delete that file when its changes are done. Its full-screen pictures are in `out/ux/` (not in Git).

## Add a panel
One line in `agent-tools/panels/catalog/<family>.json` (the only hand-written part): `id`, `name`, `use`, `files`
(`U/` = `apps/game-iso2/web/js/ui/`, `G/` = `libs/web/gameUi/`), `how`, `age`, `covers` (`frame:x`, `window:x`,
`tab:x`, `block:x`, `modal:x`), then `shot`: `save` (`title`, `title2` = a game exists, `a5`, `a7` = kept games,
`a7-loupe`, `create`), `do` (scripts run in the page; helpers `A.*` in `inpage.js`, `hover`, `key:X`, `reload`, `A.wait(ms)`),
`sel` (what is photographed), `tabs` (selector: one picture each), `last` (breaks the page). No picture: `why`.
A new tab of a window: its sentence in `catalog/tabs.json`.

## Needs
Chrome or Edge; kept games in `agent-tools/maire-equilibre/parties/frozen/` (ages 5 and 7, read only). Without
them those pictures are missing and the page says why.

## Pitfalls
- The editor (creation mode) freezes a headless browser: its dialogs and small map have no picture.
- Launch and travel are photographed with a launch pad or an end added to the trial copy only.
