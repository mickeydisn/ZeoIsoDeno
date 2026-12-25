/**
 * The generated buildings of Iso game 2: which configs the rules name and who uses them, which of them stand in a
 * saved game (growing buildings and the buildings of the trade villages), and an example order for a growing one.
 * Read only, pure.
 */
import { growRoom } from "../game/growing.ts";
import type { GrowsDef } from "../game/growTypes.ts";
import type { GameState, Placed, Rules } from "../game/types.ts";
import type { NeighbourDef, VillageBuilding } from "../game/worldTypes.ts";

export type ConfigUse = { by: "build"; id: string; name: string; age: number; grows: GrowsDef } | { by: "village"; id: string; name: string; age: number; spec: VillageBuilding };

/** Config id -> the rules that name it. */
export function buildingUses(rules: Rules): Map<string, ConfigUse[]> {
  const out = new Map<string, ConfigUse[]>();
  const add = (config: string, use: ConfigUse) => out.set(config, [...out.get(config) ?? [], use]);
  for (const b of rules.builds) if (b.grows) add(b.grows.config, { by: "build", id: b.id, name: b.name, age: b.age ?? 1, grows: b.grows });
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
