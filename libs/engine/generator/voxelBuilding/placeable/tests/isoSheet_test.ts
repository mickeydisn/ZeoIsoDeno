import { assert, assertEquals } from "@std/assert";
import { isoSheet } from "../iso/sheet.ts";

/** Opaque pixels of row `r` of a sheet. */
function drawn(sheet: ReturnType<typeof isoSheet>, label: string): number {
  const { image, config } = sheet, r = config.images.findIndex((i) => i.label === label), from = r * config.imgHeight * image.width * 4;
  let n = 0;
  for (let i = from + 3; i < from + config.imgHeight * image.width * 4; i += 4) if (image.data[i]) n++;
  return r < 0 ? -1 : n;
}

Deno.test("a model that moves and stocks has its base, its part frames, its stock overlays", () => {
  const sheet = isoSheet("moulin_vent"), labels = sheet.config.images.map((i) => i.label);
  assertEquals(sheet.config.images[0].anim, { base: "base_moulin_vent", part: "part_moulin_vent", frames: 4, speed: 0.9 });
  for (let k = 0; k < 4; k++) assert(labels.includes(`part_moulin_vent_${k}`));
  assert(drawn(sheet, "part_moulin_vent_0") > 100 && drawn(sheet, "base_moulin_vent") < drawn(sheet, "bld_moulin_vent"));
});

Deno.test("the stock shows over the empty building, the fire shines alone", () => {
  const pile = isoSheet("tas_de_bois"), fire = isoSheet("feu_de_camp");
  // a level that rubs something out of the empty building is stored whole, the others as what they add
  const stock = (k: number) => drawn(pile, `fill_tas_de_bois_${k}`) + (pile.config.images[k].whole ? 0 : drawn(pile, "bld_tas_de_bois"));
  assert(stock(4) > stock(1));
  assert(drawn(fire, "lit_feu_de_camp") > 0 && drawn(fire, "lit_feu_de_camp") < drawn(fire, "bld_feu_de_camp"));
});

Deno.test("the building site has its stages for 1, 2 and 3 tiles a side", () => {
  const site = isoSheet("chantier"), of = (size: number) => site.config.images.find((i) => i.label === `site_${size}_0`)!;
  assertEquals([of(1).footprint, of(3).footprint], [[1, 1], [3, 3]]);
  assert(drawn(site, "site_3_4") > drawn(site, "site_1_4"));
});
