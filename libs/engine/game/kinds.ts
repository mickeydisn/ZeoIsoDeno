/**
 * The buildings of a camp by what they are, listed once per list of buildings: a big town has hundreds of them, and the
 * steps ask "the reserves", "the relays" or "the building 12" for each worker and each workshop.
 *
 * A list holds the buildings not built yet too, in the order of the camp: who asks looks at `built`. It is made again by
 * itself when a building comes or goes; `forgetKinds` says that one has become another.
 */
import { buildOf } from "./rules/lookup.ts";
import type { BuildDef, GameState, Placed, Rules } from "./types.ts";

const KINDS = {
  depot: (b: BuildDef) => b.role === "depot",
  /** The base of the carriers who serve the whole village. */
  relay: (b: BuildDef) => b.role === "relay" && !b.carry,
  /** The base of a transporter (transport.ts). */
  carter: (b: BuildDef) => !!b.carry,
  haul: (b: BuildDef) => !!b.haul,
  arm: (b: BuildDef) => !!b.arm,
  light: (b: BuildDef) => !!b.light,
  boost: (b: BuildDef) => !!b.boost,
  aura: (b: BuildDef) => !!b.aura,
  shop: (b: BuildDef) => !!b.workshop,
  /** The carriers bring to it. */
  fed: (b: BuildDef) => !!b.workshop || !!b.school || !!b.power?.fuel || !!b.grows,
  /** The carriers may load there: a reserve, a school, the heap of a workshop. */
  source: (b: BuildDef) => b.role === "depot" || !!b.school || !!b.workshop,
};
export type Kind = keyof typeof KINDS;
const ALL = Object.keys(KINDS) as Kind[];

interface Lists {
  n: number;
  builds?: Rules["builds"];
  kinds: Map<Kind, Placed[]>;
  /** The place in the list of each building. */
  places?: Map<number, number>;
  /** For a set of ids, those of a kind among them, in the order of the camp. */
  kindAmong: Map<ReadonlySet<number>, Partial<Record<Kind, Placed[]>>>;
}
const known = new WeakMap<Placed[], Lists>();

function listsOf(placed: Placed[]): Lists {
  let l = known.get(placed);
  if (!l || l.n !== placed.length) known.set(placed, l = { n: placed.length, kinds: new Map(), kindAmong: new Map() });
  return l;
}

/** The kinds of each build of the rules. */
const BUILDS = new WeakMap<Rules["builds"], Map<string, Kind[]>>();
function kindsOf(rules: Rules, build: string): Kind[] {
  let known = BUILDS.get(rules.builds);
  if (!known) BUILDS.set(rules.builds, known = new Map());
  let kinds = known.get(build);
  if (!kinds) {
    const b = buildOf(rules, build);
    kinds = b ? ALL.filter((k) => KINDS[k](b)) : [];
    if (b) known.set(build, kinds);
  }
  return kinds;
}

/** The buildings of this kind, built or not. */
export function ofKind(s: GameState, rules: Rules, kind: Kind): readonly Placed[] {
  const l = listsOf(s.placed);
  if (l.builds !== rules.builds) l.builds = rules.builds, l.kinds.clear(), l.kindAmong.clear();
  if (!l.kinds.size) {
    // all of them in one pass
    for (const k of ALL) l.kinds.set(k, []);
    for (const p of s.placed) for (const k of kindsOf(rules, p.build)) l.kinds.get(k)!.push(p);
  }
  return l.kinds.get(kind)!;
}

/** The buildings of this kind that stand. */
export const builtOf = (s: GameState, rules: Rules, kind: Kind): Placed[] => ofKind(s, rules, kind).filter((p) => p.built);

/** Those of this kind whose ids are in `ids` (a set that is kept, as `reachable` gives it), built or not. */
export function kindAmong(s: GameState, rules: Rules, ids: ReadonlySet<number>, kind: Kind): readonly Placed[] {
  const all = ofKind(s, rules, kind), l = listsOf(s.placed);
  let lists = l.kindAmong.get(ids);
  if (!lists) l.kindAmong.set(ids, lists = {});
  return lists[kind] ??= all.filter((p) => ids.has(p.id));
}

/** The building with this id. */
export function placedOf(s: GameState, id: number): Placed | undefined {
  const l = listsOf(s.placed);
  l.places ??= new Map(s.placed.map((p, n) => [p.id, n]));
  const p = s.placed[l.places.get(id) ?? -1];
  return p?.id === id ? p : s.placed.find((p) => p.id === id);
}

/** A building became another one (it was improved, it grew from another). */
export function forgetKinds(s: GameState) {
  const l = known.get(s.placed);
  l?.kinds.clear();
  l?.kindAmong.clear();
}
