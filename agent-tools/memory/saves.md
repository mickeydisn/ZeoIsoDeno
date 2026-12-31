# Saved games

- Old saves are never converted or tested when a building, kit or rule changes; if one breaks, it goes
  (12-28). Say it in briefs.
- Never delete the player's own saves. Robot and test saves may be removed when their test is replaced.
- Never copy the owner's saved game into scratch or the repo.
- Saves live in the browser; Game World pushes them to `iso-saves/` (one folder per game, tracked in git, so
  public if the repo is). Server: `libs/server/saves/routes.ts` (`/api/saves`), writes in `store.ts` beside it.
- A save holding a removed building crashes the tick: a known side effect, accepted.
- The kept reference games and their tests were deleted on request (12-30); new ones will come from
  `agent-tools/maire-equilibre/age_run.ts`. The older note "partie 3 feeds the tests" is out of date.
- A save must not overwrite another without confirmation.
- Generated data and current state must not share arrays (12-15: edits were invisible to persistence).
- A server or sync bug once stored empty tiles: verify what is written, not only that it is written.
