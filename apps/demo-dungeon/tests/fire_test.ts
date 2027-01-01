/** « Panique incendie »: the seven research quarters can be played, their config leaves those of the game alone, and the fire keeps its rules. */
import { assert, assertEquals } from "@std/assert";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { researchKits } from "../kits.ts";
import { FAR, fieldTo } from "../web/js/beasts/field.ts";
import { STEPS } from "../web/js/growths.ts";
import { Blaze, COUNTS, FINALE, type Cell, type Input, POINTS, TIMES, timesOf } from "../web/js/fire/blaze.ts";
import { type GiftId, GIFTS } from "../web/js/fire/gifts.ts";
import { FIRE_QUARTERS, QUARTER_IDS, type QuarterId } from "../web/js/fire/quarters.ts";
import { drawings, growQuarter, type Kits, quarterStage } from "../web/js/fire/stage.ts";
import { type Packed, packQuarter } from "../web/js/pack.ts";
import { open } from "../web/js/walk.ts";

const before = JSON.stringify(QUARTERS);
const kits = await researchKits(new URL("../../../iso-config/asset-voxel-building-kit", import.meta.url).pathname) as Kits;
const made = new Map<string, Packed>();
function quarter(id: QuarterId, seed = 3): Packed {
  const had = made.get(`${id} ${seed}`);
  if (had) return had;
  const last = [...growQuarter(id, seed, "small", "rough")].at(-1)!, { packed } = packQuarter(id, quarterStage(id, seed, last, drawings(id, kits)), seed, "small");
  made.set(`${id} ${seed}`, packed);
  return packed;
}
const STILL: Input = { dx: 0, dy: 0, sprays: false, facing: 0 };
const run = (b: Blaze, seconds: number, input: Partial<Input> = {}) => { for (let t = 0; t < seconds && !b.won && !b.dead; t += 1 / 30) b.update(1 / 30, { ...STILL, ...input }); };
function game(id: QuarterId): Blaze {
  const b = new Blaze(quarter(id), "normal");
  b.enter();
  return b;
}
/** Nothing burns but these, and nothing will. */
function only(b: Blaze, cells: Cell[]): void {
  for (const c of b.cells) c.state = "whole", c.fire = c.heat = c.coals = 0;
  for (const c of cells) c.state = "fire", c.fire = 1;
  b.later = [{ when: 1e6, at: 0, told: true }];
}
/** The player beside a tile, looking at it, from open ground. */
function beside(b: Blaze, c: Cell): number {
  const f = fieldTo(b.grid, b.gate.x, b.gate.y), g = b.grid;
  let best = Infinity;
  for (let i = 0; i < f.length; i++) {
    const x = g.x + i % g.w + 0.5, y = g.y + Math.floor(i / g.w) + 0.5, d = Math.hypot(x - c.x, y - c.y);
    if (f[i] < FAR && d > 1.8 && d < best) best = d, b.hero!.x = x, b.hero!.y = y;
  }
  return b.hero!.look = Math.atan2(c.y - b.hero!.y, c.x - b.hero!.x);
}

Deno.test("each quarter has a way in, and every house, well, door and switch is reached from it", () => {
  for (const id of QUARTER_IDS) {
    const p = quarter(id), b = new Blaze(p, "normal"), f = fieldTo(p.grid, p.start.x, p.start.y), at = (x: number, y: number) => f[(Math.floor(y) - p.grid.y) * p.grid.w + Math.floor(x) - p.grid.x];
    assert(open(p.grid, p.start.x, p.start.y), `${id}: the start is free`);
    const houses = p.fire!.lots.filter((l) => l.house);
    assert(houses.length >= 4, `${id}: ${houses.length} houses`);
    for (const l of houses) assert(l.cells.some((c) => [1, -1, p.grid.w, -p.grid.w].some((d) => f[c.at + d] < FAR)), `${id}: a house out of reach`);
    assert(b.folk.length >= 3 && b.wells.length === COUNTS.small.wells, `${id}: people and wells`);
    for (const s of [...b.wells, ...b.switches, ...b.folk.map((o) => o.door)]) assert(at(s.x, s.y) < FAR, `${id}: out of reach`);
  }
});

Deno.test("the config of the page leaves the quarters of the game as they are, and names only their kinds", () => {
  assertEquals(JSON.stringify(QUARTERS), before);
  for (const [id, q] of Object.entries(FIRE_QUARTERS)) {
    const { kinds } = QUARTERS[q.from].family, alias = QUARTERS[q.from].family.alias ?? {};
    for (const s of q.steps) for (const k of s.units.split(" ")) assert(kinds[k] || alias[k], `${id}: ${k}`);
    for (const k of Object.keys(q.stuff)) assert(kinds[k], `${id}: ${k}`);
    assertEquals(STEPS.fire.large, q.steps.length - 1);
  }
});

Deno.test("left alone a quarter is lost, and a second try begins as the first", () => {
  for (const id of QUARTER_IDS) {
    const b = game(id), tell = () => { run(b, 25); return b.cells.map((c) => c.state).join() + b.wind.angle; };
    const first = tell();
    b.enter();
    assertEquals(tell(), first, id);
    run(b, 300);
    assert(b.dead, `${id}: nobody did anything and it held`);
  }
});

Deno.test("the fires start sooner and sooner, the last ones at once, more of them from a quarter to the next", () => {
  const all = QUARTER_IDS.map((id) => game(id).later);
  for (const l of all) {
    const gaps = l.slice(1).map((o, i) => o.when - l[i].when);
    assert(gaps[0] > gaps[gaps.length - FINALE] && gaps.slice(1 - FINALE).every((g) => g === 0), `${gaps}`);
  }
  assert(all[6].length > all[0].length);
});

Deno.test("water puts a fire out and keeps it from coming back", () => {
  const b = game("fire2"), c = b.cells.find((c) => c.stuff === "wood" && b.houses[c.lot])!;
  only(b, [c]);
  const facing = beside(b, c);
  run(b, 2.5, { sprays: true, facing });
  assertEquals(c.state, "whole");
  assert(c.wet > 5 && b.hero!.water < 1);
});

Deno.test("current strikes who sprays until it is cut; a battery starts again; what bursts is cooled in time", () => {
  const b = game("fire6"), c = b.cells.find((c) => c.stuff === "volt")!, s = b.switches.find((s) => s.lot === c.lot)!;
  only(b, [c]);
  let facing = beside(b, c);
  run(b, 1, { sprays: true, facing });
  assert(b.hero!.life < 1 && c.state === "fire", "it struck");
  Object.assign(b.hero!, { x: s.x, y: s.y });
  run(b, 1.2);
  assert(s.off);
  facing = beside(b, c);
  run(b, 3, { sprays: true, facing });
  assertEquals(c.state, "whole");

  const r = game("fire7"), k = r.cells.find((c) => c.stuff === "chem")!;
  only(r, [k]);
  facing = beside(r, k);
  for (let i = 0; i < 200 && k.state === "fire"; i++) run(r, 0.03, { sprays: true, facing });
  assert(k.coals > 0);
  run(r, 8);
  assertEquals(k.state, "fire");

  const e = game("fire5"), f = e.fuses[0];
  only(e, [e.cells[f.cells[0]]]);
  run(e, 3);
  assert(f.lit && f.left < f.whole - 2);
  only(e, []);
  run(e, 10);
  assertEquals(f.left, f.whole);
  only(e, [e.cells[f.cells[0]]]);
  e.hero!.life = 1;
  run(e, 17);
  assert(f.done, "it burst");
});

Deno.test("somebody who calls is led to the gate", () => {
  const b = game("fire3"), f = b.folk[0], c = b.cells.find((c) => c.lot === f.lot)!;
  only(b, [c]);
  run(b, 0.1);
  assertEquals(f.state, "calls");
  Object.assign(b.hero!, { x: f.door.x, y: f.door.y });
  run(b, 1);
  assertEquals(f.state, "follows");
  Object.assign(b.hero!, { x: b.gate.x, y: b.gate.y });
  run(b, 20);
  assertEquals(f.state, "safe");
});

Deno.test("each thing found does something", () => {
  for (const id of Object.keys(GIFTS) as GiftId[]) {
    const b = game("fire3"), h = b.hero!, home = b.folk[0].lot;
    // (somebody is in need, whatever the seed)
    for (const c of b.cells) if (c.lot === home) c.state = "fire", c.fire = 0.5;
    run(b, 3);
    const calls = b.folk.filter((f) => f.state === "calls").length, burning = b.burning;
    b.gifts = [{ id, x: h.x, y: h.y, z: 0, away: 0 }];
    run(b, 0.05);
    if (GIFTS[id].holds) assert(b.has(id), id);
    if (id === "tank") assertEquals(h.holds, 2);
    if (id === "bomb") assert(b.burning < burning, id);
    if (id === "bell") assert(calls > 0 && b.folk.filter((f) => f.state === "flees").length === calls, id);
    if (id === "helper") {
      // against the same fire without it
      const alone = game("fire3");
      for (const c of alone.cells) if (c.lot === home) c.state = "fire", c.fire = 0.5;
      alone.gifts = [], run(alone, 15), run(b, 12);
      assert(b.burning < alone.burning * 0.8, `${b.burning} against ${alone.burning}`);
    }
    if (id === "calm") run(b, 5), assert(b.wind.force < 0.05, id);
  }
  for (const q of Object.values(FIRE_QUARTERS)) assert(q.gifts.length >= 3 && new Set(q.gifts).size === q.gifts.length);
});

Deno.test("one stands still to spray: the jet finds its flame, follows the pointer, and goes to a flame that is held", () => {
  const b = game("fire2"), c = b.cells.find((c) => c.stuff === "wood" && b.houses[c.lot])!, h = b.hero!;
  only(b, [c]);
  const look = beside(b, c), from = { x: h.x, y: h.y };
  // the back to it, no key
  h.look = look + Math.PI;
  run(b, 2.5, { sprays: true, facing: look + Math.PI });
  assertEquals(c.state, "whole");
  // the keys turn the jet, the feet stay
  run(b, 0.6, { sprays: true, dx: 0, dy: 1 });
  assertEquals([h.x, h.y], [from.x, from.y]);
  assert(Math.abs(h.look - Math.PI / 2) < 0.01);
  run(b, 0.6, { sprays: true, aim: { x: h.x - 3, y: h.y } });
  assert(Math.cos(h.look) < -0.99);
  // from farther than the jet reaches, over open ground
  only(b, [c]), c.wet = 0;
  const g = b.grid, spot = Array.from(fieldTo(g, h.x, h.y).entries()).filter(([, f]) => f > 40 && f < 90).map(([i]) => ({ x: g.x + i % g.w + 0.5, y: g.y + Math.floor(i / g.w) + 0.5 })).find((s) => Math.hypot(s.x - c.x, s.y - c.y) > 5.5)!;
  Object.assign(h, spot);
  const far = Math.hypot(h.x - c.x, h.y - c.y);
  run(b, 0.3, { sprays: true, aim: { x: c.x, y: c.y, to: b.cells.indexOf(c) } });
  assert(!h.sprays && Math.hypot(h.x - c.x, h.y - c.y) < far - 0.5);
});

Deno.test("the streets are wide, every step of a quarter lies as the last one, and no house is torn", () => {
  for (const id of QUARTER_IDS) {
    const all = growQuarter(id, 3, "small", "rough"), last = all.at(-1)!.made, firm = (m: typeof last) => m.grown.filter((c) => !/^(Ground|Grass|Plants|Grove)/.test(m.names[c[2]])).map((c) => `${c[0]},${c[1]}`);
    const end = new Set(firm(last)), first = firm(all[0].made);
    assert(first.filter((k) => end.has(k)).length > first.length * 0.8, id);
    const { grid, fire } = quarter(id), of = new Map(fire!.lots.flatMap((l, n) => l.house ? l.cells.map((c) => [c.at, n] as const) : []));
    let narrow = 0;
    for (const [at, n] of of) for (const d of [1, grid.w]) if (!grid.solid[at + d] && of.has(at + 2 * d) && of.get(at + 2 * d) !== n) narrow++;
    assert(narrow <= 6, `${id}: ${narrow} places one tile wide between two houses`);
  }
});

Deno.test("the jet takes a flame whatever the keys push; flames in a row fill the great wave, which drowns all about", () => {
  const b = game("fire2"), c = b.cells.find((c) => c.stuff === "wood" && b.houses[c.lot])!, h = b.hero!;
  only(b, [c]);
  const look = beside(b, c), from = [h.x, h.y];
  run(b, 2.5, { sprays: true, dx: -Math.cos(look), dy: -Math.sin(look), facing: look });
  assertEquals([c.state, h.x, h.y], ["whole", ...from]);
  assert(h.combo >= 1 && h.power > 0);
  const near = b.cells.filter((c) => b.houses[c.lot] && Math.hypot(c.x - h.x, c.y - h.y) < 6);
  only(b, near);
  run(b, 0.05, { wave: true });
  assert(near.some((c) => c.state === "fire"), "it was not ready");
  h.power = 1;
  run(b, 1, { wave: true });
  assert(near.every((c) => c.state !== "fire") && h.power < 1);
});

Deno.test("a barrel beside a fire bursts, sets the next one off, and is saved by water", () => {
  for (const id of QUARTER_IDS) assertEquals(game(id).fuses.filter((f) => f.barrel).length, COUNTS.small.barrels, id);
  const b = game("fire2"), [f, o] = b.fuses.filter((f) => f.barrel), c = b.cells.find((c) => b.houses[c.lot] && Math.hypot(c.x - f.x, c.y - f.y) < 1.2)!;
  only(b, [c]);
  run(b, 3);
  assert(f.lit);
  f.barrel!.wet = 2;
  run(b, 0.1);
  assert(!f.lit && !f.done);
  o.x = f.x, o.y = f.y + 0.1, f.left = 0.5, f.barrel!.wet = 0;
  only(b, [c]);
  run(b, 2);
  assert(f.done && o.done, "both went");
});

Deno.test("points: more for flames in a row, for a house once, for each person, and at the end; a second try starts from none", () => {
  const b = game("fire2"), lot = b.houses.findIndex((h, n) => h && b.cells.filter((c) => c.lot === n && c.stuff === "wood").length > 5), own = b.cells.filter((c) => c.lot === lot).slice(0, 6);
  only(b, own);
  // (from its middle, all in reach)
  run(b, 0.05), b.hero!.power = 1;
  Object.assign(b.hero!, { x: own[0].x, y: own[0].y });
  run(b, 1, { wave: true });
  assertEquals(b.score, 6 * POINTS.flame * TIMES + POINTS.house);
  assert(b.pops.length > 0);
  b.enter();
  assertEquals([b.score, b.pops.length], [0, 0]);
  const c = b.cells.find((c) => c.stuff === "wood" && b.houses[c.lot])!;
  only(b, [c]);
  const facing = beside(b, c);
  run(b, 2.5, { sprays: true, facing });
  assertEquals(b.score, POINTS.flame + POINTS.house);
  const water = b.hero!.water;
  b.later = [], run(b, 0.1);
  assert(b.won && water < 1);
  assertEquals(b.score, POINTS.flame + POINTS.house + b.bonus!.quarter + b.bonus!.lives);
  assertEquals([timesOf(1), timesOf(4), timesOf(99)], [1, 2, TIMES]);
});

Deno.test("seen from behind the jet goes where one looks, onto a flame a little aside, never by walking to one", () => {
  const p = quarter(QUARTER_IDS[0]), b = new Blaze(p, "normal", { scale: 0.9 });
  b.enter();
  assertEquals(b.reach, new Blaze(p, "normal").reach * 0.9);
  const c = b.cells.find((c) => c.lot >= 0 && c.is.does !== "shock")!;
  only(b, [c]);
  const way = beside(b, c), { x, y } = b.hero!;
  run(b, 0.2, { sprays: true, view: way + 0.3 });
  assertEquals(b.cells[b.hero!.on], c);
  only(b, [c]);
  run(b, 0.5, { sprays: true, view: way + Math.PI });
  assertEquals([b.hero!.on, b.hero!.x, b.hero!.y], [-1, x, y]);
  assert(Math.abs(Math.cos(b.hero!.look - way) + 1) < 0.01, "it looks away from the fire");
});
