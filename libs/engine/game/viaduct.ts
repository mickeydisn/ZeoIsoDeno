/**
 * The great viaduct as a piece of the network, in a game that has it (`settings.viaduct`, off when absent). Once built,
 * the middle row of its plot is a rail on a high deck like that of any high bridge (`paths`, `bridges`, `decks`), so a
 * line that comes up to one of its ends goes over it; and the middle row across is its channel, dug by itself when water
 * touches the plot on both sides. Pure.
 */
import type { Ctx } from "./ctx.ts";
import { tileKey } from "./graph.ts";
import { recheckLinks } from "./towns.ts";
import type { GameState, Placed, Point, Rules, WorldView } from "./types.ts";

/** The side of its plot, and the row in the middle. */
const SIDE = 5, MID = 2;

type Laid = Pick<GameState, "paths" | "placed" | "decks">;

const cornerOf = (p: Pick<Placed, "cells">): Point => ({ x: Math.min(...p.cells.map((c) => c.x)), y: Math.min(...p.cells.map((c) => c.y)) });
const row = (p: Pick<Placed, "cells">, alongX: boolean, from: number, to: number): Point[] => {
  const { x, y } = cornerOf(p);
  return Array.from({ length: to - from + 1 }, (_, i) => alongX ? { x: x + from + i, y: y + MID } : { x: x + MID, y: y + from + i });
};
/** Its deck goes along x, or along y when it is turned. */
export const deckAlongX = (p: Pick<Placed, "r">): boolean => p.r % 2 === 0;
/** The five tiles of its deck, by growing x or y. */
export const deckTiles = (p: Pick<Placed, "cells" | "r">): Point[] => row(p, deckAlongX(p), 0, SIDE - 1);
/** The five tiles under its middle arch, where the water goes. */
export const channelTiles = (p: Pick<Placed, "cells" | "r">): Point[] => row(p, !deckAlongX(p), 0, SIDE - 1);
/** The two tiles just out of the deck, or of the channel. */
const outOf = (p: Pick<Placed, "cells" | "r">, alongX: boolean): Point[] => row(p, alongX, -1, SIDE).filter((_, i) => i === 0 || i === SIDE + 1);
export const deckEnds = (p: Pick<Placed, "cells" | "r">): Point[] => outOf(p, deckAlongX(p));
export const channelEnds = (p: Pick<Placed, "cells" | "r">): Point[] => outOf(p, !deckAlongX(p));

const keyOf = (t: Point): string => tileKey(t.x, t.y);
const isRail = (tile: unknown): boolean => tile === "rail" || tile === "erail";

/** The viaducts whose deck is laid: known by the high deck in the middle of their plot, the only one a building has. */
export const openViaducts = (s: Laid): Placed[] =>
  !s.decks ? [] : s.placed.filter((p) => p.built && p.cells.length === SIDE * SIDE && s.decks![keyOf(deckTiles(p)[MID])] !== undefined);

/** What a viaduct of the state is to a tile: its deck, the channel under it, the rest of its plot. */
export function viaductParts(s: Laid): Map<string, "deck" | "channel" | "plot"> {
  const out = new Map<string, "deck" | "channel" | "plot">();
  for (const p of openViaducts(s)) {
    for (const c of p.cells) out.set(keyOf(c), "plot");
    for (const c of channelTiles(p)) out.set(keyOf(c), "channel");
    for (const c of deckTiles(p)) if (s.decks![keyOf(c)] !== undefined) out.set(keyOf(c), "deck");
  }
  return out;
}

/** The tiles of a building that need dry ground: all of them, but a viaduct with a foot on a bank spans a river. */
export function standing(rules: Rules, build: string, cells: Point[], view: WorldView): Point[] {
  if (rules.settings.viaduct?.build !== build || cells.length !== SIDE * SIDE || !view.water) return cells;
  const wet = new Set(view.water(cells).map(keyOf)), dry = cells.filter((c) => !wet.has(keyOf(c)));
  return dry.length >= SIDE ? dry : cells;
}

/** The river tiles under a viaduct that is placed, with the level of each. */
export function spanned(rules: Rules, build: string, cells: Point[], s: GameState, view: WorldView): Record<string, number> | undefined {
  const dry = new Set(standing(rules, build, cells, view)), wet = cells.filter((c) => !dry.has(c));
  return wet.length && view.plot ? Object.fromEntries(wet.map((c) => [keyOf(c), view.plot!([c], s).level])) : undefined;
}

export interface ViaductState {
  /** For each end of the deck, by growing x or y: a rail goes on from it. */
  joined: [boolean, boolean];
  /** Rails lie at that end but not at the height of the deck: they were there before. */
  low: [boolean, boolean];
  water: boolean;
}

/** Does a line of tiles come straight up to an end of a viaduct? */
export function meetsViaduct(s: Laid, line: Point[]): boolean {
  const on = new Set(line.map((t) => keyOf(t)));
  return openViaducts(s).some((p) => {
    const mid = deckTiles(p)[MID];
    return deckEnds(p).some((e) => on.has(keyOf(e)) && on.has(keyOf({ x: e.x + Math.sign(e.x - mid.x), y: e.y + Math.sign(e.y - mid.y) })));
  });
}

/** Does the way of a train go over a viaduct? `now`: is the train on it? */
export function crosses(s: Laid, t: { tiles: string[]; at: number }, now = false): boolean {
  const way = now ? [t.tiles[Math.floor(t.at)]] : t.tiles;
  return openViaducts(s).some((p) => way.includes(keyOf(deckTiles(p)[MID])));
}

/** What is joined to a viaduct and what is missing, for its picture and its words. */
export function viaductState(s: Laid & Pick<GameState, "canals">, p: Placed): ViaductState {
  const tiles = deckTiles(p), ends = deckEnds(p), rail = (t: Point) => isRail(s.paths[keyOf(t)]);
  const laid = [tiles[0], tiles[SIDE - 1]].map((t) => s.decks?.[keyOf(t)] !== undefined);
  return {
    joined: [rail(ends[0]) && laid[0], rail(ends[1]) && laid[1]],
    low: [rail(ends[0]) && !laid[0], rail(ends[1]) && !laid[1]],
    water: channelTiles(p).every((t) => (s.canals?.[keyOf(t)] ?? p.over?.[keyOf(t)]) !== undefined),
  };
}

/**
 * Lays the deck of each finished viaduct, and lets the water in. Asked at every step: a game kept from before gets it too.
 * An end where rails lie on the ground stays shut until they go: a train would jump up to the deck.
 */
export function stepViaducts(c: Ctx): void {
  const rule = c.rules.settings.viaduct, { s } = c;
  if (!rule || !c.view?.plot || !c.view.grade) return;
  for (const p of s.placed) {
    if (!p.built || p.build !== rule.build || p.cells.length !== SIDE * SIDE) continue;
    const tiles = deckTiles(p), ends = deckEnds(p), middle = s.decks?.[keyOf(tiles[MID])];
    const deck = middle ?? c.view.plot([p.cells.find((t) => p.over?.[keyOf(t)] === undefined) ?? tiles[0]], s).level + rule.deck;
    const open = tiles.filter((t, i) => {
      if (s.paths[keyOf(t)] !== undefined) return false;
      const out = i === 0 ? ends[0] : i === SIDE - 1 ? ends[1] : undefined;
      return !out || !isRail(s.paths[keyOf(out)]);
    });
    if (!open.length) continue;
    const put = <T>(v: T) => Object.fromEntries(open.map((t) => [keyOf(t), v]));
    s.paths = { ...s.paths, ...put("rail" as const) };
    s.bridges = { ...s.bridges, ...put(true as const) };
    s.decks = { ...s.decks, ...put(deck) };
  }
  flood(c);
}

/** The water that touches a plot at both ends of its channel goes on under the middle arch, for nothing; with none left, the grass is back. */
function flood(c: Ctx): void {
  const { s } = c, view = c.view!, start = s.canals;
  if (!view.canal || !view.water || !c.rules.settings.canal) return;
  for (const p of openViaducts(s)) {
    const tiles = channelTiles(p), own = tiles.filter((t) => s.canals?.[keyOf(t)] !== undefined), dry = tiles.filter((t) => !own.includes(t) && p.over?.[keyOf(t)] === undefined && !view.water!([t]).length);
    const wet = channelEnds(p).filter((t) => s.canals?.[keyOf(t)] !== undefined || view.water!([t]).length).length;
    if (wet === 0 && own.length) s.canals = Object.fromEntries(Object.entries(s.canals!).filter(([k]) => !tiles.some((t) => keyOf(t) === k)));
    if (wet < 2 || !dry.length) continue;
    const plan = view.canal(dry, s, true);
    if (!plan.refused) s.canals = { ...s.canals, ...Object.fromEntries(plan.dug.map((t) => [keyOf(t), t.to])) };
  }
  if (s.canals !== start) recheckLinks(c);
}

/** Its deck goes with it; the water stays, a river does not stop. */
export function closeViaduct(s: GameState, p: Placed): void {
  if (!openViaducts(s).includes(p)) return;
  const gone = new Set(deckTiles(p).map(keyOf)), left = <T>(of: Record<string, T>) => Object.fromEntries(Object.entries(of).filter(([k]) => !gone.has(k)));
  s.paths = left(s.paths), s.bridges = left(s.bridges), s.decks = left(s.decks!);
}
