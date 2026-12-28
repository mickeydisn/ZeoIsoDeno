/**
 * The buildings of a camp by what they are, listed once per list of buildings: a big town has hundreds of them, and the
 * steps ask "the reserves", "the relays" or "the building 12" for each worker and each workshop.
 *
 * A list holds the buildings not built yet too, in the order of the camp: who asks looks at `built`. It is made again by
 * itself when a building comes or goes; `forgetKinds` says that one has become another.
 */
import { buildOf } from "./rules.ts";
import type { BuildDef, GameState, Placed, Rules } from "./types.ts";

const KINDS = {
  depot: (b: BuildDef) => b.role === "depot",
  relay: (b: BuildDef) => b.role === "relay",
  haul: (b: BuildDef) => !!b.haul,
  arm: (b: BuildDef) => !!b.arm,
  boost: (b: BuildDef) => !!b.boost,
  aura: (b: BuildDef) => !!b.aura,
};
export type Kind = keyof typeof KINDS;

interface Lists {
  n: number;
  builds?: Rules["builds"];
  kinds: Map<Kind, Placed[]>;
  /** The place in the list of each building. */
  places?: Map<number, number>;
  /** For a set of ids, those buildings in the order of the camp. */
  among: Map<ReadonlySet<number>, Placed[]>;
}
const known = new WeakMap<Placed[], Lists>();

function listsOf(placed: Placed[]): Lists {
  let l = known.get(placed);
  if (!l || l.n !== placed.length) known.set(placed, l = { n: placed.length, kinds: new Map(), among: new Map() });
  return l;
}

/** The buildings of this kind, built or not. */
export function ofKind(s: GameState, rules: Rules, kind: Kind): readonly Placed[] {
  const l = listsOf(s.placed);
  if (l.builds !== rules.builds) l.builds = rules.builds, l.kinds.clear();
  let list = l.kinds.get(kind);
  if (!list) {
    list = s.placed.filter((p) => {
      const b = buildOf(rules, p.build);
      return !!b && KINDS[kind](b);
    });
    l.kinds.set(kind, list);
  }
  return list;
}

/** The buildings of this kind that stand. */
export const builtOf = (s: GameState, rules: Rules, kind: Kind): Placed[] => ofKind(s, rules, kind).filter((p) => p.built);

/** The buildings whose ids are in `ids` (a set that is kept, as `reachable` gives it). */
export function placedAmong(s: GameState, ids: ReadonlySet<number>): readonly Placed[] {
  const { among } = listsOf(s.placed);
  let list = among.get(ids);
  if (!list) among.set(ids, list = s.placed.filter((p) => ids.has(p.id)));
  return list;
}

/** The building with this id. */
export function placedOf(s: GameState, id: number): Placed | undefined {
  const l = listsOf(s.placed);
  l.places ??= new Map(s.placed.map((p, n) => [p.id, n]));
  const p = s.placed[l.places.get(id) ?? -1];
  return p?.id === id ? p : s.placed.find((p) => p.id === id);
}

/** A building became another one (it was improved, it grew from another). */
export const forgetKinds = (s: GameState) => void known.get(s.placed)?.kinds.clear();
