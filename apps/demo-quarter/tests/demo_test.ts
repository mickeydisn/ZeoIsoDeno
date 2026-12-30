/** The demonstrator without its page: the real rules, the real land and the real generator. */
import { assert, assertEquals } from "@std/assert";
import type { GrowAnswer, GrowAsk } from "@iso-engine/game/growTypes.ts";
import { levelsOf } from "@iso-engine/game/growing.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { BUILDINGS } from "@iso-engine/generator/building/tests/buildings.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { GameLand } from "@iso-engine/generator/map/land.ts";
import { readMapConfigs } from "../../../libs/server/map/mapConfigs.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { Growings, growingNames } from "@iso-game/page/growings.ts";
import { type CutPlan, Demo, FILL } from "../web/js/demo.ts";
import { AGES, demoRules, FAMILIES, kindAges, levelsOfFamily, sizeRule } from "../web/js/catalog.ts";
import { effectsOf } from "../web/js/effects.ts";
import { sheetOf } from "../web/js/sheet.ts";
import { type Ground, groundConf, GROUNDS } from "../web/js/ground.ts";
import { packGameSquare } from "@iso-game/runtime/gameLandRole.ts";
import { VOID } from "@iso-engine/asset/isoLife/landKinds.ts";
import { unitsOf } from "@iso-engine/game/growLookup.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const base = parseMapFiles((await readMapConfigs())["bois-vallee"]).conf;
const landOf = (g: Ground) => new GameLand(groundConf(base, g), { models: {}, sheets: {} }, { earthworks: true });

class Memory {
  map = new Map<string, string>();
  getItem = (k: string) => this.map.get(k) ?? null;
  setItem = (k: string, v: string) => void this.map.set(k, v);
  removeItem = (k: string) => void this.map.delete(k);
}
const answer = (ask: GrowAsk): GrowAnswer => grow(normalizeConfig(structuredClone(BUILDINGS[ask.config])), ask);
const dice = (seed = 5) => () => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0) / 2 ** 32;

function start(ground: Ground = "flat", store = new Memory(), reply: (ask: GrowAsk) => GrowAnswer = answer, pause?: (go: () => void) => void) {
  const land = landOf(ground), said: string[] = [];
  const demo = new Demo({ rules, view: land.view, world: ground, store, grow: (ask, done) => done(reply(ask)), random: dice(), pause });
  demo.say = (s) => said.push(s.text);
  demo.onChange = () => land.sync(demo.state);
  /** The asks are answered after the action, one after the other. */
  const rest = async () => {
    for (let i = 0; i < 400; i++) await Promise.resolve();
  };
  /** A new world with a quarter of this build; its id, or null when there is no room. */
  const make = async (build: string, opts?: { age?: number; fill?: boolean }) => {
    demo.create(build, opts);
    await rest();
    return demo.open;
  };
  return { demo, land, store, said, rest, make };
}

Deno.test("demo: nothing costs, waits nor is locked, and the four families have their levels", () => {
  const free = demoRules(rules);
  for (const { id } of FAMILIES) {
    const levels = levelsOfFamily(free, id);
    assert(levels.length >= 4, id);
    for (const { def } of levels) for (const k of def.grows!.kinds) assert(!k.cost.length && !k.seconds && !k.unlock, k.id);
    // the tiers of the game stay: they say how many of each kind a quarter may hold
    for (const { def } of levels) {
      const orig = levelsOfFamily(rules, id).find((l) => l.def.id === def.id)!.def.grows!;
      if (orig.tiers) assertEquals(def.grows!.tiers, orig.tiers, def.id);
    }
  }
});

Deno.test("demo: a new world replaces the old one, in the same save", async () => {
  const store = new Memory(), { demo, make, said } = start("flat", store);
  const [craft, home] = FAMILIES.map((f) => levelsOfFamily(demo.rules, f.id)[0].def.id);
  assert(await make(craft));
  assert(await make(home));
  assertEquals(demo.quarters().map((p) => p.build), [home]);
  assert(demo.quarter(demo.open)!.grow!.grown.length > 0);
  assertEquals([start("flat", store).demo.quarters().map((p) => p.build), said], [[home], []]);
});

Deno.test("demo: pieces are added, by hand and at random", async () => {
  const { demo, make, rest } = start(), id = (await make("grow_home6"))!, p = () => demo.quarter(id)!;
  assert(demo.add(id, "ring6"));
  // the two places of a new quarter are taken: a court brings more
  assertEquals(demo.add(id, "wave6"), false);
  assert(demo.add(id, "lagoon"), "a second one waits for the first");
  assert(demo.add(id, "wave6"), "the court ordered counts");
  await rest();
  // the first tower comes with the quarter
  assertEquals([demo.count(p(), "ring6"), demo.count(p(), "wave6"), demo.size(p()).coming], [2, 1, 0]);
  demo.random(id, 5);
  await rest();
  assertEquals(demo.size(p()).done, 9);
});

Deno.test("demo: a piece in the middle is taken down, and the others stay", async () => {
  const { demo, make, rest } = start(), id = (await make("grow_home6"))!, p = () => demo.quarter(id)!;
  demo.random(id, 9);
  await rest();
  const before = unitsOf(p().grow!.done), tiles = p().grow!.grown.length;
  assert(before.length >= 8, `${before.length} pieces`);
  const planOf = (unit: number): CutPlan => {
    let out!: CutPlan;
    demo.cutPlan(id, unit, (plan) => (out = plan));
    return out;
  };
  const mid = Math.floor(before.length / 2);
  let plan = planOf(mid);
  for (let u = mid + 1; !plan.ok && u < before.length; u++) plan = planOf(u);
  assert(plan.ok, plan.why);
  assert(demo.demolish(id, plan.units));
  await rest();
  const after = unitsOf(p().grow!.done);
  assertEquals([after.length, p().grow!.cut, p().grow!.grown.length < tiles], [before.length - plan.units.length, undefined, true]);
  assertEquals(after.slice().sort(), before.filter((_, i) => !plan.units.includes(i)).sort());
  // the quarter still takes a piece where the other was
  assert(demo.add(id, before[plan.units[0]]));
  await rest();
  assertEquals(unitsOf(p().grow!.done).length, after.length + 1);
});

Deno.test("demo: a kind the game lets leave loses exactly one building, the other kinds keep theirs", async () => {
  const { demo, make, rest } = start(), id = (await make("grow_craft6", { age: 6 }))!, p = () => demo.quarter(id)!;
  demo.random(id, 5, 6);
  await rest();
  // the first look asks the generator, one kind after the other; the answers are in by the next look
  demo.removals(id);
  await rest();
  const ok = demo.removals(id).find((r) => r.state === "ok");
  assert(ok, JSON.stringify(demo.removals(id)));
  const before = unitsOf(p().grow!.done), n = (units: string[], kind: string) => units.filter((x) => x === kind).length;
  assert(demo.demolishKind(id, ok.kind));
  await rest();
  const after = unitsOf(p().grow!.done), kinds = [...new Set(before)];
  assertEquals(kinds.map((k) => n(after, k)), kinds.map((k) => n(before, k) - (k === ok.kind ? 1 : 0)));
});

Deno.test("demo: a kind the game keeps is refused, with its reason, and nothing changes", async () => {
  const { demo, make, rest, said } = start(), id = (await make("grow_research4", { age: 4 }))!, p = () => demo.quarter(id)!;
  demo.random(id, 6, 4);
  for (let i = 0; i < 6; i++) await rest();
  for (let i = 0; i < 12 && demo.removals(id).some((r) => r.state === "asking"); i++) await rest();
  const held = demo.removals(id).find((r) => r.state === "held" && r.why);
  assert(held, JSON.stringify(demo.removals(id)));
  const before = unitsOf(p().grow!.done), said0 = said.length;
  assertEquals(demo.demolishKind(id, held.kind), false);
  await rest();
  assertEquals(unitsOf(p().grow!.done), before);
  assert(said.slice(said0).includes(held.why!), JSON.stringify(said.slice(said0)));
});

Deno.test("ages: each piece has the age it came with", () => {
  const ages = kindAges(demoRules(rules)), of = (build: string, kind: string) => ages.get(build)!.get(kind);
  assertEquals([of("grow_research5", "elder"), of("grow_research5", "long"), of("grow_research5", "library"), of("grow_research5", "dome"), of("grow_research5", "study5"), of("grow_research5", "lab6")], [1, 2, 3, 4, 5, 6]);
  assertEquals([of("grow_craft2", "smelter"), of("grow_craft3", "smelter"), of("grow_craft3", "yard"), of("grow_home6", "hut")], [2, 3, 3, 1]);
});

Deno.test("ages: a family leads to the quarter of the age, or to the one that covers it", () => {
  const { demo } = start(), at = (f: "craft" | "home" | "research" | "store") => AGES.map((a) => demo.quarterOf(f, a)?.id.slice(-1) ?? "-").join("");
  assertEquals([at("craft"), at("home"), at("research"), at("store")], ["123456", "123456", "123455", "12-455"]);
  assertEquals(demo.agesIn("grow_store5"), [6, 5, 2]);
  const store = demo.def("grow_store5");
  assertEquals([demo.firstOf(store, 5).id, demo.firstOf(store, 6).id], ["dock5", "rack6"]);
});

/** Quarters the rules may not fill with one age alone: other ages complete them, only the first piece is sure to be of the age asked. */
const FIRST_ONLY = ["grow_research4", "grow_research5", "grow_store5"];

for (const age of AGES) {
  Deno.test(`ages: every quarter fills itself with pieces of age ${age}, completed by others where the rules ask for them`, async () => {
    for (const f of FAMILIES) {
      const { demo, rest, said } = start(), def = demo.quarterOf(f.id, age);
      if (!def) continue;
      demo.create(def.id, { age, fill: true });
      const id = demo.open;
      assert(id !== null, def.id);
      assert(demo.lucky(id) > 0);
      for (let i = 0; i < 8; i++) await rest();
      const p = demo.quarter(id)!, { done, coming } = demo.size(p), kinds = unitsOf(p.grow!.done);
      assertEquals([done, coming], [Math.min(FILL, def.grows!.max), 0], `${def.id} ${said}`);
      if (FIRST_ONLY.includes(def.id)) assertEquals(demo.ageOf(p.build, kinds[0]), age, def.id);
      else for (const kind of kinds) assertEquals(demo.ageOf(p.build, kind), age, `${def.id} ${kind}`);
    }
  });
}

Deno.test("ages: an open quarter takes pieces at random of the age asked", async () => {
  const { demo, make, rest } = start(), id = (await make("grow_home6"))!, p = () => demo.quarter(id)!;
  demo.random(id, 5, 3);
  await rest();
  const kinds = unitsOf(p().grow!.done);
  assertEquals(demo.size(p()).done, 6);
  assert(kinds.some((k) => demo.ageOf("grow_home6", k) === 3), kinds.join());
  assertEquals(demo.ageOf("grow_home6", kinds[0]), 6);
});

Deno.test("sizes: empty, go on up to a larger one, else anew", () => {
  // the count of the size, the pieces that stand, the size asked last
  const rule = (total: number, have: number, wish: number | null) => sizeRule(total, have, wish);
  assertEquals([rule(0, 9, 9), rule(0, 1, 0), rule(8, 1, 0), rule(16, 8, 8), rule(24, 5, 16)], ["empty", "empty", "grow", "grow", "grow"]);
  // the size it is at or grows to, or a smaller one
  assertEquals([rule(8, 8, 8), rule(24, 5, 24), rule(8, 16, 16), rule(8, 10, null), rule(24, 20, 24)], ["anew", "anew", "anew", "anew", "anew"]);
});

Deno.test("demo: a larger size goes on from what stands, the same or a smaller one makes it anew, 0 empties it", async () => {
  const { demo, make, rest } = start(), id = (await make("grow_home6"))!, p = () => demo.town!;
  const [small, medium] = demo.levels(p()), seed = () => demo.state.seed, stands = () => [demo.size(p()).done, demo.lucky(p().id), demo.wished];
  assert(small < medium && medium < demo.size(p()).max, "the sizes of the game are kept");
  demo.resize(small, 6), await rest();
  const first = seed(), pieces = unitsOf(p().grow!.done);
  assertEquals(stands(), [small, 0, small]);
  demo.resize(medium, 6), await rest();
  assertEquals([stands(), seed(), unitsOf(p().grow!.done).slice(0, small)], [[medium, 0, medium], first, pieces]);
  demo.resize(medium, 6), await rest();
  const other = seed();
  assertEquals([stands(), other !== first, id], [[medium, 0, medium], true, p().id]);
  demo.resize(small, 6), await rest();
  assertEquals([stands(), seed() !== other], [[small, 0, small], true]);
  demo.resize(0, 6), await rest();
  assertEquals(stands(), [1, 0, 0]);
});

Deno.test("demo: sizes touched one after the other leave only the last, also while the quarter looks for its place", async () => {
  const asks: (() => void)[] = [], waits: (() => void)[] = [], land = landOf("flat");
  const demo = new Demo({ rules, view: land.view, world: "flat", store: new Memory(), grow: (ask, done) => asks.push(() => done(answer(ask))), random: dice(), pause: (go) => waits.push(go) });
  demo.onChange = () => land.sync(demo.state);
  const run = async () => {
    for (let i = 0; i < 4000 && (asks.length || waits.length || i < 50); i++) asks.shift()?.() ?? waits.shift()?.(), await Promise.resolve();
  };
  demo.create("grow_home6", { age: 6 }), await run();
  const [small, , large] = demo.levels(demo.town!);
  // asked, and taken back before any answer
  demo.resize(small, 6), demo.resize(large, 6), demo.resize(0, 6), demo.resize(small, 6), demo.resize(small, 6);
  assertEquals([demo.making, demo.wished, demo.town], ["grow_home6", small, undefined]);
  await run();
  assertEquals([demo.quarters().length, demo.size(demo.town!).done, demo.lucky(demo.town!.id), demo.making], [1, small, 0, null]);
  demo.resize(large, 6), demo.resize(0, 6), await run();
  assertEquals([demo.size(demo.town!).done, demo.size(demo.town!).coming], [1, 0]);
});

Deno.test("demo: a quarter that fills itself waits between two pieces, stops when told, and dies with its world", async () => {
  const waits: (() => void)[] = [], { demo, rest } = start("flat", new Memory(), answer, (go) => waits.push(go));
  demo.create("grow_home6", { age: 6, fill: true });
  const id = demo.open!, done = () => demo.size(demo.quarter(id)!).done;
  await rest();
  const before = done();
  waits.shift()!(), await rest();
  assertEquals(done(), before + 1);
  demo.stop(id);
  for (const go of waits.splice(0)) go();
  await rest();
  assertEquals([done(), demo.lucky(id), demo.size(demo.quarter(id)!).coming], [before + 1, 0, 0]);
  demo.random(id, 3, 6), await rest();
  const at = done();
  demo.close();
  for (const go of waits.splice(0)) go();
  await rest();
  assertEquals(done(), at);
});

Deno.test("sheet: what each family gives is said, summed over its pieces", async () => {
  for (const [build, title] of [["grow_home6", "Résidence"], ["grow_craft6", "Artisanat"], ["grow_store5", "Stockage"], ["grow_research5", "Recherche"]]) {
    const { demo, make, rest } = start(), id = (await make(build, { age: 6 }))!;
    demo.random(id, 12, 6);
    await rest();
    const parts = sheetOf(demo.state, demo.rules, demo.town!);
    assert(parts.some((x) => x.title === title), build);
    for (const { rows } of parts) for (const r of rows) assert(r.name && (r.value || r.workers) && !/undefined|NaN/.test(r.name + r.value), `${build}: ${r.name} ${r.value}`);
  }
});

Deno.test("demo: a world restarted while its quarter fills itself is empty, and its save too", async () => {
  const store = new Memory(), { demo, rest } = start("flat", store);
  demo.create("grow_craft6", { age: 6, fill: true });
  demo.restart();
  await rest();
  assertEquals([demo.quarters().length, demo.open], [0, null]);
  assertEquals(start("flat", store).demo.quarters().length, 0);
});

Deno.test("demo: a piece that cannot be added is locked with its reason, and adding it is refused", async () => {
  const { demo, make, rest, said } = start(), id = (await make("grow_home6"))!;
  const all = demo.additions(id, 6), held = all.find((a) => a.state === "held" && a.why), ok = all.find((a) => a.state === "ok");
  assert(held && ok);
  const before = unitsOf(demo.quarter(id)!.grow!.done);
  assertEquals(demo.add(id, held.kind), false);
  assert(said.at(-1)!.includes(held.why!), said.join());
  await rest();
  assertEquals(unitsOf(demo.quarter(id)!.grow!.done), before);
  assert(demo.add(id, ok.kind));
});

Deno.test("demo: a full quarter and a piece with no room are said", async () => {
  let block = false;
  const { demo, make, rest, said } = start("flat", new Memory(), (ask) => block && ask.units.length ? { ok: false, why: "no_room" } : answer(ask));
  const id = (await make("grow_craft1"))!;
  block = true;
  demo.add(id, "slab");
  await rest();
  const kind = demo.kinds(demo.quarter(id)!).find((k) => !k.way)!.id;
  demo.add(id, kind);
  await rest();
  assert(demo.noRoom(id, kind));
  assert(said.some((t) => t.startsWith("Plus de place pour")), said.join());
  block = false;
  demo.flag(id, { x: 10, y: 0 });
  assertEquals(demo.noRoom(id, kind), false);
  demo.random(id, 99);
  await rest();
  const { done, max } = demo.size(demo.quarter(id)!);
  assertEquals(done, max);
  demo.add(id, kind);
  assert(said.at(-1)!.startsWith("Ce quartier est complet"));
});

Deno.test("demo: the flag is put, asked for, and taken away", async () => {
  const asks: GrowAsk[] = [], { demo, make, rest } = start("flat", new Memory(), (ask) => (asks.push(ask), answer(ask)));
  const id = (await make("grow_home5"))!, p = demo.quarter(id)!;
  demo.flag(id, { x: p.x + 20.4, y: p.y });
  demo.add(id, "brick5");
  await rest();
  assertEquals(asks.at(-1)!.flag, [20, 0]);
  demo.flag(id, null);
  assertEquals(demo.quarter(id)!.grow!.flag, undefined);
});

Deno.test("demo: the save is read again, one for each ground; the restart empties it", async () => {
  const store = new Memory(), first = start("flat", store), id = (await first.make("grow_store5"))!;
  first.demo.random(id, 3);
  await first.rest();
  const again = start("flat", store).demo;
  assertEquals(again.quarters().map((p) => p.grow!.grown.length), first.demo.quarters().map((p) => p.grow!.grown.length));
  assertEquals(again.size(again.quarter(id)!).done, 4);
  assertEquals(start("slope", store).demo.quarters().length, 0);
  again.restart();
  assertEquals(start("flat", store).demo.quarters().length, 0);
});

Deno.test("demo: the transparent ground is one grey, with nothing on it", () => {
  const { kinds, things, low, high } = packGameSquare(landOf("void"), 0, 0);
  assertEquals([new Set(kinds), things.length, low === high], [new Set([VOID]), 0, true]);
});

for (const { id: ground } of GROUNDS) {
  Deno.test(`demo: on "${ground}" the quarters of the last level grow and follow the ground`, async () => {
    const sizes: string[] = [];
    let climbs = 0;
    for (const f of FAMILIES) {
      const { demo, make, rest } = start(ground), { def } = levelsOfFamily(demo.rules, f.id)[0];
      const id = (await make(def.id))!;
      assert(id !== null, `${def.id}: no place`);
      demo.random(id, 14);
      await rest();
      const { done } = demo.size(demo.quarter(id)!), levels = [...levelsOf(demo.quarter(id)!).values()];
      sizes.push(`${def.id} ${done}`);
      if (Math.max(...levels) > Math.min(...levels)) climbs++;
      assert(done >= 10, `${sizes}: too few pieces`);
    }
    assertEquals(climbs > 0, ground === "slope");
  });
}

Deno.test("effects: they grow with the pieces", async () => {
  const home = start(), craft = start();
  const hid = (await home.make(levelsOfFamily(home.demo.rules, "home")[0].def.id))!, cid = (await craft.make(levelsOfFamily(craft.demo.rules, "craft")[0].def.id))!;
  const of = (demo: Demo, id: number) => effectsOf(demo.state, demo.rules, demo.quarter(id)!);
  const before = JSON.stringify(of(home.demo, hid).gains);
  home.demo.random(hid, 5), await home.rest();
  assert(JSON.stringify(of(home.demo, hid).gains) !== before);
  craft.demo.random(cid, 20), await craft.rest();
  const { trades } = of(craft.demo, cid);
  assert(trades.length > 0 && trades.every((t) => t.name && t.makes.length && t.n > 0));
});

Deno.test("demo: after a preload, a quarter that grows asks for no picture it was not told of", async () => {
  for (const [family, age] of [["home", 1], ["craft", 4], ["home", 6]] as const) {
    const { demo, make, rest } = start();
    const build = demo.quarterOf(family, age)!.id, config = demo.def(build).grows!.config;
    const cfg = normalizeConfig(structuredClone(BUILDINGS[config])), names = new Set(growingNames(cfg, false));
    // each make is another world, with another seed
    for (let round = 0; round < 3; round++) {
      const id = (await make(build, { age, fill: true }))!;
      demo.random(id, 12, age);
      await rest();
      const growings = new Growings(() => config, () => Promise.resolve(new Map([[config, cfg]])));
      for (let i = 0; i < 3; i++) growings.update(demo.state, 100), await rest();
      const asked = [
        ...growings.things()?.flatMap((o) => o.things.map((t) => t.key)) ?? [],
        ...growings.sprites().flatMap((s) => s.kind === "sprite" ? (s.cycle ?? [s.label]).filter(Boolean).map((l) => `${l}_${s.dir}`) : []),
        ...growings.tiles(id).flatMap((t) => t.items.map((i) => i.key)),
      ];
      assert(asked.length > 20, `${build}: ${asked.length}`);
      assertEquals(asked.filter((n) => !names.has(n)), [], build);
    }
  }
});
