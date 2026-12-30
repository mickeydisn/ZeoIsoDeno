/**
 * A wish of the mayor: something the city would be better for, what it is worth (worth.ts), and how to have it. A file
 * of this folder gives the wishes of one subject from the same view of the city (`Round`); list.ts puts them together.
 * To add an idea: one file here, one line there.
 */
import type { Act } from "../act/option.ts";
import type { Need } from "../know/daily.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Needs } from "../lever/needs.ts";
import type { Pressures } from "./worth.ts";

/** What a wish is about: the decisions read this, never the words of `why`. */
export type Topic = "quest" | "next" | "bridge" | "fire" | "monument" | "beds" | "room" | "food" | "better" | "late" | "trade" | "carriers" | "power" | "comfort" | "transport" | "studies" | "feast" | "light" | "nursery" | "square" | "larder" | "city" | Need["kind"];

export interface Wish {
  topic: Topic;
  /** Its name in the journal and in the memory. */
  why: string;
  /** The thing it brings, for one that lacks. */
  item?: string;
  /** Share of the time of all it is worth (worth.ts). */
  worth: number;
  /** Looked for only when its turn comes: it takes time to find. */
  act: () => Act | null;
}

/** The wishes whose worth is a measure: it falls when what was done helped (know/lessons.ts). */
const MEASURED = new Set<Topic>(["beds", "food", "room", "late", "carriers", "nursery", "site", "study", "input", "plants", "full", "far", "haul", "detour", "hunger", "comfort"]);

/** The name under which a wish is weighed from one round to the next; undefined: its worth is not a measure. */
export const weighed = (w: Pick<Wish, "topic" | "why" | "item">): string | undefined => MEASURED.has(w.topic) ? `${w.topic} ${w.item ?? (w.topic === "late" ? "" : w.why)}` : undefined;

/** The city as all the wishes of one round see it. */
export interface Round {
  k: Knowledge;
  /** What answers the needs, brings a thing that lacks, or feeds the city. */
  needs: Needs;
  people: number;
  /** People on their way, and the beds that stand or are ordered. */
  coming: number;
  beds: number;
  /** People the city should have beds for by now, while hands lack (0: nobody more is wanted). */
  soon: number;
  x: Pressures;
}

export type Wisher = (r: Round) => Generator<Wish>;
