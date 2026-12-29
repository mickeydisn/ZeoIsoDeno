# Demo Quarter

A phone demonstrator of the growing quarters: place a quarter, add its pieces, and see what they give.

## Run

- On this computer: `deno task start`, then open http://localhost:8090/demo-quarter/
- On a phone of the same wifi: `deno task demo`, then open an address it prints (port 8095). Writes get 405.
- On the web: https://mickeydisn.github.io/ZeoIsoDeno/demo-quarter/, written by `pages.ts` at each push on `noel-2026`
  (`.github/workflows/pages.yml`, branch `gh-pages`).

## Files

- `serve.ts`: the app's routes and its page (`web/`), mounted by webServer.ts.
- `phone.ts`: the read only server for the phone (gzip for large answers, the configs it reads, `/img/`).
- `pages.ts`: the same page as plain files, with the answers and the sheets it needs.
- `web/`: the page and its scripts.
- `tests/served_test.ts`: the page, its scripts and the read only routes.
