/**
 * How much each wish of the mayor is worth, all in the same measure as the needs of its people (daily.ts): a share of
 * the time of all. The wishes are done from the most to the least worth, so what weighs on the town today comes first,
 * beside the goal of the age.
 */
import type { Link } from "./outlook.ts";

export interface Pressures {
  /** Seconds the quest in hand has lasted. */
  told: number;
  /** Beds that lack, of those wanted. */
  beds: number;
  /** Seconds since the age began. */
  aged: number;
  /** Carriers that lack, of those wanted. */
  carriers: number;
}

const HALF_HOUR = 1800;
const upTo = (n: number, most: number) => Math.min(1, Math.max(0, n / most));

/** From a quarter with nobody free to one with a score of them. */
const hands = (free: number) => 0.25 + 0.75 * upTo(free, 20);

export const WORTH = {
  fire: () => 1,
  /** The quest in hand: all the others wait behind it. */
  quest: (x: Pressures) => 0.2 + 0.1 * upTo(x.told, HALF_HOUR),
  beds: (x: Pressures) => 0.05 + 0.3 * x.beds,
  /** The beds the great work asks for: before all when its people come later than all the rest, little when they have time. */
  stage: (share: number) => 0.04 + 0.36 * upTo(share - 0.5, 0.5),
  /** More people while nobody is free. */
  arms: (free: number) => 0.14 * (1 - upTo(free, 6)),
  /** Food made before anybody is hungry; `thin`: what lacks of it, from 0 to 1. */
  food: (thin: number) => 0.2 * thin,
  /** What holds the age back (forecast.ts); `late`: the part of its time that could be saved. New places want hands: `free` people. */
  late: (late: number, link: Link, free: number) => 0.16 * late * (["nobody_makes", "research", "places", "spent"].includes(link.cause) ? hands(free) : 1),
  carriers: (x: Pressures) => 0.03 + 0.06 * x.carriers,
  power: () => 0.045,
  trade: () => 0.04,
  /** The quests after the one in hand; `order`: how far down the list, from 0 to 1. */
  next: (order: number, free: number) => 0.03 + 0.05 * (1 - order) * hands(free),
  work: (x: Pressures) => 0.02 + 0.08 * upTo(x.aged, 2 * HALF_HOUR),
  comfort: () => 0.028,
  studies: () => 0.02,
  transport: () => 0.026,
  feast: () => 0.015,
  light: () => 0.01,
  square: () => 0.009,
  /** A street or a quarter that serves nothing: it frees ground and gives back its pieces. */
  tidy: () => 0.012,
  /** `lack`: how empty the reserves are of what the nursery makes grow. */
  trees: (lack: number) => 0.005 + 0.045 * lack,
};
