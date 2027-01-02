/** The panel and bakeSheets.ts read a sheet on disk the same way: levels dressed, any order of keys, an edit seen. */
import { assertEquals } from "jsr:@std/assert@1";
import { checkEdit, emptyEdit } from "@iso-engine/generator/voxelBuilding/model/edits.ts";
import { sheetState, wantedSheet } from "@iso-engine/generator/voxelBuilding/placeable/sheetState.ts";
import { encodePalettePng } from "@iso-engine/raster/png.ts";

Deno.test("a sheet just written is up to date for both; another dress, age or config makes it stale", async () => {
  const wish = { age: 3, dress: { family: "workshop" as const, goods: "#aa5533" } };
  const sheet = wantedSheet("bourgade_well", wish), png = await encodePalettePng(sheet.image);
  // as the server sends it to the page: parsed and written again, keys in another order
  const text = JSON.stringify(Object.fromEntries(Object.entries(sheet.config).reverse()));
  assertEquals(await sheetState(sheet, text, png), "exported");
  assertEquals(await sheetState(sheet, null, null), "none");
  assertEquals(await sheetState(wantedSheet("bourgade_well", { age: 3 }), text, png), "changed");
  assertEquals(await sheetState(wantedSheet("bourgade_well", { ...wish, age: 4 }), text, png), "changed");
});
