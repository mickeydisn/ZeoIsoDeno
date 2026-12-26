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
import { Demo, demoRules, FAMILIES, levelsOfFamily } from "../web/js/demo.ts";
import { effectsOf } from "../web/js/effects.ts";
import { type Ground, groundConf, GROUNDS } from "../web/js/ground.ts";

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

function start(ground: Ground = "flat", store = new Memory(), reply: (ask: GrowAsk) => GrowAnswer = answer) {
  const land = landOf(ground), said: string[] = [];
  const demo = new Demo({ rules, view: land.view, world: ground, store, grow: (ask, done) => done(reply(ask)), random: dice() });
  demo.say = (s) => said.push(s.text);
  demo.onChange = () => land.sync(demo.state);
  /** The asks are answered after the action, one after the other. */
  const rest = async () => {
    for (let i = 0; i < 400; i++) await Promise.resolve();
  };
  const put = async (build: string, x: number, y: number) => {
    demo.choose(build);
    demo.aim({ x, y });
    const { ok } = demo.place!;
    if (!demo.build()) return null;
    await rest();
    return ok ? demo.open : null;
  };
  return { demo, land, store, said, rest, put };
}

Deno.test("demo: nothing costs, waits nor is locked, and the four families have their levels", () => {
  const free = demoRules(rules);
  for (const { id } of FAMILIES) {
    const levels = levelsOfFamily(free, id);
    assert(levels.length >= 4, id);
    for (const { def } of levels) for (const k of def.grows!.kinds) assert(!k.cost.length && !k.seconds && !k.unlock, k.id);
  }
});

Deno.test("demo: a place is seen, then each family is built, none on another", async () => {
  const { demo, put, said } = start();
  const [craft, home, research, store] = FAMILIES.map((f) => levelsOfFamily(demo.rules, f.id)[0].def.id);
  assert(await put(craft, 0, 0));
  assert(await put(home, 50, 0));
  assert(await put(research, 0, 50));
  assert(await put(store, 50, 50));
  assertEquals(demo.quarters().length, 4);
  for (const p of demo.quarters()) assert(p.grow!.grown.length > 0);
  demo.choose(home);
  demo.aim({ x: demo.quarters()[0].x, y: demo.quarters()[0].y });
  assertEquals([demo.place!.ok, demo.place!.why], [false, "Il y a déjà un quartier ici."]);
  assertEquals(demo.build(), false);
  assertEquals(said, []);
});

Deno.test("demo: pieces are added, by hand and at random, and the last one taken back", async () => {
  const { demo, put, rest } = start(), id = (await put("grow_home6", 0, 0))!, p = () => demo.quarter(id)!;
  assert(demo.add(id, "ring6"));
  assert(demo.add(id, "wave6"), "a second one waits for the first");
  await rest();
  // the first tower comes with the quarter
  assertEquals([demo.count(p(), "ring6"), demo.count(p(), "wave6"), demo.size(p()).coming], [2, 1, 0]);
  const tiles = p().grow!.grown.length;
  demo.random(id, 5);
  await rest();
  assertEquals(demo.size(p()).done, 8);
  for (let i = 0; i < 5; i++) assert(demo.undo(id)), await rest();
  assertEquals([demo.size(p()).done, demo.count(p(), "ring6"), demo.count(p(), "wave6")], [3, 2, 1]);
  assertEquals(p().grow!.grown.length, tiles);
  for (let i = 0; i < 3; i++) demo.undo(id), await rest();
  assertEquals([demo.undo(id), demo.size(p()).done], [false, 0]);
});

Deno.test("demo: a full quarter and a piece with no room are said", async () => {
  let block = false;
  const { demo, put, rest, said } = start("flat", new Memory(), (ask) => block && ask.units.length ? { ok: false, why: "no_room" } : answer(ask));
  const id = (await put("grow_craft1", 0, 0))!;
  block = true;
  demo.add(id, "slab");
  await rest();
  const kind = demo.kinds(demo.quarter(id)!)[0].id;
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
  const asks: GrowAsk[] = [], { demo, put, rest } = start("flat", new Memory(), (ask) => (asks.push(ask), answer(ask)));
  const id = (await put("grow_home5", 0, 0))!, p = demo.quarter(id)!;
  demo.flag(id, { x: p.x + 20.4, y: p.y });
  demo.add(id, "brick5");
  await rest();
  assertEquals(asks.at(-1)!.flag, [20, 0]);
  demo.flag(id, null);
  assertEquals(demo.quarter(id)!.grow!.flag, undefined);
});

Deno.test("demo: the save is read again, one for each ground; the restart empties it", async () => {
  const store = new Memory(), first = start("flat", store), id = (await first.put("grow_store5", 0, 0))!;
  first.demo.random(id, 3);
  await first.rest();
  const again = start("flat", store).demo;
  assertEquals(again.quarters().map((p) => p.grow!.grown.length), first.demo.quarters().map((p) => p.grow!.grown.length));
  assertEquals(again.size(again.quarter(id)!).done, 4);
  assertEquals(start("slope", store).demo.quarters().length, 0);
  again.restart();
  assertEquals(start("flat", store).demo.quarters().length, 0);
});

Deno.test("demo: a quarter removed frees its ground", async () => {
  const { demo, put } = start(), id = (await put("grow_craft6", 0, 0))!;
  assert(demo.remove(id));
  assertEquals([demo.quarters().length, demo.open], [0, null]);
  assert(await put("grow_craft6", 0, 0));
});

for (const { id: ground } of GROUNDS) {
  Deno.test(`demo: on "${ground}" the quarters of the last level grow and follow the ground`, async () => {
    const { demo, put, rest } = start(ground), sizes: string[] = [];
    let climbs = 0, at = 0;
    for (const f of FAMILIES) {
      const { def } = levelsOfFamily(demo.rules, f.id)[0];
      let id: number | null = null;
      for (let tries = 0; !id && tries < 12; tries++) id = await put(def.id, at++ * 45 % 180 - 90, Math.floor(at / 4) * 45 - 60);
      assert(id, `${def.id}: no place in twelve`);
      demo.random(id, 14);
      await rest();
      const { done } = demo.size(demo.quarter(id)!), levels = [...levelsOf(demo.quarter(id)!).values()];
      sizes.push(`${def.id} ${done}`);
      if (Math.max(...levels) > Math.min(...levels)) climbs++;
      assert(done >= 10, `${sizes}: too few pieces`);
    }
    assertEquals(climbs > 0, ground !== "flat");
  });
}

Deno.test("effects: they grow with the pieces and go away with them", async () => {
  const { demo, put, rest } = start();
  const of = (id: number) => effectsOf(demo.state, demo.rules, demo.quarter(id)!);
  const home = (await put(levelsOfFamily(demo.rules, "home")[0].def.id, 0, 0))!, craft = (await put(levelsOfFamily(demo.rules, "craft")[0].def.id, 60, 0))!;
  const before = JSON.stringify(of(home).gains);
  demo.random(home, 5), await rest();
  assert(JSON.stringify(of(home).gains) !== before);
  for (let i = 0; i < 5; i++) demo.undo(home), await rest();
  assertEquals(JSON.stringify(of(home).gains), before);
  demo.random(craft, 20), await rest();
  const { trades } = of(craft);
  assert(trades.length > 0 && trades.every((t) => t.name && t.makes.length && t.n > 0));
});
