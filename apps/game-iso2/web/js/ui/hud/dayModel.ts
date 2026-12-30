/** The day as the player reads it: its parts, the one of now, what comes next. Pure. */
import type { DayInfo } from "../../../../../../libs/web/gameUi/day/dayText.ts";

export type PartId = "night" | "day" | "meal" | "dusk";
export interface DayPart {
  id: PartId;
  /** What the people do meanwhile. */
  says: string;
  from: number;
  to: number;
}

const FULL = 24;
const wrap = (hour: number): number => ((hour % FULL) + FULL) % FULL;
/** "7h05" */
export const hourShort = (hour: number): string => {
  const all = Math.floor(wrap(hour) * 60 + 1e-6);
  return `${Math.floor(all / 60)}h${String(all % 60).padStart(2, "0")}`;
};

/** The parts of the day, the meal over the day; `rhythm` absent: this game has no hours for its people. */
export function dayParts({ rise, set, rhythm }: DayInfo["clock"]): DayPart[] {
  if (!rhythm) return [{ id: "day", says: "Il fait jour", from: rise, to: set }, { id: "night", says: "Il fait nuit", from: set, to: rise }];
  const bed = wrap(rhythm.bed);
  return [
    { id: "night", says: "Ils dorment, presque rien ne se fabrique", from: bed, to: rise },
    { id: "day", says: "Il fait jour, ils travaillent", from: rise, to: set },
    { id: "meal", says: "Ils vont manger, puis retournent travailler", from: rhythm.meal[0], to: rhythm.meal[1] },
    { id: "dusk", says: "Il fait noir, mais ils sont debout", from: set, to: bed },
  ];
}

const holds = (p: DayPart, hour: number): boolean => p.from <= p.to ? hour >= p.from && hour < p.to : hour >= p.from || hour < p.to;

/** The part of now: the meal before the day it is in. */
export function partNow(parts: DayPart[], hour: number): DayPart {
  const now = parts.filter((p) => holds(p, hour));
  return now.find((p) => p.id === "meal") ?? now[0] ?? parts[0];
}

export const PART_NAME: Record<PartId, string> = { night: "Nuit", day: "Jour", meal: "Repas", dusk: "Soirée" };
const COMES: Record<PartId, string> = { night: "Coucher", day: "Lever du jour", meal: "Repas", dusk: "Tombée de la nuit" };

/** "Repas dans 2h10" */
export function nextPart(parts: DayPart[], hour: number, simple = false): string {
  const next = parts.map((p) => ({ p, left: wrap(p.from - hour) || FULL })).sort((a, b) => a.left - b.left)[0];
  return `${simple && next.p.id === "night" ? COMES.dusk : COMES[next.p.id]} dans ${hourShort(next.left)}`;
}
