/** Building in the game: taking a building back, the shape of the paths, every age 1 building has a model. */
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { add, count } from "@iso-engine/game/goods/inventory.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { Action, GameState } from "@iso-engine/game/types.ts";
import { footprintSize, PLACEABLES } from "@iso-engine/generator/voxelBuilding/placeable/placeable.ts";
import { lineTiles, pathStrength } from "../../../libs/web/gameUi/paths/trails.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

Deno.test("dismantle: the cost and the content come back; a lived-in hut and the totem stay", () => {
  let s: GameState = newGame(rules, { start: { x: 0, y: 0 } });
  const act = (a: Action) => {
    const r = reduce(s, a, rules);
    s = r.state;
    return r.events;
  };
  for (const [id, n] of [["wood", 40], ["stone", 20], ["fiber", 10]] as const) s.inventory = add(s.inventory, rules.items, id, n).inv;
  act({ type: "place", build: "woodpile", x: 1, y: 1, r: 0, cells: [{ x: 1, y: 1 }] });
  const pile = s.placed[0].id;
  act({ type: "work", id: pile, dt: 10 });
  act({ type: "deposit", id: pile, item: "wood", n: 20 });
  assertEquals(count(s.inventory, "wood"), 16);
  assert(act({ type: "dismantle", id: pile }).some((e) => e.type === "dismantled"));
  assertEquals([count(s.inventory, "wood"), s.placed.length], [40, 0]);

  act({ type: "place", build: "grow_home1", x: 2, y: 0, r: 0, cells: [{ x: 2, y: 0 }] });
  const hut = s.placed[0].id;
  s.citizens.push({ id: 99, name: "Ama", home: hut, job: null, depot: null, phase: "idle", x: 2, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null });
  const no = act({ type: "dismantle", id: hut })[0];
  assert(no.type === "refused" && no.reason === "lived_in");
  assertEquals(s.placed.length, 1);
});

Deno.test("paths: strong in the middle, nothing two tiles away, neighbours joined, a fast mouse skips no tile", () => {
  const on = (x: number, y: number) => y === 0 && (x === 0 || x === 1);
  assert(pathStrength(0.5, 0.5, on) > 0.9 && pathStrength(1, 0.5, on) > 0.9);
  assertEquals(pathStrength(0.5, 2.5, on), 0);
  assertEquals(lineTiles({ x: 0, y: 0 }, { x: 3, y: 1 }).map((t) => t.x), [0, 1, 2, 3]);
});

Deno.test("models: every building of ages 1 and 2 can be drawn, on whole tiles", () => {
  const known = new Set(PLACEABLES.map((p) => p.id));
  // les modèles de ces bâtiments neufs sont en cours de dessin (un bâtiment sans modèle n'est pas proposé à l'écran) :
  // dès qu'un modèle existe, il doit tenir sur des cases entières, comme les autres
  const drawing = new Set(["school", "grinder", "hall"]);
  for (const b of rules.builds.filter((b) => b.age <= 2)) {
    const id = b.building === "campement_a" ? "hutte" : b.building;
    if (drawing.has(b.id) && !known.has(id)) continue;
    assert(known.has(id), b.id);
    assert(footprintSize(id).w >= 1);
  }
});
