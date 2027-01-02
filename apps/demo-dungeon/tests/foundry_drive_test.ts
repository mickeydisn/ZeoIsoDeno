/** « La Fonderie »: driving a track: turning its end, building piece by piece, going back, leaving it midway and joining it again. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { linksOf } from "../web/js/foundry/chain.ts";
import { Drive, type Pick } from "../web/js/foundry/drive.ts";
import { cash, COST } from "../web/js/foundry/money.ts";
import { type Ride, rideOf } from "../web/js/foundry/ride.ts";
import { step } from "../web/js/foundry/run.ts";
import { grasp } from "../web/js/foundry/meet.ts";
import { lookFrom } from "../web/js/foundry/looks.ts";
import { load, save } from "../web/js/foundry/save.ts";
import { trackState } from "../web/js/foundry/status.ts";
import { G } from "../web/js/foundry/speed.ts";
import { across, along, sample, STRIDE } from "../web/js/foundry/shape.ts";
import { type Dir, isLoose, type Machine, type Order, type Plant } from "../web/js/foundry/types.ts";

/** The ground, a square; the tests that drive far take a larger one. */
let W = 20;
const at = (x: number, y: number) => y * W + x;
function plant(size = 20): Plant {
  W = size;
  const row = size > 20 ? 50 : 5;
  const grid = { x: 0, y: 0, w: W, h: W, level: new Int16Array(W * W), solid: new Uint8Array(W * W) };
  const building = (kind: Machine["kind"], cell: number): Machine => ({ kind, target: "x", cells: [cell], top: 1, ready: 0, left: 0, made: 0 });
  const wood = { item: "wood", wrap: "crate" as const, paint: 0 as const, stamp: false, ribbon: false, pep: 0 };
  return {
    grid, machines: [building("source", at(2, 5)), building("goal", at(14, row))], house: new Map([[at(2, 5), 0], [at(14, row), 1]]),
    ports: [
      { m: 0, cell: at(3, 5), toward: 2, out: true, gives: wood, held: 0, wait: 0, order: -1 },
      { m: 1, cell: at(13, row), toward: 0, out: false, wants: { item: "wood" }, held: 0, wait: 0, order: -1 },
    ],
    portAt: new Map([[at(3, 5), 0], [at(13, row), 1]]), tracks: [], nextId: 1, orders: [], rank: 0, time: 0, delivered: 0, earned: 5000, last: [], events: [],
  };
}
const DIR: Record<string, Dir> = { E: 0, S: 1, W: 2, N: 3 };
/** Walks or goes along the track; each press must do something. */
function go(d: Drive, ways: string): void {
  for (const c of ways) assertEquals(d.go(DIR[c]).why, "", `${c} of ${ways}`);
}
/** Turns the end each way if needed, and builds. */
function lay(d: Drive, ways: string, pick: Pick = "ahead"): string {
  let joined = "";
  for (const c of ways) {
    if (d.facing !== DIR[c]) go(d, c);
    d.pick = pick;
    const got = d.build();
    assertEquals(got.why, "", `${c} of ${ways}`), joined = got.joined ?? "";
  }
  return joined;
}
const linked = () => {
  const p = plant(), d = new Drive(p, at(8, 8));
  go(d, "ENW"), assertEquals(d.cell, at(8, 7));
  assertEquals(d.start({ port: 0 }), "");
  assertEquals(lay(d, "EEEEEEEEEE"), "end");
  assertEquals(p.tracks[0].to, { port: 1 });
  return { p, d };
};
Deno.test("the cross walks and turns but never builds; build lays a track to the door", () => {
  const { p, d } = linked();
  assertEquals([d.track, d.cell, p.tracks[0].path.length], [undefined, at(13, 5), 11]);
  const q = plant(), e = new Drive(q, 0);
  e.start({ port: 0 }), go(e, "SNE"), assertEquals(q.tracks[0].path.length, 1);
});
Deno.test("curves: a short one leads out to its side, a wide one takes three tiles and goes whole", () => {
  const p = plant(), d = new Drive(p, 0);
  d.start({ port: 0 }), lay(d, "E", "right"), assertEquals([d.cell, d.facing], [at(4, 5), 1]);
  assertEquals(d.build().why, ""), assertEquals(d.cell, at(4, 6));
  d.pick = "wideLeft", assertEquals(d.build().why, "");
  assertEquals([d.cell, d.facing, p.tracks[0].path.length], [at(5, 8), 0, 6]);
  // the middle of its arc is off the corner of its tiles, all its points at the same distance of its centre
  const far = [3, 4, 5].flatMap((k) => [0, 0.5, 1].map((f) => { const [x, y] = along(p, p.tracks[0], k, f); return Math.hypot(x - 6, y - 7); }));
  for (const r of far) assert(Math.abs(r - 1.5) < 1e-6, String(far));
  d.erase(), assertEquals([d.cell, p.tracks[0].path.length], [at(4, 6), 3]);
});
Deno.test("a slope is straight in its middle, level where it meets the level, and one line over several tiles", () => {
  const p = plant(), d = new Drive(p, 0), t = (d.start({ port: 0 }), p.tracks[0]);
  lay(d, "EEE", "up"), lay(d, "E");
  const z = (k: number, f: number) => (along(p, t, k, f)[2] - along(p, t, 0, 0)[2]) / 0.32;
  assertEquals([0, 1, 2, 3, 4].map((k) => Math.round(z(k, 1) * 100) / 100), [0, 1, 2, 3, 3]);
  assert(z(1, 0.05) < 0.01 && Math.abs(z(1, 0.5) - z(1, 0.4) - (z(1, 0.6) - z(1, 0.5))) < 1e-6);
  for (const f of [0.1, 0.5, 0.9]) assert(Math.abs(z(2, f) - 1 - f) < 1e-6);
});
Deno.test("midway: a piece is changed in place, a detour comes back to the rest of the track", () => {
  const { p, d } = linked(), t = p.tracks[0];
  d.enter(t, 3), assertEquals([d.tell(0).move, d.tell(2).move, d.tell(1).move], ["forward", "back", "turn"]);
  assertEquals(d.build().same, true), go(d, "W");
  d.pick = "pack", assertEquals(d.build().why, ""), assertEquals([t.path[4].make, t.path.length, d.at], ["pack", 11, 4]);
  go(d, "WW"), assertEquals(d.at, 2);
  assertEquals(lay(d, "SEEEE"), ""), assert(d.tail), assertEquals(t.to, undefined);
  assertEquals(lay(d, "N"), "tail");
  assertEquals([t.to, t.path.length, d.tail], [{ port: 1 }, 13, undefined]);
  for (let n = 0; n < 7; n++) assert(d.takeBack());
  assertEquals([p.tracks[0].path.length, p.tracks[0].to], [11, { port: 1 }]);
});
Deno.test("a piece is taken away and laid again; the emptied wraps leave by the side", () => {
  const { p, d } = linked();
  d.enter(p.tracks[0], 5), d.erase();
  // (what was after it is a line of its own at once; the piece laid again makes them one)
  assertEquals([d.at, p.tracks.map((t) => t.path.length)], [4, [5, 5]]);
  assertEquals(lay(d, "E"), "end"), assertEquals(p.tracks.map((t) => t.path.length), [11]);
  d.enter(p.tracks[0], 4), lay(d, "E", "unwrap"), go(d, "S");
  assertEquals(d.build().why, ""), assertEquals([d.track?.from, d.cell], [{ track: 1, piece: 5 }, at(8, 6)]);
  d.destroy(), d.enter(p.tracks[0]), d.destroy(), assertEquals(p.tracks, []);
});
Deno.test("two things: the second is led against the side of the join machine, and both arrive as one", () => {
  const p = plant(), d = new Drive(p, 0);
  p.ports[1].wants = { item: "wood", with: "stone" };
  p.machines.push({ ...p.machines[0], cells: [at(2, 9)] }), p.house.set(at(2, 9), 2), p.portAt.set(at(3, 9), 2);
  p.ports.push({ ...p.ports[0], m: 2, cell: at(3, 9), gives: { ...p.ports[0].gives!, item: "stone" } });
  d.start({ port: 0 }), lay(d, "E"), lay(d, "EE"), lay(d, "E", "join"), assertEquals(lay(d, "EEEEEE"), "end");
  d.start({ port: 2 }), assertEquals(lay(d, "EEEENNN"), "end");
  assertEquals(p.tracks[1].to, { track: 1, piece: 4 });
  for (let n = 0; n < 600; n++) step(p, 0.1);
  assert(p.delivered > 3, p.tracks.map((t) => t.stuck).join("|"));
});
Deno.test("curves go up and down: a spiral climbs over itself, a wide one drops two levels in one slope", () => {
  const p = plant(), d = new Drive(p, 0), t = (d.start({ port: 0 }), p.tracks[0]);
  lay(d, "E"), d.pick = "up-right";
  for (let n = 0; n < 5; n++) assertEquals(d.build().why, "");
  assertEquals([d.h, d.pick, t.path[6].cell === t.path[2].cell], [5, "up-right", true]);
  d.pick = "ahead", d.build(), d.pick = "down-wideLeft", assertEquals(d.build().why, ""), assertEquals(d.h, 3);
  const z = [0, 1, 2, 3, 4, 5, 6].map((i) => along(p, t, 8 + Math.min(2, i >> 1), i === 6 ? 1 : i % 2 / 2)[2]);
  assert(Math.abs(z[0] - z[6] - 0.64) < 1e-6 && Math.abs(z[2] - z[3] - (z[3] - z[4])) < 1e-3 && z.every((v, i) => !i || v < z[i - 1]), String(z));
});
Deno.test("the money: pieces cost, and are paid back; without it nothing is laid", () => {
  const p = plant(), d = new Drive(p, 0), t = (d.start({ port: 0 }), p.tracks[0]), had = cash(p);
  lay(d, "EEE", "up"), assert(cash(p) < had - 3 * COST.belt), d.erase(), d.erase(), d.erase(), assertEquals(cash(p), had);
  p.earned = COST.belt + 1, assert(d.build().why.includes("manque")), assertEquals(t.path.length, 1);
});
/** A track of these pieces from the way out; after "free", what climbs has no chain. */
function coaster(line: string) {
  const p = plant(64), d = new Drive(p, 0), t = (d.start({ port: 0 }), p.tracks[0]);
  p.earned = 1e5;
  for (const pick of line.split(" ")) {
    if (pick === "free") d.free = true;
    else assertEquals((d.pick = pick as Pick, d.build().why), "", pick);
  }
  return { p, d, t, ride: rideOf(p, t) };
}
const speed = (r: Ride, k: number) => r.felt.filter((f) => f.k === k).at(-1)!.v;
Deno.test("a fall gives the speed of its height, whatever its slope; the level takes a little back", () => {
  const slow = coaster("lift ahead down down down down ahead").ride, fast = coaster("lift ahead drop ahead ahead").ride, free = Math.sqrt(1.6 ** 2 + 2 * G * 4 * 0.32);
  assert(Math.abs(speed(slow, 6) - speed(fast, 3)) < 0.3, `${speed(slow, 6)} ${speed(fast, 3)}`);
  assert(speed(fast, 3) < free && speed(fast, 3) > free * 0.93 && speed(fast, 5) < speed(fast, 3), String(speed(fast, 3)));
});
Deno.test("without a chain a wagon climbs as high as its speed allows, else it stops; a chain always pulls it up", () => {
  assertEquals(coaster("lift ahead drop ahead free up up up ahead").ride.stops, undefined);
  const { stops, pays } = coaster("lift ahead drop ahead free lift up ahead").ride;
  assert(stops && stops.need > stops.had && !pays, JSON.stringify(stops));
  assertEquals(coaster("lift ahead drop ahead lift up ahead").ride.stops, undefined);
  assert(coaster("lift ahead drop ahead loop").ride.stops), assertEquals(coaster("launch launch loop ahead").ride.stops, undefined);
});
/** Where a piece begins or ends: its place, the way the track goes there, how it lies. */
function edge(p: Plant, t: Plant["tracks"][number], k: number, end: 0 | 1) {
  const s = sample(p, t, k), n = s.length / STRIDE - 1, i = end ? n : 0, lie = across(s)[i], from = lie(0, 0), up = lie(0, 1).map((v, d) => v - from[d]), left = lie(1, 0).map((v, d) => v - from[d]);
  return { from, up, left };
}
Deno.test("every piece meets the next without a gap, a break in its slope or a jerk of its lean, whatever they are", () => {
  const picks: Pick[] = ["ahead", "up", "down", "left", "right", "up-left", "down-right", "wideLeft", "up-wideRight", "down-wideLeft", "lift", "drop", "slide", "dive", "hill", "twist", "loop", "bigloop", "launch", "brake"];
  let n = 1, joints = 0;
  const dice = (most: number) => (n = n * 48271 % 2147483647) % most, met = new Set<string>();
  for (let round = 0; round < 120; round++) {
    const p = plant(64), d = new Drive(p, 0);
    p.earned = 1e6, d.start({ port: 0 });
    for (let i = 0; i < 30; i++) d.pick = picks[dice(picks.length)], d.build();
    const t = p.tracks[0];
    for (let k = 1; k < t.path.length; k++) {
      const a = edge(p, t, k - 1, 1), b = edge(p, t, k, 0), off = (u: number[], v: number[]) => Math.hypot(...u.map((x, i) => x - v[i])), what = `${t.path[k - 1].make} ${t.path[k].make}`;
      assert(off(a.from, b.from) < 1e-4, `gap ${what}`), assert(off(a.up, b.up) < 0.06 && off(a.left, b.left) < 0.06, `break ${what} ${off(a.up, b.up)} ${off(a.left, b.left)} ${JSON.stringify(t.path.slice(k - 2, k + 3))}`);
      joints++, met.add(what);
    }
    // (and no corner inside a piece)
    t.path.forEach((q, k) => {
      const s = sample(p, t, k), way = (i: number) => { const v = [0, 1, 2].map((d) => s[(i + 1) * STRIDE + d] - s[i * STRIDE + d]), l = Math.hypot(...v); return v.map((x) => x / l); };
      for (let i = 0; i + 2 < s.length / STRIDE; i++) assert(way(i).reduce((sum, x, d) => sum + x * way(i + 1)[d], 0) > 0.96, `corner in ${q.make} at ${i}`);
    });
  }
  assert(joints > 1500 && met.size > 90, `${joints} ${met.size}`);
});
Deno.test("a fall of 8 levels goes round the small loop, one of 12 round the large one, and not less", () => {
  const stops = (line: string) => !!coaster(line).ride.stops;
  assertEquals([stops("lift lift ahead dive ahead loop ahead"), stops("lift lift ahead drop ahead loop ahead")], [false, true]);
  assertEquals([stops("lift lift lift ahead dive drop ahead bigloop ahead"), stops("lift lift ahead dive ahead bigloop ahead")], [false, true]);
});
Deno.test("where no wagon gets to the end, one is sent that rolls back, and nothing arrives", () => {
  const p = plant(), d = new Drive(p, 0), t = (d.start({ port: 0 }), p.tracks[0]);
  d.free = true, lay(d, "EE", "up"), lay(d, "E"), lay(d, "EE", "down"), assertEquals(lay(d, "EEEEE"), "end");
  let back = false;
  for (let n = 0, was = 0; n < 300; n++) step(p, 0.1), back ||= (t.riders[0]?.at ?? 0) < was - 0.01 && !!t.riders[0]?.trial, was = t.riders[0]?.at ?? 0;
  assert(back && t.stuck.startsWith("Pas assez d’élan") && p.delivered === 0, `${back} ${t.stuck} ${p.delivered}`);
  for (const q of t.path) delete q.free;
  for (let n = 0; n < 300; n++) step(p, 0.1);
  assert(p.delivered > 0 && !t.stuck, t.stuck);
});
Deno.test("the test ride: a big fall is faster and heavier than a slope, a tight bend after it is too strong, a brake mends it", () => {
  const ride = (then: string[], way = "E") => {
    const p = plant(), d = new Drive(p, 0), t = (d.start({ port: 0 }), p.tracks[0]);
    for (const pick of ["lift", ...then]) assertEquals((d.pick = pick as typeof d.pick, d.build().why), "", pick);
    assertEquals(way, "E");
    return rideOf(p, t);
  };
  const slow = ride(["ahead", "down", "down", "down", "down", "ahead"]), fast = ride(["ahead", "drop", "ahead", "ahead", "ahead"]);
  assertEquals([fast.fall, fast.drops, slow.fall], [4, 1, 4]);
  assert(fast.thrill > slow.thrill, `${fast.down} ${slow.down} ${fast.thrill} ${slow.thrill}`);
  const sharp = ride(["ahead", "drop", "left", "ahead"]), held = ride(["ahead", "drop", "brake", "left", "ahead"]);
  assert(sharp.side > held.side * 2, `${sharp.side} ${held.side}`);
});
Deno.test("an elevator is stacked storey by storey, and its top leads on; too fast into it, a parcel bursts; off an open end, it falls", () => {
  const p = plant(), d = new Drive(p, 0), t = (d.start({ port: 0 }), p.tracks[0]);
  lay(d, "E"), lay(d, "E", "elevator"), assertEquals(d.build().why, ""), assertEquals(d.build().why, "");
  assertEquals([t.path.length, t.path[2].up], [3, 6]);
  d.erase(), assertEquals(t.path[2].up, 4);
  lay(d, "E"), assertEquals(t.path[3].h, t.path[2].h + 4);
  const seen = new Set<string>();
  for (let n = 0; n < 200; n++) step(p, 0.1), p.events.splice(0).forEach((e) => seen.add(e.what));
  assertEquals([seen.has("fall"), seen.has("boom"), t.stuck], [true, false, "La voie finit dans le vide"]);
  load(p, save(p)), assertEquals(p.tracks[0].path[2].up, 4);
  // thrown into it by a launcher
  const q = plant(), e = new Drive(q, 0), u = (e.start({ port: 0 }), q.tracks[0]);
  lay(e, "E", "launch"), lay(e, "E", "launch"), lay(e, "E", "elevator");
  for (let n = 0; n < 100; n++) step(q, 0.1), q.events.splice(0).forEach((ev) => seen.add(ev.what));
  assert(seen.has("boom") && u.stuck.startsWith("Trop vite à l’élévateur"), u.stuck);
});

Deno.test("foundry: a look is kept, and a line that arrives is no longer to do", () => {
  const p = plant(), t = linked().p.tracks[0];
  assertEquals(lookFrom({ rail: 0xd8433a, style: "mono", post: -1 }), { rail: 0xd8433a, style: "mono" });
  assert(trackState(p, t) !== "todo");
});
const order = (ports = [0, 1]): Order => ({ n: 1, title: "", teaches: "", shop: 0, ports, goal: 1, wanted: 1, got: 0, pep: 0, star: 1, state: "open", wild: false });
Deno.test("open lines: one goes anywhere and stays; what is cut off stays too, comes from nowhere, and is joined again", () => {
  const { p, d } = linked(), t = p.tracks[0], had = cash(p);
  // (a piece away in the middle, and one leaves: the rest is a loose line that still arrives)
  d.enter(t, 5), d.erase(), d.leave();
  assertEquals([p.tracks.length, t.path.length, t.to], [2, 5, undefined]);
  const rest = p.tracks[1];
  assertEquals([isLoose(rest), rest.first, rest.path.length, rest.to, cash(p) - had], [true, 0, 5, { port: 1 }, COST.belt]);
  p.orders = [order()];
  assertEquals(linksOf(p, p.orders[0]).map((l) => [l.state, l.why]), [["todo", "Finit dans le vide"], ["todo", "Rien n’arrive"]]);
  for (let n = 0; n < 100; n++) step(p, 0.1);
  assertEquals([p.delivered, rest.riders.length], [0, 0]);
  // (kept as it is)
  const kept = JSON.parse(JSON.stringify(save(p)));
  load(p, kept), assertEquals(JSON.parse(JSON.stringify(save(p))).tracks, kept.tracks);
  // (built up to it, the two are one; taken back, they are two)
  d.enter(p.tracks[0]), assertEquals(lay(d, "E"), "end");
  assertEquals([p.tracks.length, p.tracks[0].path.length, p.tracks[0].to], [1, 11, { port: 1 }]);
  assert(d.takeBack()), assertEquals(p.tracks.length, 2);
  // (without its first piece a line stays; one begun there again takes it back)
  d.enter(p.tracks[0], 0), d.erase(), assertEquals([p.tracks.length, isLoose(p.tracks[0])], [2, true]);
  assertEquals(d.start({ port: 0 }), ""), assertEquals(typeof d.plan() !== "string" && !!(d.plan() as { link?: unknown }).link, true);
  assertEquals(d.build().joined, "tail"), assertEquals([d.at, p.tracks.length], [4, 2]);
});
Deno.test("a machine is set anywhere, turned, joined from both sides; taken out, the lines stay", () => {
  const p = plant(), d = new Drive(p, 0);
  assertEquals(d.set(at(7, 9), "paint"), ""), assertEquals([d.cell, d.facing, p.tracks[0].path.length], [at(7, 9), 0, 1]);
  go(d, "N"), assertEquals([d.facing, p.tracks[0].first], [3, 3]), go(d, "S"), assertEquals(d.facing, 1);
  // (a supply line comes to its side while it is still alone)
  p.machines.push({ ...p.machines[0], cells: [at(2, 9)] }), p.house.set(at(2, 9), 2), p.portAt.set(at(3, 9), 2);
  p.ports.push({ ...p.ports[0], m: 2, cell: at(3, 9), gives: { ...p.ports[0].gives!, item: "@red" } });
  d.start({ port: 2 }), assertEquals(lay(d, "EEE"), "end"), assertEquals(p.tracks[1].to, { track: 1, piece: 0 });
  // (built on from it, then a line comes into it)
  d.enter(p.tracks[0]), lay(d, "SEEEEEEN"), d.leave();
  d.start({ port: 0 }), assertEquals(lay(d, "EEEESSS"), "tail");
  const line = d.track!;
  assertEquals([p.tracks.length, line.path[8].make, p.tracks.find((t) => t.to)!.to], [2, "paint", { track: line.id, piece: 8 }]);
  // (straight on a rail, it takes the place of the piece)
  assertEquals(d.set(at(9, 10), "stamp"), ""), assertEquals([d.at, line.path[d.at].make], [11, "stamp"]);
  d.enter(line, 8), d.erase(), d.leave();
  assertEquals(p.tracks.map((t) => [isLoose(t), t.path.length, !!t.to]), [[false, 4, false], [false, 8, false], [true, 8, false]]);
});
Deno.test("lines that touch are one, whichever way they were laid: end to end, to a way out, with a bit set between them", () => {
  const p = plant(), d = new Drive(p, 0);
  const bit = (x: number, y: number, ways: string) => { assertEquals(d.set(at(x, y), "belt"), ""), lay(d, ways), d.leave(); };
  // (two that go toward each other: the last piece makes one of them)
  bit(5, 10, "EE"), bit(11, 10, "WW");
  assertEquals(p.tracks.map((t) => t.path.length), [3, 3]);
  d.enter(p.tracks[0]), assertEquals(lay(d, "E"), "tail");
  assertEquals([p.tracks.length, p.tracks[0].path.map((q) => q.cell % W)], [1, [5, 6, 7, 8, 9, 10, 11]]);
  // (a piece away in the middle makes two; they are one again once it is back, set from the map)
  d.enter(p.tracks[0], 3), d.erase(), d.leave(), assertEquals(p.tracks.map((t) => t.path.length), [3, 3]);
  assertEquals(d.set(at(8, 10), "belt"), ""), d.leave(), assertEquals(p.tracks.map((t) => t.path.length), [7]);
  // (taken by its first piece, one goes on from there; brought back to the way out, it begins there)
  const got = grasp(p, p.tracks[0], 0);
  d.enter(got.t, got.at), assertEquals(d.cell, at(5, 10)), lay(d, "WNNNN"), assertEquals(d.cell, at(4, 6));
  lay(d, "N"), go(d, "W"), assertEquals(d.build(), { why: "", joined: "tail" });
  assertEquals([p.tracks.length, isLoose(p.tracks[0]), p.tracks[0].from, p.tracks[0].path[0].cell, p.tracks[0].path.length], [1, false, { port: 0 }, at(3, 5), 14]);
  // (an open line of a way out, and a loose one led to its end)
  d.enter(p.tracks[0], 6), d.erase(), d.leave(), assertEquals(p.tracks.length, 2);
  const loose = grasp(p, p.tracks.find(isLoose)!, 0);
  d.enter(loose.t, loose.at), lay(d, "W"), d.leave();
  assertEquals([p.tracks.length, p.tracks[0].path.length, p.tracks[0].from], [1, 14, { port: 0 }]);
});
