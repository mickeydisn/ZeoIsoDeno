/** What the monorail keeps in the state, and what the player asks of it (design: MONORAIL.md). Types only. */
import type { Stack } from "../types.ts";

/** A side of a tile: 0 +x, 1 +y, 2 -x, 3 -y. Its bit in `links` is `1 << side`. */
export type Side = 0 | 1 | 2 | 3;

/** One tile of track, by "x,y" in `Mono.track`. */
export interface MonoTile {
  /** The level of the map the line stands at (its lower end, on a climb): the ground's own, or above it. */
  h: number;
  /** The sides the line goes out by: bits of `Side`. Its neighbour there always has the opposite bit. */
  links: number;
  /** The line climbs one level towards this side. Then `links` is that side and the opposite one. */
  up?: Side;
  /** The station the tile belongs to: it goes only with it. */
  station?: number;
}

/**
 * A signal stands on the edge between its tile and the neighbour at `side`, which it cuts into two sections. A train
 * that leaves the tile by `side` obeys it; one that comes the other way is refused, or obeys it too with `both`.
 * `block`: the whole section behind it must be empty. `path`: only the way of the train through that section.
 */
export interface MonoSignal {
  side: Side;
  kind: "block" | "path";
  both?: true;
}

/**
 * `station`: 3 by 2 tiles, in a storage quarter. `stop`: 2 by 2, in a mine, a harvest, a farm or a craft quarter. `depot`: 3 by
 * 2, on the ground, away from the quarters: trains are built and kept there. Its line opens at i = 2 only.
 */
export type StationKind = "station" | "stop" | "depot";

export interface MonoStation {
  id: number;
  kind: StationKind;
  name: string;
  /** The quarter (`Placed.id`) whose goods it loads and unloads; 0 for a depot. */
  of: number;
  /** Its first tile, and its quarter turns: tile (i, j) is (x, y) + (i, j) turned; the line runs over j = 0. */
  x: number;
  y: number;
  turn: Side;
  /** The level of the ground under it; the line is `DECK_LEVELS` above, or on it in a depot. */
  level: number;
  /** The second platform of the station of this number: it has no name of its own, no stop names it, and it goes with it. */
  with?: number;
}

/** Places of a wagon: each holds one stack of one thing. */
export const PLACES = 2;
/** In `take`, a place for whatever the quarter offers. */
export const ANY = "any";
/** Goods the mayor names at a stop. */
export const SLOTS = 4;

/** What a train does at a station, in this order: it leaves what the quarter takes, loads, waits, goes. */
export interface MonoOrder {
  station: number;
  /**
   * What it loads there: a thing (or `ANY`) for each place of the train, in order, at most as many as the longest train
   * has; a shorter list starts again. Or all the quarter offers, or nothing.
   */
  take: string[] | "all" | "none";
  /** It leaves its load there (never what `take` names one by one). */
  drop: boolean;
  /** It goes when the work is done, when it is full, or after `seconds`. */
  until: "done" | "full" | "time";
  seconds?: number;
}

/** A line: the stops its trains make, one after the other, again and again. */
export interface MonoLine {
  id: number;
  name: string;
  /** Its colour: a number the page reads (`LINE_COLOURS` of them). */
  colour: number;
  orders: MonoOrder[];
}
export const LINE_COLOURS = 8;

export interface MonoTrain {
  id: number;
  name: string;
  /** Freight wagons between its two engines. */
  wagons: number;
  /** The line it runs on. None: it goes back to a depot. */
  line?: number;
  /** It is called back to a depot, and stays there. */
  home?: true;
  /** It goes to a depot to turn round: its stop cannot be reached the way it stands. */
  turn?: true;
  /** The depot it stands in: then `tiles` is empty. */
  depot?: number;
  /** The tiles from behind its tail to the end of its way. */
  tiles: string[];
  /** Where its head is, in tiles along `tiles` (3.5: on the edge between tiles 3 and 4). Past the last tile while it goes into a depot. */
  at: number;
  /** The index up to which the track is its own. */
  clear: number;
  speed: number;
  /** One stack a place at most (`PLACES` a wagon). */
  cargo: Stack[];
  /** The order of its line it follows, or carries out while `waiting`. */
  order: number;
  waiting: boolean;
  /** Seconds at the stop, or held at a signal. */
  waited: number;
  /** Pieces it may move now (loading speed). */
  acc: number;
  /** The player holds it where it is. */
  held?: true;
  why?: MonoWhy;
  /** The train that is in its way, when it is held at a signal. */
  by?: number;
  /** At a stop: the goods it came with, which it does not load again there. */
  came?: string[];
}

export type MonoWhy = "no_line" | "no_orders" | "no_way" | "signal" | "stuck" | "no_goods" | "stores_full" | "held";

export interface Mono {
  track: Record<string, MonoTile>;
  /** By the tile they stand on. */
  signals: Record<string, MonoSignal>;
  stations: MonoStation[];
  trains: MonoTrain[];
  lines: MonoLine[];
}

/** `settings.mono` of the rules. Absent: no monorail. */
export interface MonoSettings {
  /** The research that opens it. */
  needs: string;
  /** Prices: a tile on the ground, one above it, a signal, a station, a stop, a depot, an engine pair, a wagon. */
  ground: Stack[];
  raised: Stack[];
  signal: Stack[];
  station: Stack[];
  stop: Stack[];
  depot: Stack[];
  train: Stack[];
  wagon: Stack[];
  maxWagons: number;
  /** Pieces a wagon holds; pieces moved a second at a station. */
  wagonCap: number;
  loadRate: number;
  /** Tiles a second. */
  speed: number;
  /** Tiles between a quarter and its station, at most; stations a quarter may have. */
  reach: number;
  perQuarter: number;
  /** Tiles between a depot and any quarter, at least. */
  depotAway: number;
  /** Pieces of each thing a workshop holds at least at its input, in a quarter with a stop: what a train leaves there. Absent: its own cap. */
  stopStock?: number;
  /** How many times more waits at the posts of a quarter for what a train picks up there by name. Absent: 1. */
  quayStock?: number;
}

/** How the player wants a new line: on the ground, up on its pylons, or as it comes. */
export type MonoLevel = "auto" | "ground" | "high";

/** One tile of a plan: what it becomes (its new links joined to those it has). */
export interface MonoStep {
  key: string;
  tile: MonoTile;
}

export type MonoOp =
  | { op: "track"; steps: MonoStep[] }
  /** `earth`: the levels the ground had before the line moved it, given back (undo). */
  | { op: "erase"; tiles: string[]; earth?: [number, number, number | null][] }
  | { op: "signal"; key: string; signal: MonoSignal | null }
  /** Several at once (a line of signals): all or none. */
  | { op: "signals"; set: { key: string; signal: MonoSignal }[] }
  | { op: "depot"; x: number; y: number; turn: Side; name?: string }
  /** `two`: two platforms, their crossover, their signals, a way in and a way out (yard.ts). */
  | { op: "station"; of: number; x: number; y: number; turn: Side; name?: string; two?: true }
  | { op: "removeStation"; id: number }
  | { op: "rename"; what: "station" | "train" | "line"; id: number; name: string }
  /** A new train, in a depot. */
  | { op: "train"; depot: number; wagons: number; line?: number }
  /** Another number of wagons: in a depot only. */
  | { op: "wagons"; id: number; wagons: number }
  | { op: "removeTrain"; id: number }
  | { op: "newLine"; name?: string; orders?: MonoOrder[] }
  | { op: "removeLine"; id: number }
  /** The stops of a line, for all its trains. */
  | { op: "orders"; id: number; orders: MonoOrder[] }
  /** Puts a train on a line; null: on none. */
  | { op: "assign"; id: number; line: number | null }
  /** Calls a train back to a depot, or sends it out again. */
  | { op: "home"; id: number; home: boolean }
  | { op: "hold"; id: number; held: boolean };
