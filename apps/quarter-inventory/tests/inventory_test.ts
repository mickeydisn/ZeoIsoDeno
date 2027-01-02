/** The inventory, computed from the real rules and configs: each block once, every picture and tile it shows exists. */
import { assert, assertEquals } from "@std/assert";
import { rules } from "../../../libs/engine/game/tests/growGame.ts";
import { BUILDINGS } from "../../../libs/engine/generator/building/tests/buildings.ts";
import { normalizeConfig } from "../../../libs/engine/generator/building/config/normalize.ts";
import { modelOf } from "@iso-engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { familyOf } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { blocksOfQuarter, bodyShape, cardLayout, catalog, GROUPS, isCut, isSlim, loneEntries, OLD_SORTS, quartersOf, sceneOf, shapesFor, slimCut, slimShapes, slimTiles, SORTS, turnedLayout } from "../web/blocks/inventory.ts";

Deno.test("inventory: each block of the growing buildings once, with its pictures and tiles", () => {
  const configs = new Map(Object.entries(BUILDINGS).map(([id, c]) => [id, normalizeConfig(structuredClone(c))]));
  const quarters = quartersOf(rules);
  assertEquals(quarters.length, rules.builds.filter((b) => b.grows).length);
  const all = catalog(quarters, configs);
  assertEquals(new Set(all.map((e) => e.id)).size, all.length);
  // every kind of every quarter is in exactly one entry
  for (const q of quarters) {
    const blocks = blocksOfQuarter(q, quarters, configs);
    assert(blocks.length > 0, q.config);
    for (const b of blocks) assertEquals(all.filter((e) => e.targets.includes(b.target) && e.used.includes(q)).length, 1, `${q.config}:${b.target}`);
  }
  // no kind of a family is forgotten: every one that has a place in the rules is a block
  for (const q of quarters) {
    const cfg = configs.get(q.config)!, kinds = familyOf(cfg)?.family.kinds ?? {}, shown = new Set(blocksOfQuarter(q, quarters, configs).map((b) => b.target));
    for (const k of q.def.grows!.kinds) if (k.target in kinds && !k.way) assert(shown.has(k.target), `${q.config}: ${k.target} is not shown`);
  }
  // every block with a kind has a scene that holds its own cells; the relation of its sort is there for most
  const counts: Record<string, number> = {}, found: Record<string, [number, number]> = {};
  for (const e of all) {
    counts[e.sort] = (counts[e.sort] ?? 0) + 1;
    const cfg = configs.get(e.quarter.config)!, kind = familyOf(cfg)?.family.kinds[e.target];
    if (!kind) continue;
    const scene = sceneOf(cfg, e.quarter, e.target);
    assert(scene && scene.own.size > 0 && scene.layout.some((t) => scene.own.has(`${t.x},${t.y}`)), `${e.id}: no scene`);
    if (scene.found === null) continue;
    const n = found[e.sort] ??= [0, 0];
    n[0] += Number(scene.found), n[1]++;
  }
  console.log("sorts", JSON.stringify(counts), "relation found", JSON.stringify(found));
  for (const s of ["nook", "slim"]) assert(found[s][0] > found[s][1] / 2, `${s}: ${found[s]}`);
  for (const e of all) {
    const cfg = configs.get(e.quarter.config)!, have = new Set([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => t.name));
    assert(cardLayout(cfg, e.quarter, e).length > 0, `${e.id}: no picture`);
    const names = [...e.tiles];
    if (isSlim(cfg, e.target)) {
      const cuts = slimShapes(cfg, e.target).map((s) => slimCut(cfg, s.cells));
      assert(cuts.every((c) => c), `${e.id}: a shape is missing`);
      names.push(...cuts.flatMap((c) => [...c!.used.keys()]), ...slimTiles(e.target).map((t) => t.name));
    } else if (isCut(cfg, e.target)) {
      const cuts = shapesFor(cfg, e.target).map((s) => bodyShape(cfg, e.target, s));
      assert(cuts.length > 0 && cuts.every((c) => c), `${e.id}: a shape is missing`);
      names.push(...cuts.flatMap((c) => [...c!.used.keys()]));
    } else {
      const size = turnedLayout(cfg, e.quarter, e, 0).length;
      for (const turn of [1, 2, 3]) assertEquals(turnedLayout(cfg, e.quarter, e, turn).length, size, `${e.id}: turn ${turn}`);
    }
    for (const name of names) assert(have.has(name), `${e.id}: ${name}`);
  }
});

Deno.test("inventory: each sort is in one group, and two blocks with one name tell themselves apart", () => {
  const sorts = GROUPS.flatMap((g) => g.sorts);
  assertEquals([...sorts].sort(), Object.keys(SORTS).sort());
  assert(Object.values(OLD_SORTS).flat().every((s) => sorts.includes(s)));
  const configs = new Map(Object.entries(BUILDINGS).map(([id, c]) => [id, normalizeConfig(structuredClone(c))]));
  const all = catalog(quartersOf(rules), configs), seen = new Map<string, string>();
  for (const e of all) {
    const key = `${e.name}|${e.age}|${e.quarter.type}`, before = seen.get(key);
    assert(before === undefined || e.twin && e.twin !== before, `${e.id}: same name, not told apart`);
    seen.set(key, e.twin ?? "");
  }
});

Deno.test("inventory: the buildings out of the quarters, each with its size and its picture", async () => {
  const lone = loneEntries(rules);
  assertEquals(new Set(lone.map((e) => e.id)).size, lone.length);
  for (const e of lone) {
    const model = modelOf(e.quarter.def, 0, e.age);
    assertEquals(e.label, `bld_${model}`, e.id);
    const sheet = JSON.parse(await Deno.readTextFile(new URL(`../../../iso-config/asset-manager/Single_${model}.json`, import.meta.url)));
    assert(sheet.images.some((i: { label: string }) => i.label === e.label), `${e.id}: no picture`);
  }
  const names = lone.map((e) => `${e.name}|${e.age}|${e.twin ?? ""}`);
  assertEquals(new Set(names).size, names.length);
  console.log("lone", lone.length);
});
