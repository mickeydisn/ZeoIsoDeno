/** The voxel cast: every label the game asks has its picture, the figures stand P high on the ground, `?perso=ancien`. */
import { assert, assertEquals } from "@std/assert";
import { castFaces, castAnims, CAST, CAST_CELL, PLAYER, PLAYER_GESTURES, strideOf, TRADE_ANIMAL, tradeGestures } from "../../../libs/3d/character/isoCast.ts";
import { astronautAnims, tradeAnims, TRADES } from "../../../libs/engine/asset/isoLife/people.ts";
import { P } from "../../../libs/engine/asset/isoLife/scale.ts";
import { headingOf, renderCell } from "../../../libs/engine/asset/isoLife/sheet.ts";
import { castLabel, isVoxel, VOXEL, WALK } from "../web/js/play/cast.ts";

const conf = async (group: string): Promise<{ images: { label: string; row: number; frames: number }[] }> =>
  JSON.parse(await Deno.readTextFile(new URL(`../../../iso-config/asset-manager/${group}.json`, import.meta.url)));

Deno.test("every label the game asks of the old people is in a sheet of the voxel cast, 8 rows each", async () => {
  const found = new Map<string, number>();
  for (const who of CAST) {
    const { images } = await conf(`life_vox_${who}`);
    assertEquals(images.map((i) => [i.label, i.frames]), castAnims(who).map((a) => [a.label, a.frames]), who);
    for (const [i, image] of images.entries()) assertEquals(image.row, i * 8, image.label), found.set(image.label, image.frames);
  }
  const asked = [...astronautAnims(), ...TRADES.flatMap((t) => [true, false].flatMap((f) => tradeAnims(t, f)))];
  for (const { label } of asked) assert(found.has(castLabel(label, true)), label);
  for (const [label, frames] of found) assertEquals(frames, /_(stand|sit)$/.test(label) ? 1 : 4, label);
});

Deno.test("the astronaut and the animals stand P high, feet on the ground", () => {
  for (const [species, g] of [[PLAYER, PLAYER_GESTURES.stand], ...TRADES.map((t) => [TRADE_ANIMAL[t], tradeGestures(t).stand] as const)] as const) {
    const zs = castFaces(species, g, 0, true).flatMap((q) => q.pts.map((p) => p[2]));
    assert(Math.abs(Math.min(...zs)) < 0.01, `${species} floor ${Math.min(...zs)}`);
    assert(Math.abs(Math.max(...zs) / P - 1) < 0.1, `${species} ${Math.max(...zs)}`);
  }
});

Deno.test("no frame of the cast is cut by its cell, in any direction", () => {
  const { w, h } = CAST_CELL;
  for (const who of CAST) {
    for (const a of castAnims(who)) {
      for (let f = 0; f < a.frames; f++) {
        const faces = a.draw(f);
        for (let r = 0; r < 8; r++) {
          const { data } = renderCell(faces, headingOf(r), CAST_CELL);
          const edge = (x: number, y: number) => data[(y * w + x) * 4 + 3] > 0;
          for (let x = 0; x < w; x++) assert(!edge(x, 0) && !edge(x, h - 1), `${a.label} ${f} ${r}`);
          for (let y = 0; y < h; y++) assert(!edge(0, y) && !edge(w - 1, y), `${a.label} ${f} ${r}`);
        }
      }
    }
  }
});

Deno.test("the walk's stride is the one of the figure", () => {
  assert(VOXEL);
  for (const t of TRADES) assert(Math.abs(strideOf(TRADE_ANIMAL[t], "Walk") - WALK.stride) < 0.01, t);
});

Deno.test("?perso=ancien gives the old people back", () => {
  assertEquals([isVoxel(""), isVoxel("?x=1"), isVoxel("?perso=ancien")], [true, true, false]);
  assertEquals(castLabel("man_cook_f_walk", false), "man_cook_f_walk");
  assertEquals([castLabel("man_cook_f_walk", true), castLabel("man_astronaut_chop", true), castLabel("beast_deer_walk", true)], ["vox_cook_walk", "vox_astronaut_chop", "beast_deer_walk"]);
});
