/** The growing works of age 4: their files are what the code writes, their halls join, every way leads somewhere. */
import { assert, assertEquals } from "@std/assert";
import { isWayTile } from "../../../game/courts.ts";
import { formatBuilding, formatGraph } from "../assemble/conf.ts";
import { craftGraph, craftRecipe } from "../grow/families/craftsGraph.ts";
import { CRAFT_KINDS, CRAFTS } from "../grow/families/craftsKinds.ts";
import { grow } from "../grow/grow.ts";
import { isSail, SAILS, sailsOver } from "../grow/sails.ts";
import { BUILDINGS, FILES } from "./buildings.ts";

const root = new URL("../../../../../iso-config/", import.meta.url);
type Pieces = Record<string, { variants: { assets: { key: string; h: number }[] }[] }>;
const pictures = (kit: string) => Object.values((FILES.kits[`3d-${kit}`] as { pieces: Pieces }).pieces).flatMap((p) => p.variants).flatMap((v) => v.assets);

const LIST = "hall4,paper4,hall4,book4,steel4,canteen4,thing4,salt4,hall4,cone4,thing4,mill4,sand4,crane4,hall4,thing4,forge3,hall4,bakery3,hearth1,hall4,loom2".split(",");
function works(seed: number) {
  let a: (ReturnType<typeof grow> & { ok: true }) | null = null, n = 0;
  for (const target of LIST) {
    const r = grow(BUILDINGS.grow_craft4, { config: "grow_craft4", seed, reach: 21, blocked: [], units: [{ target, bias: "radial", targetFirst: true, steps: 1 }], ...(a ? { from: { names: a.names, grown: a.grown, closed: a.closed, done: [{ kind: "x", n }] } } : {}) });
    assert(r.ok, `${seed}: no room for ${target}`);
    a = r, n++;
  }
  return new Map([...a!.grown, ...a!.closed].map(([x, y, t]) => [`${x},${y}`, a!.names[t]]));
}

Deno.test("works of age 4: the files are what the code writes, and no sheet is higher than 8000 px", async () => {
  const levels = (kit: string, tile: string) => pictures(kit).filter((a) => a.key.startsWith(`3d-${kit}_${tile}_`)).map((a) => a.h);
  assertEquals(await Deno.readTextFile(new URL("generator-building-graph/grow_craft4.json", root)), formatGraph(craftGraph()));
  assertEquals(await Deno.readTextFile(new URL("building-config/grow_craft4.json", root)), formatBuilding(craftRecipe(levels)));
  for (const kit of Object.keys(FILES.kits).filter((k) => k.startsWith("3d-craft4_"))) assert(pictures(kit.slice(3)).length * 224 <= 8000, kit);
});

Deno.test("works of age 4: every tile has its pictures, those of the older trades too", () => {
  const known = new Set(Object.values(FILES.kits).flatMap((k) => Object.values((k as { pieces: Pieces }).pieces)).flatMap((p) => p.variants).flatMap((v) => v.assets).map((a) => a.key));
  const { startTileOptions, listFaceKey } = BUILDINGS.grow_craft4;
  for (const t of [...startTileOptions, ...listFaceKey]) {
    if (/^(X\d|Grass)/.test(t.name!)) continue;
    const keys = t.variants?.[0]?.assets.map((a) => a.key!) ?? [];
    assert(keys.length && keys.every((k) => known.has(k)), `${t.name}: ${keys}`);
  }
  // the workshops of ages 2 and 3: the eight parts of a slim house; the flat stones and the hearth: a block of four
  for (const [kind, k] of Object.entries(CRAFT_KINDS)) if (k.age < 4) assertEquals(listFaceKey.filter((t) => new RegExp(`^${kind}(Lone\\d|Head[01]|Tail[01]|Line|Door|Bend|Notch)$`, "i").test(t.name!)).length, k.how === "slim" ? 8 : 4, kind);
});

Deno.test("works of age 4: wings with real corners, some with a fork, and one net of ways from the gate", () => {
  let forks = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const cells = works(seed), names = [...cells.values()], way = new Set([...cells].filter(([, n]) => isWayTile(n)).map(([k]) => k));
    assert(names.some((n) => /^Hall4(Turn|Fork)4$/.test(n)), `${seed}: only straight halls`);
    if (names.includes("Hall4Fork4")) forks++;
    const seen = new Set([[...way][0]]);
    for (const k of seen) {
      const [x, y] = k.split(",").map(Number);
      for (const n of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) if (way.has(n)) seen.add(n);
    }
    assertEquals(way.size - seen.size, 0, `${seed}: ways apart`);
  }
  assert(forks >= 1, `${forks} forks`);
});

Deno.test("works of age 4: every trade of the age ends a wing of a hall, none stands alone", () => {
  const heads = Object.keys(CRAFTS.kinds).filter((k) => CRAFTS.kinds[k].head);
  assertEquals(heads, ["paper4", "book4", "sand4", "salt4", "cone4", "steel4", "mill4"]);
  for (let seed = 1; seed <= 8; seed++) {
    const cells = [...works(seed)], halls = new Set(cells.filter(([, n]) => /^Hall4/.test(n)).map(([k]) => k));
    for (const k of heads) {
      const own = cells.filter(([, n]) => n.toLowerCase().startsWith(`${k}head`));
      assert(own.length, `${seed}: no ${k}`);
      assert(own.some(([c]) => { const [x, y] = c.split(",").map(Number); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => halls.has(`${x + i},${y + j}`)); }), `${seed}: ${k} stands alone`);
    }
  }
});

Deno.test("sails: each position names the pictures that were baked, all of them", () => {
  const baked = SAILS.kits.flatMap((k) => pictures(k)).map((a) => a.key), said = [0, 1, 2].flatMap((x) => sailsOver(`3d-craft4_sails_wall_${x}_3_NE`)!.levels.flatMap((l) => l.labels.filter(Boolean)));
  assertEquals(said.sort(), baked.sort());
  assertEquals(["3d-craft4_sails_wall_1_3_SW", "3d-craft4_mill_wall_1_3_SW"].map(isSail), [true, false]);
  assertEquals(BUILDINGS.grow_craft4.listFaceKey.filter((t) => t.variants?.[0]?.assets.some((a) => isSail(`${a.key}_NE`))).map((t) => t.name), ["Mill4Head0", "Mill4Head1", "Mill4Head2"]);
});
