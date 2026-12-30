/** Trade with the neighbour villages: the types (documents/refonte-ages/commerce.md). */
import type { Point, Stack, Why } from "../types.ts";

export interface TradeTrip {
  /** Game seconds: when the merchant left, and when it is back. */
  out: number;
  back: number;
  /** What it brings; what finds no room stays in it. */
  load: Stack[];
  /** The citizen on the road. */
  who?: number;
}

/** A route of a trading post (`Placed.trade`). */
export interface TradeRoute {
  village: string;
  /** Merchants asked for; 0: the route is closed. */
  workers: number;
  /** Limits set by hand; an item not there follows `pileLimit`. */
  limits?: Record<string, number>;
  /** Pieces of each wanted good the merchant never takes (absent: `settings.trade.keep`). */
  keep?: number;
  /** Set by the player: the mayor never changes it. */
  hand?: true;
  trips?: TradeTrip[];
}

export interface RouteView {
  village: string;
  name: string;
  /** The door of its trading house. */
  at: Point;
  linked: boolean;
  /** Length in tiles (one way) and time of a whole trip (`seconds`, there and back). 0 when not linked. */
  tiles: number;
  seconds: number;
  wants: Stack[];
  gives: Stack[];
  workers: number;
  most: number;
  limits: { item: string; limit: number; auto: boolean; have: number }[];
  perMin: Stack[];
  why: Why | null;
}

export interface Trader {
  x: number;
  y: number;
  turn: number;
  loaded: boolean;
  post: number;
  village: string;
}

/** `rules.settings.trade`. Absent: the villages send their gifts as before. */
export interface TradeSettings {
  keep: number;
  /** Merchants at most on a route, and at a trading post. */
  most: number;
  postMost: number;
  /** Tiles a second on a dirt path, and the seconds spent at the village. */
  speed: number;
  stay: number;
}

/** The actions and events of trade (part of those of the world, types/world.ts). */
export type TradeAction =
  | { type: "traceRoad"; id: string }
  | { type: "tradeRoute"; id: number; village: string; workers: number; limits?: Record<string, number | null>; keep?: number; mayor?: true };
export type TradeEvent =
  | { type: "roadTraced"; id: string; tiles: number }
  | { type: "tradeBack"; id: number; village: string; got: Stack[] };
