# Home (`/` and `/home/`)

## Pages
- `index.html`: every app (`APP_LINKS` of `libs/web/appNav.ts`), by section.
- `docs.html`: the docs of `libs/` and `iso-game/`. The feature list is written
  by hand (`web/docs/catalog.ts`); the file index is built from the source headers
  (`moduleIndex.ts`, `GET /home/api/modules`), so it follows the code.
- `big-plan.html`: the master plan and its review (in French).
  Data: `.agent/big-plan/{plan,review}.json`; API: `bigPlan.ts`.

## Keep them up to date
`.agent/big-plan/SKILL-refrech-big-plan.md` and `.agent/doc/SKILL-refrech-doc.md`
tell an assistant how to refresh the plan and the docs.

## Reuse it
A new module appears in the docs page by itself if each file starts with a
`/** ... */` header. Add its features to `web/docs/catalog.ts`.
