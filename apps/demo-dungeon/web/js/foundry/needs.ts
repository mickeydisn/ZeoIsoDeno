/**
 * « La Fonderie », what a door asks of the track that leads to it, and how it stands: Frisson, Force and Nausée (measured by
 * the test ride, ride.ts), each a minimum, a maximum or both, and the Pep of the parcel that arrives. Pure.
 */
import type { Ride } from "./ride.ts";
import type { Limit, Measure, Want } from "./types.ts";

export const MEASURES: readonly Measure[] = ["thrill", "strength", "sick"];
export const MEASURE_NAMES: Record<Measure, string> = { thrill: "Frisson", strength: "Force", sick: "Nausée" };
export const num = (n: number): string => String(Math.round(n * 10) / 10).replace(".", ",");
/** « 2 mini », « 5 maxi », « 1,5 à 6 ». */
export const limitSaid = ({ min, max }: Limit): string => min === undefined ? `${num(max!)} maxi` : max === undefined ? `${num(min)} mini` : `${num(min)} à ${num(max)}`;

export interface Demand { name: string; asks: string; /** What the line does now; undefined: nothing to measure yet. */ now?: string; ok?: boolean }
const within = (n: number, { min, max }: Limit) => (min === undefined || n >= min - 0.05) && (max === undefined || n <= max + 0.05);

/** `ride`: of the finished track; `pep`: of the last parcel that got to the door. */
export function demandsOf(want: Want | undefined, ride?: Ride, pep?: number): Demand[] {
  if (!want) return [];
  const list: Demand[] = MEASURES.flatMap((m) => {
    const limit = want.ride?.[m];
    return limit ? [{ name: MEASURE_NAMES[m], asks: limitSaid(limit), now: ride && num(ride[m]), ok: ride && within(ride[m], limit) }] : [];
  });
  if (want.pep) list.push({ name: "Pep", asks: `${want.pep} mini`, now: pep === undefined ? undefined : String(Math.floor(pep)), ok: pep === undefined ? undefined : pep >= want.pep });
  return list;
}
/** "": the ride suits the door; else the first thing it does not give, in French. */
export function unmet(want: Want, ride: Ride): string {
  for (const m of MEASURES) {
    const limit = want.ride?.[m];
    if (!limit || within(ride[m], limit)) continue;
    const low = limit.min !== undefined && ride[m] < limit.min;
    return `${MEASURE_NAMES[m]} ${low ? "trop faible" : "trop forte"} : ${num(ride[m])}, ${low ? `${num(limit.min!)} mini` : `${num(limit.max!)} maxi`}`.replace("Frisson trop forte", "Frisson trop fort").replace("Frisson trop faible", "Pas assez de frisson");
  }
  return "";
}
