/**
 * The docs name every module folder of the three places that grow fastest: the
 * rules, the game's screen and the 3D. A new sub-folder there must be written in
 * a `where` of the catalog (the module itself covering it is not enough).
 */
import { assertEquals } from "@std/assert";
import { DOC_GROUPS } from "../web/docs/catalog.ts";

const ROOT = new URL("../../../", import.meta.url);
const WATCHED = ["libs/engine/game", "libs/web/gameUi", "iso-game/3d"];
const modules = DOC_GROUPS.flatMap((g) => g.modules);
const named = modules.flatMap((m) => m.features.flatMap((f) => f.where));

async function subFolders(dir: string): Promise<string[]> {
  const found: string[] = [];
  for await (const entry of Deno.readDir(new URL(`${dir}/`, ROOT))) {
    if (!entry.isDirectory || entry.name === "tests") continue;
    const path = `${dir}/${entry.name}`;
    found.push(path, ...await subFolders(path));
  }
  return found;
}

Deno.test("the docs have a module for the rules, the screen and the 3D", () => {
  assertEquals(WATCHED.filter((w) => !modules.some((m) => m.path === w)), []);
});

Deno.test("every module folder of the rules, the screen and the 3D is named in the docs", async () => {
  const folders = (await Promise.all(WATCHED.map(subFolders))).flat();
  const missing = folders.filter((dir) => !named.some((w) => w === `${dir}/` || w.startsWith(`${dir}/`)));
  assertEquals(missing, []);
});
