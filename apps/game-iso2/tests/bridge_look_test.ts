import { assert, assertEquals } from "@std/assert";
import type { SceneGround } from "../../../iso-game/protocol/scene.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { bridge, BRIDGE_PARTS, foot } from "../../../libs/engine/asset/isoLife/bridges.ts";
import { bridgeLook, type Carried } from "../../../libs/engine/asset/isoLife/bridgeLook.ts";
import { liftDecks } from "../web/js/play/network/decks.ts";
import { deckBeyond, pathThings } from "../web/js/play/network/paths.ts";

const way = (kind: string, age: number, more: Partial<Carried> = {}) => bridgeLook({ kind, age, rail: kind === "rail" || kind === "erail", hollow: false, wide: false, long: false, ...more });

Deno.test("the family of a bridge follows the kind of way, then the age", () => {
  assertEquals([way("earth", 1), way("planks", 2), way("gravel", 3), way("gravel", 4), way("stone", 3), way("flagstone", 4), way("flagstone", 5), way("asphalt", 9)], ["log", "wood", "wood", "covered", "stone", "stone", "hump", "concrete"]);
  assertEquals([way("rail", 5), way("rail", 6), way("rail", 8), way("erail", 8), way("erail", 9)], ["wood", "lattice", "steel", "steel", "concrete"]);
  assertEquals([way("earth", 2, { hollow: true }), way("planks", 2, { long: true }), way("rail", 5, { long: true }), way("rail", 7, { long: true })], ["rope", "viaduct", "viaduct", "lattice"]);
});

Deno.test("every family a way can ask for is drawn, and the newer ones bring their pillars", () => {
  for (const look of ["log", "covered", "hump", "rope", "lattice", "steel", "concrete"] as const) {
    for (const part of BRIDGE_PARTS[look]) assert(bridge(look, part, 3, 1).length > 0);
    assert(look === "rope" || foot(look, 3).length > 0);
  }
  const s = { age: 6, placed: [], paths: { "0,0": "rail", "1,0": "rail", "2,0": "rail" }, bridges: { "1,0": true } } as unknown as GameState;
  const got = (pathThings(s, { level: (x: number) => x === 1 ? -3 : 0, water: () => true }) as SceneGround[]).map((t) => t.label).filter((l) => l!.startsWith("bridge"));
  assertEquals(got, ["bridge_lattice_foot_up3", "bridge_lattice_rail_up3"]);
  // the same save, the same picture
  assertEquals(pathThings(s, { level: () => 0 }), pathThings(s, { level: () => 0 }));
});

Deno.test("a deck stays flat over water deeper than its pictures: the tiles past them are raised", () => {
  const s = { age: 1, placed: [], paths: { "0,0": "earth", "1,0": "earth", "2,0": "earth", "3,0": "earth" }, bridges: { "1,0": true, "2,0": true } } as unknown as GameState;
  const land = { level: (x: number) => [8, 6, 0, 8][x] ?? 0, water: (x: number) => x === 1 || x === 2 };
  const got = liftDecks(pathThings(s, land), undefined, (x, y) => deckBeyond(s, land, x, y));
  const tops = got.filter((t) => t.label?.startsWith("bridge_") && !t.label.includes("_foot")).map((t) => {
    const up = Number(t.label!.match(/_up(\d+)/)?.[1] ?? 0);
    return land.level(t.x) + up + (t.kind === "sprite" ? t.lift ?? 0 : 0);
  });
  assertEquals(tops, [8, 8]);
});
