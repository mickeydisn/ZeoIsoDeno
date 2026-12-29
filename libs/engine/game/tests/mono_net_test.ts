import { assert, assertEquals } from "jsr:@std/assert@1";
import { exits, nextKey, sections, sidesOf } from "../mono/net.ts";
import { type PlanLand, planLine } from "../mono/plan.ts";
import { piece } from "../mono/shape.ts";
import type { Mono, MonoLevel, Side } from "../mono/types.ts";

const land = (more: Partial<PlanLand> = {}): PlanLand => ({ level: () => 0, blocked: () => null, water: () => false, road: () => false, track: {}, ...more });
/** Lays a line and checks that every link is answered at the same level. */
function lay(l: PlanLand, from: [number, number], to: [number, number], level: MonoLevel = "auto") {
  const got = planLine(l, { x: from[0], y: from[1] }, { x: to[0], y: to[1] }, { level });
  assert("steps" in got, JSON.stringify(got));
  const track: Mono["track"] = { ...l.track, ...Object.fromEntries(got.steps.map((s) => [s.key, s.tile])) };
  for (const [k, t] of Object.entries(track)) {
    for (const s of sidesOf(t.links)) {
      const n = track[nextKey(k, s)], back = ((s + 2) % 4) as Side;
      assert(n && n.links & (1 << back), `${k} side ${s} unanswered`);
      assertEquals(t.h + (t.up === s ? 1 : 0), n.h + (n.up === back ? 1 : 0), `${k} level`);
    }
  }
  return { steps: got.steps, track };
}

Deno.test("a diagonal is a clean staircase drawn as diagonals", () => {
  const { steps, track } = lay(land(), [0, 0], [6, 6]);
  assertEquals(steps.length, 13);
  const names = steps.slice(1, -1).map((s) => {
    const [a, b] = sidesOf(s.tile.links);
    return piece(track, s.key, a, b).name;
  });
  assert(names.slice(1, -1).every((n) => n === "diagonale"), names.join());
});

Deno.test("two lines side by side do not join", () => {
  const first = lay(land(), [0, 0], [6, 0]);
  const { track } = lay(land({ track: first.track }), [0, 1], [6, 1]);
  assert(Object.values(track).every((t) => !(t.links & 0b1010)));
  assertEquals(new Set(sections({ track, signals: {}, stations: [], trains: [], lines: [] }).values()).size, 2);
});

Deno.test("a hill is climbed, ground to high takes three climbs", () => {
  const hill = lay(land({ level: (x) => (x >= 4 ? 1 : 0) }), [0, 0], [8, 0]).steps;
  assertEquals(hill.filter((s) => s.tile.up !== undefined).length, 1);
  const flat = lay(land(), [0, 0], [3, 0]).track;
  const high = lay(land({ track: flat }), [3, 0], [10, 0], "high").steps;
  assertEquals(high.filter((s) => s.tile.up !== undefined).map((s) => s.tile.h), [0, 1, 2]);
  assertEquals(high.at(-1)!.tile.h, 3);
});

Deno.test("a road is crossed flat on the ground, or passed over", () => {
  const road = land({ road: (x) => x === 4 });
  assertEquals(lay(road, [0, 0], [8, 0]).steps.find((s) => s.key === "4,0")!.tile, { h: 0, links: 0b101 });
  assert(lay(road, [0, 0], [10, 0], "high").steps.every((s) => s.tile.h >= 0));
  assert("why" in planLine(land({ water: (x) => x === 4 }), { x: 0, y: 0 }, { x: 8, y: 0 }, { level: "ground" }));
});

Deno.test("a signal cuts a section", () => {
  const { track } = lay(land(), [0, 0], [6, 0]);
  const of = sections({ track, signals: { "2,0": { side: 0, kind: "block" } }, stations: [], trains: [], lines: [] });
  assertEquals(of.get("0,0"), of.get("2,0"));
  assert(of.get("2,0") !== of.get("3,0"));
});

Deno.test("exits of a switch and of a crossing", () => {
  assertEquals(exits({ h: 0, links: 0b111 }, 0), [1, 2]);
  assertEquals(exits({ h: 0, links: 15 }, 1), [3]);
  const line = lay(land(), [0, 0], [8, 0]).track;
  assertEquals(lay(land({ track: line }), [4, -4], [4, 4]).track["4,0"].links, 15);
});

Deno.test("a long line is planned fast", () => {
  const t = performance.now();
  lay(land(), [0, 0], [30, 12]);
  lay(land(), [0, 0], [20, 20]);
  const ms = performance.now() - t;
  console.log(`two lines of 40 tiles: ${ms.toFixed(0)} ms`);
  assert(ms < 500);
});
