/**
 * Takes units out of a grown building (`GrowAsk.undo`), through `grow` only: whatever way the config is laid out.
 *
 *   1. their tiles go and the building is closed round what is left (`same`: else another of the same kind goes)
 *   2. that breaks something (`flawsOf`): the units that grew after them beside them are built again too, else all
 *      those that grew after them
 *   3. at worst the whole building again from its list of units, on its start
 *
 * The first result with no flaw the building did not have already is taken. What is built again never takes a forbidden
 * tile. Pure.
 */
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../game/growing/types.ts";
import { tileLayer } from "../config/model.ts";
import type { BuildingConfig } from "../types.ts";
import { SIGN } from "./blocks.ts";
import { grow } from "./grow.ts";

type Grown = Extract<GrowAnswer, { ok: true }>;
interface Built {
  names: string[];
  start: GrowCell[];
  /** The tiles of each unit. */
  units: GrowCell[][];
}

/** Draws tried to build units again. */
const DRAWS = 2, WHOLE_DRAWS = 3;
/** What stands about and may go or come. */
const LOOSE = /^(Prop|Tree|Goods|Gear)/;
/** A layer that came later, and the one its units of before stand in: the first stone storeys were built of oak. */
const BEFORE: Record<string, string> = { H4: "H3" };
const key = (x: number, y: number) => `${x},${y}`;
const beside = (k: string) => {
  const [x, y] = k.split(",").map(Number);
  return [key(x, y - 1), key(x + 1, y), key(x, y + 1), key(x - 1, y)];
};

/** The cells side by side, in groups. */
function groups(cells: Iterable<string>): string[][] {
  const left = new Set(cells), out: string[][] = [];
  for (const start of left) {
    const group = new Set([start]);
    for (const k of group) for (const n of beside(k)) if (left.has(n)) group.add(n);
    for (const k of group) left.delete(k);
    out.push([...group]);
  }
  return out;
}

const layersOf = new WeakMap<BuildingConfig, { layer: Map<string, string>; blocks: Set<string> }>();
function kitOf(cfg: BuildingConfig) {
  let kit = layersOf.get(cfg);
  if (!kit) {
    const layer = new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name!, tileLayer(t)]));
    kit = { layer, blocks: new Set([...layer.values()].filter((l) => l.endsWith(SIGN)).map((l) => l.slice(0, -SIGN.length))) };
    layersOf.set(cfg, kit);
  }
  return kit;
}

/**
 * What is wrong with a building, one count each: ends left open, pieces that do not hang together, courts in pieces,
 * holes in the ground, parts nobody walks to, blocks with an arm one tile wide or without walls.
 */
export function flawsOf(cfg: BuildingConfig, a: Pick<Grown, "names" | "grown" | "closed"> & { unresolved?: number }): number[] {
  const { layer, blocks } = kitOf(cfg), of = (c: GrowCell) => layer.get(a.names[c[2]]) ?? "";
  const grown = new Map(a.grown.map((c) => [key(c[0], c[1]), of(c)])), top = new Map([...a.grown, ...a.closed].filter((c) => !LOOSE.test(a.names[c[2]])).map((c) => [key(c[0], c[1]), c] as const));
  const open = new Set([...top].filter(([, c]) => ["FP", "path", "0"].includes(of(c)) || of(c).startsWith("gallery")).map(([k]) => k));
  const cells = new Set([...top.keys(), ...grown.keys()]);
  // the ground about the building, from outside
  const xs = [...cells].map((k) => +k.split(",")[0]), ys = [...cells].map((k) => +k.split(",")[1]);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1, empty: string[] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (!cells.has(key(x, y))) empty.push(key(x, y));
  const lawns = groups(empty), outside = new Set(lawns.find((g) => g.includes(key(x0, y0))));
  const courts = groups([...grown].filter(([, l]) => l === "FP").map(([k]) => k)).length;
  let shut = 0, thin = 0, bare = 0;
  const drawn = new Set(a.closed.map((c) => key(c[0], c[1])));
  // the wings and floors of one house hang together: a room behind another is no fault; a workshop behind another is
  const solids = [...grown].filter(([, l]) => !["FP", "path", "0", ""].includes(l)), names = blocks.size ? [...new Set(solids.map(([, l]) => l))] : ["house"];
  for (const name of names) {
    for (const g of groups(solids.filter(([, l]) => l === name || !blocks.size).map(([k]) => k))) {
      if (!g.some((k) => beside(k).some((n) => open.has(n) || outside.has(n)))) shut++;
      if (!blocks.has(name) || g.length < 2) continue;
      const own = new Set(g);
      if (g.length > 2) thin += g.filter((k) => {
        const [x, y] = k.split(",").map(Number);
        return ![[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([dx, dy]) => own.has(key(x + dx, y)) && own.has(key(x, y + dy)) && own.has(key(x + dx, y + dy)));
      }).length;
      bare += g.filter((k) => !drawn.has(k)).length;
    }
  }
  // a tree a little way off is no piece that came apart
  const trees = new Set(a.closed.filter((c) => a.names[c[2]].startsWith("Grove")).map((c) => key(c[0], c[1])));
  return [a.unresolved ?? 0, groups(cells).filter((g) => !g.every((k) => trees.has(k))).length, courts, lawns.length, shut, thin, bare];
}

/** How the tiles share out between the start and the units; null: they cannot be told apart. */
export function unitsOfTiles(cfg: BuildingConfig, from: { names: string[]; grown: GrowCell[] }, units: GrowAsk["units"], tiles: readonly number[] = []): Built | null {
  const { layer } = kitOf(cfg), { names, grown } = from;
  const known = tiles.slice(-units.length || units.length), told = known.reduce((a, n) => a + n, 0), older = units.slice(0, units.length - known.length), rest = grown.slice(0, grown.length - told);
  const cut = (list: GrowCell[], counts: readonly number[]) => {
    let at = 0;
    return counts.map((n) => list.slice(at, at += n));
  };
  const last = cut(grown.slice(grown.length - told), known);
  if (!older.length) return { names, start: rest, units: last };
  // a building of before: runs of one layer are runs of units that aim at it. A court start is five or seven tiles
  const sizes = cfg.yardStart && names[grown[0]?.[2]] === "YardIn" ? [7, 5, 1] : [1, 5, 7];
  const stands = new Set(rest.map((c) => layer.get(names[c[2]]))), aim = older.map(({ target }) => stands.has(target) ? target : BEFORE[target] ?? target);
  for (const start of sizes) {
    const counts: number[] = [];
    let at = start, ok = start <= rest.length;
    for (let i = 0; ok && i < older.length;) {
      const target = aim[i];
      let j = i, n = 0;
      while (j < older.length && aim[j] === target) j++;
      while (at + n < rest.length && (layer.get(names[rest[at + n][2]]) ?? "").replace(SIGN, "") === target) n++;
      // the last run takes what is there, and every unit has a tile (a kind that is no more has none)
      if (layer.size && ![...layer.values()].includes(target)) n = 0;
      else if (n < j - i) ok = false;
      for (let u = 0; u < j - i; u++) counts.push(Math.floor(n / (j - i)) + (u < n % (j - i) ? 1 : 0));
      at += n, i = j;
    }
    if (ok && at === rest.length) return { names, start: rest.slice(0, start), units: [...cut(rest.slice(start), counts), ...last] };
  }
  return null;
}

export function shrink(cfg: BuildingConfig, ask: GrowAsk): GrowAnswer {
  const { undo, ...plain } = ask, from = ask.from!, { units: asked, out, same } = undo!;
  const base = { ...plain, units: [] as GrowAsk["units"] };
  /** The level of each tile that stands (the tiles are never copied); a tile grown again takes its new one. */
  const ups = new Map(from.grown.map((c, i) => [c, from.relief?.[i] ?? 0]));
  const reliefOf = (grown: readonly GrowCell[]) => from.relief || ask.land ? { relief: grown.map((c) => ups.get(c) ?? 0) } : {};
  const flaws = flawsOf(cfg, { names: from.names, grown: from.grown, closed: from.closed ?? [] });
  const built = unitsOfTiles(cfg, from, asked, undo!.tiles);
  // a unit built again takes no more tiles than it had: a decoration of before stays one piece
  const units = asked.map((u, i) => u.group && built?.units[i]?.length ? { ...u, group: Math.min(u.group, built.units[i].length) } : u);
  const worse = (f: number[]) => f.reduce((n, v, i) => n + Math.max(0, v - Math.max(flaws[i], i === 0 || i > 3 ? 0 : 1)), 0);
  const without = <T>(list: readonly T[], gone: readonly number[]) => list.filter((_, i) => !gone.includes(i));
  let best: { answer: Grown; bad: number; soft: boolean } | null = null;

  /** The building without `gone`, of `kept` (null: to build again) with its missing units, closed; true: as good as before. */
  const attempt = (gone: readonly number[], start: GrowCell[], kept: (GrowCell[] | null)[], names: string[], draw: number): boolean => {
    const again = kept.flatMap((c, i) => c ? [] : [i]), left = without(units, gone);
    let state: Pick<Grown, "names" | "grown"> = { names, grown: [...start, ...kept.flatMap((c) => c ?? [])] };
    const made = new Map<number, GrowCell[]>();
    for (const i of again) {
      // a kind the config no longer has never had tiles
      if (!left[i].steps) {
        made.set(i, []);
        continue;
      }
      const a = grow(cfg, {
        ...base, units: [left[i]], seed: draw ? (ask.seed + draw * 7919) >>> 0 : ask.seed,
        from: { names: state.names, grown: state.grown, closed: from.closed, done: [{ kind: "", n: i }], ...reliefOf(state.grown) },
      });
      if (!a.ok || !a.steps.length) return false;
      a.grown.forEach((c, j) => ups.set(c, a.relief?.[j] ?? 0));
      made.set(i, a.steps.map((s) => s.cell));
      state = a;
    }
    const all = kept.map((c, i) => c ?? made.get(i)!), grown = [...start, ...all.flat()];
    const a = grow(cfg, { ...base, from: { names: state.names, grown, closed: from.closed, done: [{ kind: "", n: left.length }], ...reliefOf(grown) } });
    if (!a.ok) return false;
    const now = flawsOf(cfg, a), bad = worse(now);
    if (!best || bad < best.bad) best = { bad, soft: now[3] > Math.max(1, flaws[3]), answer: { ...a, steps: [], undone: { out: [...gone], tiles: all.map((c) => c.length), again } } };
    return !bad;
  };

  if (built) {
    const alike = same && out.length === 1 ? units.flatMap((u, i) => i !== out[0] && u.target === units[out[0]].target && u.steps === units[out[0]].steps ? [[i]] : []).reverse() : [];
    for (const gone of [out, ...alike]) if (attempt(gone, built.start, without(built.units, gone), built.names, 0)) return best!.answer;
    // those beside them that came later, then all that came later
    const near = new Set(out.flatMap((i) => built.units[i]).flatMap(([x, y]) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => key(x + dx, y + dy)))));
    const first = Math.min(...out), kept = without(built.units.map((c, i) => ({ c, i })), out);
    const choices = [(u: { c: GrowCell[]; i: number }) => u.i > first && u.c.some(([x, y]) => near.has(key(x, y))), (u: { c: GrowCell[]; i: number }) => u.i > first];
    for (const again of choices) {
      const some = kept.map((u) => again(u) ? null : u.c);
      if (!some.includes(null)) continue;
      for (let draw = 0; draw < DRAWS; draw++) if (attempt(out, built.start, some, built.names, draw)) return best!.answer;
    }
  }
  // one more bit of grass between the walls is no reason to build it all again
  if (best && (best as { bad: number; soft: boolean }).bad === 1 && (best as { soft: boolean }).soft) return (best as { answer: Grown }).answer;
  const start = built?.start ?? from.grown.slice(0, cfg.yardStart && from.names[from.grown[0]?.[2]] === "YardIn" ? 5 : 1);
  for (let draw = 0; draw < WHOLE_DRAWS; draw++) if (attempt(out, start, without(units, out).map(() => null), from.names, draw)) break;
  return best ? (best as { answer: Grown }).answer : { ok: false, why: "no_room" };
}
