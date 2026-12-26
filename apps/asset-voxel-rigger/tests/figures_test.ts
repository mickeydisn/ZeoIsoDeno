/** The characters of the games: all listed, and those of Iso game 2 drawn by its own code, the very pictures of its sheets. */
import { assert, assertEquals } from "@std/assert";
import { decodePng } from "../../../libs/engine/raster/png.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { headingOf, renderCell } from "@iso-engine/asset/isoLife/sheet.ts";
import { SPECIES } from "../../../libs/3d/character/species.ts";
import { readGameUse } from "../../../libs/server/asset/gameUse.ts";
import { assetConfPath, ASSET_IMG_ABS } from "../../../libs/server/asset/assetConfigFiles.ts";
import { DIRS } from "../web/client/figures/lifeView.ts";
import { figureItems, gestureOf, lifeAnims } from "../web/client/figures/items.ts";
import { RIG_CONF_FILE } from "../serve.ts";

const { figures } = await readGameUse(), rendered = JSON.parse(await Deno.readTextFile(RIG_CONF_FILE)).species as string;
const items = figureItems(Object.keys(SPECIES).map((name) => ({ name, group: "Humans" })), rendered, figures, (id) => id);
const conf = async (group: string): Promise<TypeAssetGroupConfig> => JSON.parse(await Deno.readTextFile(assetConfPath(group)!));

Deno.test("the list: ids said once, each game has people, the two games of the rules have animals", () => {
  assertEquals(new Set(items.map((i) => i.id)).size, items.length);
  assert(items.some((i) => i.species === rendered && i.games.includes("game-iso")));
  for (const game of ["game-iso", "game-iso2", "game-3d"] as const) {
    const kinds = new Set(items.filter((i) => i.figure && i.games.includes(game)).map((i) => i.figure!.kind));
    assertEquals([...kinds].sort(), game === "game-iso" ? ["people"] : ["animals", "people"], game);
  }
});

Deno.test("each figure of Iso game 2 has its gestures from the code, the ones of its sheet", async () => {
  for (const f of figures.filter((f) => f.game === "game-iso2")) {
    const code = lifeAnims(f.group), sheet = await conf(f.group!);
    assert(code, f.id);
    assertEquals(code.anims.map((a) => [a.label, a.frames]), sheet.images.map((i) => [i.label, i.frames]), f.id);
    assertEquals([code.cell.w, code.cell.h], [sheet.imgWidth, sheet.imgHeight], f.id);
    assert(code.anims.some((a) => gestureOf(a.label, f.group!) === "walk"), f.id);
  }
  assertEquals(lifeAnims("life_man_nobody_f"), undefined);
});

Deno.test("what the page draws is the picture the game shows, in the 8 directions", async () => {
  for (const group of ["life_man_miner_f", "life_beast_cow", "life_man_astronaut", "life_vox_cook"]) {
    const { cell, anims } = lifeAnims(group)!, png = await decodePng(await Deno.readFile(`${ASSET_IMG_ABS}/life/${group}.png`));
    const row = anims.findIndex((a) => gestureOf(a.label, group) === "walk"), frame = 2;
    for (let d = 0; d < DIRS.length; d++) {
      const drawn = renderCell(anims[row].draw(frame), headingOf(d), cell, anims[row].bare, anims[row].rim);
      let off = 0;
      for (let y = 0; y < cell.h; y++) for (let x = 0; x < cell.w * 4; x++) if (Math.abs(drawn.data[y * cell.w * 4 + x] - png.data[((row * 8 + d) * cell.h + y) * png.width * 4 + frame * cell.w * 4 + x]) > 1) off++;
      assertEquals(off, 0, `${group} ${DIRS[d]}`);
    }
  }
});
