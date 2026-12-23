/** The belt drawing through all its states, without a browser: empty, riding, full, cut, gone. */
import { assert, assertEquals } from "@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import type * as THREE from "three";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { BeltView } from "../web/beltView.ts";
import { trainMaterial } from "../web/trainMesh.ts";

const rules = { items: [{ id: "iron_ore", color: "#8a5a40" }, { id: "iron", color: "#999999" }], builds: [], settings: { beltPerMin: 480 }, unlocks: [] } as unknown as Rules;
const state = (belts: GameState["belts"], kind = "strap") => ({ placed: [], belts, paths: Object.fromEntries((belts ?? []).flatMap((b) => b.tiles.map((k) => [k, kind]))) }) as unknown as GameState;
const count = (v: BeltView, name: string) => (v.group.getObjectByName(name) as THREE.InstancedMesh | undefined)?.count ?? 0;

Deno.test("belt view: draws exactly the pieces of the rules, in every state", () => {
  const view = new BeltView(() => 0);
  const tiles = ["0,0", "1,0", "2,0", "2,1"];
  view.update(0.1, state(undefined), rules);
  view.update(0.1, state([{ tiles, acc: 0 }]), rules);
  assertEquals([count(view, "section-strap"), count(view, "legs-strap"), count(view, "pulley-strap"), count(view, "piece-heap")], [16, 4, 2, 0]);
  const full = state([{ tiles, acc: 0, line: [["iron_ore", 3.5], ["iron", 3.25], ["iron_ore", 1]] }]);
  for (let i = 0; i < 12; i++) view.update(0.1, full, rules);
  assertEquals([count(view, "piece-heap"), count(view, "piece-ingots")], [2, 1]);
  // the frame keeps its own colours: an instance colour never set would paint it black
  const body = view.group.getObjectByName("section-strap") as THREE.InstancedMesh;
  assert(Array.from(body.instanceColor!.array as Float32Array).every((v) => v === 1));
  view.update(1, state([{ tiles: tiles.slice(0, 2), acc: 0 }], "belt"), rules);
  assertEquals([count(view, "section-belt"), count(view, "piece-heap")], [8, 0]);
  view.update(1, state(undefined), rules);
  assert(!view.group.getObjectByName("section-belt"));
});

Deno.test("belt view: an arm the player placed, empty, loaded, swinging, then gone", () => {
  const view = new BeltView(() => 0);
  const armed = { ...rules, builds: [{ id: "beltarm", arm: true }] } as unknown as Rules;
  const at = (arm?: { k: number; item?: string }) =>
    ({ paths: {}, placed: [{ id: 1, build: "beltarm", built: true, r: 3, cells: [{ x: 4, y: 4 }], arm }] }) as unknown as GameState;
  view.update(1, at(), armed);
  assertEquals([count(view, "arm-claw"), count(view, "piece-ingots")], [1, 0]);
  for (const k of [0, 0.5, 1]) {
    view.update(1, at({ k, item: "iron" }), armed);
    assertEquals(count(view, "piece-ingots"), 1);
  }
  view.update(1, { paths: {}, placed: [] } as unknown as GameState, armed);
  assertEquals([count(view, "arm-claw"), count(view, "piece-ingots")], [0, 0]);
});

Deno.test("belt view: its coloured instances never share the material of the rails (the page stopped)", () => {
  const view = new BeltView(() => 0);
  view.update(1, state([{ tiles: ["0,0", "1,0"], acc: 0 }]), rules);
  const meshes = view.group.children as THREE.InstancedMesh[];
  assert(meshes.length > 0 && meshes.every((m) => m.instanceColor && m.material !== trainMaterial()));
});

Deno.test("belt view: underground, two mouths, nothing drawn between them, the pieces go in and come out", () => {
  const view = new BeltView(() => 0);
  const tiles = ["0,0", "1,0", "2,0", "3,0", "4,0"], under = ["2,0"];
  const at = (pos: number) => state([{ tiles, under, acc: 0, line: [["iron", pos]] }]);
  const seen = (pos: number) => (view.update(1, at(pos), rules), count(view, "piece-ingots"));
  view.update(1, at(0.5), rules);
  assertEquals([count(view, "section-strap"), count(view, "mouth-in-strap"), count(view, "mouth-out-strap")], [16, 1, 1]);
  assertEquals([1.5, 1.9, 2.5, 3.1, 3.5].map(seen), [1, 0, 0, 0, 1]);
  view.update(1, state([{ tiles: tiles.slice(0, 2), acc: 0 }]), rules);
  assertEquals(count(view, "mouth-in-strap"), 0);
});
