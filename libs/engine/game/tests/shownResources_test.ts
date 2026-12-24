import { assertEquals } from "@std/assert";
import { outlineCentre, outlineOf } from "../../iso/pick.ts";
import { shownOrHeld } from "../shownResources.ts";
import type { Placed } from "../types.ts";
import { rules } from "./helpers.ts";

const building = (build: string, more: Partial<Placed> = {}) => ({ build, built: true, store: [], input: [], ...more }) as unknown as Placed;

Deno.test("resources of a building: what is set, else what is made, else the biggest stacks held", () => {
  const r = rules;
  const depot = r.builds.find((b) => b.role === "depot")!.id, maker = r.builds.find((b) => b.extractor)!;
  const store = [{ id: "wood", n: 2 }, { id: "stone", n: 9 }, { id: "fiber", n: 5 }, { id: "plank", n: 0 }];
  assertEquals(shownOrHeld(r, building(depot, { store, conf: { only: ["iron_ore"] } })), ["iron_ore"]);
  assertEquals(shownOrHeld(r, building(maker.id, { store })), [maker.extractor!.item]);
  assertEquals(shownOrHeld(r, building(depot, { store })), ["stone", "fiber"]);
  assertEquals(shownOrHeld(r, building(depot, { input: [{ id: "clay", n: 1 }] })), ["clay"]);
  assertEquals(shownOrHeld(r, building(depot)), []);
  assertEquals(shownOrHeld(r, building(depot, { built: false, store })), []);
});

Deno.test("the icon goes in the middle of what is drawn", () => {
  // 4 x 4 squares of 8 px, the lower half full
  const cell = { cw: 32, ch: 32 } as Parameters<typeof outlineOf>[0];
  assertEquals(outlineCentre(outlineOf(cell, 8, 4, Array.from({ length: 16 }, (_, i) => i < 8 ? 0 : 255))), [16, 24]);
});
