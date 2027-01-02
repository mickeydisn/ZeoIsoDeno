/** Bits of track that belong to the ground (foundry/sections.ts): in the way while free, gone through whole, never changed. A flat ground made by hand. */
import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { Drive } from "../web/js/foundry/drive.ts";
import { clash, freeSections } from "../web/js/foundry/ground.ts";
import { cash } from "../web/js/foundry/money.ts";
import { addMachine, addPort, mainGround } from "../web/js/foundry/place.ts";
import { load, save } from "../web/js/foundry/save.ts";
import { route } from "../web/js/foundry/route.ts";
import { DECK_IDS, DECKS } from "../web/js/decks/decks.ts";
import { rated } from "../web/js/foundry/ride.ts";
import { ridesOf } from "../web/js/foyers/rides.ts";
import { grasp } from "../web/js/foundry/meet.ts";
import { asTrack, frontOf, layRides, layViaduct } from "../web/js/foundry/sections.ts";
import type { Dir, Parcel, Plant, Want } from "../web/js/foundry/types.ts";

const W = 30, at = (x: number, y: number) => y * W + x;
function ground(): Plant {
  const p: Plant = { grid: { x: 0, y: 0, w: W, h: W, level: new Int16Array(W * W), solid: new Uint8Array(W * W) } as never, machines: [], house: new Map(), ports: [], portAt: new Map(), tracks: [], nextId: 1, orders: [], rank: 0, time: 0, delivered: 0, earned: 5000, last: [], events: [] };
  const main = mainGround(p), a = addMachine(p, "other", "gate", [at(2, 15)], 1), b = addMachine(p, "goal", "gate", [at(27, 15)], 1);
  addPort(p, main, a, { out: true, gives: { item: "x", paint: 0, stamp: false, ribbon: false, pep: 0 } as Parcel, order: -1 });
  addPort(p, main, b, { out: false, wants: { item: "x" } as Want, order: -1 });
  return p;
}
/** The cursor at the end of a track begun, brought before a section by hand. */
function before(p: Plant, cell: number): Drive {
  const d = new Drive(p, p.ports[0].cell);
  assertEquals(d.start({ port: 0 }), "");
  const x = (c: number) => c % W, y = (c: number) => Math.floor(c / W), go = (way: Dir) => { if (d.ahead !== way) d.go(way); assertEquals(d.build().why, ""); };
  while (y(d.cell) !== y(cell)) go(y(d.cell) < y(cell) ? 1 : 3);
  while (x(d.cell) !== x(cell)) go(x(d.cell) < x(cell) ? 0 : 2);
  return d;
}
function flat(p: Plant, both: boolean, x = 10, y = 8): void {
  (p.sections ??= []).push({ id: 1, name: "Essai", sign: "", color: 0, first: 0, both, path: Array.from({ length: 6 }, (_, i) => ({ cell: at(x + i, y), h: [0, 1, 2, 2, 1, 0][i], make: "belt", fixed: 1 })) });
}

Deno.test("a section: in the way, then taken whole and for nothing, given back whole", () => {
  const p = ground();
  flat(p, false);
  assert(clash(p, at(11, 8), 0, 1) && !clash(p, at(12, 8), 0, 0));
  const d = before(p, at(9, 8)), t = d.track!, n = t.path.length, had = cash(p);
  if (d.ahead !== 0) d.go(0);
  assertEquals(d.build().why, "");
  assertEquals([t.path.length, d.at, cash(p), freeSections(p).length], [n + 6, n + 5, had, 0]);
  // (within it nothing turns, nothing is laid)
  d.step(-3);
  assertEquals(d.tell(1).move, "no");
  assertStringIncludes(String(d.plan("launch")), "décor");
  // (kept, and read again)
  const kept = JSON.parse(JSON.stringify(save(p)));
  p.tracks = [], load(p, kept);
  assertEquals([p.tracks[0].path.length, freeSections(p).length], [n + 6, 0]);
  const e = new Drive(p, 0);
  e.enter(p.tracks[0]), e.step(-2), e.erase();
  assertEquals([p.tracks[0].path.length, e.at, freeSections(p).length], [n, n - 1, 1]);
  assert(e.takeBack());
  assertEquals([p.tracks[0].path.length, freeSections(p).length], [n + 6, 0]);
});

Deno.test("one way in, or both", () => {
  for (const both of [false, true]) {
    const p = ground();
    flat(p, both);
    // (before its far end, turned towards it)
    const d = before(p, at(9, 5));
    for (let x = 10; x <= 16; x++) { if (d.ahead !== 0) d.go(0); assertEquals(d.build().why, ""); }
    for (let y = 6; y <= 8; y++) { if (d.ahead !== 1) d.go(1); assertEquals(d.build().why, ""); }
    d.go(2);
    const { why } = d.build();
    if (both) assertEquals([why, d.cell, d.track!.path.length > 6], ["", at(10, 8), true]);
    else assertStringIncludes(why, "décor");
  }
});

Deno.test("a track cut before a section gets it back with what followed", () => {
  const p = ground();
  flat(p, false);
  const d = before(p, at(9, 8)), t = d.track!;
  if (d.ahead !== 0) d.go(0);
  d.build();
  const n = t.path.length, k = n - 8;
  d.step(k - d.at), d.erase();
  // (what was cut off, the bit of the ground in it, waits as a line of its own)
  assertEquals([p.tracks.length, freeSections(p).length], [2, 0]);
  for (let i = 0; i < 2 && p.tracks.length > 1; i++) assertEquals(d.build().why, "");
  assertEquals([p.tracks.length, t.path.length, freeSections(p).length], [1, n, 0]);
});

Deno.test("a bit of the ground taken in hand: built on from, either way if it goes both ways; left as it was, the ground has it back", () => {
  for (const both of [false, true]) {
    const p = ground();
    flat(p, both);
    const [s] = p.sections!, d = new Drive(p, 0), last = s.path.length - 1, hold = (k: number) => { const got = grasp(p, asTrack(s), k); d.enter(got.t, got.at); };
    hold(last), assertEquals([d.cell, d.at, freeSections(p).length], [s.path[last].cell, last, 0]);
    d.leave(), assertEquals([p.tracks.length, freeSections(p).length], [0, 1]);
    hold(0), assertEquals(d.cell, s.path[both ? 0 : last].cell);
    const had = cash(p);
    assertEquals(d.build().why, ""), d.leave();
    assertEquals([p.tracks[0].path.length, freeSections(p).length, had - cash(p) < 6], [last + 2, 0, true]);
  }
});

Deno.test("laid on a ground: figures with room before and after, a viaduct one may pass under", () => {
  const p = ground(), main = mainGround(p), R = () => 0.5;
  layRides(p, main, [{ name: "a", sign: "", color: 1, shapes: [[["belt", "launch", "hill", "brake", "belt"]]] }, { name: "b", sign: "", color: 2, shapes: [[["belt", "launch", "launch", "loop", "brake", "belt"]]] }], new Set(), [], R);
  assertEquals(p.sections!.length, 2);
  for (const s of p.sections!) assert(frontOf(p, s) >= 0 && !clash(p, frontOf(p, s), 0, 0));
  const q = ground();
  assert(layViaduct(q, 0, q.ports[1].cell - 1, new Set(), "v", 3));
  const [v] = q.sections!;
  assertEquals([v.both, v.path[0].h, v.path.at(-1)!.h, Math.max(...v.path.map((o) => o.h))], [true, 0, 0, 2]);
  assert(!clash(q, v.path[v.path.length >> 1].cell, 0, 0));
});

Deno.test("the shortest way never takes a piece of a section", () => {
  const p = ground();
  flat(p, false);
  const d = before(p, at(9, 8));
  if (d.ahead !== 0) d.go(0);
  const way = route(p, d.track!, at(18, 8));
  assert(typeof way !== "string" && !way.some((q) => q.cell === at(10, 8) && q.h < 2));
});

Deno.test("the attractions: a U or a loop, a great climb, a small one and a figure; a train that comes slowly gets through", () => {
  for (const [i, ride] of ridesOf(["barrows", "haul1", ...DECK_IDS.filter((id) => ["fire", "feast", "mission"].includes(DECKS[id].game))]).entries()) {
    for (const shape of ride.shapes.flat()) {
      const p = ground();
      layRides(p, mainGround(p), [{ ...ride, shapes: [[shape]] }], new Set(), [], () => 0.3);
      const [s] = p.sections!, name = `${i} ${ride.name} ${shape}`;
      assert(s, name);
      const t = asTrack(s), ups = s.path.map((q) => q.make === "lift" ? "l" : "-").join("");
      assert(ups.includes("ll") && ups.replace("ll", "").includes("l"), name);
      const gone = rated(p, { ...t, path: [...s.path] });
      assert(!gone.stops, `${name}: stops on ${gone.stops && s.path[gone.stops.k].make}`);
      assertEquals(new Set(s.path.map((q) => `${q.cell} ${q.h}`)).size, s.path.length);
    }
  }
});
