/** « Les Mauvais Coups » (CITY.md, the raid): the same night from the same seed, each target, the lock game, the powers, the law, the great vault. */
import { assert, assertEquals } from "@std/assert";
import { deckPack } from "../kits.ts";
import { tileAt } from "../web/js/beasts/field.ts";
import { Heist, jobOf, LEVELS, N, type Pressed, type Target, type TargetKind } from "../web/js/city/heist.ts";
import { deal, fill } from "../web/js/decks/fill.ts";
import { ArenaGrowing } from "../web/js/decks/ground.ts";
import type { DeckId } from "../web/js/decks/types.ts";
import type { Kits } from "../web/js/fire/stage.ts";
import { type Packed, packArena } from "../web/js/pack.ts";
import { THIRD_SCALE } from "../web/js/shared/third.ts";

const CONFIG = new URL("../../../iso-config", import.meta.url).pathname;
async function arena(decks: DeckId[], seed: number): Promise<Packed> {
  const own = new ArenaGrowing({ seed, relief: "gentle", decks, pieces: deal(decks, Object.fromEntries(decks.map((d) => [d, "gold"])), seed) });
  const draw = own.drawings(Object.assign({}, ...await Promise.all(decks.map(async (d) => (await deckPack(d, `${CONFIG}/asset-voxel-building-kit`)).kits as Kits))), 0.0015);
  let n = seed;
  fill(own, () => (n = (n * 48271 + 1) % 2147483647) / 2147483647, draw);
  return packArena(own.stage(draw, true), seed, "medium", own.decks).packed;
}
const map = await arena(["barrows", "reed_fishers", "fire6", "haul6", "feast3"], 7);

const DT = 1 / 20;
const STILL: Pressed = { dx: 0, dy: 0, press: false };
const PRESS: Pressed = { dx: 0, dy: 0, press: true };
const run = (h: Heist, seconds: number, until: () => boolean = () => false) => {
  for (let t = 0; t < seconds && !until(); t += DT) h.step(DT, STILL);
};
/** A town with nobody in it. */
function empty(scale = 1, rank = 5): Heist {
  const h = new Heist(map, "normal", 1, scale);
  h.promote(rank);
  h.actors = [];
  return h;
}
function at(h: Heist, p: { x: number; y: number }): void {
  Object.assign(h.hero, { x: p.x, y: p.y });
  h.step(DT, STILL);
}
/** Stands at a target and does all it asks. */
function rob(h: Heist, kind: TargetKind): Target {
  const t = h.targets.find((o) => o.kind === kind && o.ready)!;
  t.someone = false;
  at(h, t);
  h.step(DT, PRESS);
  for (let i = 0; i < 20 / DT && t.ready; i++) {
    const l = h.lock;
    h.step(DT, l && (l.needle - l.at + 1) % 1 < l.width ? PRESS : STILL);
  }
  return t;
}
function store(h: Heist): void {
  at(h, h.stashes[1]);
  assertEquals(h.button.does, "store");
  h.step(DT, PRESS);
}

Deno.test("the same seed, the same night", () => {
  const of = () => {
    const h = new Heist(map, "normal", 3);
    for (let i = 0; i < 300; i++) h.step(DT, { dx: Math.cos(i / 40), dy: Math.sin(i / 40), press: false });
    return JSON.stringify([h.stashes, h.hides, h.hero, h.targets, h.dares, h.actors.map((a) => [a.kind, a.x, a.y, a.state])]);
  };
  assertEquals(of(), of());
});

for (const scale of [1, THIRD_SCALE]) {
  Deno.test(`each kind of target is robbed and put away (scale ${scale})`, () => {
    const h = empty(scale);
    for (const kind of ["burgle", "safe", "crate", "loot"] as TargetKind[]) {
      const had = h.carried, t = rob(h, kind);
      assert(!t.ready && h.carried > had, kind);
    }
    assert(h.combo > 1.9 && h.load > 0.8);
    const carried = h.carried;
    store(h);
    assert(h.banked > carried && !h.carried && !h.weight, "a full bag pays more");
  });
}

Deno.test("a fire draws the gendarmes; a purse is picked from behind", () => {
  const h = new Heist(map, "normal", 1);
  h.promote(3);
  const cop = h.actors.find((a) => a.kind === "gendarme")!, walker = h.actors.find((a) => a.kind === "walker")!;
  const burn = h.targets.find((o) => o.kind === "burn")!;
  h.actors = [cop];
  Object.assign(cop, { x: burn.x + 5, y: burn.y, look: 0, pause: 99 });
  rob(h, "burn");
  assert(h.fire && cop.state === "look");
  h.actors = [walker];
  Object.assign(walker, { x: h.hero.x, y: h.hero.y, look: 0, pause: 99 });
  h.targets.length = 0;
  Object.assign(h.hero, { x: walker.x - 0.6, y: walker.y });
  h.step(DT, STILL);
  assertEquals(h.button.does, "pocket");
  h.step(DT, PRESS);
  run(h, 2, () => !walker.purse);
  assert(!walker.purse && h.carried > 0 && !h.wanted);
});

Deno.test("the lock game: green counts, a miss costs, walking off ends it", () => {
  const h = empty(), t = h.targets.find((o) => o.kind === "safe")!;
  at(h, t), h.step(DT, PRESS);
  const l = h.lock!;
  assertEquals([h.button.does, l.need], ["tap", 3]);
  l.needle = l.at, h.step(DT, PRESS);
  assertEquals(l.hits, 1);
  l.needle = (l.at + 0.6) % 1, h.step(DT, PRESS);
  assertEquals(l.hits, 0);
  h.step(DT, { dx: 1, dy: 0, press: false });
  assert(!h.lock && t.ready);
});

Deno.test("money put away brings a power to pick among three; the town waits", () => {
  const h = empty(1, 1);
  h.carried = h.nextStep!;
  store(h);
  assertEquals(h.choice?.length, 3);
  const time = h.time;
  h.step(DT, STILL);
  assertEquals(h.time, time);
  assert(h.pick(h.choice![0].id));
  assert(!h.choice && h.powers.length === 1);
});

/** A gendarme right before the hero, looking at them. */
function meets(h: Heist, tiles: number) {
  const a = h.actors.find((o) => o.kind === "gendarme")!;
  Object.assign(a, { x: h.hero.x + tiles, y: h.hero.y, look: Math.PI, pause: 9, state: "round" });
  return a;
}
/** A heist where the hero stands with room before them. */
function open(): Heist {
  const h = new Heist(map, "normal", 1), { grid } = h.grand.made;
  const spot = [...h.grand.inside].map((i) => ({ x: grid.x + i % grid.w + 0.5, y: grid.y + Math.floor(i / grid.w) + 0.5 })).find((p) => [0, 1, 2, 3, 4].every((k) => h.grand.inside.has(tileAt(grid, p.x + k, p.y))) && h.stashes.every((s) => Math.hypot(p.x - s.x, p.y - s.y) > 6))!;
  Object.assign(h.hero, spot);
  return h;
}

Deno.test("out of sight the wanted level falls, faster when hidden", () => {
  const of = (hidden: boolean) => {
    const h = empty();
    h.wanted = 2, h.hero.hidden = hidden;
    let t = 0;
    for (; h.wanted && t < 60; t += DT) h.step(DT, STILL), h.actors = [];
    return t;
  };
  const walking = of(false), hidden = of(true);
  assert(hidden < walking / 2 && walking < 2.5 * N.calm, `${walking} ${hidden}`);
});

Deno.test("a dash leaps and comes back; smoke frees from a hold", () => {
  const h = open(), x = h.hero.x;
  h.actors = [];
  assert(h.leap(1, 0) && !h.leap(1, 0));
  run(h, 0.5);
  assert(h.hero.x > x + 2);
  run(h, N.dash.rest);
  assertEquals(h.dashes, 1);
  const g = new Heist(map, "normal", 1);
  g.smoke = 1, g.wanted = 2;
  meets(g, 0.4);
  run(g, 3, () => !g.smoke);
  assertEquals([g.smoke, g.arrests], [0, 0]);
});

Deno.test("caught: the bag is lost; at the last arrest it is over", () => {
  const h = open(), spot = { x: h.hero.x, y: h.hero.y };
  h.banked = 100;
  for (let k = 1; k <= LEVELS.normal.arrests; k++) {
    Object.assign(h.hero, spot);
    run(h, N.safe + 0.5);
    Object.assign(h.hero, spot);
    h.carried = 500, h.wanted = 2;
    meets(h, 0.5);
    run(h, 5, () => h.arrests === k);
    assertEquals([h.arrests, h.carried, h.wanted, h.banked], [k, 0, 0, 100]);
  }
  assertEquals([h.over, h.sum().stars], ["lost", 0]);
});

Deno.test("at the goal the great vault opens; its lock, then a stash: won", () => {
  const h = empty(1, 1);
  h.carried = h.goalMoney;
  store(h);
  assert(h.vaultOpen && h.actors.filter((a) => a.kind === "guard").length > 0);
  while (h.choice) h.pick(h.choice[0].id);
  h.actors = [];
  rob(h, "vault");
  assertEquals([h.hero.carries, h.wanted], ["vault", N.alarm]);
  store(h);
  assertEquals(h.over, "won");
  const sum = h.sum();
  assert(sum.stars >= 2 && sum.score > 0 && sum.money >= h.goalMoney + N.prize);
});

Deno.test("a house holds five things, the richer the better; all taken pays a prize", () => {
  const h = empty(), site = h.sites[0];
  assertEquals(site.parts.map((p) => p.part), ["window", "till", "cellar", "shed", "safe"]);
  assert(site.parts.every((p, k) => !k || p.value > site.parts[k - 1].value));
  for (const t of site.parts) {
    t.someone = false;
    at(h, t);
    h.weight = 0;
    h.step(DT, PRESS);
    for (let i = 0; i < 20 / DT && t.ready; i++) h.step(DT, h.lock && (h.lock.needle - h.lock.at + 1) % 1 < h.lock.width ? PRESS : STILL);
    assert(!t.ready, t.part);
  }
  assert(site.emptied && h.carried > N.emptied + 1000);
});

Deno.test("the crowd covers from hunters, not from who watches its own goods; running gives away", () => {
  const h = new Heist(map, "normal", 1);
  h.promote(2);
  const crowd = h.crowds[0], all = h.actors.filter((a) => a.kind === "walker");
  const cop = h.actors.find((a) => a.kind === "gendarme")!;
  h.actors = [cop, ...all.slice(0, 5)];
  Object.assign(h.hero, { x: crowd.x, y: crowd.y });
  for (const a of all.slice(0, 5)) Object.assign(a, { x: crowd.x, y: crowd.y, pause: 99 });
  const face = () => Object.assign(cop, { x: h.hero.x + 1, y: h.hero.y, look: Math.PI, pause: 9 });
  h.wanted = 2, face(), h.step(DT, STILL);
  assert(h.hero.covered && !cop.sees);
  cop.job = true, face(), h.step(DT, STILL);
  assert(cop.sees);
  h.toggleRun(), h.step(DT, { dx: 1, dy: 0, press: false });
  assert(!h.hero.covered);
});

Deno.test("the night brings other hunters; a runner tires", () => {
  const h = empty(1, 1);
  h.carried = h.goalMoney;
  store(h);
  for (const kind of ["runner", "sentinel", "dog", "plain", "watchman"]) assert(h.actors.some((a) => a.kind === kind), kind);
  while (h.choice) h.pick(h.choice[0].id);
  const runner = h.actors.find((a) => a.kind === "runner")!;
  h.actors = [runner], h.wanted = 2;
  Object.assign(runner, { x: h.hero.x, y: h.hero.y, state: "chase" });
  let tired = false;
  for (let t = 0; t < N.burst + 1; t += DT) h.hero.dashing = true, (h as unknown as { safe: number }).safe = 9, runner.state = "chase", h.step(DT, STILL), tired ||= (runner.breath ?? 0) < 0;
  assert(tired);
});

Deno.test("five ranks open the town one after the other; followed kinds lead; the notebook makes the town wait", () => {
  const h = new Heist(map, "normal", 1);
  const open = () => new Set(h.targets.filter((t) => t.ready).map(jobOf));
  assertEquals([h.rank, [...open()]], [1, ["window"]]);
  assert(!h.actors.some((a) => ["thug", "bodyguard", "dog", "runner"].includes(a.kind) || a.rich));
  h.promote(2);
  assert(open().has("house") && !open().has("safe") && h.actors.some((a) => a.kind === "dog"));
  h.promote(3);
  assert(open().has("safe") && open().has("crate") && !open().has("loot") && !open().has("crowd"));
  h.promote(4);
  assert(open().has("loot") && open().has("crowd") && h.actors.some((a) => a.rich) && h.actors.some((a) => a.kind === "sentinel"));
  h.follow = "safe", h.step(DT, STILL);
  assert(h.targets.some((t) => t.kind === "safe" && t.ready && t.x === h.goal.x && t.y === h.goal.y));
  h.reading = true;
  const time = h.time;
  h.step(DT, STILL);
  assertEquals(h.time, time);
});

Deno.test("a passer-by who saw stares, shouts, fetches a gendarme; knocked out in time, it tells nobody", () => {
  const h = open(), walker = h.actors.find((a) => a.kind === "walker")!, cop = h.actors.find((a) => a.kind === "gendarme")!;
  const sees = () => Object.assign(walker, { x: h.hero.x + 1, y: h.hero.y, look: Math.PI, pause: 99, state: "round", doubt: undefined, gauge: 0 });
  const spot = () => {
    h.actors = [walker, cop];
    Object.assign(cop, { x: h.hero.x + 4, y: h.hero.y, look: 0, pause: 99 }), sees();
    for (let t = 0; t < 3 && !walker.doubt; t += DT) h.hero.wrong = 1, walker.look = Math.PI, h.step(DT, STILL);
    assertEquals(walker.doubt, "stare");
  };
  spot();
  h.step(DT, STILL);
  assertEquals([h.wanted, h.button.label], [0, "Faire taire"]);
  h.step(DT, PRESS);
  assertEquals([walker.state, walker.doubt, h.wanted], ["down", undefined, 0]);
  spot();
  run(h, N.witness.stare + 0.1);
  assertEquals(walker.doubt, "shout");
  run(h, N.witness.shout + N.witness.most + 0.2, () => !walker.doubt);
  assert(!walker.doubt && h.wanted === 1 && h.tension > N.stir.shout);
});

Deno.test("the tension steps up, pays more, and comes down in quiet", () => {
  const h = empty();
  h.tension = 90, h.step(DT, STILL), h.actors = [];
  assertEquals([h.mood, h.pays], [3, 2]);
  run(h, 90, () => !h.mood);
  assertEquals([h.mood, h.pays], [0, 1]);
});

Deno.test("with the double, a dash sends the chasers to where one was", () => {
  const h = empty();
  h.powers.push("decoy"), h.wanted = 2;
  const cop = new Heist(map, "normal", 1).actors.find((a) => a.kind === "gendarme")!;
  Object.assign(cop, { x: h.hero.x + 2, y: h.hero.y, state: "chase" }), h.actors = [cop];
  assert(h.leap(1, 0));
  h.step(DT, STILL);
  assertEquals([cop.state, cop.sees, cop.fooled! > 0], ["look", false, true]);
});
