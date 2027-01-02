/** « Modèles de voie »: copying a bit of the map, turning it, keeping it, and laying it again. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { Drive } from "../web/js/foundry/drive.ts";
import { after, anchorOf, endsOf, grab, type Kit, kitOf, kitsFrom, kitsTo, makesOf, plantFor, PRESETS, putKit, sizeOf, snap, turnedKit } from "../web/js/foundry/kits.ts";
import { cash } from "../web/js/foundry/money.ts";
import { rated } from "../web/js/foundry/ride.ts";
import { mayStand } from "../web/js/foundry/shape.ts";
import { loose } from "../web/js/foundry/track.ts";
import type { Machine, Piece, Plant } from "../web/js/foundry/types.ts";

const W = 20;
const at = (x: number, y: number) => y * W + x;
/** A way out on (3,5), a way in on (13,5). */
function plant(): Plant {
  const grid = { x: 0, y: 0, w: W, h: W, level: new Int16Array(W * W), solid: new Uint8Array(W * W) };
  const building = (kind: Machine["kind"], cell: number): Machine => ({ kind, target: "x", cells: [cell], top: 1, ready: 0, left: 0, made: 0 });
  const wood = { item: "wood", paint: 0 as const, stamp: false, ribbon: false, pep: 0 };
  return {
    grid, machines: [building("source", at(2, 5)), building("goal", at(14, 5))], house: new Map([[at(2, 5), 0], [at(14, 5), 1]]),
    ports: [
      { m: 0, cell: at(3, 5), toward: 2, out: true, gives: wood, held: 0, wait: 0, order: -1 },
      { m: 1, cell: at(13, 5), toward: 0, out: false, wants: { item: "wood" }, held: 0, wait: 0, order: -1 },
    ],
    portAt: new Map([[at(3, 5), 0], [at(13, 5), 1]]), tracks: [], nextId: 1, orders: [], rank: 0, time: 0, delivered: 0, earned: 5000, last: [], events: [],
  };
}
const line = (id: string, hs: number[]): Kit => ({ id, name: id, own: true, lift: 0, at: { line: 0, end: 0 }, lines: [{ first: 0, path: hs.map((h, x) => ({ x, y: 0, h, make: "belt" })) }] });
const MADE = [line("up", [0, 1, 2, 3, 4, 4]), line("waves", [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0])];
const preset = (id: string): Kit => [...PRESETS, ...MADE].find((k) => k.id === id)!;
const rails = (y: number, x0: number, n: number): Piece[] => Array.from({ length: n }, (_, i) => ({ cell: at(x0 + i, y), h: 0, make: "belt" }));

Deno.test("grab takes what is wholly in the box, an end cut off looks where the track went", () => {
  const p = plant();
  loose(p, [...rails(10, 2, 4), { cell: at(5, 11), h: 0, make: "belt" }], 0);
  const g = grab(p, { x0: 5, y0: 10, x1: 3, y1: 10 });
  assertEquals(g.lines, [{ first: 0, path: rails(10, 3, 3).map((q, i) => i === 2 ? { ...q, face: 1 as const } : q) }]);
  assertEquals(endsOf(p, g).map((e) => [e.end, e.cell, e.d]), [[0, at(3, 10), 0], [1, at(5, 10), 1]]);
  const k = kitOf(p, g, { line: 0, end: 1 }, "Coin", "a");
  assertEquals([k.lines[0].path.map((q) => q.x), k.lift, anchorOf(g)], [[-2, -1, 0], 0, { line: 0, end: 0 }]);
});
Deno.test("a turned kit keeps its anchor, four turns give it back", () => {
  const k = preset("cross"), one = turnedKit(k, 1);
  assertEquals([one.lines[0].first, one.lines[1].first, one.lines[0].path[1]], [1, 2, { x: 0, y: 1, h: 0, make: "lift" }]);
  assertEquals(turnedKit(turnedKit(one, 1), 2), k);
});
Deno.test("kits are kept and read back; what is odd is left out", () => {
  const own = PRESETS.map((k) => ({ ...k, own: true }));
  assertEquals(kitsFrom(JSON.parse(JSON.stringify(kitsTo(own)))), own);
  const [one] = kitsTo([own[0]]) as Record<string, unknown>[];
  assertEquals(kitsFrom([{ ...one, a: [3, 0] }, { ...one, p: [[0, [[0, 0, 0, "rocket", 0, -1, 0, 0]]]] }, 7, null]), []);
  assertEquals(kitsFrom("x"), []);
});
Deno.test("the built-in kits fit on flat ground every way, and their ground can be drawn", () => {
  for (const k of PRESETS) {
    for (let turn = 0; turn < 4; turn++) {
      const cell = Array.from({ length: W * W }, (_, c) => c).find((c) => !putKit(plant(), k, c, turn, 0).why)!;
      assert(cell !== undefined, `${k.id} ${turn}`);
      const d = new Drive(plant(), 0);
      assertEquals(d.stamp(putKit(d.p, k, cell, turn, 0)), "");
      assertEquals(d.p.tracks.length, k.lines.length, k.id);
      assertEquals(plantFor(k, turn).tracks.length, k.lines.length);
    }
  }
  assertEquals([makesOf(preset("cross")), sizeOf(preset("cross"))], [["lift", "drop"], { pieces: 10, wide: 7, deep: 5, tall: 4, gold: 88 }]);
});
Deno.test("red: off the map, over a track, into the ground, without the money", () => {
  const p = plant(), k = preset("up");
  assertEquals(putKit(p, k, at(18, 12), 0, 0).why, "Ça dépasse de la carte");
  assertEquals(putKit(p, k, at(8, 12), 0, -1).why, "Le sol est plus haut ici : monte le modèle");
  loose(p, rails(12, 8, 2), 0);
  const over = putKit(p, k, at(8, 12), 0, 0);
  // (a level up does not clear it: two are needed)
  assertEquals([over.why, over.base], ["", 2]);
  assertEquals(putKit(p, k, at(8, 12), 0, -2).bad, [at(8, 12), at(9, 12)]);
  p.earned = 0;
  assert(putKit(p, k, at(8, 14), 0, 0).why.startsWith("Il te manque"));
});
Deno.test("it joins the way out behind it and the way in ahead; stamp is taken back in one go", () => {
  const p = plant(), d = new Drive(p, 0), k = preset("up"), s = snap(p, k, at(3, 5))!;
  assertEquals(s, { cell: at(4, 5), turn: 0 });
  // (straight out, the long one would go through the building ahead: it takes a side)
  assertEquals(snap(p, preset("waves"), at(3, 5))!.turn, 1);
  // (ten rails from the tile after the way out reach the way in)
  const flat: Kit = { ...k, lines: [{ first: 0, path: Array.from({ length: 10 }, (_, x) => ({ x, y: 0, h: 0, make: "belt" as const })) }] };
  const put = putKit(p, flat, s.cell, s.turn, 0), before = cash(p);
  assertEquals([put.why, put.joins, put.gold], ["", { entry: true, exit: true }, 44]);
  assertEquals(d.stamp(put), "");
  assertEquals([p.tracks.length, p.tracks[0].from, p.tracks[0].to, d.track, cash(p)], [1, { port: 0 }, { port: 1 }, undefined, before - 44]);
  assert(d.takeBack());
  assertEquals(p.tracks.length, 0);
});
Deno.test("after an open line the kit goes on at its level, and the cursor is at its far end", () => {
  const p = plant(), d = new Drive(p, 0), k = preset("up");
  assertEquals(d.stamp(putKit(p, k, at(3, 12), 0, 0)), "");
  const t = p.tracks[0], s = after(p, k, t)!;
  assertEquals([s, snap(p, k, at(8, 12))], [{ cell: at(9, 12), turn: 0 }, { cell: at(9, 12), turn: 0 }]);
  const put = putKit(p, k, s.cell, s.turn, 0);
  assertEquals([put.why, put.base, put.joins], ["", 4, { entry: true, exit: false }]);
  assertEquals(d.stamp(put), "");
  assertEquals([p.tracks.length, p.tracks[0].path.length, d.cell, d.h], [1, 12, at(14, 12), 8]);
});
Deno.test("the knot leaves the way it came in, after two U and a steep fall, and a wagon gets through; a touch on a building hooks on its way out", () => {
  const { first, path } = preset("knot").lines[0], [a, b] = path.slice(-2);
  assertEquals([first, b.x - a.x, b.y - a.y, path.filter((q) => q.make === "drop").length], [0, 1, 0, 1]);
  for (const id of ["knot", "over"]) {
    const p = plant(), put = putKit(p, preset(id), at(4, 5), 0, 0);
    assertEquals([put.why, new Drive(p, 0).stamp(put), p.tracks[0].from], ["", "", { port: 0 }]);
    const { stops, hot } = rated(p, p.tracks[0]);
    assertEquals([id, stops, hot.size], [id, undefined, 0]);
  }
  // (the crossed one: the middle lane goes three levels over the wide turn)
  assertEquals(preset("over").lines[0].path.filter((q) => q.x === 3 && q.y === 1).map((q) => q.h), [1, 4]);
  assertEquals(snap(plant(), preset("up"), at(2, 5)), { cell: at(4, 5), turn: 0 });
});
Deno.test("no leg goes through the track that passes below", () => {
  const p = plant();
  new Drive(p, 0).stamp(putKit(p, preset("over"), at(4, 12), 0, 0));
  // (the crossing, over the wide turn; the same lane one tile before it; the turn itself)
  assertEquals([mayStand(p, at(7, 13), 4), mayStand(p, at(6, 13), 4), mayStand(p, at(7, 13), 1)], [false, true, true]);
});
