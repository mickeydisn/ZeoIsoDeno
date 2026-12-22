/** Les constructions posables : emprise fixe, mêmes graines = même dessin, JSON à jour. */
import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { generateWithRetries } from "@iso-engine/generator/building/place.ts";
import { footprint, footprintSize, placeable, PLACEABLES, variantOf } from "../web/placeable.ts";
import { AGE2, PLACEABLE_DATA } from "../web/placeableData.ts";

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

Deno.test("posables : chaque dessin reste dans son emprise, quelles que soient la graine et la rotation", () => {
  const out = new Map<string, number>();
  for (const p of PLACEABLES) {
    const { w, h } = footprintSize(p.id), W = Math.max(1, w), H = Math.max(1, h);
    for (const seed of SEEDS) {
      for (let r = 0; r < 4; r++) {
        const m = placeable(p.id, { x: 10, y: 20, r, seed });
        assert(m.index.length > 0, `${p.id} : vide`);
        for (let i = 0; i < m.positions.length; i += 3) {
          const x = m.positions[i], y = m.positions[i + 1], z = m.positions[i + 2];
          assert(Number.isFinite(x + y + z), `${p.id} : point faux`);
          const over = Math.max(9.5 - x, x - 9.5 - W, 19.5 - z, z - 19.5 - H, -0.2 - y);
          if (over > 0.001) out.set(p.id, Math.max(out.get(p.id) ?? 0, over));
        }
      }
    }
  }
  assertEquals([...out], [], "sortent de leurs cases (de combien)");
});

Deno.test("posables : même graine = même dessin ; 3 variantes ; la réserve monte en 5 paliers", () => {
  const at = { x: 0, y: 0, r: 0 };
  for (const p of PLACEABLES) {
    const a = placeable(p.id, { ...at, seed: 7 }), b = placeable(p.id, { ...at, seed: 7 });
    assertEquals([a.positions, a.colors, a.fx, a.index], [b.positions, b.colors, b.fx, b.index]);
    assertEquals(new Set(Array.from({ length: 60 }, (_, s) => variantOf(s, p.id))).size, 3);
  }
  const sizes = [0, 25, 50, 75, 100].map((fill) => placeable("tas_de_bois", { ...at, seed: 1, fill }).index.length);
  for (let i = 1; i < sizes.length; i++) assert(sizes[i] > sizes[i - 1], `palier ${i} : ${sizes}`);
  assertNotEquals(placeable("chantier", { ...at, seed: 1, fill: 0 }).colors, placeable("chantier", { ...at, seed: 1, fill: 100 }).colors);
  assertEquals(footprint("chantier", { x: 0, y: 0, size: 3 }).length, 9);
});

Deno.test("posables : le générateur de papa donne toujours une seule case, là où on pose", async () => {
  const { layoutCells } = await import("@iso-engine/asset/voxelBuilding/building.ts");
  for (const [id, conf] of Object.entries(PLACEABLE_DATA.buildings)) {
    for (const seed of SEEDS) {
      const { result } = generateWithRetries(conf, { isBlocked: () => false, start: { x: 7, y: 3 }, startTile: null }, seed, 1);
      assert(result.ok, id);
      assertEquals(layoutCells(result).map((c) => [c.x, c.y]), [[7, 3]], id);
    }
  }
});

Deno.test("posables : les JSON de iso-config/batiments-posables sont ceux de placeableData.ts", async () => {
  const root = new URL("../../../iso-config/batiments-posables/", import.meta.url);
  for (const part of ["buildings", "looks", "kits"] as const) {
    const names = [...Deno.readDirSync(new URL(part + "/", root))].map((e) => e.name).sort();
    assertEquals(names, Object.keys(PLACEABLE_DATA[part]).map((n) => n + ".json").sort());
    for (const [n, c] of Object.entries(PLACEABLE_DATA[part])) assertEquals(JSON.parse(await Deno.readTextFile(new URL(`${part}/${n}.json`, root))), JSON.parse(JSON.stringify(c)));
  }
});

Deno.test("posables âge 2 : 6 000 triangles au plus, 3 variantes qui ne se ressemblent pas, le remplissage fait grandir le tas", () => {
  const at = { x: 0, y: 0, r: 0 };
  assertEquals(AGE2.length, 17);
  for (const id of AGE2) {
    const tri = (seed: number, fill?: number) => placeable(id, { ...at, seed, fill }).index.length / 3;
    for (const seed of SEEDS) assert(tri(seed, 100) <= 6000, `${id} : ${tri(seed, 100)} triangles`);
    // trois variantes : les points ne sont pas les mêmes (miroir ou autre dessin)
    const looks = new Set(Array.from({ length: 30 }, (_, s) => variantOf(s, id)).map((v) => {
      const seed = Array.from({ length: 30 }, (_, s) => s).find((s) => variantOf(s, id) === v)!;
      const pos = placeable(id, { ...at, seed }).positions;
      let sig = 0;
      for (let i = 0; i < pos.length; i++) sig += pos[i] * ((i * 31) % 97 + 1);
      return sig.toFixed(2);
    }));
    assertEquals(looks.size, 3, `${id} : les trois variantes se ressemblent`);
  }
  // le tas de sortie : plus de triangles quand on remplit (les maisons, le relais et la tour du fourneau n'en ont pas)
  for (const id of AGE2.filter((i) => !["cabane_a", "cabane_b", "relais"].includes(i))) {
    assert(placeable(id, { ...at, seed: 1, fill: 100 }).index.length > placeable(id, { ...at, seed: 1, fill: 0 }).index.length, `${id} : le remplissage ne change rien`);
  }
});

Deno.test("posables âge 2 : la cabane 2 × 3 ne tourne que par demi-tours (elle garde ses cases)", () => {
  const a = placeable("cabane_a", { x: 0, y: 0, r: 1, seed: 1 }), b = placeable("cabane_a", { x: 0, y: 0, r: 0, seed: 1 });
  assertEquals([...a.positions], [...b.positions]);
  assertNotEquals([...placeable("cabane_a", { x: 0, y: 0, r: 2, seed: 1 }).positions], [...b.positions]);
});
