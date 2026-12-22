/**
 * The player build has no server: the addresses the game page reads are answered by static files of data/,
 * written by apps/game-3d/tools/build-player.ts. Imported before the page's own code (entry.ts). Nothing is ever written back:
 * the game saves in the browser.
 */
import { DATA_FILES } from "./dataFiles.ts";

const real = globalThis.fetch.bind(globalThis);

globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const file = typeof input === "string" ? DATA_FILES[input] : undefined;
  // relative to the page: the folder may be served from any path
  return file ? real(new URL(`./data/${file}`, document.baseURI), init) : real(input, init);
};
