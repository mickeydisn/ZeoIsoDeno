# The mayor of the simulations (`Brain`)

The floors; each folder reads only those before it, but `act` and `place`, which serve them all.

- `see/` the city as it stands; `know/` what it foresees and remembers.
- `wish/` what it would like; `lever/` what it can do about it.
- `choose/` which one, now; `act/` how it is done; `place/` and where.

Large classes are cut in layers, the lowest first: `act/hands/`, `place/land/`, `place/quarters/`,
`lever/tidy/`, `lever/trains/`. The file of the same name beside the folder is the top one.

## Where to add

- **A wish**: a `Wisher` in a file of `wish/`, and its name in `WISHERS` (`wish/list.ts`, the order breaks ties).
  Its worth goes in `wish/worth.ts`.
- **A lever**: a `Lever` (`lever/lever.ts`) in a file of `lever/`, and its name in a row of `WAYS`
  (`lever/ways.ts`, by cause, the best first) or of `FOR_NEED` (`lever/forNeed.ts`, by need).
- **A job of the hands**: a line of `act/jobs.ts`; the first job that does something is the decision.
- **A setting**: its name and meaning in `know/habits.ts` (floors `know`, `lever`, `act`: in `know/habits/`), its
  value in `iso-config/game-rules/mayor.json`. Try another with `--set=floor.name=value`.

A decision reads fields (`sort`, `build`, `kind`, `line`…), never the words shown.

## How to check

- Same choices as before: `deno run -A --no-check agent-tools/simulations/moments.ts` ends with "toutes pareilles".
- Tests: `deno test -A --no-check --reporter=dot libs/engine/game/tests/mayor_*_test.ts`, then `deno task check`.
