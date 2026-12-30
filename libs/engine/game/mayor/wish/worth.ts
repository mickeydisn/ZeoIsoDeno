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

const upTo = (n: number, most: number) => Math.min(1, Math.max(0, n / most));
const W = HABITS.worth;
/** A plain [base]; [base, span]; [base, span, full at] of what is measured. */
const flat = ([base]: number[]) => base;
const rising = ([base, span, full = 1]: number[], n: number) => base + span * upTo(n, full);

/** From a quarter with nobody free to one with a score of them. */
const hands = (free: number) => rising(W.hands, free);

export const WORTH = {
  fire: () => flat(W.fire),
  /** The quest in hand: all the others wait behind it. */
  quest: (x: Pressures) => rising(W.quest, x.told),
  beds: (x: Pressures) => rising(W.beds, x.beds),
  /** More people while nobody is free: two more hands count the more, the fewer there are; less while food is short (`unfed`). */
  arms: (free: number, people: number, unfed: number) => Math.min(HABITS.wish.armsMost, W.arms[0] * Math.max(1, HABITS.wish.armsFew / Math.max(1, people))) * (1 - upTo(free, W.arms[1])) * (1 - upTo(unfed, HABITS.know.unfedMost)),
  /** Food made before anybody is hungry; `thin`: what lacks of it, from 0 to 1. */
  food: (thin: number) => flat(W.food) * thin,
  /** What holds the age back (forecast.ts); `late`: the part of its time that could be saved. New places want hands: `free` people. */
  late: (late: number, link: Link, free: number) => flat(W.late) * late * (["nobody_makes", "research", "places", "spent"].includes(link.cause) ? hands(free) : 1),
  /** What many others wait for before they can even begin (`holds` of them): nearly as much as the quest in hand. */
  key: (holds: number) => holds < W.key[3] ? 0 : rising(W.key, holds),
  /** Those who make it stand and nothing came of them for ten minutes. */
  still: () => flat(W.still),
  /** Places for a thing; `lack`: what lacks of them, from 0 to 1. */
  room: (lack: number) => rising(W.room, lack),
  carriers: (x: Pressures) => rising(W.carriers, x.carriers),
  /** `dry`: the share of the time a workshop waited for what the reserves hold. */
  larder: (dry: number) => rising(W.larder, dry),
  /** `still`: people at machines that stand without power. */
  power: (still: number) => rising(W.power, still),
  trade: () => flat(W.trade),
  /** The quests after the one in hand; `order`: how far down the list, from 0 to 1. The longer that one lasts, the more the next ones are worth: the hands that are free go on with them. */
  next: (order: number, free: number, x: Pressures) => W.next[0] + (W.next[1] + W.next[2] * upTo(x.told, W.next[3])) * (1 - order) * hands(free),
  work: (x: Pressures) => rising(W.work, x.aged),
  comfort: () => flat(W.comfort),
  studies: () => flat(W.studies),
  transport: () => flat(W.transport),
  /** Beside the quest in hand, over most of what is late: it carries for the whole age. */
  trains: (first: boolean) => W.trains[first ? 1 : 0],
  /** A line between two quarters of the city: it spares carriers, nothing waits for it. */
  shuttle: () => flat(W.shuttle),
  /** A far mine for what no deposit near gives; `short`: the city has next to none, or it holds the age back. */
  hamlet: (short: boolean) => W.hamlet[short ? 1 : 0],
  feast: () => flat(W.feast),
  light: () => flat(W.light),
  square: () => flat(W.square),
  /** A street or a quarter that serves nothing: it frees ground and gives back its pieces. */
  tidy: () => flat(W.tidy),
  /** The next quarter or street of the city planner (city.ts). */
  city: () => flat(W.city),
  /** `lack`: how empty the reserves are of what the nursery makes grow. */
  trees: (lack: number) => rising(W.trees, lack),
};
