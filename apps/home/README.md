# Home (`/` and `/home/`)

## Pages
- `index.html`: every app (`APP_LINKS` of `libs/web/appNav.ts`), by section.
- `docs.html`: the docs of the project. The feature list is written
  by hand (`web/docs/catalog.ts`); the file index is built from the source headers
  (`moduleIndex.ts`, `GET /home/api/modules`), so it follows the code.
- `big-plan.html`: the master plan and its review (in French).
- `big-plan-iso.html`: the same page for the plan of the 2D iso game (`game-iso2`).
- `big-plan-equilibre.html`: the same page for the new rules of the seven ages (`documents/refonte-ages/`, served by this app).
  Data: `.agent/<plan id>/{plan,review}.json`; API: `bigPlan.ts`; ids: `PLANS` of `web/big-plan/model.ts`.

## Keep them up to date
`.agent/big-plan/SKILL-refrech-big-plan.md` and `.agent/doc/SKILL-refrech-doc.md`
tell an assistant how to refresh the plan and the docs.

## Reuse it
A new module appears in the docs page by itself if each file starts with a
`/** ... */` header. Add its features to `web/docs/catalog.ts`.
