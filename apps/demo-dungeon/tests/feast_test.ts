/** « La grande fête »: the quarter can be played, the line grows, is cut, counts; who hides is found; a game can be won. */
import { assert, assertEquals } from "@std/assert";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { feastPack } from "../kits.ts";
import { FAR, fieldTo, follow, tileAt } from "../web/js/beasts/field.ts";
import type { Level } from "../web/js/beasts/hero.ts";
import { FEAST_IDS, FEAST_PLACES, type FeastId } from "../web/js/feast/places.ts";
import { Parade, worth } from "../web/js/feast/parade.ts";
import { feastDrawings, feastStage, growFeast } from "../web/js/feast/stage.ts";
import type { Kits } from "../web/js/fire/stage.ts";
import { type Packed, packFeast } from "../web/js/pack.ts";

const before = JSON.stringify(QUARTERS), KITS = new URL("../../../iso-config/asset-voxel-building-kit", import.meta.url).pathname;
export async function make(id: FeastId, seed: number, size: "small" | "medium" | "large" = "small"): Promise<Packed> {
  const draw = feastDrawings(id, (await feastPack(id, KITS)).kits as Kits);
  return packFeast(id, feastStage(id, seed, growFeast(id, seed, size, "rough").at(-1)!, draw), seed, size).packed;
}
type Playing = Parade & { hero: NonNullable<Parade["hero"]> };
const game = (made: Packed, level: Level = "normal"): Playing => { const p = new Parade(made, level); p.enter(); return p as Playing; };
const run = (p: Parade, seconds: number, dx = 0, dy = 0) => { for (let t = 0; t < seconds; t += 1 / 30) p.update(1 / 30, { dx, dy }); };
/** Somebody who goes from house to house, round the own line, and home with `most`. */
export function plays(p: Playing, most = 10, sees = () => {}): void {
  let field = p.toSquare, think = 0;
  while (!p.over) {
    if (--think <= 0) {
      think = 8;
      const g = { ...p.grid, solid: p.grid.solid.slice() };
      for (const f of p.line.slice(6)) g.solid[tileAt(g, f.x, f.y)] = 1;
      g.solid[tileAt(g, p.hero.x, p.hero.y)] = 0;
      const left = p.homes.filter((d) => d.folk), here = fieldTo(g, p.hero.x, p.hero.y), far = (d: { x: number; y: number }) => here[tileAt(g, d.x, d.y)];
      const to = p.line.length >= most || !left.length || p.clock < p.far(p.hero) / 5 + 5 ? p.square : left.reduce((a, b) => far(b) < far(a) ? b : a);
      field = fieldTo(far(to) < FAR ? g : p.grid, to.x, to.y);
      if (!follow(g, field, p.hero.x, p.hero.y)) field = fieldTo(p.grid, to.x, to.y);
    }
    const to = follow(p.grid, field, p.hero.x, p.hero.y) ?? p.square, a = Math.atan2(to.y - p.hero.y, to.x - p.hero.x);
    p.update(1 / 30, { dx: Math.cos(a), dy: Math.sin(a) }), sees();
  }
}

const first = await make("feast3", 3), folk = (p: Parade) => p.homes.reduce((n, d) => n + d.folk, 0) + p.nooks.reduce((n, d) => n + d.folk, 0) + p.folk.length;
/** The player stands at so many doors, one after the other. */
const wakes = (p: Playing, n: number) => { for (const d of p.homes.slice(0, n)) p.hero.x = d.x, p.hero.y = d.y, run(p, 0.05); };

Deno.test("each quarter has houses, nooks and gifts one can walk to, room to dance, and leaves the quarters of the game alone", async () => {
  assertEquals(JSON.stringify(QUARTERS), before);
  for (const id of FEAST_IDS) for (const seed of [5]) {
    const { twist } = FEAST_PLACES[id], p = game(await make(id, seed)), f = fieldTo(p.grid, p.hero.x, p.hero.y);
    assert(p.homes.length >= 6 && p.nooks.length === 3 + (twist.shy ?? 0) && p.gifts.length === 3 + (twist.gifts ?? 0) && p.floor.length > 60, `${id} ${seed}: ${p.homes.length} doors, ${p.nooks.length} nooks, ${p.floor.length}`);
    for (const d of [...p.homes, ...p.nooks, ...p.gifts, p.square]) assert(f[tileAt(p.grid, d.x, d.y)] < FAR, `${id} ${seed}: out of reach`);
  }
});

Deno.test("another seed is another quarter, the same seed the same; a larger size is a larger one", async () => {
  const look = (m: Packed) => JSON.stringify([m.feast!.houses.map((h) => [h.kind, h.cells.length]), m.grid.w, m.grid.h]), ground = (m: Packed) => m.grid.solid.reduce((n, s) => n + 1 - s, 0);
  const [one, again, two, three] = await Promise.all([make("feast2", 1), make("feast2", 1), make("feast2", 2), make("feast2", 3)]);
  assertEquals(look(one), look(again));
  assertEquals(new Set([one, two, three].map(look)).size, 3);
  assert(ground(await make("feast2", 1, "large")) > ground(one) * 1.2);
});

Deno.test("who goes from door to door, and round the own line, wins; a second try begins as the first", () => {
  const p = game(first), start = JSON.stringify([p.homes.map((d) => d.folk), p.gifts, p.grumps.map((g) => [g.x, g.y])]);
  plays(p);
  assert(p.won && p.score > 500, `${p.guests} of ${p.goal}`);
  assertEquals(folk(p), p.all, "nobody is lost for good");
  p.enter();
  assertEquals(JSON.stringify([p.homes.map((d) => d.folk), p.gifts, p.grumps.map((g) => [g.x, g.y])]), start);
});

Deno.test("a house wakes at once as one passes; together they are worth more than apart; the time runs out for who stands still", () => {
  const p = game(first, "easy"), d = p.homes.find((d) => Math.hypot(d.x - p.square.x, d.y - p.square.y) > 4 && p.homes.every((o) => o === d || Math.hypot(o.x - d.x, o.y - d.y) > 2.2))!, n = d.folk;
  p.hero.x = d.x, p.hero.y = d.y, run(p, 0.05);
  assertEquals([d.folk, d.awake, p.line.length], [0, true, n]);
  p.hero.x = p.square.x, p.hero.y = p.square.y, run(p, 0.05);
  assertEquals([p.guests, p.biggest, p.score, p.line.length], [n, n, worth(n), 0]);
  assert(worth(12) > 3 * worth(4));
  run(p, 80);
  assert(p.lost && !p.won);
});

Deno.test("the line is cut where one crosses it: those behind wait, are taken back, or go to bed again", () => {
  const p = game(first, "easy");
  wakes(p, 4);
  const all = p.line.length;
  // (they catch up as one goes on)
  plays(p, 99, () => { if (!p.cuts && p.line.length >= 8 && p.line[7].goes > 3 && p.line[7].since > 1) cutAt(p, 7); });
  assert(all > 8 && p.cuts > 0);
  assertEquals(folk(p), p.all);
});
function cutAt(p: Playing, i: number): void {
  const f = p.line[i], before = p.line.length;
  p.hero.x = f.x, p.hero.y = f.y, p.update(1 / 30, { dx: 0.4, dy: 0 });
  assert(p.line.length < before && p.line.length <= i && p.folk.some((o) => o.state === "lost"));
}

Deno.test("who hides is found from near, a gift helps once, and the chain holds the line together", () => {
  const p = game(first), [shy] = p.nooks, cake = p.gifts.find((g) => g.id === "cake")!;
  p.hero.x = shy.x, p.hero.y = shy.y, run(p, 0.05);
  assertEquals([p.found, p.line.length, p.score], [1, 1, 150]);
  p.hero.x = cake.x, p.hero.y = cake.y, run(p, 0.05);
  assert(p.cake && cake.got);
  p.hero.x = p.square.x, p.hero.y = p.square.y, run(p, 0.05);
  assertEquals([p.score, p.cake], [150 + 2 * worth(1), false]);
  wakes(p, 3), p.held.chain = 5;
  const n = p.line.length;
  for (const g of p.grumps) g.x = p.line[0].x, g.y = p.line[0].y;
  run(p, 0.8);
  assertEquals([p.line.length, p.cuts], [n, 0]);
});
