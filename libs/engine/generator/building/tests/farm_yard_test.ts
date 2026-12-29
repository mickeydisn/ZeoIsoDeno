/** The farm, the harvest camp and the workshops of ages 2 and 3, houses two tiles wide (grow/slim.ts): what each order places, and how the houses stand. */
import { assert, assertEquals } from "@std/assert";
import type { GrowAnswer, GrowAsk } from "../../../game/growTypes.ts";
import { grow } from "../grow/grow.ts";
import { craft2Graph } from "../grow/families/crafts2Graph.ts";
import { CRAFTS2, CRAFTS2_TRADES } from "../grow/families/crafts2Kinds.ts";
import { craft3Graph } from "../grow/families/crafts3Graph.ts";
import { CRAFTS3 } from "../grow/families/crafts3Kinds.ts";
import { craft5Graph } from "../grow/families/crafts5Graph.ts";
import { CRAFTS5 } from "../grow/families/crafts5Kinds.ts";
import { craftGraph } from "../grow/families/craftsGraph.ts";
import { CRAFT_KINDS, CRAFTS } from "../grow/families/craftsKinds.ts";
import { quarterGraph } from "../grow/families/quarters6Graph.ts";
import { CRAFTS6 } from "../grow/families/quarters6Kinds.ts";
import { FARM2, FARM2_TRADES } from "../grow/families/farm2Kinds.ts";
import { farm2Graph } from "../grow/families/farm2Graph.ts";
import { HARVEST1, HARVEST1_TRADES } from "../grow/families/harvest1Kinds.ts";
import { harvest1Graph } from "../grow/families/harvest1Graph.ts";
import type { Family } from "../grow/families/researchKinds.ts";
import { cap, around, key } from "../grow/research/researchTiles.ts";
import { shapeSlim, SLIM_PARTS, SLIM_UNITS, type SlimCell, slimFault, slimHouses, slimShape } from "../grow/research/slim.ts";
import { graphConfig } from "../assemble/assemble.ts";
import { LIBRARY } from "./buildings.ts";
import { faultsOf } from "./quarterChecks.ts";

type Ok = GrowAnswer & { ok: true };
// the graphs as the code writes them (the files of iso-config are written from these)
const GRAPHS = { grow_harvest1: harvest1Graph(), grow_farm2: farm2Graph(), grow_craft2: craft2Graph(), grow_craft3: craft3Graph(), grow_craft4: craftGraph(), grow_craft5: craft5Graph(), grow_craft6: quarterGraph("grow_craft6") } as Record<string, ReturnType<typeof farm2Graph>>;
const CONFIGS = Object.fromEntries(Object.entries(GRAPHS).map(([id, g]) => [id, graphConfig(id, { ...LIBRARY.parts.graphs, [id]: g }[id])]));
const unit = (target: string, steps: number) => ({ target, bias: "radial" as const, targetFirst: true, steps });
/** A building grown order after order, at the reach of the rules. */
function grown(config: string, seed: number, units: GrowAsk["units"], each: (a: Ok, i: number) => void = () => {}, blocked: string[] = [], reach = 16): Ok {
  let a!: Ok;
  const done = (n: number) => n ? [{ kind: "x", n }] : [];
  [null, ...units].forEach((u, n) => {
    const from = a && { from: { names: a.names, grown: a.grown, closed: a.closed, done: done(n - 1) } };
    const next = grow(CONFIGS[config], { config, seed, units: u ? [u] : [], blocked, reach, footprint: ["0,0"], ...from });
    assert(next.ok, `${config} ${seed}: unit ${n}`);
    a = next;
    if (u) each(a, n - 1);
  });
  return a;
}

/** The tiles one order placed whose name starts so. */
const of = (a: Ok, prefix: string) => a.steps.filter((s) => a.names[s.cell[2]].startsWith(prefix)).length;

/** The cells of the slim houses, unit by unit, as they are kept: `Head0` begins a unit. */
function slimCells(a: Ok, family: Family): SlimCell[] {
  const kinds = new Map(Object.entries(family.kinds).filter(([, k]) => k.how === "slim").map(([k]) => [cap(k), k])), out: SlimCell[] = [];
  let unit = -1;
  for (const [x, y, n] of a.grown) {
    const m = a.names[n].match(/^([A-Z][a-z]+\d?)(Head0|Line)$/), kind = m && kinds.get(m[1]);
    if (kind) out.push({ x, y, kind, unit: m![2] === "Head0" ? ++unit : unit });
  }
  return out;
}

/** What must hold of the houses as they stand: their shapes. */
function checkHouses(a: Ok, family: Family, config: string, at: string): { shape: string; trades: number }[] {
  const cells = slimCells(a, family), houses = slimHouses(cells), made = shapeSlim(cells);
  const top = new Map([...a.grown, ...a.closed].map((c) => [key(c[0], c[1]), { name: a.names[c[2]], turn: c[3] }]));
  const house = new Map(houses.flatMap((h, i) => h.map((c) => [key(c.x, c.y), i] as const)));
  const graph = GRAPHS[config], faces = new Map(graph.listFaceKey.map((t) => [t.name, t.face])), links = new Set(graph.faceLinks.flatMap(([p, q]) => [`${p}|${q}`, `${q}|${p}`]));
  const face = (k: string, d: number) => faces.get(top.get(k)!.name)![(d - top.get(k)!.turn + 4) % 4];
  for (const t of made.tiles) assertEquals(top.get(key(t.x, t.y)), { name: t.name, turn: t.turn }, at);
  for (const [k, i] of house) {
    const [x, y] = k.split(",").map(Number);
    // one free tile between houses, corners too
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) assertEquals(house.get(key(x + dx, y + dy)) ?? i, i, `${at}: touch ${k}`);
    // and between a house and whatever else is built: only ways, ground and the small things about them
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const by = key(x + dx, y + dy), name = top.get(by)?.name;
      if (!house.has(by) && name) assert(/^(Ground|Plants|Grass|Grove|Thing|Worker|Posy|Garden|Field|Sower)/.test(name), `${at}: ${name} against ${k}`);
    }
    around(k).forEach((n, d) => {
      if (house.has(n)) assert(links.has(`${face(k, d)}|${face(n, (d + 2) % 4)}`), `${at}: ${top.get(k)!.name} ${face(k, d)} / ${top.get(n)!.name} ${face(n, (d + 2) % 4)}`);
    });
  }
  const units = new Set(cells.map((c) => c.unit));
  for (const u of units) assert([2, 4].includes(cells.filter((c) => c.unit === u).length), `${at}: unit ${u}`);
  return houses.map((h) => {
    assertEquals(slimFault(h), null, `${at}: ${JSON.stringify(h)}`);
    for (const kind of new Set(h.map((c) => c.kind))) assert(new Set(h.filter((c) => c.kind === kind).map((c) => c.unit)).size <= SLIM_UNITS, `${at}: too many ${kind}`);
    assertEquals(new Set(h.map((c) => family.kinds[c.kind].roof)).size, 1, `${at}: roofs`);
    const own = new Set(h.map((c) => c.unit));
    // the house has a door somebody comes to: it is every unit's
    assert(made.doors.some((d) => own.has(d.unit) && top.get(d.front)?.name.startsWith("Ground")), `${at}: no door`);
    return { shape: slimShape(new Set(h.map((c) => key(c.x, c.y)))), trades: new Set(h.map((c) => c.kind)).size };
  });
}

Deno.test("slim: eight parts for each trade, the edges named for the roof", () => {
  const graph = GRAPHS.grow_harvest1;
  for (const t of HARVEST1_TRADES) {
    const own = graph.listFaceKey.filter((f) => f.layer === t);
    assertEquals(own.map((f) => f.name), SLIM_PARTS.map((p) => `${cap(t)}${p.part}`));
    assert(own.every((f) => f.face.every((l) => l!.startsWith(`${HARVEST1.kinds[t].roof}_`))), t);
  }
});

Deno.test("slim: houses two wide, one or two trades of a roof, a tile apart, straight, in L and in U", () => {
  const seen = new Set<string>(), alone = new Set<string>();
  // the houses of the quarters that order two trades of one roof group, and those of them that hold both
  let paired = 0, shared = 0;
  const cases: [string, Family, readonly string[]][] = [
    ["grow_harvest1", HARVEST1, [...HARVEST1_TRADES, "FP", "woodlot", "worker"]],
    ["grow_harvest1", HARVEST1, ["gatherer", "rootpicker"]],
    ["grow_harvest1", HARVEST1, ["gatherer"]],
    ["grow_harvest1", HARVEST1, ["rootpicker"]],
    ["grow_farm2", FARM2, [...FARM2_TRADES, "field", "FP", "garden"]],
    ["grow_farm2", FARM2, ["goat", "sheep"]],
    ["grow_farm2", FARM2, ["kitchen", "smokehouse"]],
  ];
  for (const [config, family, kinds] of cases) {
    for (let seed = 1; seed <= 4; seed++) {
      const units = Array.from({ length: 22 }, (_, i) => unit(kinds[(seed * 3 + i * 5 + Math.floor(i / 4)) % kinds.length], 1));
      let last: { shape: string; trades: number }[] = [];
      grown(config, seed, units, (a, i) => last = checkHouses(a, family, config, `${config} ${seed} after ${i}`));
      for (const h of last) {
        seen.add(h.shape), kinds.length === 1 && alone.add(h.shape);
        if (kinds.length === 2) paired++, shared += h.trades > 1 ? 1 : 0;
      }
    }
  }
  assertEquals([...seen].sort(), ["I", "L", "U"]);
  // a trade alone turns its house too, within its few units
  assert(alone.has("L"), `${[...alone]}`);
  assert(shared > paired * 0.7, `${shared} houses of two trades out of ${paired}`);
});

Deno.test("the farm: a unit is one or two rows of a house, a field in several pieces with the sower's house, and 32 orders find room", () => {
  const all = ["field", "goat", "sheep", "henhouse", "garden", "reaper", "kitchen", "stable", "smokehouse"];
  for (let seed = 1; seed <= 4; seed++) {
    const units = Array.from({ length: 32 }, (_, i) => {
      const kind = i % 4 === 3 ? "FP" : all[(seed + i - Math.floor(i / 4)) % all.length];
      return unit(kind, 1);
    });
    let placed = 0;
    grown("grow_farm2", seed, units, (a, i) => {
      const kind = units[i].target;
      placed++;
      if (kind === "field") {
        const own = of(a, "Sower");
        assert([12, 16].includes(of(a, "Field")), `${seed} ${of(a, "Field")}`);
        assert([2, 4].includes(own) && a.steps.length === of(a, "Field") + own, `${seed} ${own}`);
        // against its field
        const field = new Set(a.steps.filter((s) => a.names[s.cell[2]].startsWith("Field")).map((s) => key(s.cell[0], s.cell[1])));
        assert(a.steps.some((s) => a.names[s.cell[2]].startsWith("Sower") && around(key(s.cell[0], s.cell[1])).some((k) => field.has(k))), `${seed}: sower apart`);
      } else if (kind === "garden") assertEquals(a.steps.length, 3, `${seed}`);
      else if (kind === "FP") assertEquals(a.steps.length, 4, `${seed}`);
      else assert([2, 4].includes(a.steps.length), `${seed} ${kind} ${a.steps.length}`);
      const cells = a.grown.map((c) => `${c[0]},${c[1]}`);
      assertEquals(new Set(cells).size, cells.length, `${seed} after ${i}: on top of each other`);
    });
    assertEquals(placed, 32);
  }
});

Deno.test("the farm: what stood stays, every door is reached, and it goes round what is in its way", () => {
  const units = ["FP", "kitchen", "reaper", "field", "stable", "garden", "worker", "field", "goat", "smokehouse"].map((k) => unit(k, 1));
  // water across the way in
  const water = Array.from({ length: 7 }, (_, i) => `${i - 1},6`), seen = new Set<string>();
  for (let seed = 1; seed <= 4; seed++) {
    for (const blocked of [[], water]) {
      let before: Ok["grown"] = [];
      const a = grown("grow_farm2", seed, units, (a) => {
        assertEquals(a.grown.slice(0, before.length), before, `${seed}`);
        before = a.grown;
      }, blocked);
      assert([...a.grown, ...a.closed].every(([x, y]) => !blocked.includes(`${x},${y}`)), `${seed}: built on water`);
      const { doors, steep, split } = faultsOf(a, FARM2);
      assertEquals([doors, steep, split], [[], [], []], `${seed}`);
      seen.add(a.grown.map((c) => `${c[0]},${c[1]}`).join(" "));
    }
  }
  assert(seen.size >= 4, "every seed builds the same farm");
});

Deno.test("slim: units taken back, in any order, leave sound houses", () => {
  for (const [config, family, kinds] of [["grow_harvest1", HARVEST1, HARVEST1_TRADES], ["grow_farm2", FARM2, FARM2_TRADES]] as const) {
    for (let seed = 1; seed <= 3; seed++) {
      let units = Array.from({ length: 16 }, (_, i) => unit(kinds[(seed + i * 3) % 4], 1));
      const tiles: number[] = [];
      let a = grown(config, seed, units, (a) => tiles.push(a.steps.length));
      let counts = tiles;
      for (let n = 0; units.length > 2; n++) {
        const out = (seed * 7 + n * 5) % units.length;
        const next = grow(CONFIGS[config], {
          config, seed, units: [], blocked: [], reach: 16, footprint: ["0,0"],
          from: { names: a.names, grown: a.grown, closed: a.closed, done: [{ kind: "x", n: units.length }] },
          undo: { units, out: [out], tiles: counts },
        });
        assert(next.ok && next.undone, `${config} ${seed}: ${n}`);
        a = next;
        counts = next.undone.tiles;
        units = units.filter((_, i) => !next.undone!.out.includes(i));
        assertEquals(counts.length, units.length);
        checkHouses(a, family, config, `${config} ${seed} without ${n}`);
      }
    }
  }
});

const TRADES3 = Object.keys(CRAFTS3.kinds).filter((k) => CRAFTS3.kinds[k].how === "slim");
/** The workshops as the later quarters name them. */
const LATER = Object.keys(CRAFT_KINDS).filter((k) => CRAFT_KINDS[k].how === "slim");

Deno.test("workshops: the fourteen trades, eight parts each, their roof groups", () => {
  assertEquals([CRAFTS2_TRADES.length, TRADES3.length, LATER.length], [9, 5, 14]);
  for (const [config, family] of [["grow_craft2", CRAFTS2], ["grow_craft3", CRAFTS3], ["grow_craft6", CRAFTS6]] as const) {
    for (const [kind, k] of Object.entries(family.kinds).filter(([, k]) => k.how === "slim")) {
      const own = GRAPHS[config].listFaceKey.filter((f) => f.layer === kind);
      assertEquals(own.map((f) => f.name), SLIM_PARTS.map((p) => `${cap(kind)}${p.part}`));
      assert(own.every((f) => f.face.every((l) => l!.startsWith(`${k.roof}_`))), kind);
    }
  }
  assertEquals([...new Set(LATER.map((k) => CRAFT_KINDS[k].roof))].sort(), ["brick3", "fire2", "iron3", "stone2", "timber2"]);
});

Deno.test("workshops of ages 2 and 3: houses of one or two trades of a roof, straight, in L and in U, 32 orders find room", () => {
  const seen = new Set<string>();
  let shared = 0;
  const cases: [string, Family, readonly string[]][] = [
    ["grow_craft2", CRAFTS2, CRAFTS2_TRADES],
    ["grow_craft2", CRAFTS2, ["carpenter", "loom"]],
    ["grow_craft3", CRAFTS3, TRADES3],
    ["grow_craft3", CRAFTS3, ["forge", "bakery"]],
  ];
  for (const [config, family, kinds] of cases) {
    for (let seed = 1; seed <= 2; seed++) {
      const units = Array.from({ length: kinds.length > 2 ? 32 : 10 }, (_, i) => unit(kinds[(seed * 3 + i * 5 + Math.floor(i / 4)) % kinds.length], 1));
      let last: { shape: string; trades: number }[] = [];
      grown(config, seed, units, (a, i) => last = checkHouses(a, family, config, `${config} ${seed} after ${i}`));
      for (const h of last) seen.add(h.shape), shared += h.trades > 1 ? 1 : 0;
    }
  }
  assertEquals([...seen].sort(), ["I", "L", "U"]);
  assert(shared >= 12, `${shared} houses of two trades`);
});

Deno.test("workshops of the later quarters: slim houses beside the halls, a tile apart, every door reached", () => {
  const mixed = (n: number) => Array.from({ length: n }, (_, i) => LATER[(i * 5 + Math.floor(i / 4)) % LATER.length]);
  const cases: [string, Family, string[], number][] = [
    ["grow_craft4", CRAFTS, ["hall4", "paper4", "hall4", "book4", "steel4", "salt4", "hall4", "cone4", "mill4", ...mixed(10), "hearth1", "hall4", "slab1"], 21],
    ["grow_craft5", CRAFTS5, ["hall5", "foundry5", "hall5", "draw5", "rail5", "gate5", ...mixed(10), "hall5", "pipe5", "gate5", "paper4"], 27],
    ["grow_craft6", CRAFTS6, ["hall6", "hangar6", "dynamo6", "silos6", ...mixed(10), "gate6", "hall6", "loco6", "magnet6"], 27],
  ];
  for (const [config, family, list, reach] of cases) {
    for (let seed = 1; seed <= 2; seed++) {
      let houses: { shape: string; trades: number }[] = [];
      const a = grown(config, seed, list.map((k) => unit(k, 1)), (a, i) => houses = checkHouses(a, family, config, `${config} ${seed} after ${i}`), [], reach);
      assert(houses.some((h) => h.trades > 1), `${config} ${seed}: no house of two trades`);
      const { doors, steep, split } = faultsOf(a, family);
      assertEquals([doors, steep, split, a.unresolved], [[], [], [], 0], `${config} ${seed}`);
    }
  }
});

Deno.test("workshops: units taken back leave sound houses, halls or none", () => {
  const cases = [["grow_craft2", CRAFTS2, ["carpenter", "loom", "kiln", "tarpit"]], ["grow_craft3", CRAFTS3, ["forge", "bakery", "framer", "alchemist"]], ["grow_craft4", CRAFTS, ["forge3", "bakery3", "hall4", "loom2"]]] as const;
  for (const [config, family, kinds] of cases) {
    let units = Array.from({ length: 12 }, (_, i) => unit(kinds[(1 + i * 3) % 4], 1));
    const tiles: number[] = [];
    let a = grown(config, 1, units, (a) => tiles.push(a.steps.length));
    let counts = tiles;
    for (let n = 0; units.length > 4; n++) {
      const out = (7 + n * 5) % units.length;
      const next = grow(CONFIGS[config], {
        config, seed: 1, units: [], blocked: [], reach: 16, footprint: ["0,0"],
        from: { names: a.names, grown: a.grown, closed: a.closed, done: [{ kind: "x", n: units.length }] },
        undo: { units, out: [out], tiles: counts },
      });
      assert(next.ok && next.undone, `${config}: ${n}`);
      a = next;
      counts = next.undone.tiles;
      units = units.filter((_, i) => !next.undone!.out.includes(i));
      assertEquals(counts.length, units.length);
      checkHouses(a, family, config, `${config} without ${n}`);
    }
  }
});
