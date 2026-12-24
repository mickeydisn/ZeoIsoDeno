/**
 * apps/game-iso is version 1: exactly the page of main, in its files and in what the worker
 * does for it (GAME1_OPTIONS, iso-game/protocol/gameOptions.ts).
 *
 *   deno test -A apps/game-iso2/tests
 */
import { assertEquals } from "@std/assert";
import { dirname, fromFileUrl, resolve } from "jsr:@std/path@1";
import { GAME1_OPTIONS } from "../../../iso-game/protocol/gameOptions.ts";

const ROOT = resolve(dirname(fromFileUrl(import.meta.url)), "../../..");
const ORIGINAL = `${ROOT}/apps/game-iso`;

/** SHA-256 of every file of game-iso/web on main, commit ffdf02e95 (name and text, whatever the line ends). */
const FILES = "cc886971013e5f2b89dad65eba101547e9c3be1d8cedfab7591b8acc71cc5180";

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

Deno.test("apps/game-iso is given nothing new: every new behaviour is off unless a page asks", () => {
  const { content, ...switches } = GAME1_OPTIONS;
  assertEquals(content, "v1");
  assertEquals(Object.values(switches).filter(Boolean), []);
});
