/** Where the station of an outpost may stand. Apart from look.ts, which the paths themselves read. Pure. */
import { outpostSize } from "../trade/deals.ts";
import { villageDoor } from "../trade/path.ts";
import type { GameState, Rules, Why, WorldView } from "../types.ts";
import { groundOk, monoClosed, placeOk, stationSpot } from "./look.ts";
import { stationCells, xyOf } from "./net.ts";
import type { Mono, Side, StationKind } from "./types.ts";

type State = GameState & { mono?: Mono };
type Spot = { kind: StationKind; level: number } | Why;

/** How far from its plot a station may stand, or from its door when the plot is not known yet. */
export const outpostReach = (rules: Rules, view: WorldView | undefined, village: string): number => rules.settings.mono!.reach + (view?.outpostAt?.(village) ? 0 : 12);

/** Are these cells beside the outpost: within reach of its plot and off it? Its plot not known yet: near its door. */
export function besideOutpost(state: State, rules: Rules, view: WorldView | undefined, village: string, cells: { x: number; y: number }[]): Why | null {
  const { reach } = rules.settings.mono!, most = outpostReach(rules, view, village), place = view?.outpostAt?.(village);
  if (place && cells.some((c) => place.plot.has(`${c.x},${c.y}`))) return { code: "ground_taken" };
  const from = place ? [...place.plot].map((k) => xyOf(k)) : [villageDoor(state, rules, village, view)!].map((p) => [p.x, p.y]);
  return cells.some((c) => from.some(([x, y]) => Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) <= most)) ? null : { code: "mono_station_far", vars: { n: reach } };
}

/** Why the station of the outpost of a village may not stand there, or what it is and its level: its route open, grown once, beside it. */
export function outpostSpot(state: State, rules: Rules, view: WorldView | undefined, village: string, x: number, y: number, turn: Side): Spot {
  const closed = monoClosed(state, rules);
  if (closed) return closed;
  const set = rules.settings.mono!, def = rules.neighbours?.find((v) => v.id === village);
  if (!rules.settings.trade || state.planet || !def || def.age > state.age || !placeOk(x, y, turn)) return { code: "unknown" };
  if (!state.tradeRoads?.[village]) return { code: "trade_closed" };
  if (outpostSize(state, village) < 2) return { code: "trade_small", vars: { n: 2 } };
  if ((state.mono?.stations.filter((s) => s.village === village && s.with === undefined).length ?? 0) >= set.perQuarter) return { code: "mono_station_full" };
  const cells = stationCells("station", x, y, turn), no = besideOutpost(state, rules, view, village, cells);
  if (no) return no;
  const level = groundOk(state, rules, view, cells);
  return typeof level === "number" ? { kind: "station", level } : level;
}

/** The station of a quarter, or of the outpost of `village` (`of` 0). */
export const spotFor = (state: State, rules: Rules, view: WorldView | undefined, of: number, x: number, y: number, turn: Side, village?: string): Spot =>
  village === undefined ? stationSpot(state, rules, view, of, x, y, turn) : of === 0 ? outpostSpot(state, rules, view, village, x, y, turn) : { code: "unknown" };
