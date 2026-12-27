/**
 * The generated buildings of Iso game 2: which configs the rules name and who uses them, which of them stand in a
 * saved game (growing buildings and the buildings of the trade villages), and example and random orders for a growing one.
 * Read only, pure.
 */
import { createRng } from "../core/rng.ts";
import { growRoom } from "../game/growing.ts";
import { isCourtTarget } from "../game/growTypes.ts";
import type { GrowKind, GrowsDef } from "../game/growTypes.ts";
import type { GameState, Placed, Rules } from "../game/types.ts";
import type { NeighbourDef, VillageBuilding } from "../game/worldTypes.ts";

export type ConfigUse = { by: "build"; id: string; name: string; age: number; grows: GrowsDef; decor: string[] } | { by: "village"; id: string; name: string; age: number; spec: VillageBuilding };

/** Config id -> the rules that name it. */
export function buildingUses(rules: Rules): Map<string, ConfigUse[]> {
  const out = new Map<string, ConfigUse[]>();
  const add = (config: string, use: ConfigUse) => out.set(config, [...out.get(config) ?? [], use]);
  // the kinds that work as a decor build does
  const decor = new Set(rules.builds.flatMap((b) => b.role === "decor" ? [b.id] : []));
  for (const b of rules.builds) if (b.grows) add(b.grows.config, { by: "build", id: b.id, name: b.name, age: b.age ?? 1, grows: b.grows, decor: b.grows.kinds.flatMap((k) => k.gives?.work && decor.has(k.gives.work.build) ? [k.id] : []) });
  for (const n of rules.neighbours ?? []) for (const spec of n.buildings ?? []) add(spec.config, { by: "village", id: n.id, name: n.name, age: n.age, spec });
  return out;
}

const box = (cells: readonly { x: number; y: number }[]) => {
  const span = (v: number[]) => v.length ? Math.max(...v) - Math.min(...v) + 1 : 0;
  return { w: span(cells.map((c) => c.x)), h: span(cells.map((c) => c.y)) };
};

export interface GrownBuilding {
  placed: Placed;
  name: string;
  config: string;
  grows: GrowsDef;
  level: number;
  /** Units grown, by kind, with the most the last tier allows (absent: no limit of its own). */
  kinds: { id: string; name: string; n: number; max?: number }[];
  units: number;
  /** Tiles kept, and the footprint of everything shown, trees left out. */
  tiles: number;
  w: number;
  h: number;
}

export interface SavedBuildings {
  grown: GrownBuilding[];
  /** The villages of the age reached, with the buildings that stand there. */
  villages: { def: NeighbourDef; choice?: string }[];
  /** The other buildings (no config: a picture each), how many of each. */
  others: { build: string; name: string; n: number }[];
}

export function savedBuildings(save: Record<string, unknown>, rules: Rules): SavedBuildings {
  const s = { age: 1, placed: [], ...save } as unknown as GameState;
  const defs = new Map(rules.builds.map((b) => [b.id, b]));
  const grown: GrownBuilding[] = [], others = new Map<string, SavedBuildings["others"][number]>();
  for (const p of s.placed) {
    const def = defs.get(p.build), grows = def?.grows;
    // a working part is drawn with its building
    if (p.part) continue;
    if (!grows) {
      const got = others.get(p.build) ?? { build: p.build, name: def?.name ?? p.build, n: 0 };
      others.set(p.build, { ...got, n: got.n + 1 });
      continue;
    }
    const count = new Map<string, number>();
    for (const d of p.grow?.done ?? []) count.set(d.kind, (count.get(d.kind) ?? 0) + d.n);
    const last = grows.tiers?.at(-1)?.most ?? {};
    const names = p.grow?.names ?? [];
    const shown = [...p.grow?.grown ?? [], ...p.grow?.closed ?? []].filter((c) => names[c[2]] !== "Prop").map(([x, y]) => ({ x, y }));
    grown.push({
      placed: p, name: def!.name, config: grows.config, grows, level: p.grow?.level ?? 0,
      kinds: grows.kinds.map((k) => ({ id: k.id, name: k.name, n: count.get(k.id) ?? 0, ...(last[k.id] !== undefined ? { max: last[k.id] } : {}) })),
      units: [...count.values()].reduce((a, n) => a + n, 0), tiles: p.grow?.grown.length ?? 0, ...box(shown),
    });
  }
  const villages = s.planet ? [] : (rules.neighbours ?? []).filter((n) => n.buildings?.length && n.age <= s.age)
    .map((def) => ({ def, choice: s.neighbours?.[def.id]?.choice }));
  return { grown, villages, others: [...others.values()].sort((a, b) => a.name.localeCompare(b.name)) };
}

/**
 * An order to try a growing building with: `want` units of each kind (absent: `total` units, as evenly as the tiers
 * allow), one at a time in turn, each where the tiers allow it. `over`: units the rules would refuse.
 */
export function exampleOrder(grows: GrowsDef, total: number, want?: Record<string, number>): { units: string[]; over: number } {
  const units: string[] = [], count = new Map<string, number>(), unlocks = grows.kinds.flatMap((k) => k.unlock ? [k.unlock] : []);
  const wanted = want ? Object.values(want).reduce((a, n) => a + n, 0) : Math.min(total, grows.max);
  let over = 0;
  while (units.length < wanted) {
    const left = grows.kinds.filter((k) => !want || (count.get(k.id) ?? 0) < (want[k.id] ?? 0));
    const room = growRoom(grows, units.map((kind) => ({ kind, n: 1 })), [], unlocks);
    const allowed = left.filter((k) => room.next.includes(k.id));
    const [pick] = [...allowed.length ? allowed : want ? left : []].sort((a, b) => (count.get(a.id) ?? 0) - (count.get(b.id) ?? 0));
    if (!pick) break;
    if (!allowed.length) over++;
    units.push(pick.id);
    count.set(pick.id, (count.get(pick.id) ?? 0) + 1);
  }
  return { units, over };
}

/** The sizes a growing building is tried at: its own, else where its tiers end. */
export const orderSizes = (grows: GrowsDef): number[] => grows.sizes ?? grows.tiers?.map((t) => t.upTo) ?? [...new Set([1, 2, 3].map((i) => Math.ceil((grows.max * i) / 3)))];

/**
 * An order as a player makes one: 1 to 3 main kinds (those that work, store or house; mostly 1 or 2), the yards and
 * decorations (layer `worker`) they ask for, now and then a decor. Every unit is one `growRoom` allows, research done. When the chosen
 * kinds are full: a yard or a decoration, then a decor, and only then one more main kind. `size`: absent, drawn too.
 */
export function randomOrder(grows: GrowsDef, seed: number, size?: number, decor: readonly string[] = []): string[] {
  const rng = createRng(seed), int = (n: number) => Math.floor(rng() * n);
  const least = Math.min(3, grows.max), target = Math.min(size ?? least + int(grows.max - least + 1), grows.max);
  const isYard = (k: GrowKind) => isCourtTarget(k.target), /* the decoration a size asks for, and a relay's carriers */ isHand = (k: GrowKind) => k.target === "worker" || !!k.gives?.work?.porters;
  const isDecor = (k: GrowKind) => decor.includes(k.id);
  const rest = grows.kinds.filter((k) => !isYard(k) && !isHand(k) && !isDecor(k));
  const chosen: GrowKind[] = [], r = rng();
  for (let n = r < 0.45 ? 1 : r < 0.85 ? 2 : 3; n > 0 && rest.length; n--) chosen.push(...rest.splice(int(rest.length), 1));

  const units: string[] = [], unlocks = grows.kinds.flatMap((k) => k.unlock ? [k.unlock] : []);
  const count = (is: (k: GrowKind) => boolean) => units.filter((id) => is(grows.kinds.find((k) => k.id === id)!)).length;
  while (units.length < target) {
    const next = growRoom(grows, units.map((kind) => ({ kind, n: 1 })), [], unlocks).next;
    const open = grows.kinds.filter((k) => next.includes(k.id));
    const any = (list: GrowKind[]): GrowKind | undefined => list[int(list.length)];
    const yards = open.filter(isYard), hands = open.filter(isHand), pretty = open.filter(isDecor), mine = open.filter((k) => chosen.includes(k));
    const pick = (rng() < 0.06 && count(isDecor) <= target / 12 && units.length >= 3 ? any(pretty) : undefined) ??
      (count((k) => !!k.gives?.work && !isDecor(k)) >= 3 * (1 + count(isHand)) ? any(hands) : undefined) ??
      (count(isYard) < Math.floor(units.length / 6) ? any(yards) : undefined) ??
      any(mine) ?? any([...yards, ...hands]) ?? any(pretty) ?? any(open);
    if (!pick) break;
    if (!isYard(pick) && !isHand(pick) && !isDecor(pick) && !chosen.includes(pick)) {
      chosen.push(pick);
      rest.splice(rest.indexOf(pick), 1);
    }
    units.push(pick.id);
  }
  return units;
}
