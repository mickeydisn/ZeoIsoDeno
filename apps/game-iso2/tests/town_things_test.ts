/** The towns drawn: a village, a burg and a city from the state; far ones cost nothing. */
import { assert, assertEquals } from "@std/assert";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import type { Town } from "../../../libs/engine/game/types/world.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { Towns } from "../web/js/play/things/townThings.ts";

const real = JSON.parse(await readGameText()) as Rules;
const rules = { ...real, settings: { ...real.settings, townTransport: true } } as Rules;
const town = (people: number, homes: number): Town => ({ id: 1, name: "Essai", biome: "forest", x: 0, y: 0, level: 1, stock: [], grows: [], acc: 0, people, homes });
const state = (t: Town) => ({ towns: [t], paths: {}, placed: [], time: 200, age: 5 }) as unknown as GameState;
const flat = { wet: (_x: number, y: number) => y > 20, level: () => 0, dropped: () => [] };
const me = [{ x: 0, y: 0 }];

Deno.test("a town grows from village to city: houses, streets, fences, quay, people", () => {
  let before = 0;
  for (const [people, homes] of [[20, 10], [40, 14], [80, 20]]) {
    const towns = new Towns(flat), things = towns.things(state(town(people, homes)), rules, me, 0);
    const labels = things.map((t) => (t as { label?: string }).label ?? "");
    for (const wanted of ["path_", "bld_bourgade_fence", "bld_bourgade_quay", "vox_"]) assert(labels.some((l) => l.startsWith(wanted)), `${people}: no ${wanted}`);
    assert(!labels.some((l) => /drapeau|bld_.*flag/.test(l)), "no flags");
    assertEquals(new Set(things.map((t) => t.id)).size, things.length, "two things with one id");
    assert(things.length > before * 0.8 && things.length < 1500);
    before = things.length;
    assert(towns.covered(state(town(people, homes)), rules).length > 50);
    assert(towns.at(0, 0) !== null || [...Array(9).keys()].some((i) => towns.at(i - 4, 0) === 1));
    console.log(people, "people:", things.length, "things");
  }
});

Deno.test("a town far from the player and the screen costs nothing", () => {
  let asked = 0;
  const towns = new Towns({ ...flat, dropped: () => (asked++, []) });
  assertEquals(towns.things(state(town(80, 20)), rules, [{ x: 500, y: 500 }], 0), []);
  assertEquals(asked, 0);
});

Deno.test("the time of a full city", () => {
  const towns = new Towns(flat), s = state(town(80, 20));
  towns.things(s, rules, me, 0);
  const t = performance.now();
  for (let i = 0; i < 200; i++) towns.things(s, rules, me, i / 4);
  console.log(`a full city: ${((performance.now() - t) / 200).toFixed(3)} ms every quarter of a second`);
});

Deno.test("nobody walks through a town: buildings and fences stop, streets and the gate stay open", () => {
  const towns = new Towns(flat), t = town(40, 14), things = towns.things(state(t), rules, me, 0);
  const inside = (x: number, y: number) => towns.solids(x, y).some((b) => x > b.x0 && x < b.x1 && y > b.z0 && y < b.z1);
  const built = things.filter((a) => a.kind === "sprite" && a.label.startsWith("bld_"));
  const under = (x: number, y: number) => built.some((b) => b.kind === "sprite" && x >= b.x - 1 && x <= b.x + b.w && y >= b.y - 1 && y <= b.y + b.h);
  for (const a of things) {
    // the quays are on the water, where nobody walks anyway
    if (a.kind === "sprite" && a.w >= 2 && a.h >= 2 && !a.label.includes("quay")) assert(inside(a.x + a.w / 2, a.y + a.h / 2), `walks through ${a.label}`);
    if (a.kind === "ground" && !under(a.x, a.y)) assert(!inside(a.x + 0.5, a.y + 0.5), `the street is shut at ${a.x},${a.y}`);
    if (a.kind === "sprite" && a.label === "bld_bourgade_gate") assert(!inside(a.x + 0.5, a.y + 0.5), "the gate is shut");
    if (a.kind === "sprite" && a.label === "bld_bourgade_fence" && a.dir === "NE") assert(inside(a.x + 0.5, a.y + 0.5), "through a fence");
  }
});

Deno.test("a new house rises behind a site, and the lit windows come with the buildings", () => {
  const towns = new Towns(flat);
  const labels = (t: Town, now: number) => towns.things(state(t), rules, me, now).map((a) => (a as { label?: string }).label ?? "");
  assert(!labels(town(40, 14), 0).some((l) => l.startsWith("site_")), "no site when the game loads");
  assert(labels(town(40, 15), 1).some((l) => l.startsWith("site_")));
  assert(!labels(town(40, 15), 30).some((l) => l.startsWith("site_")));
  const lit = towns.things(state(town(40, 15)), rules, me, 30).filter((a) => a.kind === "sprite" && a.over?.some((o) => o.glow));
  assert(lit.length >= 15);
});

Deno.test("a cart comes to each end of a link by land", () => {
  const two = [town(20, 10), { ...town(20, 10), id: 2, x: 40 }], kind = rules.links!.find((l) => !l.water)!.id;
  const s = { ...state(two[0]), towns: two, links: [{ id: 1, a: 1, b: 2, kind, item: "wood" }] } as unknown as GameState;
  const towns = new Towns(flat);
  assert([0, 5, 10, 15, 20].some((now) => towns.things(s, rules, me, now).some((a) => a.id.includes("-cart-"))));
});
