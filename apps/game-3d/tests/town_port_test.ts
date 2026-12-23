/** The port through a whole call of its ship, without a browser: nothing comes without a link by water. */
import { assert, assertEquals } from "@std/assert";
import * as THREE from "three";
import { CALL, callAt, crateWay, CRATES, incoming, seaWay, TownPort } from "../web/townPort.ts";

const port = { x: 10, y: 10, dx: 1, dy: 0 } as any;
const rules = {
  links: [{ id: "boat", water: true, load: 4, tripSeconds: 60, name: "", cost: [] }, { id: "cart", load: 4, tripSeconds: 60, name: "", cost: [] }],
} as any;
const state = (links: unknown[]) => ({ links, towns: [{ id: 1, x: 40, y: 0 }], home: { x: 0, y: 0 }, player: { x: 0, y: 0 } }) as any;

Deno.test("port: the ship follows the links by water that bring goods", () => {
  assertEquals(incoming(state([]), rules, 1), null);
  assertEquals(incoming(state([{ id: 1, a: 0, b: 1, kind: "cart", item: "wood" }]), rules, 1), null);
  assertEquals(incoming(state([{ id: 1, a: 0, b: 1, kind: "boat", item: "wood" }]), rules, 1), "wood");
  assertEquals(incoming(state([{ id: 1, a: 1, b: 0, kind: "boat", item: "wood", back: "fish" }]), rules, 1), "fish");
  assertEquals(incoming(state([{ id: 1, a: 1, b: 0, kind: "boat", item: "wood" }]), rules, 1), null);
  assertEquals(incoming(state([{ id: 1, a: 0, b: 1, kind: "boat", item: "wood", cut: true }]), rules, 1), null);
});

Deno.test("port: it arrives, unloads crate after crate, and leaves", () => {
  const view = new TownPort(() => 0, new THREE.MeshLambertMaterial(), false, () => new THREE.BoxGeometry(1, 1, 1));
  const whole = CALL.come + CALL.lie + CALL.go + CALL.away;
  for (let t = 0; t < whole * 2; t += 0.5) view.update(port, 2, t, "wood");
  assert(callAt(1).out > 5 && callAt(CALL.come + 1).lying && callAt(CALL.come + CALL.lie + CALL.go - 1).out > 5);
  assertEquals(callAt(whole - 1).seen, false);
  assertEquals([0, 1, 2].map((i) => crateWay(i, 0)), [0, 0, 0]);
  assertEquals([0, 1, 2].map((i) => crateWay(i, 1)), Array(CRATES).fill(1));
  assertEquals([crateWay(0, 0.5), crateWay(1, 0.5), crateWay(2, 0.5)], [1, 0.5, 0]);
  // while the ship comes its crates are aboard, not waiting over the berth
  const crates = view.group.children.slice(-CRATES), ship = view.group.children.at(-CRATES - 1)!;
  view.update(port, 2, whole + 2, "wood");
  for (const c of crates) assert(c.position.distanceTo(ship.position) < 1.5);
  view.update(port, 2, CALL.come + 2, null);
  view.group.traverse((o) => assert(!(o as THREE.Mesh).isMesh || o.parent !== view.group || !o.visible));
});

Deno.test("port: on a narrow river the ship comes along the shore, never over land", () => {
  // a river five tiles wide running north to south, its west bank at x = 11
  const way = seaWay(port, (x) => x >= 11 && x < 16);
  assertEquals([way.out, Math.abs(way.side), way.far], [0, 1, 9]);
});
