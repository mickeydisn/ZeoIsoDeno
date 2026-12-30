/** The build list: what can be built now, and what is still closed and why. A search by name looks in both. Pure. */
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";

/** The order of the list: tables and fires, homes and reserves, posts, workshops, then the rest. */
const ORDER: readonly (readonly BuildDef["role"][])[] = [["table", "fire", "totem", "relay"], ["home", "house", "depot", "decor"], ["post"], ["workshop"]];
const rank = (b: BuildDef) => (ORDER.findIndex((roles) => roles.includes(b.role)) + 1) || ORDER.length + 1;

/** A name without its capitals and accents, so that "ecole" finds "École". */
export const plain = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export interface ClosedBuild {
  def: BuildDef;
  /** Why it is closed, in the player's words. */
  why: string;
}

/**
 * What the list shows. `open`: what can be placed now; `why`: what closes a building ("": nothing to tell, it is
 * not listed). Closed buildings of later ages than the next one are only counted (`far`).
 */
export function buildList(rules: Rules, age: number, open: readonly BuildDef[], why: (b: BuildDef) => string, search: string): { now: BuildDef[]; later: ClosedBuild[]; far: number } {
  const known = new Set(open.map((b) => b.id)), asked = plain(search);
  const match = (b: BuildDef) => !asked || plain(b.name).includes(asked);
  const now = open.filter(match).sort((a, b) => rank(a) - rank(b));
  const closed = rules.builds.filter((b) => !b.hidden && !known.has(b.id) && match(b)).map((def) => ({ def, why: why(def) })).filter((c) => c.why);
  const later = closed.filter((c) => c.def.age <= age + 1 || asked).sort((a, b) => a.def.age - b.def.age || rank(a.def) - rank(b.def));
  return { now, later, far: closed.length - later.length };
}
