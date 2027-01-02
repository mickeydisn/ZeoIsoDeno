/** What the daily review counts and keeps: the needs, the larder, the note. */
import type { Aside } from "./aside.ts";
import type { Occupancy } from "../see/occupancy.ts";
import type { Survey } from "../see/survey.ts";
import type { Moves } from "../lever/tidy/moves.ts";

/**
 * - `site`: what the mayor builds waits for `item`; `study`: no research runs, the next one waits for `item`;
 * - `place`: the building `trade` finds no place (a quarter for `item`);
 * - `input`: the workshops `trade` wait for `item`; `glut`: the workers of `trade` have made enough;
 * - `full`: the workshops `trade` stop because nobody takes away what they made;
 * - `hunger`: people who found nothing to eat, at what they lose of their pace and of their loads;
 * - `plants`: the posts `trade` wait until `item` grows again; `haul`: those of the quarter `id` carry far what they dug or cut;
 * - `carriers`: they have nothing to carry;
 * - `comfort`: the quarter `id` lacks decor or seats;
 * - `far`: the people walk long to the quarter `id`; `detour`: the way from `id` to `to` is much longer than the straight line;
 * - `move`, `useless`, `idle`: a quarter to put up elsewhere or to take down, a street nobody walks on (rearrange.ts).
 */
export interface Need {
  kind: "site" | "plants" | "haul" | "study" | "place" | "input" | "full" | "glut" | "stuffed" | "carriers" | "comfort" | "hunger" | "far" | "detour" | "move" | "useless" | "idle";
  trade?: string;
  item?: string;
  id?: number;
  to?: number;
  /** Share of the time of all that it cost. */
  share: number;
}

/** How the people of a trade spent their time at their post: at work, full of what nobody took, without what they need. */
export interface TradeTime {
  work: number;
  full: number;
  dry: number;
}

export type Doing = "work" | "walk" | "wait" | "rest" | "free";

/** What the village eats against what it holds and makes, one piece for each mouth in a day. */
export interface Larder {
  /** Those who live there and those who are about to come. */
  mouths: number;
  stock: number;
  /** Pieces in a day of the posts that stand or are ordered. */
  made: number;
  /** Share of the time of all that the hunger to come would cost; 0: the food holds. */
  share: number;
  /** More beds stand empty than a day fills, and the food would not do for them. */
  later: boolean;
  /** What lacks, from 0 to 1, for the common meals to leave something to everybody: more food is made, nobody is kept out. */
  thin: number;
}

/** What is kept with a game that is taken up again. */
export interface DailyNote {
  /** Time of the game of this review, and how many there were. */
  at: number;
  turn: number;
  needs: Need[];
  /** Time of all, by what they did. */
  doing: Record<Doing, number>;
  survey: Survey | null;
  /** What is built, kept and empty inside the streets. */
  ground: Occupancy | null;
  /** The last review at which somebody walked on each tile of path. */
  steps: Record<string, number>;
  /** The longest walks between two places: their ids, and the time walked (shortcuts.ts). */
  trips: [number, number, number][];
  trades: Record<string, TradeTime>;
  /** Pieces one person brought in a minute, at a post that had its matter, averaged over the reviews. */
  yields?: Record<string, number>;
  /** Pieces of each thing the city made in a second. */
  flow: Record<string, number>;
  /** Of those, what the villages gave. */
  bought?: Record<string, number>;
  /** Seconds the people of each quarter waited for carriers. */
  held: Record<number, number>;
  /** Seconds the people of each quarter worked at their posts. */
  worked: Record<number, number>;
  /** What is being taken away, and what was (rearrange.ts). */
  moves: Moves;
  /** Since when a food post stands or is ordered without its people. */
  vacant: Record<string, number>;
  /** The homes whose free beds the mayor closed for lack of food: the beds left open. */
  shut: Record<number, number>;
  /** What was done since: the need, how much it cost then, at which review, and what for it. */
  given: Record<string, { share: number; turn: number; what: string }>;
  /** The answers that did not help a need: another one is tried next. */
  tried: Record<string, string[]>;
  /** The needs for which all was tried, and the review they count again. */
  aside: Record<string, number>;
  /** The wishes put aside since this review, and why (aside.ts). */
  unsure: Record<string, Aside>;
}

/** The needs that are a thing that lacks. */
export const THINGS: ReadonlySet<Need["kind"]> = new Set<Need["kind"]>(["site", "study", "input", "plants"]);

export const needKey = (n: Need): string => [n.kind, n.trade ?? "", n.item ?? "", n.id ?? "", n.to ?? ""].join(" ").trim();
