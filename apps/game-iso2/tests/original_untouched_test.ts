/**
 * The plan of Iso game 2 keeps apps/game-iso as it is: same files (so the same
 * picture from its side) and same worker messages. A change made on purpose by
 * its owner: run the test and copy the new values it prints.
 *
 * What it does not see: a change in iso-game/ that alters the drawing. What is
 * added there for Iso game 2 must be off by default.
 *
 *   deno test -A apps/game-iso2/tests
 */
import { assertEquals } from "@std/assert";
import { dirname, fromFileUrl, resolve } from "jsr:@std/path@1";

const ROOT = resolve(dirname(fromFileUrl(import.meta.url)), "../../..");
const ORIGINAL = `${ROOT}/apps/game-iso`;

/** SHA-256 of every file of game-iso/web (name and text, whatever the line ends). */
const FILES = "65bd210cd9ad33b9624b093b72612a92840495187ec35a166c57e570e699b426";
/** The worker's events its page answers. */
const EVENTS = [
  "FPS",
  "assetGroups",
  "assetPreview",
  "bagChanged",
  "cellDetail",
  "entities",
  "gameError",
  "infoCardPositions",
  "inspected",
  "itemsBoxCleared",
  "itemsBoxCreated",
  "itemsBoxOverlayOpen",
  "itemsBoxPicked",
  "itemsBoxUpdated",
  "newDay",
  "playerAt",
  "potionDBSynced",
  "regionTiles",
  "syncStatus",
  "tileInfo",
  "toolExecuted",
  "worldReady",
];

async function files(dir: string, under = ""): Promise<string[]> {
  const found: string[] = [];
  for await (const e of Deno.readDir(`${dir}/${under}`)) {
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

Deno.test("apps/game-iso is sent the same worker events", async () => {
  // the names of `interface ToScreen`: one line each, two spaces in
  const text = await Deno.readTextFile(`${ROOT}/iso-game/protocol/toScreen.ts`);
  const events = text.split("export interface ToScreen {")[1].split(/^}/m)[0];
  assertEquals([...events.matchAll(/^  (\w+):/gm)].map((m) => m[1]).sort(), EVENTS);
});
