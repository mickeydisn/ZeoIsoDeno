/**
 * The orders of « Les Foyers », as those of « La Fonderie »: five, one after the other, each with three stars. Each adds its
 * errands to those before: the same ride must do them all. Served, it brings figures and a platform more. Pure.
 */
import { TRICKY } from "../foundry/picks.ts";
import type { Make } from "../foundry/types.ts";
import type { Stars } from "../linked/core.ts";
import { type Errand, litOf, riddenBy, shareOf, thrillOf, type Trip, tripOf, type Verdict } from "./loop.ts";
import type { Town } from "./town.ts";
import { gladOf, metBy, type Met, wantedOf, type Wish } from "./wishes.ts";

/** A tour as it stands: what it is worth, what it does for each order, the share of the roofs it covers. */
export interface Check { v: Verdict; trips: readonly Trip[]; errands: readonly Errand[]; roofs: number; /** Attractions it goes through, of how many. */ rides: number; of: number; /** What each building asked for, and got. */ met?: readonly Met[] }
export interface Need { says: string; ok(c: Check): boolean; now(c: Check): string; /** A second thing the same star asks for. */ also?: Omit<Need, "also"> }
export interface Goal { title: string; teaches: string; unlocks: Make[]; /** Hundredths of the roofs, and thrill, for the two other stars. */ roofs: number; thrill: number; needs: [Need, Need, Need] }

/** Hundredths of the roofs each order asks for its second star. */
const ROOFS = [40, 55, 65, 75, 85];
const dec = (n: number) => n.toFixed(1).replace(".", ",");
/** Attractions an order wants gone through, if the town has so many. */
export const RIDES: readonly number[] = [0, 1, 2, 3, 9];
function goal(day: number, title: string, teaches: string, unlocks: Make[], roofs: number, thrill: number): Goal {
  const asked = (c: Check) => c.errands.filter((e) => e.day <= day).length, done = (c: Check) => c.trips[day].done.size;
  const glad = (c: Check) => gladOf(c.met ?? [], day), wanted = (c: Check) => wantedOf((c.met ?? []).map((m) => m.wish), day);
  return { title, teaches, unlocks, roofs, thrill, needs: [
    { says: RIDES[day] ? "Livraisons et attractions" : "Tout livrer", ok: (c) => done(c) >= asked(c) && c.rides >= Math.min(c.of, RIDES[day]), now: (c) => `${done(c)}/${asked(c)}${c.of && RIDES[day] ? ` 🎢${c.rides}/${Math.min(c.of, RIDES[day])}` : ""}` },
    { says: `${roofs} % des toits`, ok: (c) => c.roofs >= roofs, now: (c) => `${c.roofs} %`,
      also: { says: "Exigences", ok: (c) => glad(c) >= wanted(c), now: (c) => `${glad(c)}/${wanted(c)}` } },
    { says: `Frisson mini ${dec(thrill)}`, ok: (c) => thrillOf(c.v, c.rides) >= thrill, now: (c) => c.v.ride ? dec(thrillOf(c.v, c.rides)) : "—" },
  ] };
}
export const GOALS: readonly Goal[] = [
  goal(0, "Le premier tour", "Le train charge à l’Entrée, livre la maison, finit à la Sortie. Une seule voie pour toute la ville", [], ROOFS[0], 3),
  goal(1, "La récolte", "L’ordre compte : passe au champ avant la cantine. Un Quai (frein) sert de plus loin", ["launch", "hill"], ROOFS[1], 4),
  goal(2, "Tant que c’est chaud", "La cantine cuisine la récolte. Ses repas refroidissent : lanceur ou chute juste après", ["slide", "dive"], ROOFS[2], 5.5),
  goal(3, "Attention, fragile", "Les fioles cassent sur une figure. Livre-les avant les sensations. 3 places à bord, pas plus", ["twist", "jump"], ROOFS[3], 7),
  goal(4, "La grande fête", "L’équipe veut 2 figures avant le champ. Là-bas elle moissonne : rapporte tout à la Sortie", ["loop", "bigloop"], ROOFS[4], 9),
];
/** Platforms one may have: one more with each order served. */
export const quaysFor = (stars: readonly number[]): number => 2 + stars.filter(Boolean).length;
export const checkOf = (t: Town, errands: readonly Errand[], v: Verdict, quays: number, wishes: readonly Wish[] = []): Check => ({ v, errands, met: metBy(t, wishes), trips: GOALS.map((_, day) => tripOf(t, errands, day, quays)), roofs: shareOf(litOf(t, quays)), rides: riddenBy(t).size, of: t.plant.sections?.length ?? 0 });
export const fresh = (): number[] => GOALS.map(() => 0);
/** The order to serve now, by its place; -1: all served. */
export const openGoal = (stars: readonly number[]): number => stars.findIndex((n) => !n);
/** The stars this tour earns on an order. */
export function earned(goal: Goal, c: Check): number {
  // (too strong, it still gets there: only the thrill is less)
  if ((c.v.word !== "bon" && c.v.word !== "fort") || !goal.needs[0].ok(c)) return 0;
  return 1 + goal.needs.slice(1).filter((n) => n.ok(c) && (n.also?.ok(c) ?? true)).length;
}
/** The stars after a tour: never less than had; the orders open one after the other. */
export function serve(had: readonly number[], c: Check): number[] {
  const out = [...had];
  for (let i = 0; i < GOALS.length; i++) {
    out[i] = Math.max(out[i] ?? 0, earned(GOALS[i], c));
    if (!out[i]) break;
  }
  return out;
}
/** The order (1 to 5) still to serve that brings a figure; 0: it is there. */
export function lockedBy(make: Make, stars: readonly number[]): number {
  if (!(TRICKY as readonly Make[]).includes(make) || make === "brake") return 0;
  const i = GOALS.findIndex((g) => g.unlocks.includes(make));
  // (an order brings its figures when it opens)
  return i < 0 || i === 0 || stars[i - 1] ? 0 : i;
}
/** The stars of the sector, for « La Grande Carte ». */
export function sectorStars(stars: readonly number[]): Stars {
  const n = stars.filter(Boolean).length;
  return n >= GOALS.length ? 3 : n >= 3 ? 2 : n ? 1 : 0;
}
export const scoreOf = (stars: readonly number[], v: Verdict): number => stars.reduce((a, b) => a + b, 0) * 100 + Math.round((v.ride?.thrill ?? 0) * 5);
