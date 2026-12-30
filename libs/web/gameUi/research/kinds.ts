/**
 * The mark of a research, two facts told apart: what it brings (a thing that blocks the way, one that can be walked on, or a mere effect) and
 * whether it is part of a quarter (groups.ts). And what it gives: beds, work, room for goods, or a boost of one quarter or
 * of the whole city, read from what its buildings, pieces and effects do, never by id. The same words on a tile, the legend and the panel.
 */
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import type { BuildDef, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { growKindWalk } from "../pictures/buildPictures.ts";
import { homeOf, quarterBuild } from "./pieces.ts";

export type Brings = "building" | "path" | "better";
/** What the legend shows, and highlights. */
export type Mark = Brings | "quarter";

export const MARKS: readonly [Mark, string][] = [["building", "Bâtiment"], ["path", "Cour ou chemin"], ["better", "Amélioration"], ["quarter", "Fait partie d’un quartier"]];
export const markName = (k: Mark): string => MARKS.find(([id]) => id === k)![1];

/** A way to lay: a kind of path waits for the research, or it makes bridges. */
const lays = (rules: Rules, u: UnlockDef): boolean =>
  Object.values(rules.settings.pathKinds ?? {}).some((p) => p.needs === u.id) || u.effects.bridge !== undefined || u.effects.bridgeMax !== undefined;

/** A piece of a composed building: a way if one walks on it, a building if it blocks; null: not known yet. */
export function kindOfPiece(q: BuildDef, k: GrowKind): Brings | null {
  const open = growKindWalk(q, k.target);
  return open === null ? null : open ? "path" : "building";
}

/**
 * What is built is a way only if all of it is walked on (a building placed alone never is: the game walls all its
 * cells). With nothing to build: a way to lay, else an effect alone. Null: the configs are not read yet.
 */
export function kindOf(rules: Rules, u: UnlockDef): Brings | null {
  if (u.effects.builds?.length) return "building";
  const pieces = rules.builds.flatMap((q) => (q.grows?.kinds ?? []).filter((k) => k.unlock === u.id).map((k) => kindOfPiece(q, k)));
  if (!pieces.length) return lays(rules, u) ? "path" : "better";
  return pieces.includes("building") ? "building" : pieces.includes(null) ? null : "path";
}

export type Gives = "home" | "work" | "store" | "quarter" | "global" | "decor";

/** In the order of choice when several fit. */
export const GIVES: readonly [Gives, string][] = [["home", "Résidentiel"], ["work", "Atelier"], ["store", "Stockage"], ["quarter", "Amélioration de quartier"], ["global", "Amélioration globale"], ["decor", "Décor"]];
export const givesName = (g: Gives): string => GIVES.find(([id]) => id === g)![1];

/** Are these builds all worked by the pieces of one quarter. */
const ofOneQuarter = (rules: Rules, ids: string[]) => rules.builds.some((q) => q.grows && ids.every((id) => q.grows!.kinds.some((k) => k.gives?.work?.build === id)));

/** What a building does; undefined: a monument, a working thing that fits no sign. */
function ofBuild(rules: Rules, b: BuildDef): Gives | undefined {
  if (b.ageUp) return undefined;
  if (b.houses) return "home";
  // people or beasts work there
  if (b.workshop || b.extractor || b.planter || b.school || b.herd || b.role === "table") return "work";
  if (b.capacity || b.role === "relay") return "store";
  // a boost kept to the workshops of one quarter is that quarter's
  if (b.boost) return b.boost.only && ofOneQuarter(rules, b.boost.only) ? "quarter" : "global";
  // only looked at, sat by or lit; a decoration with none of these is there for something else (boats)
  if (b.role === "decor") return b.appeal || b.seats || b.light ? "decor" : undefined;
  return b.role === "fire" ? undefined : "global";
}

/** A passage of a quarter, a porch: its target is a gate. */
export const isGate = (k: GrowKind): boolean => /^gate\d*$/.test(k.target);

/** What a piece grown in a quarter does. */
export function givesOfKind(rules: Rules, k: GrowKind): Gives | undefined {
  // gives nothing at all: seats at most
  if (!k.gives) return "decor";
  const g = k.gives, work = rules.builds.find((b) => b.id === g.work?.build);
  if (g.beds) return "home";
  // a porch that houses nothing is an improvement of the quarter, not a workshop
  if (isGate(k) && !g.capacity) return "quarter";
  const does = work && ofBuild(rules, work);
  if (work ? does === "work" : g.hands) return "work";
  if (g.capacity) return "store";
  // a boost grown in a quarter is told by that quarter
  return does === "global" ? "quarter" : does;
}

const first = (found: (Gives | undefined)[]): Gives | undefined => GIVES.find(([g]) => found.includes(g))?.[0];

/** A better thing for the whole city, opening no building nor piece: told in the knowledge panel, part of no quarter. */
export const isCityWide = (rules: Rules, u: UnlockDef): boolean =>
  !u.effects.builds?.length && !rules.builds.some((b) => b.grows?.kinds.some((k) => k.unlock === u.id)) && givesOf(rules, u) === "global";

/** What a research gives; a quarter, what most of its pieces do, decor aside. Undefined: none fits. */
export function givesOf(rules: Rules, u: UnlockDef): Gives | undefined {
  const quarter = quarterBuild(rules, u);
  if (quarter) {
    const all = quarter.grows!.kinds.map((k) => givesOfKind(rules, k));
    const real = GIVES.filter(([g]) => g !== "decor").map(([g]) => [g, all.filter((x) => x === g).length] as const);
    const most = Math.max(0, ...real.map(([, n]) => n));
    return most ? real.find(([, n]) => n === most)![0] : first(all);
  }
  // what the tile itself stands for: its piece in its own quarter, else its buildings; what it opens elsewhere counts
  // only when there is neither
  const home = homeOf(rules, u.id)?.build, own = home?.grows!.kinds.filter((k) => k.unlock === u.id) ?? [];
  const builds = (u.effects.builds ?? []).flatMap((id) => rules.builds.filter((b) => b.id === id));
  const kinds = own.length || builds.length ? own : rules.builds.flatMap((b) => b.grows?.kinds.filter((k) => k.unlock === u.id) ?? []);
  // nothing opened: it makes better what exists
  if (!builds.length && !kinds.length) return "global";
  const gives = first(kinds.length ? kinds.map((k) => givesOfKind(rules, k)) : builds.map((b) => ofBuild(rules, b)));
  // an effect besides what it opens (walking, bag, every house...) is the whole city's
  const more = Object.keys(u.effects).some((k) => k !== "builds");
  return more && (!gives || gives === "decor") ? "global" : gives;
}
