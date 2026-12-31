/** Trade with the neighbour villages: the types (documents/refonte-ages/commerce.md). */
import type { Point, Stack, Why } from "../types.ts";
import type { OutpostSize } from "../types/world.ts";

export interface TradeTrip {
  /** Game seconds: when the merchant left, and when it is back. */
  out: number;
  back: number;
  /** What it brings; what finds no room stays in it. */
  load: Stack[];
  /** The citizen on the road. */
  who?: number;
  /** The exchange it goes for (`dealKey`). */
  deal?: string;
}

/** The merchants a trading post sends to a village (`Placed.trade`). What they exchange is set for the village (`DealSet`). */
export interface TradeRoute {
  village: string;
  /** Merchants asked for; 0: none goes, asked by the player. */
  workers: number;
  /** Set by the player: the mayor never changes it. */
  hand?: true;
  trips?: TradeTrip[];
  /** The exchange of the last trip (`dealKey`): the next one is taken in turn. */
  last?: string;
  /** A train serves the village (`servedByTrain`): no merchant leaves and no place is counted. */
  rail?: true;
}

/** How an exchange is set (`NeighbourState.deals`). A number not there follows the rules (`settings.trade.stacks`). */
export interface DealSet {
  on?: boolean;
  /** Pieces of the good given that always stay in the reserves. */
  keep?: number;
  /** Pieces of the good received the reserves may hold at most. */
  limit?: number;
  hand?: true;
}

export interface DealView {
  key: string;
  /** For one trip: the size of the outpost and the rank of the village counted. */
  want: Stack;
  give: Stack;
  /** Open to the player: its outpost is large enough. Else the size it asks for. */
  size: OutpostSize;
  open: boolean;
  on: boolean;
  keep: number;
  limit: number;
  /** Neither number was changed. */
  auto: boolean;
  /** In the reserves now. */
  haveWant: number;
  haveGive: number;
  why: Why | null;
}

/** Who makes the trips. */
export type Carrier = "none" | "foot" | "train";

export interface OutpostView {
  id: string;
  name: string;
  text: string;
  /** The door of its trading house. */
  at: Point;
  size: OutpostSize;
  /** The largest it can become: 3, or less where the ground has no room. */
  most: OutpostSize;
  /** Its route was paid. */
  open: boolean;
  /** One walks there from the city, or from the post asked about. */
  linked: boolean;
  /** The price of the route, what the reserves and the bag hold of it, and why it cannot be opened now. */
  price: Stack[];
  noOpen: Why | null;
  /** The next size: its price and why not now. Null: it is as large as it gets. */
  grow: { price: Stack[]; why: Why | null } | null;
  /** One way in tiles, and there and back in seconds; 0 when not linked. */
  tiles: number;
  seconds: number;
  deals: DealView[];
  by: Carrier;
  /** The steps of the train: the station of the outpost, the line, the trains on it. */
  rail: { station: number | null; line: number | null; trains: number };
  /** The trading posts that send merchants, those asked for, on the road, and seconds before the next is back. */
  posts: { id: number; workers: number; hired: number; away: number; next: number | null }[];
  /** Why nothing moves, or null. */
  why: Why | null;
}

/** Where an outpost stands, for the rules (`WorldView.outpostAt`). */
export interface OutpostPlace {
  at: Point;
  door: Point;
  /** The largest size its ground can take. */
  most: OutpostSize;
  /** The tiles kept for it at that size, and those of them where something will stand: a road goes round those. */
  plot: ReadonlySet<string>;
  solid: ReadonlySet<string>;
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
  /** Stacks (`STORE_STACK`) of each good an exchange keeps at home, and accepts at most, until the player says otherwise. */
  stacks: number;
  /** Merchants at most on a route, and at a trading post. */
  most: number;
  postMost: number;
  /** What a village gives more, as a share of its goods: for each of its ranks, and for the choice "craft". */
  rankMore: number;
  craftMore: number;
  /** Tiles a second on a dirt path, and the seconds spent at the village. */
  speed: number;
  stay: number;
  /** The age from which an outpost may grow, and the price of the sizes 2 and 3. */
  growFrom: number;
  grow: Stack[][];
  /** Seconds after the last train during which the merchants stay home. */
  railRest: number;
}

/** The actions and events of trade (part of those of the world, types/world.ts). */
export type TradeAction =
  /** Pays the route to the village `id` and lays its road; paid already, lays again what lacks. */
  | { type: "openRoute"; id: string }
  | { type: "growOutpost"; id: string }
  /** `null`: back to the number of the rules. */
  | { type: "setDeal"; village: string; deal: string; on?: boolean; keep?: number | null; limit?: number | null; mayor?: true }
  | { type: "tradeRoute"; id: number; village: string; workers: number; mayor?: true }
  /** Makes, or sets again, the line of trains between the station of the outpost and one of a storage quarter. */
  | { type: "tradeLine"; id: string; from: number };
export type TradeEvent =
  | { type: "roadTraced"; id: string; tiles: number }
  | { type: "outpostGrew"; id: string; size: OutpostSize }
  | { type: "tradeBack"; id: number; village: string; got: Stack[] };
