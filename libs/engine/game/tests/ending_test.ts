import { assert, assertEquals } from "@std/assert";
import { FILM_MAX, launchMissing, stepEnding } from "../ending.ts";
import { originOf, originsOf } from "../origin.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../save.ts";
import { parseWorlds, serializeWorlds } from "../worldSave.ts";
import type { GameState } from "../types.ts";
import { act, game, pass, raw, rules, why } from "./world_fixture.ts";

function withPad(): GameState {
  const s = game();
  s.placed = [{ id: 1, build: "pad", x: 1, y: 0, r: 0, cells: [{ x: 1, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null }];
  s.nextId = 2;
  s.inventory.slots = [{ id: "beacon_fixed", n: 1 }, { id: "hull", n: 5 }];
  return s;
}

Deno.test("launch: refused until the pad holds everything, then countdown, figures, and the game goes on", () => {
  let s = withPad();
  const no = act(s, { type: "launch" });
  assertEquals(why(no.events), "launch_missing");
  s = act(s, { type: "deposit", id: 1, item: "beacon_fixed", n: 1 }).state;
  s = act(s, { type: "deposit", id: 1, item: "hull", n: 5 }).state;
  assertEquals(s.inventory.slots, [{ id: "hull", n: 2 }]); // the pad takes only what it needs
  assertEquals(launchMissing(s, rules), []);
  s = act(s, { type: "launch" }).state;
  const r = pass(s, 6);
  assert(r.events.some((e) => e.type === "launched"));
  assertEquals(r.state.ended!.figures.buildings, 1);
  assertEquals(why(act(r.state, { type: "launch" }).events), "launch_done");
  assert(pass(r.state, 1).state.time > r.state.time);
});

Deno.test("film: one picture a day, never more than the limit", () => {
  const s = game(), day = rules.settings.dayMinutes * 60;
  for (let d = 1; d <= 300; d++) {
    s.time = d * day;
    stepEnding({ s, rules, events: [] }, 0.25);
  }
  assert(s.film!.length <= FILM_MAX && s.film!.length > FILM_MAX / 4);
});

Deno.test("never a dead end: every launch need has a source (camp, village or one town)", () => {
  const have = originsOf(rules);
  for (const n of [...rules.parts!.map((p) => p.fixed), ...rules.launch!.needs.map((x) => x.id)]) assert(have.has(n), n);
  assertEquals(originOf(rules, "wood"), 1);
  assertEquals(originOf(rules, "hull"), 2); // salt comes from the coast
  const stuck = checkRules({ ...raw, launch: { seconds: 5, needs: [{ id: "hull", n: 1 }] }, biomes: [], neighbours: [] });
  assert(stuck.problems.some((p) => p.includes(`launch.needs: "hull" has no source`)));
});

Deno.test("never a dead end: the parts of the real rules can all be found and repaired", async () => {
  const { readGameText } = await import("../../../server/rules/gameRules.ts");
  const real = checkRules(JSON.parse(await readGameText())).rules;
  const have = originsOf(real);
  assert(real.parts!.length >= 4 && real.relics!.length >= 8 && real.neighbours!.length >= 4);
  assert(new Set(real.neighbours!.map((n) => n.biome)).size >= 4);
  for (const p of real.parts!) assert(have.has(p.fixed), p.id);
});

Deno.test("save: the world fields come back the same; a damaged one is repaired", () => {
  let s = withPad();
  s.unlocks.push("villes");
  s.placed.push({ id: 2, build: "woodpile", x: 4, y: 4, r: 0, cells: [{ x: 4, y: 4 }], progress: 1, built: true, store: [{ id: "wood", n: 40 }, { id: "rope", n: 20 }], input: [], worker: null, supply: null });
  s.nextId = 3;
  s = act(s, { type: "foundTown", x: 80, y: 0, biome: "coast", name: "Port" }).state;
  s = act(s, { type: "link", a: 1, b: 0, kind: "porters", item: "salt" }).state;
  s = pass({ ...s, found: { beacon: 1 }, neighbours: { fishers: { trust: 1, trades: 1, nextAt: 9 } }, film: [{ t: 1, age: 1, builds: [["pad", 1, 0]] }] }, 10).state;
  const back = parse(serialize(s));
  assertEquals(back.problems, []);
  for (const k of ["home", "towns", "links", "found", "neighbours", "film"] as const) assertEquals(back.state![k], s[k], k);
  const broken = JSON.parse(serialize(s));
  broken.towns.push({ id: "x" });
  broken.links.push({ id: 5, a: 7, b: 0 });
  broken.neighbours.bad = 3;
  const fixed = parse(JSON.stringify(broken));
  assertEquals(fixed.state!.towns!.length, 1);
  assertEquals(fixed.state!.links!.length, 1);
  assert(fixed.problems.length >= 3);
});

Deno.test("cartes emboitees / planets: several worlds in one save; a planet's land only on its planet", () => {
  const earth = game(), moon = { ...game(), world: { id: "moon", arrival: { x: -5, y: 0 } } };
  const back = parseWorlds(serializeWorlds({ earth, moon }));
  assertEquals(back.problems, []);
  assertEquals(Object.keys(back.worlds), ["earth", "moon"]);
  assertEquals(back.worlds.moon.world.id, "moon");
  const s = game();
  s.unlocks.push("villes");
  assertEquals(why(act(s, { type: "foundTown", x: 80, y: 0, biome: "moonrock", name: "L" }).events), "unknown");
});
