import { assertEquals } from "@std/assert";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { platformThings } from "../web/js/play/network/platforms.ts";

const state = (rail: number, more: Record<string, unknown> = {}): GameState => ({
  paths: Object.fromEntries(Array.from({ length: rail }, (_, i) => [`${i},0`, "rail"])), placed: [],
  rail: { stations: [{ id: 1, x: 8, y: 0, name: "Gare" }], trains: [] }, ...more,
}) as unknown as GameState;
const land = { level: () => 26 };
const places = (s: GameState) => platformThings(s, new Map(), land, new Map()).map((t) => "x" in t ? `${t.x},${t.y}` : "");

Deno.test("a platform goes on beside its station: up to 6 tiles of it, fewer where the ground is taken", () => {
  assertEquals(places(state(20)).sort(), ["3,0", "4,0", "5,0", "6,0", "7,0"]);
  // a road beside the line stops it, and it takes the other way for 3 tiles in all
  assertEquals(places(state(20, { paths: { ...state(20).paths, "7,1": "earth" } })).sort(), ["10,0", "9,0"]);
});
