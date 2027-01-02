/** « Livraison chrono »: the seven maps can be played, their recipes are those of the game, and a day can be won. */
import { assert, assertEquals } from "@std/assert";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { haulPack } from "../kits.ts";
import { FAR, fieldTo, tileAt } from "../web/js/beasts/field.ts";
import type { Kits } from "../web/js/fire/stage.ts";
import { HAUL_IDS, HAUL_PLACES, type HaulId } from "../web/js/haul/places.ts";
import { ARMS, orderOf, type Input, Round, type Site } from "../web/js/haul/round.ts";
import { growHaul, haulDrawings, haulStage } from "../web/js/haul/stage.ts";
import { type Packed, packHaul } from "../web/js/pack.ts";

const before = JSON.stringify(QUARTERS), config = (name: string) => new URL(`../../../iso-config/${name}`, import.meta.url).pathname;
const made = new Map<HaulId, Packed>();
for (const id of HAUL_IDS) {
  const { kits, book } = await haulPack(id, config("asset-voxel-building-kit"), config("game-rules"));
  made.set(id, packHaul(id, haulStage(id, 3, growHaul(id, 3, "small", "rough").at(-1)!, haulDrawings(id, kits as Kits)), 3, "small", book).packed);
}
const STILL: Input = { dx: 0, dy: 0, held: false, press: false };
function game(id: HaulId): Round & { hero: NonNullable<Round["hero"]> } {
  const r = new Round(made.get(id)!, "normal");
  r.enter();
  return r as Round & { hero: NonNullable<Round["hero"]> };
}
const run = (r: Round, seconds: number, input: Partial<Input> = {}) => { for (let t = 0; t < seconds; t += 1 / 30) r.update(1 / 30, { ...STILL, ...input }); };
const press = (r: Round) => (r.update(1 / 30, { ...STILL, press: true }), run(r, 0.7));
const stand = (r: ReturnType<typeof game>, s: Site) => (r.hero.x = s.x, r.hero.y = s.y);
/** Somebody who only follows the way, and presses where it ends. */
function plays(r: ReturnType<typeof game>, until: () => boolean = () => false): void {
  while (!r.won && !r.lost && !until()) {
    const g = r.goal(), { hero } = r, input = { ...STILL };
    if (r.can()) input.held = true;
    else if (g) { const w = r.way(g.site, hero), to = w[1] ?? g.site, a = Math.atan2(to.y - hero.y, to.x - hero.x); input.dx = Math.cos(a), input.dy = Math.sin(a); }
    r.update(1 / 30, input);
  }
}

Deno.test("each map has two gates apart, workshops and stores, all reached, and its config leaves the quarters of the game alone", () => {
  assertEquals(JSON.stringify(QUARTERS), before);
  for (const id of HAUL_IDS) {
    const r = game(id), { gates: { in: a, out: b } } = r, f = fieldTo(r.grid, a.x, a.y);
    assert(b.y - a.y > 8, `${id}: the gates are on two sides`);
    assert(r.works.length >= 2 && r.stores.length >= 1, `${id}: ${r.works.length} workshops, ${r.stores.length} stores`);
    const unseen = r.sites.filter((s) => s.roof.x !== s.x && r.hidden(s.x, s.y));
    // (now and then a world has one door a house hides: the gem of its sign is still seen over the roofs)
    assert(unseen.length <= 1, `${id}: behind a house: ${unseen.map((s) => s.name)}`);
    for (const s of r.sites) assert(f[tileAt(r.grid, s.x, s.y)] < FAR, `${id}: ${s.name} out of reach`);
    for (const [i, s] of r.sites.entries()) for (const o of r.sites.slice(i + 1)) assert(Math.hypot(s.x - o.x, s.y - o.y) > 1.2, `${id}: ${s.name} on ${o.name}`);
    for (const w of Object.values(HAUL_PLACES[id].works).flat()) for (const i of [...r.book.recipes[w].in, ...r.book.recipes[w].out]) assert(r.book.items[i.id]?.icon, `${id}: no picture of ${i.id}`);
  }
});

Deno.test("each map has its own order: it begins with few parcels, a recipe comes, and the arms hold each beat", () => {
  assertEquals(orderOf("c1 m2 t2"), [{ kind: "carry", n: 1 }, { kind: "make", n: 2 }, { kind: "two", n: 2 }]);
  assertEquals(new Set(HAUL_IDS.map((id) => HAUL_PLACES[id].order)).size, HAUL_IDS.length);
  for (const id of HAUL_IDS) {
    const r = game(id);
    assertEquals(orderOf(HAUL_PLACES[id].order).length, 12, id);
    assert(r.tasks[0].kind.kind === "carry" && r.tasks[0].kind.n <= 3, id);
    for (const t of r.tasks) for (const b of t.beats) {
      assert((b.choice ? b.drops.slice(0, 1) : b.drops).reduce((n, d) => n + d.n, 0) <= ARMS, `${id}: more than the arms hold`);
      assert(new Set(b.drops.map((d) => d.from)).size <= 4 && new Set(b.drops.map((d) => d.to)).size <= 4, `${id}: too many places`);
      for (const d of b.drops) assert(d.from !== d.to, `${id}: it goes nowhere`);
    }
    const make = r.tasks.find((t) => t.kind.kind === "make")!, [{ drops, makes }, after] = make.beats;
    for (const d of drops) assert(d.item === "coal" || makes!.site.recipe!.in.some((i) => i.id === d.item), `${id}: ${d.item} is not in the recipe`);
    assertEquals([after.drops[0].item, after.drops[0].from], [makes!.site.recipe!.out[0].id, makes!.site], id);
  }
});

Deno.test("who follows the way delivers all in time, and a second try begins as the first one did", () => {
  for (const id of HAUL_IDS) {
    const r = game(id), plan = () => JSON.stringify(r.tasks.map((t) => t.beats.map((b) => b.drops.map((d) => [d.item, d.n, d.from.name, d.to.name])))), first = plan();
    plays(r);
    assert(r.won, `${id}: ${r.done} of ${r.count.goal}`);
    assertEquals(r.slow, 0, id);
    r.enter();
    assertEquals(plan(), first, id);
  }
});

Deno.test("one button: it takes all where the parcels are, leaves all where they go, and nothing elsewhere", () => {
  const r = game("haul1");
  plays(r, () => r.done === 2 && r.drops.length > 0);
  const [d] = r.drops;
  stand(r, d.from), run(r, 0.1);
  assertEquals(r.can()?.act, "take");
  press(r);
  assertEquals([r.hero.arms.length, d.left], [3, 0]);
  assertEquals([r.can(), r.goal()?.act, r.goal()?.site], [null, "put", d.to]);
  press(r);
  assertEquals(r.hero.arms.length, 3, "they stay in the arms where nobody waits for them");
  stand(r, d.to), run(r, 0.1);
  assertEquals(r.can()?.act, "put");
  press(r);
  assertEquals([r.hero.arms.length, d.got, r.done], [0, 3, 3]);
  assert(r.score > 0 && r.prize.seconds > 0);
});

Deno.test("a press a bit before one is there counts, and the time runs out for who stands still", () => {
  const r = game("haul2"), [d] = r.drops;
  stand(r, r.gates.out), r.update(1 / 30, { ...STILL, press: true }), stand(r, d.from), run(r, 0.3);
  assertEquals(r.hero.arms.length, 1);
  run(r, 200);
  assert(r.lost);
});

Deno.test("the twists: mud slows, the machines want coal, the current fails, gold, warmth, the drone", () => {
  const all = (r: Round) => r.tasks.flatMap((t) => t.beats.flatMap((b) => b.drops));
  assert(all(game("haul5")).some((d) => d.item === "coal"));
  assert(all(game("haul4")).some((d) => d.gold) && all(game("haul3")).some((d) => d.warm > 0));
  const dark = game("haul6");
  plays(dark, () => !!dark.broken);
  assertEquals(dark.goal()?.act, "fix");
  run(dark, 4);
  assertEquals(dark.makes?.done, 0);
  // the posts, run over in the order they blink
  for (const p of [...dark.hazards.posts]) stand(dark, p), run(dark, 0.1);
  assert(!dark.broken);
  const sky = game("haul7");
  plays(sky, () => sky.done === 2 && sky.drops.length > 0);
  run(sky, 12);
  assertEquals(sky.drops[0].got, 1, "the drone brought one");
  const mud = game("haul2"), g = mud.grid, wild = g.solid.findIndex((s, i) => !s && !mud.made.haul!.ways.includes(i) && mud.sites.every((o) => Math.hypot(g.x + i % g.w + 0.5 - o.x, g.y + Math.floor(i / g.w) + 0.5 - o.y) > 3));
  mud.hero.x = g.x + wild % g.w + 0.5, mud.hero.y = g.y + Math.floor(wild / g.w) + 0.5, run(mud, 0.05);
  assert(mud.hero.muddy);
});

Deno.test("no two maps alike: its own mix of deliveries, its own rule and something of its own in the way", () => {
  const mix = HAUL_IDS.map((id) => [...new Set(orderOf(HAUL_PLACES[id].order).map((k) => k.kind))].sort().join());
  assertEquals(new Set(mix).size, HAUL_IDS.length);
  assertEquals(new Set(HAUL_IDS.map((id) => HAUL_PLACES[id].rule.short)).size, HAUL_IDS.length);
  const [a, b, c, d, e, f, g] = HAUL_IDS.map((id) => game(id));
  assert(a.hazards.trail.length && b.hazards.puddles.length && b.hazards.planks.length && e.hazards.jets.length && g.hazards.patrols.length);
  plays(c, () => c.hazards.hearths.length > 0);
  plays(d, () => d.hazards.order.length > 1);
  plays(f, () => f.hazards.posts.length > 1);
  assert(c.hazards.hearths.length && d.hazards.order.length && f.hazards.posts.length);
});

Deno.test("the new kinds can be finished; of a choice the first begun counts; what is fragile suffers against a wall", () => {
  const seen = new Set<string>();
  for (const id of HAUL_IDS) {
    const r = game(id);
    plays(r, () => (seen.add(r.tasks[r.done]?.kind.kind), false));
    assert(r.won, id);
  }
  for (const kind of ["round", "gather", "choice", "fragile"]) assert(seen.has(kind), kind);
  const r = game("haul4");
  plays(r, () => r.choosing);
  const [, gold] = r.drops;
  stand(r, gold.from), press(r);
  assert(r.drops.length === 1 && r.drops[0] === gold && gold.gold);
  const f = game("haul3");
  plays(f, () => !!f.hero.arms[0]?.care);
  run(f, 3, { dx: 1 });
  assert(f.hero.arms[0].care! < 1);
});

Deno.test("in the way: a jet makes the parcels fall, a light takes one back, the order turns them to gold", () => {
  const steam = game("haul5");
  plays(steam, () => steam.hero.arms.length > 0);
  const jet = steam.hazards.jets[0];
  while (steam.hazards.jet(jet) !== 2) steam.time += 0.1;
  Object.assign(steam.hero, jet), run(steam, 0.05);
  assertEquals(steam.hero.arms.length, 0);
  const sky = game("haul7");
  plays(sky, () => sky.hero.arms.length > 0);
  const had = sky.hero.arms.length;
  Object.assign(sky.hero, sky.hazards.light(sky.hazards.patrols[0])), sky.hazards.update(0);
  assertEquals(sky.hero.arms.length, had - 1);
  const gold = game("haul4");
  plays(gold, () => gold.hazards.order.length > 1 && gold.drops.every((d) => d.left === d.n && !d.gold));
  const drops = gold.drops;
  plays(gold, () => gold.drops !== drops || gold.hazards.step < 0 || gold.hazards.step === gold.hazards.order.length);
  if (gold.hazards.step >= 0) assert(drops.every((d) => d.gold));
});

Deno.test("what lies on the streets is picked up and comes back; a heart takes a blow for the arms", () => {
  for (const id of HAUL_IDS) assertEquals(game(id).finds.map((f) => f.id), [...HAUL_PLACES[id].finds], id);
  const r = game("haul3"), [d] = r.drops, heart = r.finds.find((f) => f.id === "heart")!;
  r.hero.x = heart.x, r.hero.y = heart.y, run(r, 0.1);
  assert(heart.wait > 0 && r.held.heart > 0);
  stand(r, d.from), press(r);
  const held = r.hero.arms.length;
  r.spill(r.hero);
  assertEquals([r.hero.arms.length, r.held.heart], [held, 0]);
});
