/** Where the browser trial of the viaduct plays (viaduct.ts): a river, a canal from it inland, and room across it to climb to the deck. */
import type { Ctx } from "../../../libs/engine/game/ctx.ts";
import { keepGrade } from "../../../libs/engine/game/grade.ts";
import type { GameState, Placed, Point } from "../../../libs/engine/game/types.ts";
import { stepViaducts } from "../../../libs/engine/game/viaduct.ts";
import { VIADUCT } from "../web/js/play/isoRules.ts";
import { loadLand } from "./canalSite.ts";

export interface ViaductSite {
  /** The middle of the plot; its deck goes along y. */
  at: Point;
  south: [Point, Point];
  north: [Point, Point];
  canal: [Point, Point];
  /** One place inland, one on the river. */
  ports: [Point, Point];
}
const REACH = 26, LONG = 20;

export function findViaductSite(): ViaductSite | null {
  const land = loadLand(), empty = { paths: {}, bridges: {}, placed: [], earth: {}, ramps: {}, towns: [] } as unknown as GameState;
  const col = (x: number, a: number, b: number): Point[] => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => ({ x, y: a + Math.sign(b - a) * i }));
  for (let y = -200; y <= 200; y += 3) {
    for (let x = -200; x <= 200; x++) {
      if (!land.wetTile(x, y) || land.wetTile(x + 1, y) || !land.wetTile(x - 2, y)) continue;
      const canal = Array.from({ length: LONG }, (_, i) => ({ x: x + 1 + i, y })), at = { x: x + 9, y };
      const south = col(at.x, y - REACH, y - 3), north = col(at.x, y + REACH, y + 3);
      if ([...canal, ...south, ...north].some((t) => land.wetTile(t.x, t.y) || land.blocked([t]))) continue;
      const cells = Array.from({ length: 25 }, (_, i) => ({ x: at.x - 2 + i % 5, y: y - 2 + Math.floor(i / 5) }));
      if (cells.some((t) => land.wetTile(t.x, t.y) || land.blocked([t]))) continue;
      const plot = land.view.plot!(cells, empty, 1);
      if (plot.refused) continue;
      const s = { ...empty, placed: [{ id: 1, build: VIADUCT.build, r: 1, cells, built: true } as Placed] } as GameState;
      keepGrade(s, plot);
      stepViaducts({ s, rules: { settings: { viaduct: VIADUCT } }, view: { plot: land.view.plot, grade: land.view.grade }, events: [] } as unknown as Ctx);
      const dug = land.view.canal!(canal, s, true);
      if (dug.refused) continue;
      const first = land.view.grade!("rail", south, s, { high: true }), second = land.view.grade!("rail", north, s, { high: true });
      if (first.refused || second.refused || first.decks!.length < 5 || second.decks!.length < 5) continue;
      return { at, south: [south[0], south.at(-1)!], north: [north[0], north.at(-1)!], canal: [canal[0], canal.at(-1)!], ports: [{ x: x + 24, y }, { x: x - 4, y: y + 34 }] };
    }
  }
  return null;
}
if (import.meta.main) console.log(JSON.stringify(findViaductSite()));
