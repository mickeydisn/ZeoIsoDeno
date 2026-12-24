/** The game selector of the page: the rows each game draws, and the nature Iso game 2 draws by code, sheets on disk. */
import { assert, assertEquals } from "@std/assert";
import { assetSrcPath } from "@iso-engine/asset/sheetConfig.ts";
import { assetConfPath, REPO_ROOT } from "../../../libs/server/asset/assetConfigFiles.ts";
import { readGameReads, readGameUse } from "../../../libs/server/asset/gameUse.ts";
import { codeKinds, gamesOf } from "../web/games.ts";
import type { SheetRow } from "../web/types.ts";

const use = await readGameUse(), files = (await readGameReads()).plants.sheets;
const rows = Object.values(files).flatMap((text) => JSON.parse(text).rows as SheetRow[]);

Deno.test("each game has rows of the app; a row switched off is in none", () => {
  for (const game of ["game-iso", "game-iso2", "game-3d"] as const) assert(rows.some((r) => gamesOf(use, r).includes(game)), game);
  const used = rows.find((r) => gamesOf(use, r).length)!;
  assertEquals(gamesOf(use, { ...used, off: true }), []);
  assertEquals(gamesOf(use, { label: "vox_nobody" }), []);
});

Deno.test("the nature of Iso game 2 is listed: trees, rocks, ground, water, canal, relief, with their sheet and their code", async () => {
  const sheets = codeKinds(use).flatMap((k) => k.sheets), names = sheets.map((s) => s.group);
  for (const wanted of ["life_rocks", "life_nature", "life_ground", "life_water", "life_canal", "life_sides"]) assert(names.includes(wanted), wanted);
  assert(names.some((n) => n.startsWith("life_tree_")));
  assertEquals(new Set(names).size, names.length);
  for (const s of sheets) {
    const conf = JSON.parse(await Deno.readTextFile(assetConfPath(s.group)!));
    await Deno.stat(`${REPO_ROOT}/${assetSrcPath(conf.src)}`);
    await Deno.stat(`${REPO_ROOT}/${s.source}`);
  }
});
