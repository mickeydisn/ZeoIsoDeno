/** The state of a 2D export: not exported, exported, changed since. */
import { assertEquals } from "jsr:@std/assert";
import { exportState } from "@iso-engine/asset/isoExport.ts";
import { encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";

Deno.test("an export is told apart: never, up to date, changed", async () => {
  const picture = new Raster(4, 2);
  picture.data.fill(200);
  const config = { src: "a/A.png", imgWidth: 1, imgHeight: 2, images: [{ row: 0, label: "x" }] };
  const wanted = { config, label: "x", row: 0, picture };
  const text = JSON.stringify(config), png = await encodePng(picture);
  assertEquals(await exportState(wanted, null, null), "none");
  assertEquals(await exportState({ ...wanted, label: "y" }, text, png), "none");
  assertEquals(await exportState(wanted, text, png), "exported");
  assertEquals(await exportState(wanted, text, await encodePng(new Raster(4, 2))), "changed");
  assertEquals(await exportState(wanted, text, null), "changed");
});
