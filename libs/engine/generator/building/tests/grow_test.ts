/** Growing buildings (grow/): what was grown stays, the close is thrown away, the same ask gives the same building. */
import { isGardenTile } from "../../../game/courts.ts";
import { assert, assertEquals } from "@std/assert";
import type { GrowAnswer, GrowAsk, GrowState } from "../../../game/growTypes.ts";
import { blocksOf } from "../grow/blocks.ts";
import { grow } from "../grow/grow.ts";
import { STORE_KINDS } from "../grow/storeKinds.ts";
import { CRAFTS1_KINDS } from "../grow/crafts1Kinds.ts";
import { STORES1_KINDS, STORES2_KINDS } from "../grow/stores12Kinds.ts";
import { CRAFTS2_KINDS } from "../grow/crafts2Kinds.ts";
import { CRAFTS3_KINDS } from "../grow/crafts3Kinds.ts";
import { CRAFTS5_KINDS } from "../grow/crafts5Kinds.ts";
import { CRAFT_KINDS } from "../grow/craftsKinds.ts";
import { HOMES5_KINDS } from "../grow/homes5Kinds.ts";
import { HOME_KINDS } from "../grow/homesKinds.ts";
import { QUARTERS } from "../grow/quarters6Graph.ts";
import { RESEARCH_KINDS } from "../grow/researchKinds.ts";
import { layoutOf, walkableOf } from "../grow/layout.ts";
import { assetLabelIndex, itemAsset } from "../../../asset/assetLabel.ts";
import type { TypeAssetGroupConfig } from "../../../asset/sheetConfig.ts";
import { tileLayer } from "../config/model.ts";
import type { BuildingConfig } from "../types.ts";
import { BUILDINGS, readConf } from "./buildings.ts";

const CONFIGS = ["grow_house2", "grow_house3"];
const unit = (target: string, steps: number, bias: "reach" | "radial" = "reach") => ({ target, bias, targetFirst: true, steps });
const H = unit("H", 3), H2 = unit("H2", 3), FP = unit("FP", 4, "radial"), F = unit("F", 4, "radial");
const ask = (seed: number, units: GrowAsk["units"], more: Partial<GrowAsk> = {}): GrowAsk => ({ config: "grow_house2", seed, units, blocked: [], reach: 9, ...more });

function ok(a: GrowAnswer) {
  if (!a.ok) throw new Error(a.why);
  return a;
}
/** What the save keeps after an answer. */
const saved = (a: GrowAnswer, units: number): Pick<GrowState, "names" | "grown" | "done"> => JSON.parse(JSON.stringify({ names: ok(a).names, grown: ok(a).grown, done: [{ kind: "x", n: units }] }));
const cfg = BUILDINGS.grow_house2;

Deno.test("grow: growing after a close is the same as growing without it, from a save", () => {
  for (let seed = 1; seed <= 4; seed++) {
    const all = ok(grow(cfg, ask(seed, [H, FP, H2, F, H])));
    const first = grow(cfg, ask(seed, [H, FP]));
    const then = ok(grow(cfg, ask(seed, [H2, F, H], { from: saved(first, 2) })));
    assertEquals(then.grown, all.grown);
    assertEquals(then.closed, all.closed);
    // what was grown is never changed, and the close only adds
    assertEquals(then.grown.slice(0, ok(first).grown.length), ok(first).grown);
    const had = new Set(then.grown.map((c) => `${c[0]},${c[1]}`));
    assert(then.closed.every((c) => !had.has(`${c[0]},${c[1]}`)));
    assertEquals(grow(cfg, ask(seed, [H2, F, H], { from: saved(first, 2) })), then);
    assert(layoutOf(cfg, then.names, then.grown, then.closed).some((t) => t.solid === "house"));
  }
});

Deno.test("grow: blocked tiles and the reach are kept by the close too", () => {
  const blocked = ["2,0", "2,1", "2,-1", "-3,0", "0,3", "1,3"];
  for (let seed = 1; seed <= 6; seed++) {
    const a = ok(grow(cfg, ask(seed, [H, FP, H, H2, F], { blocked, reach: 5 })));
    for (const [x, y] of [...a.grown, ...a.closed]) {
      assert(!blocked.includes(`${x},${y}`), `seed ${seed}: blocked ${x},${y}`);
      assert(Math.abs(x) <= 5 && Math.abs(y) <= 5, `seed ${seed}: out of reach ${x},${y}`);
    }
  }
});

Deno.test("grow: no room says so; an unknown tile name is left out", () => {
  const around: string[] = [];
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) if (x || y) around.push(`${x},${y}`);
  assertEquals(grow(cfg, ask(1, [], { blocked: around })), { ok: false, why: "no_room" });
  const start = ok(grow(cfg, ask(1, [H])));
  const from = saved(start, 1);
  const kept = structuredClone(from);
  assertEquals(grow(cfg, ask(1, [H], { from, reach: 0 })), { ok: false, why: "no_room" });
  assertEquals(from, kept);
  from.names.push("Gone");
  from.grown.push([8, 8, from.names.length - 1, 0, 0]);
  assert(grow(cfg, ask(1, [H], { from })).ok);
  assert(layoutOf(cfg, from.names, from.grown).length);
});

Deno.test("grow: every config closes whole over many seeds, and each unit brings something", () => {
  for (const id of CONFIGS) {
    for (let seed = 1; seed <= 8; seed++) {
      const a = ok(grow(BUILDINGS[id], ask(seed, [H, FP, H2, F, H, H], { config: id })));
      assertEquals(a.unresolved, 0, `${id} ${seed}`);
      // rooms and court; a fence (no kind of the rules) may find every wall taken by the court
      for (const i of [0, 1, 2]) assert(a.steps.some((s) => s.unit === i), `${id} ${seed}: unit ${i} brought nothing`);
    }
  }
});

Deno.test("grow: the court is one piece, and an order shows outside what was shown", () => {
  for (const id of CONFIGS) {
    for (let seed = 1; seed <= 4; seed++) {
      let a = ok(grow(BUILDINGS[id], ask(seed, [], { config: id, reach: 12 })));
      for (const [i, u] of [FP, FP, H, FP, FP, H, H2, H, FP, H].entries()) {
        const shown = new Set([...a.grown, ...a.closed.filter((c) => a.names[c[2]] !== "Prop")].map((c) => `${c[0]},${c[1]}`));
        a = ok(grow(BUILDINGS[id], ask(seed, [u], { config: id, reach: 12, from: { ...saved(a, i), closed: a.closed } })));
        assert([...a.grown, ...a.closed].some((c) => !shown.has(`${c[0]},${c[1]}`)), `${id} ${seed}: order ${i} is not seen`);
      }
      const court = new Set(a.grown.filter((c) => a.names[c[2]] === "YardIn").map((c) => `${c[0]},${c[1]}`));
      const reached = new Set([...court].slice(0, 1));
      for (const k of reached) {
        const [x, y] = k.split(",").map(Number);
        for (const n of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) if (court.has(n)) reached.add(n);
      }
      assertEquals(reached.size, court.size, `${id} ${seed}`);
    }
  }
});

/** The layers a building can be asked to grow: all but the court and what only closes it. */
/** May the player order this layer? The storages, the research buildings and the homes about a court also have layers for their looks, their grounds and what lies about. */
const research = (id: string) => /^grow_(research|home|craft[1-6]|store[125])/.test(id);
const FAMILIES: Record<string, object> = { grow_craft1: CRAFTS1_KINDS, grow_store1: STORES1_KINDS, grow_store2: STORES2_KINDS };
const ordered = (id: string, l: string) => research(id) ? l in (FAMILIES[id] ?? QUARTERS[id]?.site.family.kinds ?? (id === "grow_home5" ? HOMES5_KINDS : id === "grow_craft5" ? CRAFTS5_KINDS : id.startsWith("grow_home") ? HOME_KINDS : id === "grow_craft4" ? CRAFT_KINDS : id === "grow_craft3" ? CRAFTS3_KINDS : id === "grow_craft2" ? CRAFTS2_KINDS : RESEARCH_KINDS)) : !id.startsWith("grow_store") || l in STORE_KINDS || ["FP", "relay", "bench", "lamp", "well"].includes(l);
/** A research building has no free part (FP): it starts with its court alone, and an order of no kind of its own is "no_room". */
const opening = (id: string, units: GrowAsk["units"]) => research(id) ? [] : units;
/** A research building holds more kinds: its reach is that of the rules (game-rules/, 12 to 21), and so is that of a home. */
const reachOf = (id: string) => id === "grow_home1" ? 15 : research(id) ? 9 + 3 * Number(id.at(-1)) : 12;
const partsOf = (id: string) => [...new Set(BUILDINGS[id].listFaceKey.map((t) => tileLayer(t)))].filter((l) => !["", "X", "0", "F", "path"].includes(l) && !l.endsWith("Sign") && ordered(id, l));
const WORKING = Object.keys(BUILDINGS).filter((id) => id.startsWith("grow_"));

Deno.test("grow: every picture a grown building is drawn with is in the asset sheets", () => {
  const labels = new Map(assetLabelIndex(Object.values(readConf("asset-manager")) as TypeAssetGroupConfig[]).map((l) => [l.label, l]));
  for (const id of WORKING) {
    const parts = partsOf(id).filter((l) => l !== "FP");
    for (let seed = 1; seed <= 4; seed++) {
      const units = [FP, FP, ...parts.map((l) => unit(l, 2)), FP, ...parts.map((l) => unit(l, 2))];
      const a = ok(grow(BUILDINGS[id], ask(seed, units, { config: id, reach: 12 })));
      for (const t of layoutOf(BUILDINGS[id], a.names, a.grown, a.closed)) {
        for (const { key } of t.items) {
          const dir = /_(NE|NW|SW|SE)(?=#|$)/.exec(key)?.[1];
          assert(labels.get(itemAsset(key))?.cells[dir ?? "NE"], `${id} ${seed}: no picture for ${key}`);
        }
      }
    }
  }
});

Deno.test("grow: an order that is taken builds a tile of its own kind, with a picture of its own", () => {
  for (const id of WORKING) {
    for (let seed = 1; seed <= 20; seed++) {
      const start = () => ok(grow(BUILDINGS[id], ask(seed, opening(id, [FP, FP]), { config: id, reach: reachOf(id) })));
      let a = start(), n = 0;
      for (const layer of partsOf(id)) {
        const u = layer === "FP" ? FP : unit(layer, 2);
        const lay = () => grow(BUILDINGS[id], ask(seed, [u], { config: id, reach: reachOf(id), from: { ...saved(a, n + 2), closed: a.closed } }));
        let next = lay();
        // one of each of all ages is twice what the game lets a quarter hold (30): a full one goes on in another
        if (!next.ok && n >= 40) a = start(), n = 0, next = lay();
        assert(next.ok, `${id} ${seed}: no room for ${layer}`);
        const drawn = new Set(layoutOf(BUILDINGS[id], next.names, next.grown, next.closed).filter((t) => t.items.length).map((t) => `${t.x},${t.y}`));
        const own = next.steps.filter(({ cell }) => tileLayer(BUILDINGS[id].listFaceKey.find((t) => t.name === next.names[cell[2]])!) === layer);
        assert(own.length, `${id} ${seed}: ${layer} built none of its own`);
        if (layer !== "FP") assert(own.some(({ cell }) => drawn.has(`${cell[0]},${cell[1]}`)), `${id} ${seed}: ${layer} shows nothing`);
        a = next, n++;
      }
    }
  }
});

Deno.test("grow: one worker is one tile, against the building or its yard, and the close adds none", () => {
  for (const id of WORKING.filter((id) => partsOf(id).includes("worker"))) {
    const layer = new Map(BUILDINGS[id].listFaceKey.map((t) => [t.name, tileLayer(t)]));
    for (let seed = 1; seed <= 20; seed++) {
      let a = ok(grow(BUILDINGS[id], ask(seed, opening(id, [FP]), { config: id, reach: 12 })));
      for (let n = 1; n <= 5; n++) {
        a = ok(grow(BUILDINGS[id], ask(seed, [unit("worker", 2)], { config: id, reach: 12, from: { ...saved(a, n), closed: a.closed } })));
        const workers = [...a.grown, ...a.closed].filter((c) => layer.get(a.names[c[2]]) === "worker");
        assertEquals(workers.length, n, `${id} ${seed}`);
        const [x, y] = workers.at(-1)!;
        // where lodges stand alone, a path between: near the building, not against it
        const near = BUILDINGS[id].blockUnits ? 2 : 1;
        assert(a.grown.some((c) => c !== workers.at(-1) && Math.abs(c[0] - x) <= near && Math.abs(c[1] - y) <= near && (near > 1 || Math.abs(c[0] - x) + Math.abs(c[1] - y) === 1)), `${id} ${seed}: a worker stands away`);
      }
    }
  }
});

Deno.test("grow: the sheets of the growing kits are as high as their last labelled row", () => {
  // a sheet shorter than its labels draws nothing for the last rows (a kit citing a model the builder does not load)
  const root = new URL("../../../../../", import.meta.url);
  const sheets = readConf("asset-manager") as Record<string, TypeAssetGroupConfig>;
  const used = new Set(Object.values(readConf("building-config") as Record<string, { layers?: Record<string, { kit?: string }> }>)
    .flatMap((c) => Object.values(c.layers ?? {}).map((l) => l.kit ?? "")));
  const kits = Object.keys(readConf("asset-voxel-building-kit")).filter((k) => /^(craft|harvest)\d/.test(k) || used.has(k));
  const short: string[] = [];
  for (const kit of kits) {
    const sheet = sheets[`3d-${kit}`];
    if (!sheet) continue;
    const need = (Math.max(...sheet.images!.map((i) => i.row!)) + 1) * sheet.imgHeight!;
    for (const dir of ["asset-gen", "asset-opti"]) {
      // the height in a PNG's header
      const height = new DataView(Deno.readFileSync(new URL(`img/${dir}/${sheet.src}`, root)).buffer).getUint32(20);
      if (height < need) short.push(`${dir}/${sheet.src}: ${height} px, labels need ${need}`);
    }
  }
  assertEquals(short, []);
});

Deno.test("grow: where the graph has paths, parts of different kinds stand apart (unless blockGap is 0: one body) and a path joins them", () => {
  for (const id of WORKING.filter((id) => BUILDINGS[id].listFaceKey.some((t) => tileLayer(t) === "path"))) {
    const layer = new Map([...BUILDINGS[id].startTileOptions, ...BUILDINGS[id].listFaceKey].map((t) => [t.name, tileLayer(t)]));
    const parts = partsOf(id).filter((l) => l !== "FP" && l !== "worker");
    for (let seed = 1; seed <= 10; seed++) {
      let a = ok(grow(BUILDINGS[id], ask(seed, opening(id, [FP]), { config: id, reach: reachOf(id) })));
      for (let n = 0; n < 6; n++) {
        const u = n === 3 && !research(id) ? FP : unit(parts[(seed + n) % parts.length], 1);
        a = ok(grow(BUILDINGS[id], ask(seed, [u], { config: id, reach: reachOf(id), from: { ...saved(a, n + 1), closed: a.closed } })));
      }
      const of = new Map([...a.grown, ...a.closed].map((c) => [`${c[0]},${c[1]}`, layer.get(a.names[c[2]])!.replace(/Sign$/, "")]));
      const isPart = (l = "") => !["", "F", "FP", "X", "0", "worker", "path"].includes(l);
      for (const [k, l] of of) {
        if (!isPart(l) || BUILDINGS[id].blockGap === 0) continue;
        const [x, y] = k.split(",").map(Number);
        for (const n of [`${x + 1},${y}`, `${x},${y + 1}`, `${x - 1},${y}`, `${x},${y - 1}`]) {
          const other = of.get(n);
          assert(!isPart(other) || other === l, `${id} ${seed}: ${l} touches ${other} at ${k}`);
        }
      }
      assert([...of.values()].includes("path"), `${id} ${seed}: no path`);
    }
  }
});

/** grow_farm2 with the tiles a part needs to grow as a block, for two of its parts: the pictures are the one tile's. */
function blockCraft(): BuildingConfig {
  const cfg = structuredClone(BUILDINGS.grow_farm2);
  for (const l of ["kitchen", "stable"]) {
    const lone = cfg.listFaceKey.find((t) => tileLayer(t) === l && t.face.every((f) => f?.includes("_out")))!;
    const tile = (name: string, layer: string, face: string[]) => ({ ...lone, name, layer, face: face.map((f) => `${layer}_${f}`) as typeof lone.face });
    cfg.listFaceKey = cfg.listFaceKey.filter((t) => t === lone || tileLayer(t) !== l);
    cfg.listFaceKey.push(
      tile(`${l}Corner`, l, ["out", "out", "r", "l"]),
      tile(`${l}Wall`, l, ["eq", "l", "out", "r"]),
      tile(`${l}CornerInner`, l, ["eq", "eq", "l", "r"]),
      tile(`${l}In`, l, ["eq", "eq", "eq", "eq"]),
      tile(`${l}SignCorner`, `${l}Sign`, ["out", "out", "r", "l"]),
    );
    for (const layer of [l, `${l}Sign`]) cfg.faceLinks.push([`${layer}_r`, `${layer}_l`], [`${layer}_eq`, `${layer}_eq`], ["X", `${layer}_out`]);
  }
  return cfg;
}

Deno.test("grow: a part that grows as a block is 2x2 first, stays compact and keeps one signed corner", () => {
  const cfg = blockCraft();
  const defs = new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name!, t]));
  for (let seed = 1; seed <= 6; seed++) {
    let a = ok(grow(cfg, ask(seed, [FP], { config: "grow_farm2", reach: 16 })));
    const signs: string[] = [];
    for (let n = 1; n <= 6; n++) {
      const target = n % 3 === 0 ? "stable" : "kitchen";
      const before = a.grown;
      a = ok(grow(cfg, ask(seed, [unit(target, 1)], { config: "grow_farm2", reach: 16, from: { ...saved(a, n), closed: a.closed } })));
      assertEquals(a.grown.slice(0, before.length), before);
      assert([4, 2].includes(a.steps.length), `${seed}: unit ${n} added ${a.steps.length}`);
      for (const l of ["kitchen", "stable"]) {
        const cells = new Set(a.grown.filter((c) => tileLayer(defs.get(a.names[c[2]])!) === l).map((c) => `${c[0]},${c[1]}`));
        for (const block of blocksOf(cells)) {
          for (const k of block) {
            const [x, y] = k.split(",").map(Number);
            assert([[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dx, dy]) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([i, j]) => block.has(`${x + dx + i},${y + dy + j}`))), `${seed}: an arm at ${k}`);
          }
          const signed = a.closed.filter((c) => tileLayer(defs.get(a.names[c[2]])!) === `${l}Sign` && block.has(`${c[0]},${c[1]}`)).map((c) => `${c[0]},${c[1]}`);
          assert(signed.length === 1 || (block.size >= 10 && signed.length === 2), `${seed}: ${signed.length} signs on a block of ${block.size}`);
          if (n === 2 && l === "kitchen") signs.push(signed[0]);
          assert([...block].every((k) => a.closed.some((c) => `${c[0]},${c[1]}` === k)), `${seed}: a tile without its shape`);
        }
      }
    }
    assert(layoutOf(cfg, a.names, a.grown, a.closed).some((t) => t.items.length));
  }
});

Deno.test("grow: a saved one-tile part grows on as a block", () => {
  const cfg = blockCraft();
  for (let seed = 1; seed <= 4; seed++) {
    const old = ok(grow(BUILDINGS.grow_farm2, ask(seed, [unit("kitchen", 1)], { config: "grow_farm2", reach: 16 })));
    const next = ok(grow(cfg, ask(seed, [unit("kitchen", 1)], { config: "grow_farm2", reach: 16, from: { ...saved(old, 1), closed: old.closed } })));
    assert(next.steps.length >= 2);
    assertEquals(next.grown.slice(0, old.grown.length), old.grown);
  }
});

Deno.test("grow: court and paths are walkable, the parts are not", () => {
  for (const id of WORKING) {
    const layer = new Map([...BUILDINGS[id].startTileOptions, ...BUILDINGS[id].listFaceKey].map((t) => [t.name, tileLayer(t)]));
    const a = ok(grow(BUILDINGS[id], ask(3, [FP, FP, ...partsOf(id).map((l) => unit(l, 1))], { config: id, reach: 12 })));
    const layout = layoutOf(BUILDINGS[id], a.names, a.grown, a.closed), walk = walkableOf(layout);
    // a way through a house lies over the tiles its unit is kept with
    const over = new Map(a.closed.filter((c) => /^Gate\dLine/.test(a.names[c[2]])).map((c) => [`${c[0]},${c[1]}`, c[2]]));
    for (const [x, y, kept] of a.grown) {
      const name = over.get(`${x},${y}`) ?? kept, l = layer.get(a.names[name])!;
      // the court is walked on, and so are a garden and a gallery (it covers the way round the court)
      if (l === "FP" || isGardenTile(a.names[name]) || l === "path" || RESEARCH_KINDS[l]?.how === "side") assert(walk.has(`${x},${y}`), `${id}: ${l} closed at ${x},${y}`);
      else if (l !== "F") assert(!walk.has(`${x},${y}`), `${id}: ${l} at ${x},${y}`);
    }
  }
});

/** A free yard (grow_farm2) after `n` orders of a mix of kinds, with what one needs to look at it. */
function yard(seed: number, n: number, blocked: string[] = []) {
  const cfg = BUILDINGS.grow_farm2, layer = new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name, tileLayer(t)]));
  const parts = partsOf("grow_farm2").filter((l) => !["FP", "worker"].includes(l) && !l.endsWith("Sign"));
  const more = { config: "grow_farm2", reach: 16, blocked };
  let a = ok(grow(cfg, ask(seed, [], more)));
  for (let i = 1; i <= n; i++) {
    const u = i % 4 === 3 ? unit("worker", 1) : i % 4 === 1 ? unit("FP", 2) : unit(parts[(seed + (i >> 2)) % parts.length], 1);
    a = ok(grow(cfg, ask(seed, [u], { ...more, from: { ...saved(a, i), closed: a.closed } })));
  }
  const of = (cells: typeof a.grown, l: (layer: string) => boolean) => new Set(cells.filter((c) => l(layer.get(a.names[c[2]])!)).map((c) => `${c[0]},${c[1]}`));
  const solid = of(a.grown, (l) => !["FP", "0"].includes(l));
  const blocks = parts.flatMap((p) => blocksOf(of(a.grown, (l) => l === p)));
  return { a, blocks, solid, path: of(a.closed, (l) => l === "path"), walk: walkableOf(layoutOf(cfg, a.names, a.grown, a.closed)) };
}
const xy = (k: string) => k.split(",").map(Number) as [number, number];
const sidesOf = (k: string) => {
  const [x, y] = xy(k);
  return [`${x + 1},${y}`, `${x},${y + 1}`, `${x - 1},${y}`, `${x},${y - 1}`];
};
/** Every path cell is reached on foot from the first one. */
const oneNetwork = (path: Set<string>, walk: Set<string>, what: string) => {
  const net = new Set([...path].slice(0, 1));
  for (const k of net) for (const s of sidesOf(k)) if (walk.has(s)) net.add(s);
  assertEquals([...path].filter((k) => !net.has(k)), [], what);
};

Deno.test("grow: a free yard keeps a free cell between workshops, a way before each, nobody shut in", () => {
  for (let seed = 1; seed <= 8; seed++) {
    const { blocks, solid, path, walk } = yard(seed, 24);
    oneNetwork(path, walk, `${seed}: a path is cut off`);
    const ys = [...solid].map((k) => xy(k)[1]), xs = [...solid].map((k) => xy(k)[0]);
    assert([...path].some((k) => xy(k)[0] < Math.min(...xs) || xy(k)[0] > Math.max(...xs) || xy(k)[1] < Math.min(...ys) || xy(k)[1] > Math.max(...ys)), `${seed}: no way out`);
    for (const block of blocks) {
      assert(block.size <= 6, `${seed}: a block of ${block.size}`);
      const [x, y] = [...block].map(xy).sort((a, b) => a[0] + a[1] - b[0] - b[1] || a[0] - b[0])[0];
      assert(walk.has(`${x},${y - 1}`), `${seed}: no way before the workshop at ${x},${y}`);
      for (const other of blocks) {
        if (other === block) continue;
        for (const k of block) for (const o of other) assert(Math.max(Math.abs(xy(k)[0] - xy(o)[0]), Math.abs(xy(k)[1] - xy(o)[1])) > 1, `${seed}: ${k} and ${o} touch`);
      }
    }
  }
});

Deno.test("grow: two seeds build different yards, and tight ground still takes them", () => {
  assertEquals(new Set([1, 2, 3, 4].map((seed) => [...yard(seed, 12).solid].sort().join(" "))).size, 4);
  // a strip eight cells wide
  const out: string[] = [];
  for (let x = -16; x <= 16; x++) for (let y = -16; y <= 16; y++) if (x < -3 || x > 4) out.push(`${x},${y}`);
  for (let seed = 1; seed <= 3; seed++) {
    const { a, path, walk } = yard(seed, 24, out);
    assert([...a.grown, ...a.closed].every(([x]) => x >= -3 && x <= 4), `${seed}: out of the strip`);
    oneNetwork(path, walk, `${seed}: a path is cut off`);
  }
});

Deno.test("grow: a yard laid out before grows on the same way, what stood stays", () => {
  // two workshops as the slots of the first plan had them
  const cfg = BUILDINGS.grow_farm2;
  const names = ["HouseStart", "KitchenSingle", "StableSingle", "YardIn"];
  const square = (x: number, y: number, n: number) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]): [number, number, number, number, number] => [x + i, y + j, n, 0, 0]);
  const grown: GrowState["grown"] = [[0, 0, 0, 1, 0], ...square(4, 2, 1), ...square(-3, -3, 2), [0, -1, 3, 0, 0]];
  for (let seed = 1; seed <= 4; seed++) {
    let from: Pick<GrowState, "names" | "grown" | "done"> & { closed?: GrowState["closed"] } = { names, grown, done: [{ kind: "x", n: 3 }] };
    for (let i = 0; i < 12; i++) {
      const u = i % 4 === 3 ? unit("worker", 1) : i % 4 === 1 ? unit("FP", 2) : unit(["kitchen", "stable", "smokehouse"][i % 3], 1);
      const a = ok(grow(cfg, ask(seed, [u], { config: "grow_farm2", reach: 16, from })));
      assertEquals(a.grown.slice(0, grown.length), grown);
      from = { ...saved(a, 4 + i), closed: a.closed };
    }
  }
});

Deno.test("grow: a free yard goes round what cuts its paths", () => {
  // water across the alley, open at x = -2 and x = 6
  const water: string[] = [];
  for (let x = -1; x <= 5; x++) water.push(`${x},6`);
  for (let seed = 1; seed <= 4; seed++) {
    const { a, path, walk } = yard(seed, 20, water);
    assert([...a.grown, ...a.closed].every(([x, y]) => !water.includes(`${x},${y}`)), `${seed}: built on water`);
    oneNetwork(path, walk, `${seed}: a path is cut off`);
  }
});

/** The houses that start with their court, a road before them on row y = -1, and what stands there. */
const HOMES = ["grow_house2", "grow_house3"];
const ROAD = Array.from({ length: 19 }, (_, i) => `${i - 9},-1`);
const layerOf = (id: string, a: { names: string[] }) => {
  const of = new Map([...BUILDINGS[id].startTileOptions, ...BUILDINGS[id].listFaceKey].map((t) => [t.name, tileLayer(t)]));
  return (c: GrowState["grown"][number]) => of.get(a.names[c[2]])!;
};

Deno.test("grow: a house starts with its court and gate on the road, its home behind with a door", () => {
  for (const id of HOMES) {
    for (let seed = 1; seed <= 8; seed++) {
      const a = ok(grow(BUILDINGS[id], ask(seed, [], { config: id, reach: 12, blocked: ROAD, roads: ROAD })));
      const layer = layerOf(id, a);
      assertEquals(a.gate, 0, `${id} ${seed}`);
      assertEquals(a.grown.filter((c) => layer(c) === "FP").length, 6, `${id} ${seed}: the court`);
      const home = a.grown.filter((c) => layer(c) === "H");
      assertEquals(home.length, 1, `${id} ${seed}: the home`);
      assert(a.closed.some((c) => c[0] === 0 && c[1] === 0 && a.names[c[2]] === "FenceGate"), `${id} ${seed}: no gate`);
      // whole, well off the road, and the gate walked
      assertEquals(a.unresolved, 0);
      const layout = layoutOf(BUILDINGS[id], a.names, a.grown, a.closed);
      assert(layout.filter((t) => t.solid === "house").length >= 4 && layout.filter((t) => t.solid === "house").every((t) => t.y >= 2), `${id} ${seed}: a house by the road`);
      assert(walkableOf(layout).has("0,0"), `${id} ${seed}: the gate is shut`);
    }
    // no road: the gate is on a side the camera sees
    for (let seed = 1; seed <= 4; seed++) assert([0, 3].includes(ok(grow(BUILDINGS[id], ask(seed, [], { config: id }))).gate!), `${id} ${seed}`);
  }
});

Deno.test("grow: a house keeps its walls off the road, the court takes that side first", () => {
  for (const id of HOMES) {
    for (let seed = 1; seed <= 4; seed++) {
      const more = { config: id, reach: 12, blocked: ROAD, roads: ROAD };
      let a = ok(grow(BUILDINGS[id], ask(seed, [], more)));
      for (const [i, u] of [H, FP, H2, H, FP, H].entries()) a = ok(grow(BUILDINGS[id], ask(seed, [u], { ...more, from: { ...saved(a, i), closed: a.closed } })));
      const by = layoutOf(BUILDINGS[id], a.names, a.grown, a.closed).filter((t) => t.solid === "house" && Math.abs(t.y + 1) <= 1);
      assertEquals(by.map((t) => `${t.x},${t.y}`), [], `${id} ${seed}`);
    }
  }
});

Deno.test("grow: with no room for a court it starts as a house, and a house of before grows on", () => {
  const old = { ...BUILDINGS.grow_house2, yardStart: false };
  for (let seed = 1; seed <= 6; seed++) {
    const before = ok(grow(old, ask(seed, [H, FP], { reach: 12 })));
    assertEquals([before.gate, before.names[before.grown[0][2]]], [undefined, "HouseStart"]);
    let a = before;
    for (const [i, u] of [H, FP, H2].entries()) {
      a = ok(grow(cfg, ask(seed, [u], { reach: 12, blocked: ROAD, roads: ROAD, from: { ...saved(a, i + 2), closed: a.closed } })));
      assertEquals(a.grown.slice(0, before.grown.length), before.grown, `${seed}`);
      assert(a.closed.every((c) => !a.names[c[2]].startsWith("Fence")), `${seed}: a gate on an old house`);
    }
  }
  // only the cells of the old start free: it still starts, with a home
  const first = ok(grow(old, ask(1, [])));
  const room = new Set(first.grown.concat(first.closed.filter((c) => first.names[c[2]] !== "Prop")).map((c) => `${c[0]},${c[1]}`));
  const blocked: string[] = [];
  for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) if (!room.has(`${x},${y}`)) blocked.push(`${x},${y}`);
  const tight = ok(grow(cfg, ask(1, [], { blocked })));
  assert(tight.grown.some((c) => layerOf("grow_house2", tight)(c) === "H"));
});

Deno.test("grow: the gate turns to the road on any side of the 2x2 footprint, and the court reaches it", () => {
  const footprint = ["0,0", "1,0", "0,1", "1,1"];
  const line = (at: (i: number) => string) => Array.from({ length: 15 }, (_, i) => at(i - 7));
  // N, E, S, W of the footprint, as the gate counts them
  const sides = [line((i) => `${i},-1`), line((i) => `2,${i}`), line((i) => `${i},2`), line((i) => `-1,${i}`)];
  const ways = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (const id of HOMES) {
    sides.forEach((road, side) => {
      for (let seed = 1; seed <= 4; seed++) {
        const what = `${id} side ${side} seed ${seed}`;
        const a = ok(grow(BUILDINGS[id], ask(seed, [], { config: id, reach: 12, blocked: road, roads: road, footprint })));
        assertEquals(a.gate, side, what);
        const gate = a.closed.find((c) => a.names[c[2]] === "FenceGate")!;
        assert(gate && road.includes(`${gate[0] + ways[side][0]},${gate[1] + ways[side][1]}`), `${what}: the gate is off the road`);
        assert(a.grown.every(([x, y]) => !road.includes(`${x},${y}`)), what);
      }
    });
    // the longer side of two
    const two = ["2,0", "2,1", "0,2"];
    assertEquals(ok(grow(BUILDINGS[id], ask(1, [], { config: id, reach: 12, blocked: two, roads: two, footprint }))).gate, 1, id);
  }
});
