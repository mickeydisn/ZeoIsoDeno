/** « Sept âges, une nuit »: the rules on the real engine, played without a picture. */
import { assert, assertEquals } from "@std/assert";
import { deckPack } from "../kits.ts";
import type { Level } from "../web/js/beasts/hero.ts";
import { surpriseOf } from "../web/js/decks/daily.ts";
import { DECK_IDS } from "../web/js/decks/decks.ts";
import { kitDecksOf } from "../web/js/decks/ground.ts";
import type { DeckId } from "../web/js/decks/types.ts";
import type { Kits } from "../web/js/fire/stage.ts";
import { Growing } from "../web/js/horde/growing.ts";
import { Field } from "../web/js/horde/field.ts";
import { HALF_SIDE } from "../web/js/horde/ground.ts";
import { Night } from "../web/js/horde/night.ts";
import { type Plan, planOf } from "../web/js/horde/plan.ts";
import { HUNTER } from "../web/js/horde/table.ts";

const DT = 1 / 30;
const DIR = new URL("../../../iso-config/asset-voxel-building-kit", import.meta.url).pathname;
const had = new Map<DeckId, Kits>();
async function kitsOf(plan: Plan): Promise<Kits> {
  const all: Kits = {};
  for (const id of kitDecksOf(plan.decks)) Object.assign(all, had.get(id) ?? had.set(id, (await deckPack(id, DIR)).kits as Kits).get(id));
  return all;
}
async function townOf(seed: number) {
  const plan = planOf(seed), town = new Growing(plan, await kitsOf(plan)), { land } = town.stands();
  return { plan, town, land };
}

/** A simple player: to the bonuses, turrets dropped on streets near the heart, else after gems and monsters, away from what is near. */
function botOf(n: Night) {
  const g = n.ground, field = new Field(g.solid, g.level, g.walls, g["inner"], 2), out = new Float32Array(2);
  /** A free street tile about the heart, on the side of the way in attacked. */
  const street = (): { x: number; y: number } | null => {
    const gate = g.gates[n.waves.gate], l = Math.hypot(gate.x, gate.y) || 1;
    let best: { x: number; y: number } | null = null, least = 1e9;
    for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) {
      const p = { x: x + 0.5, y: y + 0.5 };
      if (!g.onPath(p.x, p.y) || !g.leads(p.x, p.y) || n.turrets.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < 2)) continue;
      const v = Math.hypot(p.x - gate.x / l * 6, p.y - gate.y / l * 6) + 0.2 * Math.hypot(p.x - n.hero.x, p.y - n.hero.y);
      if (v < least) least = v, best = p;
    }
    return best;
  };
  return (): [number, number] => {
    const { hero, foes, lists: { gems, marks, shots } } = n;
    let to: { x: number; y: number } | null = null, near = 1e9;
    if (n.carried) {
      to = street();
      if (to && Math.hypot(to.x - hero.x, to.y - hero.y) < 0.7) n.act();
    }
    for (const p of to ? [] : n.pickups) {
      const d = Math.hypot(p.x - hero.x, p.y - hero.y);
      if (n.carried && (p.kind === "arrow" || p.kind === "fire")) continue;
      if (d < near) near = d, to = p;
    }
    if (!to) for (let i = 0; i < gems.left.length; i++) {
      const d = Math.hypot(gems.at.x[i] - hero.x, gems.at.y[i] - hero.y);
      if (gems.left[i] > 0 && !gems.at.flies[i] && d < near && Math.hypot(gems.at.x[i], gems.at.y[i]) < 19) near = d, to = { x: gems.at.x[i], y: gems.at.y[i] };
    }
    const prey = foes.nearest(hero.x, hero.y, 30);
    if (!to && prey >= 0) to = { x: foes.x[prey], y: foes.y[prey] };
    let wx = 0, wy = 0;
    if (to && g.tile(to.x, to.y) >= 0 && Math.hypot(to.x - hero.x, to.y - hero.y) > 0.4) field.spread(g.tile(to.x, to.y)), field.lead(hero.x, hero.y, to.x, to.y, out), [wx, wy] = out;
    let best = -1e9, way: [number, number] = [0, 0];
    for (let k = 0; k <= 16; k++) {
      const c = k < 16 ? Math.cos(k * Math.PI / 8) : 0, s = k < 16 ? Math.sin(k * Math.PI / 8) : 0, x = hero.x + c * 1.5, y = hero.y + s * 1.5;
      if (k < 16 && !g.step(hero.x, hero.y, hero.x + c * 0.7, hero.y + s * 0.7)) continue;
      let v = 2 * (c * wx + s * wy);
      for (let m = foes.about(x, y, 2) - 1; m >= 0; m--) v -= 0.5 / (0.3 + Math.hypot(foes.x[foes.found[m]] - x, foes.y[foes.found[m]] - y));
      for (let i = 0; i < marks.left.length; i++) if (marks.left[i] > 0 && Math.hypot(marks.at.x[i] - x, marks.at.y[i] - y) < marks.at.r[i] + 0.6) v -= 6;
      for (let i = 0; i < shots.left.length; i++) if (shots.left[i] > 0 && Math.hypot(shots.at.x[i] + shots.at.vx[i] * 0.2 - x, shots.at.y[i] + shots.at.vy[i] * 0.2 - y) < 1) v -= 2;
      if (v > best) best = v, way = [c, s];
    }
    return way;
  };
}
/** The town grows when the night asks. */
function grows(n: Night, town: Growing): void {
  if (!n.wants) return;
  const got = town.grow();
  if (got) n.raise(got.cells, got.land, got.target);
  else n.drop();
}
/** A town for each game: it grows as it goes. */
async function play(seed: number, level: Level, most = 500, still = false): Promise<Night> {
  const { plan, town, land } = await townOf(seed), n = new Night(plan, town.heart, land, seed, level), bot = botOf(n);
  n.striking = true;
  let way: [number, number] = [0, 0];
  for (let k = 0; k < most / DT && !n.over; k++) {
    if (!still && k % 4 === 0) way = bot();
    grows(n, town);
    n.step(DT, ...way), n.events.length = 0;
  }
  return n;
}

Deno.test("horde: the chapters come by age, the town grows by itself and gives a turret to drop on a street", async () => {
  const { plan, town, land } = await townOf(3), thrown = surpriseOf(3, DECK_IDS, "normal");
  assertEquals([...plan.decks].sort(), [...thrown.decks].sort()), assertEquals(plan.relief, thrown.relief);
  assertEquals(plan.chapters.map((c) => c.age), [...plan.chapters.map((c) => c.age)].sort((a, b) => a - b));
  const n = new Night(plan, town.heart, land, 1);
  while (!n.wants && n.time < 30) n.step(DT, 0, 0);
  grows(n, town);
  assertEquals(n.blocks.length, 1), assert(["tower", "forge"].includes(n.blocks[0].power)), assert(n.ground.reached());
  n.foes.n = 0;
  const fetch = () => {
    for (let k = 0; k < 300 && !n.pickups.some((p) => p.from === 0); k++) n.foes.n = 0, n.step(DT, 0, 0);
    const p = n.pickups.find((o) => o.from === 0)!;
    Object.assign(n.hero, { x: p.x, y: p.y }), n.step(DT, 0, 0);
  };
  fetch();
  assert(n.carried, "carried");
  let off = 0;
  while (n.ground.onPath(n.hero.x + off, n.hero.y)) off++;
  n.hero.x += off;
  assertEquals([n.action, n.act()], ["", false]);
  for (let x = -12; x < 12 && (n.action as string) !== "drop"; x++) for (let y = -12; y < 12 && (n.action as string) !== "drop"; y++) Object.assign(n.hero, { x: x + 0.5, y: y + 0.5 });
  assert(n.act()), assertEquals([n.turrets.length, n.carried], [1, null]);
  assertEquals(n.action, "take"), assert(n.act()), assert(n.carried), assert(n.act());
  n.powers.harms(n.turrets[0], 1e6);
  assertEquals(n.turrets.length, 0);
  n.hero.x += 40;
  for (let k = 0; k < 15 / DT; k++) n.foes.n = 0, n.step(DT, 0, 0);
  assert(n.pickups.some((p) => p.from === 0), "it comes back");
});

Deno.test("horde: two ways in, monsters appear out of the town and come to the heart over the relief", async () => {
  const { plan, town, land } = await townOf(10), n = new Night(plan, town.heart, land, 4);
  const { ground } = n;
  assertEquals(ground.gates.length, 2);
  for (const g of ground.gates) {
    const spots = ground.appears(g.side);
    assert(spots.length > 4, `${spots.length}`);
    assert(spots.every(([x, y]) => ground.leads(x, y)));
    assert(spots.filter(([x, y]) => !ground.within(x, y)).length > spots.length / 2);
  }
  n.foes.n = 0;
  for (let k = 0; k < 20; k++) n.waves.come(HUNTER, n.waves.gate);
  const far = () => Array.from({ length: n.foes.n }, (_, i) => ground.fromHeart(n.foes.x[i], n.foes.y[i])).reduce((a, b) => a + b, 0) / n.foes.n, was = far();
  for (let k = 0; k < 90; k++) n.foes.sort(), n.foes.move(DT, n.hero, false, () => 1, () => false, n.heart);
  assert(far() < was - 2, `${was} ${far()}`);
  const heart = n.heart.whole;
  for (let k = 0; k < 6; k++) { n.due = 1; const got = town.grow()!; assert(n.raise(got.cells, got.land, got.target)); }
  assert(n.heart.whole > heart), assert(ground.reached());
});

Deno.test("horde: the heart's fall ends the night", async () => {
  const { plan, town, land } = await townOf(3), n = new Night(plan, town.heart, land, 1);
  n.strikes(1e6);
  assertEquals([n.over, n.heart.life], ["lost", 0]);
});

Deno.test("horde: who stands still loses, a simple player wins in easy", async () => {
  for (const level of ["easy", "normal", "hard"] as const) assertEquals((await play(3, level, 500, true)).over, "lost", level);
  const night = await play(57, "easy");
  assertEquals(night.over, "won"), assert(night.time > 280 && night.time < 540, `${night.time}`);
});

/** Tiles of `g` within the fence from which one walks out elsewhere than by a gate. */
function leaks(g: Night["ground"]): string[] {
  const out: string[] = [];
  for (let y = -HALF_SIDE + 1; y < HALF_SIDE - 1; y++) for (let x = -HALF_SIDE + 1; x < HALF_SIDE - 1; x++) {
    if (!g.within(x, y) || g.stops(x, y)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (g.within(x + dx, y + dy) || !g.toHeart.walks(g.tile(x, y), g.tile(x + dx, y + dy))) continue;
      if (!g.gates.some((o) => dy && !dx && Math.abs(x + 0.5 - o.x) < 1 && Math.abs(y + 0.5 - o.y) < 0.1)) out.push(`${x},${y} ${dx},${dy}`);
    }
  }
  return out;
}

Deno.test("horde: the fence is left by its two gates only, and the ground about the hero is there at once", async () => {
  for (const seed of [3, 10, 57]) {
    const { plan, town, land } = await townOf(seed), n = new Night(plan, town.heart, land, 2);
    assertEquals([leaks(n.ground), n.ground.reached()], [[], true], `seed ${seed}`);
    for (let k = 0; k < 4; k++) {
      const hero: [number, number] = [n.hero.x, n.hero.y], got = town.grow()!;
      town.lies(got.mesh, hero);
      // (a corner of ground appears at the fourth value of its tile: at 0 or before, it lies)
      const { tile, color } = got.mesh;
      for (let i = 0; i < tile.length; i += 4) {
        if (color[i + 3] < 32 && Math.abs(tile[i] - hero[0]) < 3 && Math.abs(tile[i + 1] - hero[1]) < 3) assert(tile[i + 3] <= -0.6, `${seed} ${k} ${tile[i + 3]}`);
      }
      n.due = 1, assert(n.raise(got.cells, got.land, got.target));
      assertEquals([leaks(n.ground), n.ground.reached()], [[], true], `seed ${seed} block ${k}`);
    }
  }
});

Deno.test("horde: who is under a block that rose on him comes out of it", async () => {
  for (const seed of [3, 10, 57]) {
    const { plan, town, land } = await townOf(seed), n = new Night(plan, town.heart, land, 2);
    n.foes.n = 0;
    const { hero, foes } = n, got = town.grow()!;
    Object.assign(hero, { x: got.cells[0] + 0.5, y: got.cells[1] + 0.5 });
    for (let k = 0; k < 40; k++) foes.add(HUNTER, n.stage.foes[HUNTER], hero.x + Math.cos(k) * (k % 5), hero.y + Math.sin(k) * (k % 5), 1e9, false);
    assert(n.raise(got.cells, got.land, got.target));
    for (let k = 0; k < 15; k++) n.due = 0, n.step(DT, 0, 0);
    assert(n.ground.clear(hero.x, hero.y, 0.25), `${seed} hero`);
    for (let i = 0; i < foes.n; i++) assert(n.ground.clear(foes.x[i], foes.y[i], 0.2), `${seed} monster at ${foes.x[i]},${foes.y[i]}`);
  }
});

export { botOf, grows, play, townOf };
