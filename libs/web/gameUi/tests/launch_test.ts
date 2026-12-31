import { filmOf } from "../launch/endScreen.ts";
import { assert, assertEquals } from "jsr:@std/assert@1";
import { duration, launchLines, placeFor, sourceOf } from "../launch/launchData.ts";
import { game, rules } from "../../../engine/game/tests/helpers.ts";
import { parse, serialize } from "@iso-engine/game/saves/save.ts";
import { reduce } from "@iso-engine/game/state.ts";

Deno.test("launch: each need says how much is in and where it comes from", () => {
  const id = rules.items[0].id;
  const r = { ...rules, parts: [], launch: { seconds: 10, needs: [{ id, n: 4 }] } };
  const [line] = launchLines(game(), r);
  assertEquals([line.have, line.need], [0, 4]);
  assert(line.source.length > 0);
});

Deno.test("launch: a repaired part says to find it", () => {
  const r = { ...rules, parts: [{ id: "p", name: "Antenne", age: 1, item: "wood", fixed: "antenne_ok", text: "", distance: [1, 1] as [number, number] }] };
  assert(sourceOf(r, "antenne_ok").includes("Antenne"));
  assertEquals(duration(3900), "1 h 05");
});

// the "reading 'map'" crash: a building made by hand without `input`; a save read again always has it
Deno.test("launch: a pad read from a save lacking its input still ticks", () => {
  const s = game();
  const pad = { id: s.nextId++, build: rules.builds[0].id, x: 5, y: 5, r: 0, cells: [{ x: 5, y: 5 }], built: true, progress: 1, store: [] };
  s.placed.push(pad as unknown as (typeof s.placed)[number]);
  const back = parse(serialize(s)).state!;
  assertEquals(back.placed.at(-1)!.input, []);
  assert(reduce(back, { type: "tick", dt: 0.25 }, rules).state.time > 0);
});

// the timelapse ends on the town as it is, so it is never empty once something stands
Deno.test("launch: the last picture of the timelapse is the town of today", () => {
  const s = game();
  s.placed.push({ id: 1, build: "x", x: 2, y: 3, r: 0, cells: [{ x: 2, y: 3 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  assertEquals(filmOf(s).at(-1)!.builds, [["x", 2, 3]]);
});

Deno.test("launch: the way to a maker is to see the one that stands, else to build one", () => {
  const def = { ...rules.builds[0], id: "maker", age: 1, tableOf: undefined, workshop: { in: [], out: [{ id: "engine", n: 1 }] } };
  const r = { ...rules, unlocks: [], builds: [def as unknown as (typeof rules.builds)[number]] }, item = "engine";
  const s = game();
  const none = placeFor(s, r, item);
  assert(none && "build" in none);
  s.placed = [{ id: 1, build: def.id, x: 2, y: 3, r: 0, cells: [{ x: 2, y: 3 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null }];
  const seen = placeFor(s, r, item);
  assert(seen && "see" in seen);
});
