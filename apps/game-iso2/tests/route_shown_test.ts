/** What the path tool shows while dragging: the line with its kind, or, when the ground cannot be made ready, only red tiles. */
import { assert, assertEquals } from "@std/assert";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { withRoute } from "../web/js/play/hand/paths.ts";
import type { RouteShown } from "../../../libs/web/gameUi/play/world/scene.ts";
import { RouteTool } from "../../../libs/web/gameUi/play/tools/routeTool.ts";

function drag(refused?: string): RouteShown {
  let shown: RouteShown | null = null;
  const scene = { land: { dryTiles: () => true, blocked: () => null, plantAt: () => null }, draw: { route: (r: RouteShown | null) => void (shown = r ?? shown), squares: () => {} } };
  const tool = new RouteTool(scene as any, { unlock: "none", widen: (t: unknown) => t, picker: { show: () => {}, width: 1, grow: null } } as any);
  tool.earthworks = () => ({ levels: [], ramps: {}, change: [], bridges: [], refused }) as any;
  const rules = { texts: {}, items: [], builds: [], unlocks: [], settings: { pathKinds: { earth: { speed: 1 } }, bridge: { max: 0 } } } as any;
  const state = { paths: {}, placed: [], unlocks: [], inventory: { slots: [] }, bridges: {} } as any;
  tool.start(0, { x: 0, y: 0 });
  tool.update(rules, { state, dispatch: () => {} } as any, { tip: () => {} } as any, { x: 3, y: 0 }, 0, 0);
  return shown!;
}

Deno.test("a line that can be laid is shown with its kind, a refused one is all red", () => {
  const ok = drag(), no = drag("too_steep");
  assertEquals([ok.kind, ok.good.length, ok.bad.length], ["earth", 4, 0]);
  assertEquals([no.good.length, no.wet.length, no.bad.length], [0, 0, 4]);
});

Deno.test("two wide: the brush and the line are two wide, the ground is left alone, and it is ordered as works", () => {
  let shown: RouteShown | null = null;
  const brush: number[] = [], asked: unknown[] = [];
  const scene = { land: { dryTiles: () => true, blocked: () => null, plantAt: () => null }, draw: { route: (r: RouteShown | null) => void (shown = r ?? shown), squares: (c: unknown[]) => brush.push(c.length) } };
  const tool = new RouteTool(scene as any, { unlock: "none", widen: (t: unknown) => t, picker: { show: () => {}, width: 1, grow: null } } as any);
  tool.earthworks = () => ({ levels: [], ramps: {}, change: [{ x: 1, y: 1, from: 0, to: 1 }], bridges: [] }) as any;
  tool.wide = true;
  const rules = { texts: {}, items: [], builds: [], unlocks: [], settings: { pathKinds: { earth: { speed: 1 } }, bridge: { max: 0 } } } as any;
  const state = { paths: {}, placed: [], unlocks: [], inventory: { slots: [] }, bridges: {} } as any;
  const session = { state, dispatch: (a: unknown) => (asked.push(a), []) } as any, hud = { tip: () => {}, message: () => {} } as any;
  tool.update(rules, session, hud, { x: 0, y: 0 }, 0, 0);
  tool.start(0, { x: 0, y: 0 });
  tool.update(rules, session, hud, { x: 3, y: 0 }, 0, 0);
  const line = shown!;
  assertEquals([brush[0], line.good.length, line.earth], [4, 10, undefined]);
  tool.end(rules, session, hud);
  assertEquals(asked, [{ type: "road", tiles: [0, 1, 2, 3].map((x) => ({ x, y: 0 })), width: 2, kind: "earth", flat: true }]);
});

Deno.test("the line in hand gives the same paths from one frame to the next, until it changes", () => {
  const s = { paths: { "0,0": true }, bridges: {}, placed: [] } as unknown as GameState;
  const route = { good: [{ x: 1, y: 0 }], bad: [], wet: [], kind: "stone" } as unknown as RouteShown;
  const first = withRoute(s, route), next = withRoute({ ...s, time: 1 }, route);
  assert(first.paths === next.paths && first.bridges === next.bridges && next.time === 1);
  assert(withRoute(s, { ...route }).paths !== first.paths && withRoute({ ...s, paths: { ...s.paths } }, route).paths !== first.paths);
});
