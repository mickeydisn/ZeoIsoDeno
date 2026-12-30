/** Where the browser trial of the viaduct plays (viaduct.ts): over a river, on the way of its boats, with room to climb on both banks. */
import type { Ctx } from "../../libs/engine/game/ctx.ts";
import { keepGrade } from "../../libs/engine/game/land/gradeEarth.ts";
import type { GameState, Placed, Point } from "../../libs/engine/game/types.ts";
import { spanned, standing, stepViaducts } from "../../libs/engine/game/water/viaduct.ts";
import { findWaterway } from "../../libs/engine/game/water/waterway.ts";
import { checkRules } from "../../libs/engine/game/rules.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import { loadLand } from "./canalSite.ts";

export interface ViaductSite {
  /** The middle of the plot; its deck goes along x. */
  at: Point;
  west: [Point, Point];
  east: [Point, Point];
  ports: [Point, Point];
}
const REACH = 24;
const VIADUCT = checkRules(JSON.parse(await readGameText())).rules.settings.isoGame!.viaduct;

export function findViaductSite(): ViaductSite | null {
  const land = loadLand(), empty = { paths: {}, bridges: {}, placed: [], earth: {}, ramps: {}, towns: [] } as unknown as GameState;
  const rules = { settings: { viaduct: VIADUCT } } as Ctx["rules"], wet = (p: Point) => land.wetTile(p.x, p.y);
  const view = { water: (l: Point[]) => l.filter(wet), plot: land.view.plot, grade: land.view.grade };
  for (let y = -240; y <= 240; y++) {
    for (let x = -240; x <= 240; x++) {
      if (wet({ x: x - 1, y }) || !wet({ x, y })) continue;
      let w = 1;
      while (w < 12 && wet({ x: x + w, y })) w++;
      if (w < 2 || w > 11) continue;
      const at = { x: x + Math.min(2, Math.floor(w / 2)), y };
      if (![-3, -2, -1, 0, 1, 2, 3].every((d) => wet({ x: at.x, y: y + d }))) continue;
      const cells = Array.from({ length: 25 }, (_, i) => ({ x: at.x - 2 + i % 5, y: y - 2 + Math.floor(i / 5) })), dry = standing(rules, VIADUCT.build, cells, view);
      if (dry.length === 25 || land.blocked(dry)) continue;
      const west = Array.from({ length: REACH }, (_, i) => ({ x: at.x - 2 - REACH + i, y })), east = Array.from({ length: REACH }, (_, i) => ({ x: at.x + 2 + REACH - i, y }));
      if ([...west, ...east].some((t) => !wet(t) && land.blocked([t]))) continue;
      const plot = land.view.plot!(cells, empty, 0);
      if (plot.refused) continue;
      const s = { ...empty, placed: [{ id: 1, build: VIADUCT.build, r: 0, cells, built: true, over: spanned(rules, VIADUCT.build, cells, empty, view) } as Placed] } as GameState;
      keepGrade(s, plot);
      stepViaducts({ s, rules, view, events: [] } as unknown as Ctx);
      if ([west, east].some((l) => land.view.grade!("rail", l, s, { high: true }).refused)) continue;
      // the shortest way between two villages of the river goes under it
      for (const far of [20, 26, 32, 40, 50]) {
        const a = { x: at.x, y: y - far }, b = { x: at.x, y: y + far }, way = findWaterway(a, b, land.view.navigable!);
        if (way?.some((t) => Math.abs(t.x - at.x) <= 1 && Math.abs(t.y - y) <= 1)) return { at, west: [west[0], west.at(-1)!], east: [east[0], east.at(-1)!], ports: [a, b] };
      }
    }
  }
  return null;
}
if (import.meta.main) console.log(JSON.stringify(findViaductSite()));
