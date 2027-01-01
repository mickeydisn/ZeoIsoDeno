/** « Les Foyers »: the village of a sector, its one ride laid with the drive of « La Fonderie », and its orders. A small ground made by hand. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import type { ArenaHouse } from "../web/js/decks/types.ts";
import { Drive } from "../web/js/foundry/drive.ts";
import { load, save } from "../web/js/foundry/save.ts";
import { route } from "../web/js/foundry/track.ts";
import { fresh, GOALS, lockedBy, openGoal, sectorStars, serve } from "../web/js/foyers/goals.ts";
import { Hand } from "../web/js/foyers/hand.ts";
import { dropsAt, judge, trainOf, wantsOf } from "../web/js/foyers/loop.ts";
import { townOf } from "../web/js/foyers/town.ts";
import { AGES, cardsOf, goodOf, trySector } from "../web/js/linked/core.ts";

const W = 24, at = (x: number, y: number) => y * W + x;
const house = (x: number, y: number, roles: ArenaHouse["roles"]): ArenaHouse => ({ target: "x", deck: null, roles, does: [], cells: [at(x, y), at(x + 1, y)], top: 1 });
function village(seed = 1) {
  const level = new Int16Array(W * W), solid = new Uint8Array(W * W);
  const houses = [house(5, 5, ["home"]), house(16, 5, ["store"]), house(16, 16, ["home"]), house(5, 16, ["landmark"])];
  const t = townOf({ x: 0, y: 0, w: W, h: W, level, solid }, houses, seed);
  t.plant.earned = 1e9;
  return t;
}
const quiet = { say: () => {}, changed: () => {} };

Deno.test("the village: homes, canteen, study, fields, a station with a way out and a way in", () => {
  const t = village();
  assertEquals(t.stops.map((s) => s.kind).sort(), ["cantine", "champ", "champ", "etude", "maison", "maison"]);
  assert(t.station >= 0 && t.plant.ports[t.out].out && !t.plant.ports[t.in].out);
});

Deno.test("the ride is laid as in La Fonderie: from the station back to it, kept and read again", () => {
  const t = village(), drive = new Drive(t.plant, t.plant.ports[t.out].cell), hand = new Hand(t, drive, quiet);
  assertEquals(judge(t).word, "ouvert");
  hand.open();
  assert(drive.track && hand.main().label === "Construire");
  hand.main().press();
  assertEquals(trainOf(t)!.path.length, 2);
  hand.erase();
  assertEquals(trainOf(t)!.path.length, 1);
  // out to a far corner, then home
  const k = trainOf(t)!;
  for (const cell of [at(4, 4), at(19, 4), t.plant.ports[t.in].cell]) {
    const way = route(t.plant, k, cell);
    assert(typeof way !== "string", String(way));
    k.path.push(...way);
  }
  k.to = { port: t.in };
  const v = judge(t);
  assert(v.ride && v.served.some(Boolean), v.says);
  const kept = save(t.plant);
  t.plant.tracks = [];
  load(t.plant, kept);
  assertEquals(trainOf(t)?.to, { port: t.in });
});

Deno.test("the orders: one after the other, stars never lost, figures come with them", () => {
  const t = village(), all = t.stops.map(() => true);
  const ride = { thrill: 5, sick: 1, fall: 6, drops: 3, over: 1 } as never;
  const first = serve(fresh(), { stops: t.stops, v: { word: "bon", ride, served: t.stops.map((s) => s.kind === "maison"), says: "" } });
  assertEquals([openGoal(first), first[0], sectorStars(first)], [1, 3, 1]);
  assert(lockedBy("launch", fresh()) === 1 && !lockedBy("launch", first) && lockedBy("loop", first) > 0 && !lockedBy("brake", fresh()));
  const done = serve(first, { stops: t.stops, v: { word: "bon", ride, served: all, says: "" } });
  assertEquals([openGoal(done), sectorStars(done), done.length], [-1, 3, GOALS.length]);
  assertEquals(serve(done, { stops: t.stops, v: { word: "fort", served: all, says: "" } }), done);
});

Deno.test("every age: its cards give a village that takes goods, set down where they belong", () => {
  for (let age = 1; age <= AGES; age++) {
    const w = wantsOf({ ...trySector("foyers"), cards: cardsOf(age) });
    assert(w.takes.length && w.science > 0, `age ${age}`);
    assertEquals([dropsAt(goodOf(age, "m")), dropsAt(goodOf(age, "v")), dropsAt(goodOf(age, "w2"))], ["cantine", "etude", "maison"], `age ${age}`);
  }
});
