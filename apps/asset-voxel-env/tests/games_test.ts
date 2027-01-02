/** The game selector of the page: the rows each game draws, and the nature Iso game 2 draws by code, sheets on disk. */
import { assert, assertEquals } from "@std/assert";
import { assetSrcPath } from "@iso-engine/asset/sheetConfig.ts";
import { assetConfPath, REPO_ROOT } from "../../../libs/server/asset/assetConfigFiles.ts";
import { readGameReads, readGameUse } from "../../../libs/server/asset/gameUse.ts";
import { codeKinds, gamesOf } from "../web/games.ts";
import type { SheetRow } from "../web/types.ts";

const use = await readGameUse(), files = (await readGameReads()).plants.sheets;
const rows = Object.values(files).flatMap((text) => JSON.parse(text).rows as SheetRow[]);

Deno.test("the game draws all its plants by code: no row of the app is its own; a row switched off is in none", () => {
  assert(rows.length > 0);
  assertEquals(rows.filter((r) => gamesOf(use, r).includes("game-iso2")), []);
  const own = { ...use, plants: { vox_grass: ["game-iso2" as const] } };
  assertEquals(gamesOf(own, { label: "vox_grass" }), ["game-iso2"]);
  assertEquals(gamesOf(own, { label: "vox_grass", off: true }), []);
  assertEquals(gamesOf(use, { label: "vox_nobody" }), []);
});

Deno.test("the nature of Iso game 2 is listed: trees, rocks, ground, water, waterside, relief, with their sheet and their code", async () => {
  const sheets = codeKinds(use).flatMap((k) => k.sheets), names = sheets.map((s) => s.group);
  for (const wanted of ["life_rocks", "life_nature", "life_ground", "life_water", "life_waterside", "life_sides"]) assert(names.includes(wanted), wanted);
  assert(names.some((n) => n.startsWith("life_tree_")));
  assertEquals(new Set(names).size, names.length);
  for (const s of sheets) {
    const conf = JSON.parse(await Deno.readTextFile(assetConfPath(s.group)!));
    await Deno.stat(`${REPO_ROOT}/${assetSrcPath(conf.src)}`);
    await Deno.stat(`${REPO_ROOT}/${s.source}`);
  }
});
