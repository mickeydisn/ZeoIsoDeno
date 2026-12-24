/**
 * apps/game-iso is version 1: frozen, the page of main in its files (plus what its owner asked for,
 * see FILES) and in what the worker does for it (GAME1_OPTIONS, iso-game/protocol/gameOptions.ts).
 *
 *   deno test -A apps/game-iso2/tests
 */
import { assertEquals } from "@std/assert";
import { dirname, fromFileUrl, resolve } from "jsr:@std/path@1";
import { GAME1_OPTIONS } from "../../../iso-game/protocol/gameOptions.ts";

const ROOT = resolve(dirname(fromFileUrl(import.meta.url)), "../../..");
const ORIGINAL = `${ROOT}/apps/game-iso`;

/**
 * SHA-256 of every file of game-iso/web (name and text, whatever the line ends): main, commit ffdf02e95,
 * plus the one addition the owner asked for, the "Worlds" menu (save and load worlds by name):
 * js/menu/sections/worldsMenu.ts, js/menu/dialogs/worlds/, and in js/main.ts its tab, the message after
 * a load. The saves themselves are kept in the browser (libs/web/saves). Later asked for too: the same worlds
 * as the creation mode of Iso game 2 (js/main.ts opens ?world=<name>; the menu lists them, libs/web/saves/worlds.ts);
 * and in the building menu, the buildings of Iso game 2 as decor (js/menu/dialogs/building/iso2Buildings.ts).
 */
const FILES = "afa7279ab477359fcc201243210873f56d3a149c19ae23fe077e48121f7362f8";

async function files(dir: string, under = ""): Promise<string[]> {
  const found: string[] = [];
  for await (const e of Deno.readDir(`${dir}/${under}`)) {
    if (e.name === ".DS_Store") continue; // the Finder's, not tracked
    const name = under ? `${under}/${e.name}` : e.name;
    if (e.isDirectory) found.push(...await files(dir, name));
    else found.push(name);
  }
  return found;
}

async function fingerprint(dir: string): Promise<string> {
  const texts = await Promise.all((await files(dir)).sort().map(async (name) =>
    `${name}\n${(await Deno.readTextFile(`${dir}/${name}`)).replaceAll("\r\n", "\n")}`
  ));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texts.join("\0")));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.test("apps/game-iso has the same files", async () => {
  assertEquals(await fingerprint(`${ORIGINAL}/web`), FILES);
});

Deno.test("apps/game-iso is given nothing new: every new behaviour is off unless a page asks", () => {
  const { content, ...switches } = GAME1_OPTIONS;
  assertEquals(content, "v1");
  assertEquals(Object.values(switches).filter(Boolean), []);
});
