/**
 * The orders of « Les Foyers », as those of « La Fonderie »: five, one after the other, each with three stars; one served
 * brings new figures. A tour serves the open one, and the next ones if it is fine enough; a served one may earn more. Pure.
 */
import { TRICKY } from "../foundry/picks.ts";
import type { Make } from "../foundry/types.ts";
import type { Stars } from "../linked/core.ts";
import type { Verdict } from "./loop.ts";
import type { Kind, Stop } from "./town.ts";

export interface Check { stops: readonly Stop[]; v: Verdict }
export interface Need { says: string; ok(c: Check): boolean; now(c: Check): string }
export interface Goal { title: string; teaches: string; unlocks: Make[]; needs: [Need, Need, Need] }

const count = (c: Check, kinds: Kind[]) => {
  const all = c.stops.flatMap((s, i) => kinds.includes(s.kind) ? [!!c.v.served[i]] : []);
  return [all.filter(Boolean).length, all.length];
};
/** At least `n` buildings of these kinds (all of them by default). */
const pass = (says: string, kinds: Kind[], n?: number): Need => ({
  says, ok: (c) => { const [got, all] = count(c, kinds); return got >= (n ?? all); }, now: (c) => { const [got, all] = count(c, kinds); return `${got}/${n ?? all}`; },
});
const dec = (n: number) => n.toFixed(1).replace(".", ",");
const most = (says: string, of: "thrill" | "fall" | "drops" | "over", min: number): Need => ({
  says, ok: (c) => (c.v.ride?.[of] ?? 0) >= min, now: (c) => c.v.ride ? of === "thrill" ? dec(c.v.ride[of]) : String(c.v.ride[of]) : "—",
});
const calm = (says: string, max: number): Need => ({ says, ok: (c) => !!c.v.ride && c.v.ride.sick <= max, now: (c) => c.v.ride ? dec(c.v.ride.sick) : "—" });
const both = (a: Need, b: Need, says: string): Need => ({ says, ok: (c) => a.ok(c) && b.ok(c), now: (c) => a.ok(c) ? b.now(c) : a.now(c) });
const ALL: Kind[] = ["maison", "cantine", "etude", "champ"];

export const GOALS: readonly Goal[] = [
  { title: "Le premier tour", teaches: "Pars de la porte d’entrée, passe près d’une maison, va à la porte de sortie", unlocks: [],
    needs: [pass("Passer près d’une maison", ["maison"], 1), pass("Les deux maisons", ["maison"]), most("Frisson mini 1,5", "thrill", 1.5)] },
  { title: "À table !", teaches: "Les repas vont à la cantine, le reste aux maisons", unlocks: ["launch", "hill"],
    needs: [pass("Cantine et maisons", ["cantine", "maison"]), most("Frisson mini 2,5", "thrill", 2.5), calm("Nausée au plus 3", 3)] },
  { title: "Les bras des champs", teaches: "Les champs chargent ce que le quartier rend", unlocks: ["slide", "dive"],
    needs: [pass("Les deux champs", ["champ"]), most("Frisson mini 3", "thrill", 3), most("Chute de 4 niveaux", "fall", 4)] },
  { title: "La salle d’étude", teaches: "Un tour pour les savants", unlocks: ["twist", "jump"],
    needs: [pass("Étude et maisons", ["etude", "maison"]), most("Deux chutes", "drops", 2), most("Frisson mini 4", "thrill", 4)] },
  { title: "La grande fête", teaches: "Tout le quartier à bord", unlocks: ["loop", "bigloop"],
    needs: [both(pass("", ALL), most("", "thrill", 3.5), "Tous les bâtiments, frisson 3,5"), most("Frisson mini 4,5", "thrill", 4.5), both(most("", "over", 1), calm("", 5), "La tête en bas, sans nausée")] },
];
export const fresh = (): number[] => GOALS.map(() => 0);
/** The order to serve now, by its place; -1: all served. */
export const openGoal = (stars: readonly number[]): number => stars.findIndex((n) => !n);
/** The stars this tour earns on an order. */
export function earned(goal: Goal, c: Check): number {
  if (c.v.word !== "bon" || !goal.needs[0].ok(c)) return 0;
  return 1 + goal.needs.slice(1).filter((n) => n.ok(c)).length;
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
