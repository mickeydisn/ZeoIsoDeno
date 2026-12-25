import { assert, assertEquals } from "jsr:@std/assert";
import { reachable, type VillagePlan, villageSite } from "../villageSite.ts";
import type { LayoutTile } from "../../building/villageLayout.ts";

/** A house of 3 x 3 in a fence with one gate to the south. */
const layout: LayoutTile[] = [];
for (let x = -3; x <= 3; x++) {
  for (let y = -3; y <= 3; y++) {
    const house = Math.abs(x) <= 1 && Math.abs(y) <= 1, fence = Math.max(Math.abs(x), Math.abs(y)) === 3;
    if (house || fence) layout.push({ x, y, items: [{ key: house ? "3d-house_a_NE" : "3d-fence_a_NE", up: 0, ox: 0, oy: 0 }], solid: house ? "house" : x === 0 && y === -3 ? null : "fence" });
  }
}
const plan: VillagePlan = { id: "v", name: "V", at: { x: 100, y: 100 }, parts: [{ spec: { config: "a", seed: 1, dx: 0, dy: 0, role: "trade" }, layout }] };
const none = () => ({ solid: new Set<string>(), paths: new Set<string>() });
const flat = { level: () => 10, water: () => false };

Deno.test("a village stands at its place on flat ground, with a way in to the trading house", () => {
  const site = villageSite(plan, flat, none())!;
  assertEquals(site.at, { x: 100, y: 100 });
  assertEquals(site.trade, { x: 100, y: 100 });
  assertEquals(site.earth, {});
  assert(reachable(site.tiles, site.tiles.filter((t) => t.solid === "house")));
});

Deno.test("it goes round water and what is built, the same every time, and eases its ground", () => {
  const ground = { level: (x: number) => x < 100 ? 10 : 12, water: (x: number, y: number) => y > 108 && x > 0 };
  const taken = none();
  taken.solid.add("100,100");
  const site = villageSite(plan, ground, taken)!;
  assert(!site.plot.includes("100,100"));
  assert(site.plot.every((k) => Number(k.split(",")[1]) <= 108));
  assertEquals(villageSite(plan, ground, taken), site);
  for (const k of site.plot) assertEquals(site.earth[k] ?? ground.level(Number(k.split(",")[0])), site.level);
});

Deno.test("no ground: no village", () => {
  assertEquals(villageSite(plan, { level: () => 1, water: () => true }, none()), null);
});
