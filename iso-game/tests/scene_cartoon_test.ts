/** The cartoon land of the scene (render/scene/ground/cartoonGround.ts): kinds, joins, soft steps and cliffs. deno test -A iso-game/tests */
import { assert, assertEquals } from "@std/assert";
import { groundImages, LANDS } from "@iso-engine/asset/isoLife/land/ground.ts";
import { terrace } from "@iso-engine/iso/view.ts";
import { paintCartoonTile } from "../render/scene/ground/cartoonGround.ts";
import type { SceneLand } from "../render/scene/ground/land.ts";
import { landKind, plantLabel, WATER } from "@iso-engine/asset/isoLife/land/landKinds.ts";

const kind = (name: string) => name === "water" ? WATER : LANDS.indexOf(name as never);

/** Paints the tile (0,0) of `own`; `at`: what else is around it. The labels asked, and the colours of its sides. */
function paint(own: string, at: Record<string, string> = {}, levels: Record<string, number> = {}) {
  const labels: string[] = [], fills: string[] = [];
  const ctx = { beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, closePath() {}, stroke() {}, fill() { fills.push(String(this.fillStyle)); }, fillStyle: "" };
  const land = {
    kind: (x: number, y: number) => kind(at[`${x},${y}`] ?? own),
    level: (x: number, y: number) => levels[`${x},${y}`] ?? 5,
    painted: () => null,
  };
  paintCartoonTile(ctx as never, land as unknown as SceneLand, (_c, label) => (labels.push(label), true), 0, 0, 5, 0, 0, true);
  return { joins: labels.filter((l) => l.includes("_edge_")), labels, fills };
}

Deno.test("every biome of the game is a drawn land, and water is water", async () => {
  const text = await Deno.readTextFile(new URL("../../iso-config/generator-map/default/biomes.json", import.meta.url));
  const names = [...text.matchAll(/"name": "([^"]+)"/g)].map((m) => m[1]);
  assert(names.length > 20);
  for (const name of names) assert(landKind(name, false) >= 0 && landKind(name, false) <= WATER, name);
  assertEquals([landKind("Beach", false), landKind("Beach", true), landKind("Prairie", false)], [kind("sand"), WATER, kind("grass")]);
});

Deno.test("a land goes over its neighbour by the side, or by the corner when no side has it", () => {
  assertEquals(paint("dirt").joins, []);
  assertEquals(paint("dirt", { "1,0": "grass", "1,1": "grass" }).joins, ["ground_grass_edge_NE"]);
  assertEquals(paint("dirt", { "-1,-1": "grass" }).joins, ["ground_grass_edge_S"]);
  assertEquals(paint("grass", { "1,0": "dirt" }).joins, [], "the lower land does not go over the higher one");
  assertEquals(paint("water", { "0,1": "stone" }).joins, ["ground_shore_edge_NW"]);
  assertEquals(paint("dirt", { "1,0": "grass" }, { "1,0": 9 }).joins, [], "no join across a cliff");
});

Deno.test("a step of one level is a softer side than a cliff; flat land has no side", () => {
  assertEquals(paint("grass").fills.length, 1);
  const step = paint("grass", {}, { "0,-1": 4 }).fills, cliff = paint("grass", {}, { "0,-1": 1 }).fills;
  assertEquals([step.length, cliff.length], [2, 2]);
  const red = (c: string) => Number(c.match(/\d+/)![0]);
  assert(red(cliff[0]) < red(step[0]) && red(step[0]) < red(step[1]));
  assertEquals([terrace(4.4), terrace(4.6)], [4, 5]);
});

Deno.test("the trees of the map become the drawn ones, white on snow; the other plants are kept", async () => {
  const known = new Set<string>();
  for (const s of ["oak", "birch", "pine", "palm", "dead", "fruit"]) {
    const sheet = JSON.parse(await Deno.readTextFile(new URL(`../../iso-config/asset-manager/life_tree_${s}.json`, import.meta.url)));
    for (const i of sheet.images) known.add(i.label);
  }
  for (const key of ["tree_fat_SW#hue-rotate(3deg)", "tree_pineRoundC_NE", "tree_palmTall_NE", "tree_thin_NE#x"]) {
    for (const land of ["grass", "snow"]) {
      const made = plantLabel(key, kind(land), 1234), label = made.replace(/_(NE|NW|SE|SW)$/, "");
      assert(known.has(label), made);
      assertEquals(plantLabel(made, kind(land), 1), made, "said twice: the same");
    }
  }
  assert(plantLabel("tree_pineRoundC_NE", kind("snow"), 1).includes("winter"));
  assertEquals(plantLabel("mushroom_red_NE#x", kind("grass"), 5), "mushroom_red_NE#x");
});

Deno.test("every label asked is in the sheet", () => {
  const known = new Set(groundImages().map((i) => i.label));
  for (const land of [...LANDS, "water"]) {
    for (const l of paint(land, { "1,0": "snow", "0,1": "water", "-1,0": "grass", "0,-1": "sand" }).labels) assert(known.has(l.replace(/_(N|S)?(E|W)?$/, "")), l);
  }
});
