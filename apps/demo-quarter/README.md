# Demo Quarter

A phone demonstrator of the growing quarters: place a quarter, add its pieces, and see what they give.

## Run

- On this computer: `deno task start`, then open http://localhost:8090/demo-quarter/
- On a phone of the same wifi: `deno task demo`, then open an address it prints (port 8095). Writes get 405.
- No more on the web since 29/12/2026: the games of `apps/demo-dungeon` took its place. `pages.ts` still writes it as plain files.

## Files

- `serve.ts`: the app's routes and its page (`web/`), mounted by webServer.ts.
- `phone.ts`: the read only server for the phone (gzip for large answers, the configs it reads, `/img/`).
- `pages.ts`: the same page as plain files, with the answers and the sheets it needs.
- `web/`: the page and its scripts.
- `tests/served_test.ts`: the page, its scripts and the read only routes.
