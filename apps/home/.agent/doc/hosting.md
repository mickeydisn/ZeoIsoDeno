# Hosting ZeoIso

Nothing is published yet and no account was created. Two things can be hosted.

## 1. The game alone (players)
`deno task build:player` writes `dist-player/`: a static folder (about 5.5 MB) with the title screen, the game and
saves in the browser's `localStorage`. No editor, no write route, no server API. Paths are relative, so it works
from any folder of any static host (GitHub Pages, Netlify, a nginx folder...). Opening `index.html` as a file does
not work (module scripts and `fetch` need http). Test it: `apps/game-3d/essai/joueur.ts`.

- **itch.io (recommended first demo, free):** `deno task build:player --zip` writes `dist-player.zip` (about 2 MB,
  `index.html` at its root). On itch.io: new project, "Kind of project: HTML", upload the zip, tick "This file will be
  played in the browser", viewport 1280 x 720, fullscreen button. No special header is needed (no SharedArrayBuffer).
  Saves live in the player's browser: a new upload keeps them, another browser does not have them. Not tried on itch.io.
- **Any static host:** copy the content of `dist-player/`. Serve `.js` as `text/javascript`.

## 2. The full site (game and editors)
The editors write files of the repository: host it only for people you trust, never open to the public (there are no
accounts, anyone can change the configs).

    docker build -t zeoiso .
    docker run --rm -p 8090:8090 zeoiso

`webServer.ts` already sends `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`
and the CORS headers; a reverse proxy in front must keep them. Configs changed in the container are lost with it:
mount `iso-config/` as a volume to keep them.

**Not tested:** Docker is not installed on the PC this was written on, so neither the `Dockerfile` (now Deno 2.9.9,
needed by the lock file) nor `.dockerignore` was built or run.
