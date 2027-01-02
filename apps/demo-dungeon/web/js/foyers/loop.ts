/**
 * The one ride of « Les Foyers »: a track of « La Fonderie » from one gate to the other. What it carries on the way (an errand:
 * taken here, set down there, in that order, few at once), the roofs it passes near, and whether it may be ridden. Pure.
 */
import { AGE_OF, AGES, fluxOf, type Good, goodOf, type Key, type Sector } from "../linked/core.ts";
import { farOf } from "../foundry/ground.ts";
import { frontOf } from "../foundry/sections.ts";
import { rated, type Ride, STRONG } from "../foundry/ride.ts";
import { type Make, type Piece, type Section, type Track, TRICKS } from "../foundry/types.ts";
import { FUN, riddenOf } from "./rides.ts";
import { type Kind, KINDS, near, type Stop, type Town } from "./town.ts";

/** What the train holds at once. */
export const SEATS = 3;
/** How near a stop the track must pass, and a roof; the same from a platform (a brake, laid by the player). */
export const REACHES = { stop: 1, roof: 3, quayStop: 4, quayRoof: 7 } as const;
/** Figures one must have gone through, with a team aboard. */
export const THRILLS = 2;
export const trainOf = (t: Town): Track | undefined => t.plant.tracks.find((k) => "port" in k.from && k.from.port === t.out);

/** The gate one comes in by, the gate one leaves by, or a stop by its place among `Town.stops`. */
export type Spot = "in" | "out" | number;
/** chaud: soon there. fragile: no figure on the way. frisson: figures on the way. */
export type Trait = "chaud" | "fragile" | "frisson";
export interface Errand { id: string; /** The order (from 0) it comes with. */ day: number; from: Spot; to: Spot; what: string; sign: string; color: number; trait?: Trait; /** Only there once this other one is delivered. */ after?: string; /** chaud: seconds it has. */ within?: number }

/** What is asked of this town, in the order it comes; what has no place here is left out. */
export function errandsOf(t: Town): Errand[] {
  const at = (kind: Kind, n = 0) => t.stops.flatMap((s, i) => s.kind === kind ? [i] : [])[n];
  const [one, two, canteen, study, field, far] = [at("maison"), at("maison", 1), at("cantine"), at("etude"), at("champ"), at("champ", 1)];
  const list: (Omit<Errand, "from" | "to"> & { from?: Spot; to?: Spot })[] = [
    { id: "colis", day: 0, from: "in", to: one, what: "Colis", sign: "📦", color: 0xf5a62c },
    { id: "recolte", day: 1, from: field, to: canteen, what: "Récolte", sign: "🌽", color: 0xf2e14a },
    { id: "repas", day: 2, from: canteen, to: two, what: "Repas chauds", sign: "🍲", color: 0xe2483d, trait: "chaud", after: "recolte" },
    { id: "fioles", day: 3, from: "in", to: study, what: "Fioles", sign: "🧪", color: 0x59c2d8, trait: "fragile" },
    { id: "equipe", day: 4, from: one, to: far, what: "Équipe", sign: "👷", color: 0x8a62b0, trait: "frisson" },
    { id: "moisson", day: 4, from: far, to: "out", what: "Moisson", sign: "🌾", color: 0x46b457, after: "equipe" },
  ];
  const there = list.filter((e): e is Errand => e.from !== undefined && e.to !== undefined);
  for (const e of there) {
    if (e.trait === "chaud") e.within = Math.round(4 + apart(t, e.from, e.to) / 2.4);
    // (what it waits for may have no place here)
    if (e.after && !there.some((o) => o.id === e.after)) e.after = undefined;
  }
  return there;
}
export const cellsOf = (t: Town, s: Spot): number[] => s === "in" ? [t.plant.ports[t.out].cell] : s === "out" ? [t.plant.ports[t.in].cell] : t.stops[s].cells;
const apart = (t: Town, a: Spot, b: Spot) => Math.min(...cellsOf(t, a).flatMap((c) => cellsOf(t, b).map((d) => farOf(t.plant.grid, c, d))));
/** The piece of the track nearest to a stop or to an attraction: where a detour to it would best begin. */
export const nearestOf = (t: Town, to: Spot | Section): number | undefined => nearOf(t, to)[0];
/** All its pieces, the nearest first. */
export function nearOf(t: Town, to: Spot | Section): number[] {
  const aims = typeof to === "object" ? [frontOf(t.plant, to)] : cellsOf(t, to);
  // (not from within a section)
  return (trainOf(t)?.path ?? []).map((q, i) => ({ i, d: q.fixed !== undefined ? 999 : Math.min(...aims.map((c) => farOf(t.plant.grid, c, q.cell))) })).sort((a, b) => a.d - b.d).map((o) => o.i);
}
/** What one chose to build toward: a delivery, or an attraction. */
export type Aim = Errand | Section;
export const isRide = (a: Aim): a is Section => "path" in a;
/** Where a delivery sends the track now: to what it takes; once that is aboard, to where it goes. */
export const towardOf = (e: Errand, trip: Trip): Spot => trip.acts.some((a) => a.errand === e && a.what === "load") ? e.to : e.from;
/** Of these deliveries, the one a stop is touched for: that goes there now, else still to do, else done. */
export function errandAt(errands: readonly Errand[], trip: Trip, stop: Spot): Errand | undefined {
  const here = errands.filter((e) => e.from === stop || e.to === stop), left = here.filter((e) => !trip.done.has(e.id));
  return left.find((e) => towardOf(e, trip) === stop) ?? left[0] ?? here[0];
}
/** What a stop is called: numbered when there are two of its kind. */
export function nameOf(t: Town, s: Spot): string {
  if (typeof s !== "number") return s === "in" ? "Entrée" : "Sortie";
  const { kind } = t.stops[s], same = t.stops.flatMap((o, i) => o.kind === kind ? [i] : []);
  return KINDS[kind].name + (same.length > 1 ? ` ${same.indexOf(s) + 1}` : "");
}
export const signOf = (t: Town, s: Spot): string => s === "in" ? "🚉" : s === "out" ? "🏁" : KINDS[t.stops[s].kind].sign;

export const isFigure = (make: Make): boolean => (TRICKS as readonly Make[]).includes(make);
/** The pieces that are platforms: the first brakes of the track, as many as one has. */
export const quaysOf = (k: Track, most: number): number[] => k.path.flatMap((q, i) => q.make === "brake" && q.fixed === undefined ? [i] : []).slice(0, most);

/** Something that happens on the way, at a piece of the track. */
export interface Act { k: number; spot: Spot; errand: Errand; what: "load" | "drop" | "spoilt" }
export interface Trip { acts: Act[]; done: Set<string>; /** Of those not delivered: why, short. */ why: Map<string, string> }
/** The train goes over the track once: what it takes and sets down, of the orders up to `day`. `laid`: of the track as it lies, even past where the train stops for now. */
export function tripOf(t: Town, errands: readonly Errand[], day: number, quays: number, laid = false): Trip {
  const trip: Trip = { acts: [], done: new Set(), why: new Map() }, asked = errands.filter((e) => e.day <= day), k = trainOf(t);
  for (const e of asked) trip.why.set(e.id, e.after ? `D’abord : ${errands.find((o) => o.id === e.after)!.what.toLowerCase()}` : `Passe à : ${nameOf(t, e.from)}`);
  if (!k) return trip;
  const { line } = rated(t.plant, k), times = timesOf(line), platform = new Set(quaysOf(k, quays));
  const aboard = new Map<Errand, { k: number; at: number }>();
  k.path.forEach((q, i) => {
    // (where the train stops, nothing goes on)
    const past = !!line.stops && i >= line.stops.k;
    if (past && !laid) return;
    const far = platform.has(i) ? REACHES.quayStop : REACHES.stop, now = times[line.first[i]] ?? 0;
    const here: Spot[] = [...(i ? [] : ["in" as const]), ...t.stops.flatMap((s, n) => touches(t, q, s, far) ? [n] : []), ...(k.to && i === k.path.length - 1 ? ["out" as const] : [])];
    for (const spot of here) {
      for (const [e, got] of aboard) {
        if (e.to !== spot) continue;
        const bad = spoilt(e, k.path.slice(got.k, i + 1), past ? 0 : now - got.at);
        aboard.delete(e), trip.acts.push({ k: i, spot, errand: e, what: bad ? "spoilt" : "drop" });
        if (bad) trip.why.set(e.id, bad);
        else trip.done.add(e.id), trip.why.delete(e.id);
      }
      for (const e of asked) {
        if (e.from !== spot || trip.done.has(e.id) || (e.after && !trip.done.has(e.after))) continue;
        const had = aboard.get(e);
        // (as long as one is beside it, or back at it, the meal is fresh)
        if (had) { if (e.trait === "chaud") had.k = i, had.at = now; continue; }
        if (aboard.size >= SEATS) { trip.why.set(e.id, `Plein : dépose avant ${nameOf(t, spot)}`); continue; }
        aboard.set(e, { k: i, at: now }), trip.acts.push({ k: i, spot, errand: e, what: "load" });
        trip.why.set(e.id, `À bord. Va à : ${nameOf(t, e.to)}`);
      }
    }
  });
  return trip;
}
const touches = (t: Town, q: Piece, s: Stop, far: number) => s.cells.some((d) => near(t.plant.grid, q.cell, d) <= far);
/** Why it is no good any more when it gets there; "": all is well. */
function spoilt(e: Errand, way: readonly Piece[], seconds: number): string {
  const figures = way.filter((q) => isFigure(q.make)).length;
  if (e.trait === "chaud" && seconds > e.within!) return `Froid : ${Math.ceil(seconds)} s, ${e.within} s au plus`;
  if (e.trait === "fragile" && figures) return `Cassées : ${figures} figure${figures > 1 ? "s" : ""} en route`;
  if (e.trait === "frisson" && figures < THRILLS) return `Ils s’ennuient : ${figures}/${THRILLS} figures en route`;
  return "";
}
/** What one must know to carry it. */
export const ruleOf = (e: Errand): string =>
  e.trait === "chaud" ? `🔥 en ${e.within} s au plus` : e.trait === "fragile" ? "🥚 aucune figure en route" : e.trait === "frisson" ? `🎢 ${THRILLS} figures en route` : "";
function timesOf(line: Ride["line"]): number[] {
  const out = [0];
  for (let i = 1; i < line.v.length; i++) out.push(out[i - 1] + (line.s[i] - line.s[i - 1]) / Math.max(0.1, (line.v[i] + line.v[i - 1]) / 2));
  return out;
}

/** Which roofs of the town the ride passes near. */
export function litOf(t: Town, quays: number): boolean[] {
  const k = trainOf(t);
  if (!k) return t.roofs.map(() => false);
  const platform = new Set(quaysOf(k, quays));
  return t.roofs.map((r) => k.path.some((q, i) => r.cells.some((c) => near(t.plant.grid, q.cell, c) <= (platform.has(i) ? REACHES.quayRoof : REACHES.roof))));
}
/** The share of them, in hundredths. */
export const shareOf = (lit: readonly boolean[]): number => lit.length ? Math.round(lit.filter(Boolean).length / lit.length * 100) : 100;

export type Word = "ouvert" | "arret" | "fort" | "bon";
export interface Verdict { word: Word; ride?: Ride; says: string }
export function judge(t: Town): Verdict {
  const track = trainOf(t);
  if (!track?.to) return { word: "ouvert", says: "La voie n’est pas finie : va jusqu’à la sortie" };
  const ride = felt(t, track), red = ride.hot.size, said = (word: Word, says: string): Verdict => ({ word, ride, says });
  if (ride.stops) return said("arret", "Le train s’arrête avant la fin : un lanceur ou une chaîne");
  if (red) return said("fort", `${red} point${red > 1 ? "s" : ""} rouge${red > 1 ? "s" : ""} : ${Math.round(loss(red) * 100)} % de frisson en moins. Long virage ou quai avant`);
  return said("bon", "Le train va jusqu’au bout");
}
/** The share of the thrill that so many points too strong take away: each one mended gives some back. */
const loss = (red: number): number => Math.min(0.5, red * 0.04);
/** The test ride, without what the attractions do to it: nobody can mend those. */
function felt(t: Town, track: Track): Ride {
  const ride = rated(t.plant, track), whole = ride.thrill * (ride.hot.size || ride.strength > STRONG ? 2 : 1);
  if (ride.stops) return ride;
  const hot = new Set([...ride.hot].filter((k) => track.path[k].fixed === undefined));
  return { ...ride, hot, thrill: whole * (1 - loss(hot.size)) };
}

/** The attractions the train goes through, and the thrill of the whole tour with them. */
export const riddenBy = (t: Town): Set<number> => riddenOf(t.plant, trainOf(t)?.path);
export const thrillOf = (v: Verdict, ridden: number): number => v.ride && v.word !== "arret" ? v.ride.thrill + ridden * FUN : 0;

/** What the village takes and gives, by the cards of its sector. */
export interface Wants { takes: [Good, number][]; gives: [Good, number][]; science: number }
export function wantsOf(s: Sector): Wants {
  const { flux, science } = fluxOf(s), all = Object.entries(flux) as [Good, number][];
  return { takes: all.filter(([, n]) => n < 0).map(([g, n]) => [g, -n]), gives: all.filter(([, n]) => n > 0), science };
}
/** The age of a sector: that of its latest card. */
export const ageOfSector = (s: Sector): number => Math.max(1, ...s.cards.map((c) => AGE_OF[c] ?? 1));
/** Whether a good holds this place of the frame (the meal, the vial of science…) at one of the ages. */
export const isKey = (good: Good, key: Key): boolean => Array.from({ length: AGES }, (_, i) => goodOf(i + 1, key)).includes(good);
