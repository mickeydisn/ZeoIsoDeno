/**
 * How much each wish of the mayor is worth, all in the same measure as the needs of its people (daily.ts): a share of
 * the time of all. The wishes are done from the most to the least worth, so what weighs on the town today comes first,
 * beside the goal of the age.
 */
import { HABITS } from "../know/habits.ts";
import type { Link } from "../know/outlook.ts";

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
  /** More people while nobody is free: two more hands count the more, the fewer there are; less while food is short (`unfed`). */
  arms: (free: number, people: number, unfed: number) => Math.min(HABITS.wish.armsMost, 0.14 * Math.max(1, HABITS.wish.armsFew / Math.max(1, people))) * (1 - upTo(free, 6)) * (1 - upTo(unfed, HABITS.know.unfedMost)),
  /** Food made before anybody is hungry; `thin`: what lacks of it, from 0 to 1. */
  food: (thin: number) => 0.2 * thin,
  /** What holds the age back (forecast.ts); `late`: the part of its time that could be saved. New places want hands: `free` people. */
  late: (late: number, link: Link, free: number) => 0.16 * late * (["nobody_makes", "research", "places", "spent"].includes(link.cause) ? hands(free) : 1),
  /** What many others wait for before they can even begin (`holds` of them): nearly as much as the quest in hand. */
  key: (holds: number) => holds < 3 ? 0 : 0.14 + 0.14 * upTo(holds, 10),
  /** Those who make it stand and nothing came of them for ten minutes. */
  still: () => 0.2,
  /** Places for a thing; `lack`: what lacks of them, from 0 to 1. */
  room: (lack: number) => 0.04 + 0.08 * lack,
  carriers: (x: Pressures) => 0.03 + 0.06 * x.carriers,
  /** `dry`: the share of the time a workshop waited for what the reserves hold. */
  larder: (dry: number) => 0.03 + 0.06 * upTo(dry, 0.6),
  /** `still`: people at machines that stand without power. */
  power: (still: number) => 0.045 + 0.135 * upTo(still, 6),
  trade: () => 0.04,
  /** The quests after the one in hand; `order`: how far down the list, from 0 to 1. The longer that one lasts, the more the next ones are worth: the hands that are free go on with them. */
  next: (order: number, free: number, x: Pressures) => 0.03 + (0.05 + 0.1 * upTo(x.told, 600)) * (1 - order) * hands(free),
  work: (x: Pressures) => 0.02 + 0.08 * upTo(x.aged, 2 * HALF_HOUR),
  comfort: () => 0.028,
  studies: () => 0.02,
  transport: () => 0.026,
  /** Beside the quest in hand, over most of what is late: it carries for the whole age. */
  trains: (first: boolean) => first ? 0.32 : 0.12,
  /** A line between two quarters of the city: it spares carriers, nothing waits for it. */
  shuttle: () => 0.05,
  /** A far mine for what no deposit near gives; `short`: the city has next to none, or it holds the age back. */
  hamlet: (short: boolean) => short ? 0.34 : 0.14,
  feast: () => 0.015,
  light: () => 0.01,
  square: () => 0.009,
  /** A street or a quarter that serves nothing: it frees ground and gives back its pieces. */
  tidy: () => 0.012,
  /** `lack`: how empty the reserves are of what the nursery makes grow. */
  trees: (lack: number) => 0.005 + 0.045 * lack,
};
