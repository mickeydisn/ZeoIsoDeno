/** Les constructions posables : emprise fixe, mêmes graines = même dessin, JSON à jour. */
import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { generateWithRetries } from "@iso-engine/generator/building/place.ts";
import { footprint, footprintSize, placeable, PLACEABLES, variantOf } from "../web/placeable.ts";
import { PLACEABLE_DATA } from "../web/placeableData.ts";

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
