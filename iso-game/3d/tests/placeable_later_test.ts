/** The buildings of ages 6 to 9 and the moving things (footprint and rotations: placeable_test.ts). */
import { assert, assertEquals } from "@std/assert";
import { footprintSize, placeable, variantOf } from "../placeable.ts";
import { LATER } from "@iso-engine/generator/voxelBuilding/placeable/placeables/index.ts";
import { WORKS_MOVING } from "@iso-engine/generator/voxelBuilding/kits/industry/worksMoving.ts";

const at = { x: 0, y: 0, r: 0 };
const triangles = (id: string, seed: number, fill?: number): number => placeable(id, { ...at, seed, fill }).index.length / 3;
/** No output heap: houses, monuments, poles, lamps, places and moving things. */
const NO_HEAP = new Set(["maison_brique", "grande_forge", "viaduc", "poteau", "lampadaire", "antenne", "champ_solaire", "base_robots", "aeroport", "immeuble", "drapeau_lune", "drapeau_ocean", "bras_mecanique"]);

Deno.test("later ages: every id of the content plan is there", () => {
  const count = (kit: string) => LATER.filter((s) => s.kit === kit).length;
  assertEquals([count("industry"), count("railway"), count("signal"), count("today"), count("vehicle"), count("boats"), count("planets")], [12, 10, 13, 16, 3, 11, 6]);
  assertEquals(new Set(LATER.map((s) => s.id)).size, LATER.length);
});

Deno.test("later ages: 6 000 triangles at most (12 000 for the launch pad)", () => {
  for (const s of LATER) {
    for (let seed = 1; seed <= 6; seed++) {
      const n = triangles(s.id, seed, 100);
      assert(n <= (s.id === "pas_de_tir" ? 12000 : 6000), `${s.id}: ${n} triangles`);
    }
  }
});

Deno.test("later ages: the fill grows the output heap of every workshop", () => {
  for (const s of LATER.filter((s) => s.size > 0 && !NO_HEAP.has(s.id) && s.kit !== "paris")) { // the town of stone makes nothing: no heap
    assert(triangles(s.id, 1, 100) > triangles(s.id, 1, 0), `${s.id}: fill changes nothing`);
  }
});

Deno.test("later ages: the 3 variants of a building do not all look the same", () => {
  for (const s of LATER.filter((s) => s.size > 0)) {
    const looks = new Set([0, 1, 2].map((v) => {
      const seed = Array.from({ length: 60 }, (_, i) => i).find((i) => variantOf(i, s.id) === v)!;
      const m = placeable(s.id, { ...at, seed });
      return `${m.positions.reduce((a, p, i) => a + p * ((i % 97) + 1), 0).toFixed(1)} ${m.colors.reduce((a, c, i) => a + c * ((i % 89) + 1), 0).toFixed(1)}`;
    }));
    assert(looks.size >= 2, `${s.id}: one look only`);
  }
});

Deno.test("later ages: the launch pad rises in five stages, the rocket fits one cell", () => {
  const stages = [0, 25, 50, 75, 100].map((fill) => Math.max(...placeable("pas_de_tir", { ...at, seed: 1, fill }).positions.filter((_, i) => i % 3 === 1)));
  const sizes = [25, 50, 75, 100].map((fill) => triangles("pas_de_tir", 1, fill));
  for (let i = 1; i < sizes.length; i++) assert(sizes[i] > sizes[i - 1], `stage ${i + 1}: ${sizes}`);
  assert(stages[1] > stages[0] + 1.5, `the tower goes up: ${stages}`);
  assertEquals(footprintSize("fusee"), { w: 0, h: 0 });
});

Deno.test("later ages: wheels, blades, gears and the oil pump are moving parts", () => {
  for (const id of Object.keys(WORKS_MOVING)) {
    for (let seed = 1; seed <= 6; seed++) {
      const moving = placeable(id, { ...at, seed, split: true }).moving ?? [];
      assertEquals(moving.length, WORKS_MOVING[id].parts.length, id);
      for (const m of moving) assert(m.index.length > 0, `${id}: an empty moving part`);
    }
  }
  assert(placeable("puits_petrole", { ...at, seed: 1, split: true }).moving![0].swing);
});
