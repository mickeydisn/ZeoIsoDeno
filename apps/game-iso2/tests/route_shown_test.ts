/** What the path tool shows while dragging: the line with its kind, or, when the ground cannot be made ready, only red tiles. */
import { assertEquals } from "@std/assert";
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
