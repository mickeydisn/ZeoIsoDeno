/** « Les Foyers »: the town, its one ride laid with the drive of « La Fonderie » its errands and its orders. A small ground made by hand. */
import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import type { ArenaHouse } from "../web/js/decks/types.ts";
import { Drive } from "../web/js/foundry/drive.ts";
import { load, save } from "../web/js/foundry/save.ts";
import { route } from "../web/js/foundry/track.ts";
import { checkOf, earned, fresh, GOALS, lockedBy, openGoal, quaysFor, sectorStars, serve } from "../web/js/foyers/goals.ts";
import { Hand } from "../web/js/foyers/hand.ts";
import { errandAt, errandsOf, judge, litOf, type Spot, towardOf, trainOf, tripOf, wantsOf } from "../web/js/foyers/loop.ts";
import { townOf } from "../web/js/foyers/town.ts";
import { arrowOf } from "../web/js/foyers/next.ts";
import { pull } from "./pull.ts";
import { placeAt, zonesOf } from "../web/js/foyers/zones.ts";
import { stepOf } from "../web/js/foundry/track.ts";
import type { Dir } from "../web/js/foundry/types.ts";
import { metBy, SORTS, wantedOf, type Wish, wishesOf } from "../web/js/foyers/wishes.ts";
import { DECK_IDS, DECKS } from "../web/js/decks/decks.ts";
import { AGES, cardsOf, trySector } from "../web/js/linked/core.ts";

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
  assert(v.ride && v.word !== "ouvert", v.says);
  const kept = save(t.plant);
  t.plant.tracks = [];
  load(t.plant, kept);
  assertEquals(trainOf(t)?.to, { port: t.in });
});

/** A ride pulled from stop to stop, then to the way out. */
function toured(order: (e: Record<string, { from: Spot; to: Spot }>) => Spot[], ends = true) {
  const t = village(), drive = new Drive(t.plant, t.plant.ports[t.out].cell), errands = errandsOf(t), said: string[] = [];
  const hand = new Hand(t, drive, { say: (s) => said.push(s), changed: () => {} });
  hand.open();
  for (const spot of [...order(Object.fromEntries(errands.map((e) => [e.id, e]))), ...(ends ? ["out" as const] : [])]) { const no = pull(hand, spot); if (no) said.push(no); }
  return { t, drive, hand, errands, said };
}

Deno.test("the errands: taken before they are set down, one after the other, as the train passes", () => {
  const good = toured((e) => [e.colis.to, e.recolte.from, e.recolte.to]), bad = toured((e) => [e.recolte.to, e.recolte.from, e.colis.to]);
  assert(trainOf(good.t)!.to && trainOf(bad.t)!.to, good.said.at(-1));
  const a = tripOf(good.t, good.errands, 1, 2), b = tripOf(bad.t, bad.errands, 1, 2);
  assertEquals([...a.done].sort(), ["colis", "recolte"]);
  assert(a.acts.findIndex((x) => x.errand.id === "recolte" && x.what === "load") < a.acts.findIndex((x) => x.errand.id === "recolte" && x.what === "drop"));
  assert(!b.done.has("recolte"), "the canteen was passed before the field");
  // (the meals are cooked from what was brought)
  assertStringIncludes(tripOf(bad.t, bad.errands, 2, 2).why.get("repas")!, "D’abord");
});

Deno.test("what is aboard feels the ride: figures break the vials and please the team, time cools the meals", () => {
  const { t, errands } = toured((e) => [e.fioles.to, e.equipe.from, e.equipe.to]), k = trainOf(t)!;
  const acts = tripOf(t, errands, 4, 2).acts, at = (id: string, what: string) => acts.find((x) => x.errand.id === id && x.what === what)!;
  assertEquals([at("fioles", "drop")?.what, at("equipe", "spoilt")?.what], ["drop", "spoilt"]);
  const figures = (from: number, to: number) => { for (let i = from + 1, n = 0; i < to && n < 2; i++) if (k.path[i].make === "belt") k.path[i].make = "launch", n++; };
  figures(at("equipe", "load").k, at("equipe", "spoilt").k);
  assert(tripOf(t, errands, 4, 2).done.has("equipe"));
  figures(0, at("fioles", "drop").k);
  assertStringIncludes(tripOf(t, errands, 4, 2).why.get("fioles")!, "Cassées");
  const meals = toured((e) => [e.recolte.from, e.recolte.to, e.repas.to]), hot = meals.errands.find((e) => e.id === "repas")!;
  assertEquals(tripOf(meals.t, meals.errands.map((e) => e === hot ? { ...e, within: 999 } : e), 2, 2).done.has("repas"), true);
  assertStringIncludes(tripOf(meals.t, meals.errands.map((e) => e === hot ? { ...e, within: 0 } : e), 2, 2).why.get("repas")!, "Froid");
});

Deno.test("a detour leaves the track and comes back to it; one change to take back", () => {
  const { t, hand, errands, said } = toured((e) => [e.colis.to]), before = trainOf(t)!.path.length, field = errands.find((e) => e.id === "recolte")!.from;
  hand.open(), pull(hand, field);
  const k = trainOf(t)!;
  assert(k.to && k.path.length > before, `${said.at(-1)} ${before} ${k.path.length}`);
  assert(k.path.every((q, i) => !i || Math.abs(q.cell % W - k.path[i - 1].cell % W) + Math.abs(Math.floor(q.cell / W) - Math.floor(k.path[i - 1].cell / W)) === 1), "a hole in the track");
  hand.takeBack();
  assertEquals(trainOf(t)!.path.length, before);
});

Deno.test("a platform reaches further, and only as many as one has", () => {
  const { t } = toured((e) => [e.colis.to]), k = trainOf(t)!, lit = (n: number) => litOf(t, n).filter(Boolean).length, plain = lit(9);
  for (const q of k.path.slice(1, -1)) q.make = "brake";
  assertEquals(lit(0), plain);
  assert(lit(99) >= plain);
});

Deno.test("the orders: one after the other, stars never lost, figures and platforms come with them", () => {
  const t = village(), errands = errandsOf(t), ride = { thrill: 9 } as never;
  const check = (upTo: number, roofs: number, word: "bon" | "arret" = "bon") => ({
    v: { word, ride, says: "" }, errands, roofs, rides: 9, of: 0,
    trips: GOALS.map((_, day) => ({ acts: [], why: new Map(), done: new Set(errands.filter((e) => e.day <= Math.min(day, upTo)).map((e) => e.id)) })),
  });
  const first = serve(fresh(), check(0, 100));
  assertEquals([openGoal(first), first[0], sectorStars(first), quaysFor(first)], [1, 3, 1, 3]);
  assert(lockedBy("launch", fresh()) === 1 && !lockedBy("launch", first) && lockedBy("loop", first) > 0 && !lockedBy("brake", fresh()));
  assertEquals(serve(fresh(), check(0, 0))[0], 2);
  const done = serve(first, check(9, 100));
  assertEquals([openGoal(done), sectorStars(done), done.length], [-1, 3, GOALS.length]);
  assertEquals(serve(done, check(-1, 0, "arret")), done);
  assertEquals(checkOf(t, errands, judge(t), 2).roofs, 0);
});

Deno.test("every age: its cards give a village that takes goods", () => {
  for (let age = 1; age <= AGES; age++) {
    const w = wantsOf({ ...trySector("foyers"), cards: cardsOf(age) });
    assert(w.takes.length && w.science > 0, `age ${age}`);
  }
});

Deno.test("the line on the ground: followed all along, every errand is done, and it ends at the way out", () => {
  const { t, drive, hand, errands } = toured(() => [], false), seen: unknown[] = [];
  hand.open();
  for (let n = 0; n < 20; n++) {
    const got = arrowOf(t, drive, errands, tripOf(t, errands, 1, 2, true), 1, 0);
    assert(got?.to !== undefined, seen.join(" "));
    const end = got.way.at(-1)!, path = trainOf(t)!.path;
    assertEquals(got.way[0], path.at(-1)!.cell);
    seen.push(got.to);
    // (it ends on the stop asked for)
    if (typeof got.to === "number") assert(t.stops[got.to].cells.includes(end));
    assertEquals(pull(hand, got.to), "");
    if (got.to === "out") { assertEquals(end, t.plant.ports[t.in].cell); break; }
  }
  assertEquals([seen.at(-1), tripOf(t, errands, 1, 2).done.size], ["out", 2]);
  // (finished, and nothing left to do: no line)
  assertEquals(arrowOf(t, drive, errands, tripOf(t, errands, 1, 2, true), 1, 0), undefined);
});

Deno.test("the line on the ground: gone once its aim is reached, even where the train stops for now; from a finished track, it starts beside the next aim", () => {
  const { t, drive, hand, errands } = toured((e) => [e.colis.to, e.recolte.from, e.recolte.to], false), k = trainOf(t)!;
  const line = (day: number) => arrowOf(t, drive, errands, tripOf(t, errands, day, 2, true), day, 0);
  // (a climb the train does not make, on the way)
  const flat = k.path.map((q) => ({ ...q }));
  k.path.slice(3, 9).forEach((q, i) => (q.h += 2 + i, q.free = true));
  assert(tripOf(t, errands, 1, 2).done.size < 2);
  assertEquals(line(1)?.to, "out");
  k.path = flat;
  assertEquals(pull(hand, "out"), "");
  hand.open();
  assertEquals(line(1), undefined);
  const next = line(2)!, home = errands.find((e) => e.id === "repas")!.to;
  assertEquals([next.to, next.way[0]], [home, k.path[hand.nearest(home)!].cell]);
});

Deno.test("a delivery chosen leads to what it takes, then to where it goes", () => {
  const t = village(), drive = new Drive(t.plant, t.plant.ports[t.out].cell), hand = new Hand(t, drive, quiet), errands = errandsOf(t);
  const first = errands[0], crop = errands.find((e) => e.id === "recolte")!, toward = (e: typeof first) => towardOf(e, tripOf(t, errands, 1, 2));
  assertEquals([toward(first), toward(crop)], ["in", crop.from]);
  // (the canteen waits for the crop, before it gives its meals)
  const touched = (stop: Spot, day: number) => errandAt(errands.filter((e) => e.day <= day), tripOf(t, errands, day, 2), stop)?.id;
  assertEquals([touched(crop.from, 2), touched(crop.to, 1), touched(crop.to, 0)], ["recolte", "recolte", undefined]);
  hand.open(), hand.main().press();
  assertEquals([toward(first), toward(crop)], [first.to, crop.from]);
});

Deno.test("a platform set on the map: a line comes into it from any side, a level up or down, and goes on", () => {
  for (const d of [0, 1, 2, 3] as Dir[]) for (const off of [-1, 0, 1]) for (const turn of [0, 1, 2, 3] as Dir[]) {
    const t = village(), p = t.plant, drive = new Drive(p, 0), q = at(11, 11), from = stepOf(p.grid, stepOf(p.grid, stepOf(p.grid, q, (d + 2) % 4 as Dir), (d + 2) % 4 as Dir), (d + 2) % 4 as Dir), name = `way ${d}, off ${off}, turned ${turn}`;
    p.sections = [], p.grid.level.fill(2), p.grid.level[q] = 2 + off, p.house.clear(), p.portAt.clear(), p.ports = [];
    assertEquals(drive.set(q, "brake"), ""), drive.go(turn), drive.leave();
    assertEquals(drive.set(from, "belt"), ""), drive.go(d);
    for (let n = 0; n < 2; n++) assertEquals(drive.build().why, "", name);
    assertEquals([p.tracks.length, p.tracks[0].path.length, p.tracks[0].path.at(-1)!.make], [1, 4, "brake"], name);
    assertEquals(drive.build().why, "", name);
    assertEquals([p.tracks.length, p.tracks[0].path.length], [1, 5], name);
  }
});

Deno.test("how far things reach: a platform shows the buildings it gets to, never those not asked for yet", () => {
  const t = village(), stop = 0, { cells } = t.stops[stop], q = cells[0] + 3 * W, kinds = (open: boolean) => zonesOf(t, undefined, [q], (i) => open && i === stop).map((z) => z.kind);
  assertEquals(kinds(true).filter((k) => k === "stop").length, 1);
  assert(!kinds(false).includes("stop") && kinds(false).includes("quay"));
  const place = placeAt(t, cells[0])!;
  assertEquals(place.stop, stop);
  assertEquals(zonesOf(t, place, [], () => false), []);
  assert(zonesOf(t, place, [], () => true).some((z) => z.kind === "stop" && z.cells.includes(cells[0] - W - 1)));
});

Deno.test("what the buildings ask for: by their decks, never before one has the pieces, never what breaks the vials; the same each time", () => {
  const t = village(), errands = errandsOf(t), seen = new Set<string>();
  for (let n = 0; n < DECK_IDS.length; n++) {
    const decks = [0, 1, 2].map((i) => DECK_IDS[(n + i * 11) % DECK_IDS.length]), list = wishesOf(t, errands, decks, n + 1);
    assertEquals(list, wishesOf(t, errands, decks, n + 1));
    assertEquals(list.length, t.stops.length);
    for (const w of list) {
      seen.add(w.ask);
      const { makes } = SORTS[w.ask], { kind } = t.stops[w.stop];
      assert(w.reach >= 2 && w.reach <= 4 && decks.includes(w.deck!));
      if (makes) assert(kind !== "etude" && makes.some((m) => { const i = GOALS.findIndex((g) => g.unlocks.includes(m)); return i <= w.day; }), `${w.ask} on order ${w.day}`);
    }
    assert(wantedOf(list, 0) === 1 && wantedOf(list, 4) === list.length - 1);
  }
  assertEquals(seen.size, Object.keys(SORTS).length);
  // (an older deck asks for more)
  const fast = (age: number) => DECK_IDS.filter((d) => DECKS[d].game === "fire" && DECKS[d].age === age).flatMap((d) => wishesOf(t, errands, [d], 1)).find((w) => w.ask === "fast")!.n;
  const ages = DECK_IDS.filter((d) => DECKS[d].game === "fire").map((d) => DECKS[d].age);
  assert(fast(Math.max(...ages)) > fast(Math.min(...ages)));
});

Deno.test("what the buildings get: measured in their zone only, and it counts for the second star", () => {
  const { t, errands } = toured((e) => [e.colis.to, e.recolte.from, e.recolte.to]), stop = errands[0].to as number, k = trainOf(t)!;
  const wish = (ask: Wish["ask"], n: number): Wish => ({ stop, day: 0, ask, n, reach: 2, says: "", sign: "", tip: "" }), got = (ask: Wish["ask"], n: number) => metBy(t, [wish(ask, n)])[0];
  assertEquals([got("slow", 9).ok, got("slow", 0.5).ok, got("fast", 9).ok, got("calm", 0).ok, got("hill", 1).ok, got("low", 9).ok, got("high", 0).ok, got("high", 9).ok], [true, false, false, true, false, true, true, false]);
  // (the figure: far away it is nothing to the house, in its zone it is)
  const { cells } = t.stops[stop], far = (q: { cell: number }) => Math.min(...cells.map((c) => Math.max(Math.abs(c % W - q.cell % W), Math.abs(Math.floor(c / W) - Math.floor(q.cell / W)))));
  const away = k.path.find((q, i) => i && q.make === "belt" && far(q) > 4)!, close = k.path.find((q, i) => i && q.make === "belt" && far(q) <= 1)!;
  away.make = "launch";
  assertEquals(got("calm", 0).ok, true);
  close.make = "launch";
  assertEquals([got("calm", 0).ok, got("fast", 4).ok], [false, true]);
  // (not gone by: neither met nor missed)
  assertEquals(metBy(village(), [wish("slow", 9)])[0].ok, undefined);
  const c = (ask: Wish["ask"], n: number) => ({ ...checkOf(t, errands, { word: "bon", says: "" }, 2, [wish(ask, n)]), roofs: 100 });
  assertEquals([earned(GOALS[0], c("fast", 4)), earned(GOALS[0], c("calm", 0))], [2, 1]);
});
