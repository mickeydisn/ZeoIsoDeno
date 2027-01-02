/**
 * What « La Fonderie » is made of: parcels (a thing, its wrap, paint, stamp, ribbon and pep), the doors that want them
 * so, the pieces of the tracks that carry, throw and change them, and the orders of an arena. Types and constants only.
 */
import type { Grid } from "../walk.ts";
import type { Look } from "./looks.ts";

/** The four ways: +x, +y, -x, -y. */
export type Dir = 0 | 1 | 2 | 3;
export type Turn = -1 | 0 | 1;
export type Wrap = "crate" | "barrel" | "sack";
/** Paints add up: 1 red, 2 blue, 4 yellow (3 purple, 5 orange, 6 green, 7 black). 0: bare. */
export type Paint = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** What the stations use up. An emptied wrap is the same thing as a new one: it may be packed again. */
export type Supply = Wrap | "water" | "red" | "blue" | "yellow" | "ink" | "ribbon";
export const SUPPLIES: readonly Supply[] = ["crate", "barrel", "sack", "water", "red", "blue", "yellow", "ink", "ribbon"];
/** A thing of the recipes of the game, or a supply on its way to a station (then `item` is "@" + the supply, and no wrap). */
export interface Parcel {
  item: string;
  wrap?: Wrap;
  paint: Paint;
  stamp: boolean;
  ribbon: boolean;
  /** Covered in mud: to be washed. */
  dirty?: boolean;
  /** Another thing tied on top of it by a `join` station. */
  with?: string;
  /** Its excitement, 0 to 100: won on the tricks of the track, lost on the flat. */
  pep: number;
}
/** How a door wants a parcel. What is not said is not looked at; `wrap: null`: unwrapped. */
export interface Want { item: string; wrap?: Wrap | null; paint?: Paint; stamp?: boolean; ribbon?: boolean; /** Another thing tied to it. */ with?: string; /** Washed. */ clean?: boolean; pep?: number; /** What the track that leads here must give, by its test ride. */ ride?: Partial<Record<Measure, Limit>> }
export type Measure = "thrill" | "strength" | "sick";
export interface Limit { min?: number; max?: number }

/** source: hands raw things out. depot: hands a supply out. burner: takes any supply. shop: 1 to 3 things in, one out. goal: the great work. box: takes all, hands on what its game puts in its ways out. */
export type Kind = "source" | "depot" | "burner" | "shop" | "goal" | "other" | "box";
export interface Machine {
  kind: Kind;
  /** The kind of the quarter; "gate" or "kiosk": one free tile, with no building drawn by the arena (the view draws one). */
  target: string;
  cells: number[];
  top: number;
  /** Of a shop: what it is called and what one turn of work takes. */
  name?: string;
  seconds?: number;
  /** Finished, waiting for the way out. */
  ready: number;
  /** Seconds of work left; 0: none. */
  left: number;
  made: number;
}
/** A way in or out of a building, on the tile beside it. */
export interface Port {
  m: number;
  cell: number;
  /** From the tile to the building. */
  toward: Dir;
  out: boolean;
  /** Out: the parcel handed out (a mould, copied). In: what it wants (`any`: a burner). */
  gives?: Parcel;
  wants?: Want | "any";
  /** In: how many are inside, waiting for the others. */
  held: number;
  /** Seconds before it hands out again. */
  wait: number;
  /** The order it belongs to; -1: open from the start, for all. */
  order: number;
  /** In, of a box: any thing may come, whatever it wants. */
  open?: boolean;
  /** Of a box: what came in and waits, or what waits to go out. */
  queue?: Parcel[];
}

/** Tricks, and the stations, each one piece of a track. */
export type Trick = "slide" | "drop" | "dive" | "hill" | "twist" | "launch" | "jump" | "loop" | "bigloop";
/** What only helps: a steep chain, an elevator, a brake. */
export type Help = "lift" | "elevator" | "brake";
export type Station = "wash" | "join" | "unwrap" | "pack" | "paint" | "stamp" | "ribbon";
export type Make = "belt" | Trick | Help | Station;
export const TRICKS: readonly Trick[] = ["slide", "drop", "dive", "hill", "twist", "launch", "jump", "loop", "bigloop"];
/** Tiles each piece is long, when not one: it stands on the first, the next piece comes right after the last. */
export const SPAN: Partial<Record<Make, number>> = { drop: 2, dive: 3, lift: 2, hill: 3, twist: 4, loop: 3, bigloop: 5, jump: 3 };
export const spanOf = (make: Make): number => SPAN[make] ?? 1;
/** How high, in levels over their foot, the figures reach. */
export const REACH: Partial<Record<Make, number>> = { hill: 3, twist: 4, loop: 8, bigloop: 11 };
/** The steep pieces, and the levels each goes down from end to end (less than 0: up). */
export const FALL: Partial<Record<Make, number>> = { slide: 2, drop: 4, dive: 8, lift: -4, elevator: -2 };
/** Levels one storey of elevator takes up; one stacks them. */
export const STEP = 2;
/** Whether one goes head down on it. */
export const turnsOver = (make: Make): boolean => make === "twist" || make === "loop" || make === "bigloop";
export const fallOf = (make: Make): number => FALL[make] ?? 0;
/** The same of a piece as it stands: an elevator goes up as far as it is stacked. */
export const fallFor = (q: Piece): number => q.make === "elevator" ? -(q.up ?? STEP) : fallOf(q.make);
export const STATIONS: readonly Station[] = ["wash", "join", "unwrap", "pack", "paint", "stamp", "ribbon"];
/** One piece: its tile, its height in levels of the ground. One longer than a tile (SPAN) goes straight on from it. A steep piece (FALL) starts at this height: the next one is so many levels lower. */
export interface Piece {
  cell: number;
  h: number;
  make: Make;
  /** Of a piece that climbs: no chain pulls there, a wagon needs the speed to get up. */
  free?: boolean;
  /** It belongs to a section of the ground (`Section.id`): not to be changed, moved nor paid for. */
  fixed?: number;
  /** Of an elevator: the levels it takes up. */
  up?: number;
  /** Of a station that uses a supply: what it has in store, in the order it came (most: STOCK). */
  stock?: Supply[];
  /** Of `join`: the things waiting to be tied on, in the order they came (most: STOCK). */
  extras?: string[];
  /** 1, 2, 3: the three tiles of one wide curve. */
  arc?: 1 | 2 | 3;
  /** Of the last piece of a track not finished: the way it leads out, if not straight on. */
  face?: Dir;
  /** Of `unwrap`: emptied wraps waiting to leave by a track of their own (most: STOCK; full, it stops). */
  waste?: Wrap[];
}
/** On a track, `at`: 0 to path.length, the piece is floor(at). `v`: tiles a second. */
export interface Rider { parcel: Parcel; at: number; v: number; /** The last trick made and the piece it was on. */ trick?: Trick; on?: number; /** Sent over a track no wagon gets to the end of: how long it has been rolling since it stopped, seconds. */ trial?: number; /** Of its piece: the station or the trick is done. */ done?: number }
/** Where a track starts: a way out, or the side of an `unwrap` station of another track (the emptied wraps). Port -1: nowhere (`first` says which way it begins). */
export type From = { port: number } | { track: number; piece: number };
/** Where it ends: a way in, or the side of a station of another track, which it supplies. */
export type To = { port: number } | { track: number; piece: number };
/** A bit of track laid with the ground, that a track may go through: sections.ts. `both`: from either end. */
export interface Section { id: number; name: string; sign: string; color: number; /** The way one goes in. */ first: Dir; path: Piece[]; both: boolean }
/** Whether a track comes from nowhere. */
export const isLoose = (t: Pick<Track, "from">): boolean => "port" in t.from && t.from.port < 0;
/** What a loose track carries: nothing yet, so anything. */
export const ANY = "*";
export interface Track {
  id: number;
  /** Of a track that comes from nowhere (a loose bit of line, a section drawn on its own): the way it begins. */
  first?: Dir;
  from: From;
  /** Undefined: it ends in the open. */
  to?: To;
  path: Piece[];
  /** Its colours and style; undefined: as drawn. */
  look?: Look;
  riders: Rider[];
  /** The pep of the last parcel that got to its door. */
  lastPep?: number;
  /** Why what comes first does not go in, in French, short; "": all is well. Written by the run. */
  stuck: string;
  /** The piece where it is stuck. */
  stuckAt: number;
  /** The last thing lost on it: why, where, and until when it is still said. */
  lost?: { why: string; piece: number; until: number };
}
/** An order: bring `inputs` into the shop, in the state each door wants, and its product to the great work. */
export interface Order {
  n: number;
  title: string;
  /** What is new in it, one French sentence; "" if nothing. */
  teaches: string;
  shop: number;
  /** A second shop the product goes through; undefined: straight to the great work. */
  then?: number;
  /** Its ports, for the view to frame. */
  ports: number[];
  /** The way in of the great work that counts it. */
  goal: number;
  wanted: number;
  got: number;
  /** The mean pep of what was delivered, and what the second star asks. */
  pep: number;
  star: number;
  /** open: being played. done: served. shut: to come. */
  state: "shut" | "open" | "done";
  /** The best pep star was won. */
  wild: boolean;
  /** Of a sector of the map: the mean pep of its third star. */
  top?: number;
}
export interface Plant {
  /** Within a fence: the only tiles one may build on. */
  yard?: ReadonlySet<number>;
  grid: Grid;
  machines: Machine[];
  /** By tile: the building on it. */
  house: Map<number, number>;
  ports: Port[];
  /** By tile: the port there. */
  portAt: Map<number, number>;
  tracks: Track[];
  sections?: Section[];
  nextId: number;
  orders: Order[];
  /** Orders served in earlier arenas, 0 to RANKS: only the money of an order served grows with it. */
  rank: number;
  time: number;
  delivered: number;
  /** All the money ever had; what the tracks standing now cost is taken off it (money.ts). */
  earned: number;
  /** Times of the last deliveries, one minute. */
  last: number[];
  /** What happened since the view last looked; the view empties it. */
  events: Event3[];
  /** Pieces that come with an order, by its number, in place of the rule of picks.ts; and what an order is called there (none: « commande »). */
  locks?: Partial<Record<Make, number>>;
  called?: string;
}
/** For the sparkles, the sounds and the words. `track`/`piece` or `port` say where. */
export interface Event3 { what: "station" | "trick" | "enter" | "made" | "delivered" | "order" | "refused" | "boom" | "fall"; track?: number; piece?: number; /** Where along the track a thing was lost. */ at?: number; port?: number; make?: Make }

/** Levels a track may stand over its ground; levels between two on one tile. */
export const HIGH = 16, CLEAR = 2, JUMP = 3, STOCK = 4, RANKS = 8;
/** Pep each trick gives; the same one twice in a row gives half. Going down one level: `DROP`. Each flat tile: -`CALM`. */
export const THRILL: Record<Trick, number> = { slide: 14, drop: 20, dive: 32, hill: 10, twist: 28, launch: 12, jump: 24, loop: 30, bigloop: 45 };
export const DROP = 6, CALM = 0.5;
export const MAKE_NAMES: Record<Make, string> = {
  belt: "Rails", slide: "Toboggan", drop: "Grande chute", dive: "Chute libre", hill: "Bosse", twist: "Vrille", lift: "Montée raide", elevator: "Élévateur", brake: "Frein", launch: "Lanceur", jump: "Trampoline", loop: "Petit looping", bigloop: "Grand looping",
  wash: "Laveuse", join: "Assembleuse", unwrap: "Déballeuse", pack: "Emballeuse", paint: "Peinture", stamp: "Tampon", ribbon: "Ruban",
};
export const SUPPLY_NAMES: Record<Supply, string> = { crate: "Caisses", barrel: "Tonneaux", sack: "Sacs", water: "Eau", red: "Rouge", blue: "Bleu", yellow: "Jaune", ink: "Encre", ribbon: "Ruban" };
export const PAINT_HEX: readonly string[] = ["#c79a62", "#e2483d", "#3f7fe8", "#8a4fd0", "#f5c92f", "#f08a2c", "#46b457", "#35313d"];
export const PAINT_NAMES: readonly string[] = ["sans peinture", "rouge", "bleu", "violet", "jaune", "orange", "vert", "noir"];
