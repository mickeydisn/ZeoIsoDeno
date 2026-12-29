/**
 * The scene of one step, played in beats and as long whatever its size: pouf, pouf, pouf (the tiles pop up group after
 * group, from the building outward, each under its smoke), POUACH (the roofs land, a ring of cloud rolls outward, chips
 * fly), pouf (the signs, the goods, the chimney). A removal: pouf, pouf, POUACH, all sinks into the cloud.
 */
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { chance, clamp, COLORS, isYard, ITEM_PX, keyOf, lookOf, materialOf, SIDES, smooth, SMOKE } from "./look.ts";
import { sidesOf } from "./wait.ts";
import type { GrowPicture, GrowPiece, GrowPlan, GrowPuff, GrowScene, GrowShape, GrowTurn } from "./types.ts";

/** Seconds: when each beat falls, the big one, the last one, and the end. */
const BEATS = [0.07, 0.21, 0.35], BIG = 0.53, LAST = 0.76, END = 1.15;
const DOWN = [0.05, 0.17], CRASH = 0.3, OVER = 0.75, CALM = 0.5;
/** A cloud is there this long before the tile it hides, and this long in all; the big ones and the last bit of dust live longer. */
const EARLY = 0.06, LIFE = 0.44, BIG_LIFE = 0.58;
/** Where a one-piece picture is cut: walls below, roof above. Px at zoom 1 a roof falls from, and the seconds it takes. */
const EAVES = 0.52, DROP = 52, FALL = 0.13;
/** Clouds of one beat, clouds of a ring and chips, at most: a large scene has larger ones, not more. */
const PUFFS = 9, RING = 12, CHIPS = 12;

const mapOf = (tiles: readonly LayoutTile[]) => new Map(tiles.map((t) => [keyOf(t), t]));
/** Small things that come last: a sign, goods, a lamp. */
const isLate = (t: LayoutTile): boolean => t.solid !== "house" && t.items.some((i) => /sign|goods|prop|gear|lamp|worker/i.test(i.key));

/** The tiles of `to` where `from` shows nothing. */
export const newTiles = (from: readonly LayoutTile[], to: readonly LayoutTile[]): LayoutTile[] => {
  const had = mapOf(from);
  return to.filter((t) => !had.has(keyOf(t)));
};

/** Steps from the tiles of `start` to each tile of `all`, side by side; what does not touch them: as the crow flies. */
function rings(start: readonly { x: number; y: number }[], all: ReadonlySet<string>): Map<string, number> {
  const out = new Map(start.map((t) => [keyOf(t), 0]));
  for (const [k, d] of out) {
    const [x, y] = k.split(",").map(Number);
    for (const [dx, dy] of SIDES) if (all.has(`${x + dx},${y + dy}`) && !out.has(`${x + dx},${y + dy}`)) out.set(`${x + dx},${y + dy}`, d + 1);
  }
  for (const k of all) {
    if (out.has(k)) continue;
    const [x, y] = k.split(",").map(Number);
    out.set(k, start.length ? Math.min(...start.map((s) => Math.abs(s.x - x) + Math.abs(s.y - y))) : 0);
  }
  return out;
}

export function planGrowth({ from, to, seed, material, calm = false }: GrowScene): GrowPlan {
  const was = mapOf(from), now = mapOf(to), still: LayoutTile[] = [], changed: Omit<GrowTurn, "at">[] = [];
  for (const key of new Set([...was.keys(), ...now.keys()])) {
    const a = was.get(key), b = now.get(key), t = (b ?? a)!;
    if (a && b && lookOf(a) === lookOf(b)) still.push(b);
    else {
      const solid = !!a?.solid || !!b?.solid;
      const how = !solid && isYard(t) ? "lay" : a && b ? (!!a.solid === !!b.solid ? "swap" : b.solid ? "rise" : "fall") : b ? "rise" : "fall";
      changed.push({ x: t.x, y: t.y, from: a, to: b, how });
    }
  }
  const gone = from.filter((t) => !now.has(keyOf(t))).length, come = to.filter((t) => !was.has(keyOf(t))).length, removal = gone > come;
  // from what stays, else from the middle of what comes
  const middle = [...changed].sort((a, b) => a.x + a.y - b.x - b.y)[changed.length >> 1];
  const far = rings(still.length ? still : middle ? [middle] : [], new Set(changed.map(keyOf)));
  const order = changed.map((t) => ({ t, d: far.get(keyOf(t))! + 0.8 * chance(seed, t.x, t.y, 1) })).sort((a, b) => removal ? b.d - a.d : a.d - b.d);
  const turns = order.map(({ t }, i): GrowTurn => {
    const share = i / order.length;
    // taken down: the light things at the first beats, the walls all together
    const at = calm ? 0 : removal ? t.how === "fall" && t.from!.solid !== "house" || t.how === "lay" ? DOWN[Math.floor(share * 2)] : CRASH : t.to && isLate(t.to) && t.how === "rise" ? LAST : BEATS[Math.floor(share * 3)];
    return { ...t, at };
  }).sort((a, b) => b.x + b.y - a.x - a.y);
  const seconds = !turns.length ? 0 : calm ? CALM : removal ? OVER : END;
  const plan: GrowPlan = { seconds, removal, material: material ?? materialOf(to.length ? to : from), seed, calm, still, turns };
  return { ...plan, puffs: calm || !turns.length ? [] : puffsOf(plan) };
}

/** When each beat falls, and whether it is the big one: for the sounds. */
export const growBeats = (plan: GrowPlan): { at: number; big: boolean }[] =>
  !plan.puffs?.length ? [] : plan.removal ? [...DOWN.map((at) => ({ at, big: false })), { at: CRASH, big: true }] : [...BEATS.map((at) => ({ at, big: false })), { at: BIG, big: true }, { at: LAST, big: false }];

const middleOf = (l: readonly { x: number; y: number }[]) => ({ x: l.reduce((n, t) => n + t.x, 0) / l.length + 0.5, y: l.reduce((n, t) => n + t.y, 0) / l.length + 0.5 });

/** Tiles in groups side by side, no more than `most`: one cloud for each. */
function groupsOf<T extends { x: number; y: number }>(tiles: readonly T[], most: number): { tiles: T[]; wide: number }[] {
  for (let wide = 1;; wide++) {
    const cells = new Map<string, T[]>();
    for (const t of tiles) {
      const k = `${Math.floor(t.x / wide)},${Math.floor(t.y / wide)}`;
      cells.set(k, [...cells.get(k) ?? [], t]);
    }
    if (cells.size <= most) return [...cells.values()].map((tiles) => ({ tiles, wide }));
  }
}

/** The tiles side by side, the largest group first. */
function volumesOf<T extends { x: number; y: number }>(tiles: readonly T[]): T[][] {
  const left = new Map(tiles.map((t) => [keyOf(t), t])), out: T[][] = [];
  for (const [k, first] of left) {
    left.delete(k);
    const group = [first];
    for (const t of group) for (const [dx, dy] of SIDES) {
      const n = `${t.x + dx},${t.y + dy}`, beside = left.get(n);
      if (beside) group.push(beside), left.delete(n);
    }
    out.push(group);
  }
  return out.sort((a, b) => b.length - a.length);
}

/** Every cloud and chip of the scene, once and for all: the frames only move them. */
function puffsOf(plan: GrowPlan): GrowPuff[] {
  const out: GrowPuff[] = [], { seed, turns, removal } = plan, houses = turns.filter((t) => (removal ? t.from : t.to)?.solid === "house" && t.how !== "swap");
  // one depth for each hall, its front edge: a wall never cuts the cloud that rises on it, only what stands before it does
  const edges = new Map<string, number>(), all = [...plan.still, ...turns.flatMap((t) => [t.from, t.to].filter((x) => !!x))];
  for (const hall of volumesOf(all.filter((t) => t.solid === "house"))) {
    const edge = Math.min(...hall.map((t) => t.x + t.y));
    for (const t of hall) edges.set(keyOf(t), edge);
  }
  const edgeOf = (tiles: readonly { x: number; y: number }[]) => Math.min(...tiles.map((t) => edges.get(keyOf(t)) ?? t.x + t.y));
  /** How much nearer than its place a cloud over these tiles is drawn. */
  const over = (tiles: readonly { x: number; y: number }[], at = middleOf(tiles)): number => Math.max(0, at.x + at.y - 1 - edgeOf(tiles));
  const cloud = (at: number, x: number, y: number, up: number, size: number, life: number, tint: number, vx = 0, vy = 0, rise = 14, near?: number) =>
    out.push({ look: "dust", at: at - EARLY, life, x, y, vx, vy, up, rise, size, color: SMOKE[tint].base, turn: chance(seed, x, y, at, 2) * 7, near });
  const pouf = (at: number, tiles: readonly GrowTurn[], strong: number) => {
    for (const g of groupsOf(tiles, PUFFS)) {
      const m = middleOf(g.tiles), tall = g.tiles.some((t) => (t.to ?? t.from)?.solid === "house"), flat = g.tiles.every((t) => t.how === "lay");
      const size = (flat ? 17 : tall ? 30 : 23) * (1 + 0.42 * (Math.min(g.wide, Math.sqrt(g.tiles.length) + 0.5) - 1)) * strong * (0.92 + 0.16 * chance(seed, m.x, m.y, 4));
      cloud(at, m.x, m.y, tall ? 15 : 5, size, LIFE, 0, 0, 0, 14, over(g.tiles));
      // a lighter one on its shoulder
      if (!flat) cloud(at + 0.04, m.x + 0.25 * (chance(seed, m.x, m.y, 6) - 0.5), m.y - 0.1, (tall ? 38 : 20) * (0.7 + 0.3 * strong), size * 0.62, LIFE, 1, 0, 0, 22, over(g.tiles));
    }
  };
  if (removal) {
    for (const at of DOWN) {
      // the walls smoke before they go
      const light = turns.filter((t) => t.at === at);
      pouf(at, light.length ? light : (houses.length ? houses : turns).filter((t) => chance(seed, t.x, t.y, at) < 0.5), 0.8);
    }
  } else {
    // a small step has fewer tiles than beats: its walls go up in jumps, each one with its smoke
    BEATS.forEach((at) => {
      const own = turns.filter((t) => t.at === at);
      pouf(at, own.length ? own : houses.length ? houses : turns.filter((t) => t.at < at).slice(0, 2), own.length ? 1 : 0.75);
    });
  }
  // the big one: over all of what is new, and round each volume a ring of cloud that rolls outward on the ground
  const at = removal ? CRASH : BIG, main = houses.length ? houses : turns, heavy = houses.length ? 1 : 0.7;
  for (const g of groupsOf(main, PUFFS)) {
    const c = middleOf(g.tiles), size = (removal ? 38 : 34) * heavy * (1 + 0.45 * (Math.min(g.wide, Math.sqrt(g.tiles.length) + 0.5) - 1));
    cloud(at, c.x, c.y, removal ? 18 : 34 * heavy, size, BIG_LIFE, 1, 0, 0, 20, over(g.tiles));
    if (removal) cloud(at, c.x, c.y, 52 * heavy, size * 0.85, BIG_LIFE - 0.05, 2, 0, 0, 0, over(g.tiles));
  }
  const volumes = volumesOf(main).slice(0, 3);
  volumes.forEach((tiles, v) => {
    const m = middleOf(tiles), half = Math.max(0.5, ...tiles.map((t) => Math.max(Math.abs(t.x + 0.5 - m.x), Math.abs(t.y + 0.5 - m.y)) + 0.5));
    const n = Math.round(Math.min(RING, 7 + half * 1.5) / (volumes.length > 1 ? 1.5 : 1)), roll = 0.75 + 0.2 * half, chips = CHIPS * heavy / volumes.length;
    // behind the volume: after nothing of it
    const back = Math.max(...tiles.map((t) => t.x + t.y)), behind = (at: number) => Math.min(1.2, at - 1.2 - back);
    for (let i = 0; i < n; i++) {
      const a = (i + 0.6 * chance(seed, i, 31, v)) / n * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
      cloud(at, m.x + dx * half * 0.9, m.y + dy * half * 0.9, 5, (19 + 5 * chance(seed, i, 33, v)) * heavy * (1 + 0.12 * half), BIG_LIFE + (removal ? -0.1 : 0.03), i % 3 ? 0 : 1, dx * roll, dy * roll, 5, dx + dy < 0.3 ? Math.max(1.2, over(tiles, { x: m.x + dx * half, y: m.y + dy * half })) : behind(m.x + m.y + (dx + dy) * half * 0.9));
    }
    for (let i = 0; i < chips; i++) {
      const a = (i + chance(seed, i, 41, v)) / chips * Math.PI * 2, far = (1.6 + 1.2 * chance(seed, i, 43, v)) * (0.8 + 0.2 * half);
      out.push({
        look: "chip", at, life: 0.5, x: m.x + Math.cos(a) * half * 0.5, y: m.y + Math.sin(a) * half * 0.5, vx: Math.cos(a) * far, vy: Math.sin(a) * far,
        up: 28 * heavy, rise: 120 + 70 * chance(seed, i, 45, v), size: 5 + 3.5 * chance(seed, i, 47, v), color: COLORS[plan.material][i % 3], turn: a * 3,
      });
    }
  });
  if (removal) {
    // what stays but is built again, or closed anew, puffs a little, wherever it is
    const again = turns.filter((t) => t.at === CRASH && t.to);
    if (again.length) pouf(CRASH, again, 0.62);
    return out;
  }
  const late = turns.filter((t) => t.at === LAST), front = [...houses].sort((a, b) => a.x + a.y - b.x - b.y)[0];
  if (late.length) pouf(LAST, late, 0.8);
  else if (front) cloud(LAST, front.x + 0.45, front.y + 0.45, 66, 15, 0.36, 2, 0, 0, 26, over([front]));
  else cloud(LAST, main[0].x + 0.5, main[0].y + 0.5, 8, 15, 0.36, 1, 0, 0, 14);
  return out;
}

/** The items of a tile; squashed, its storeys come down with it. */
function pictures(tile: LayoutTile, name: string, show: (i: number, n: number) => Partial<GrowPicture>[]): GrowPicture[] {
  return tile.items.flatMap((item, i) =>
    show(i, tile.items.length).filter((s) => (s.alpha ?? 1) > 0.02 && (s.to ?? 1) > (s.from ?? 0) + 0.01).map((s, n): GrowPicture => ({
      kind: "picture", id: `${name}${tile.x},${tile.y}:${i}.${n}`, key: item.key, x: tile.x + item.ox, y: tile.y + item.oy, alpha: 1, ...s, up: item.up * ITEM_PX * (s.tall ?? 1) + (s.up ?? 0),
    }))
  );
}
const rest = (tile: LayoutTile, name: string, tall?: number): GrowPicture[] => pictures(tile, name, () => [tall === undefined ? {} : { tall }]);

/** Squash and stretch of a thing that pops up, `s` seconds after: up too far, down too far, still. */
const pop = (s: number): number => s < 0.07 ? 0.35 + 0.95 * smooth(s / 0.07) : s < 0.15 ? 1.3 - 0.42 * smooth((s - 0.07) / 0.08) : s < 0.24 ? 0.88 + 0.12 * smooth((s - 0.15) / 0.09) : 1;
/** What lands is flattened, then springs back. */
const land = (s: number): number => s < 0 ? 1 : s < 0.05 ? 1 - 0.22 * smooth(s / 0.05) : s < 0.14 ? 0.78 + 0.32 * smooth((s - 0.05) / 0.09) : s < 0.22 ? 1.1 - 0.1 * smooth((s - 0.14) / 0.08) : 1;

/** A house tile that goes up at `at`: its walls in jumps at the beats, its roof at the big one. */
function raised(tile: LayoutTile, at: number, t: number): GrowPicture[] {
  const beats = BEATS.filter((b) => b >= at), done = beats.filter((b) => b <= t), wall = done.length / beats.length;
  if (!wall) return [];
  const roof = BIG - t, up = roof > 0 ? DROP * smooth(roof / FALL) : 0, seen = roof < FALL, tall = t >= BIG ? land(t - BIG) : pop(t - done.at(-1)!);
  if (t >= BIG) return rest(tile, "n", tall);
  return pictures(tile, "n", (i, n) => {
    if (n === 1) return [{ to: EAVES * wall, tall }, ...seen ? [{ from: EAVES, up }] : []];
    if (i === n - 1) return seen ? [{ up }] : [];
    return [{ to: clamp(wall * (n - 1) - i), tall }];
  });
}

/** What the tiles that change look like, `t` seconds after the start. After the end: as they stay. */
export function growFrame(plan: GrowPlan, t: number): GrowPiece[] {
  const out: GrowPiece[] = [], over = t >= plan.seconds;
  if (over) return plan.turns.flatMap((u) => u.to ? rest(u.to, "n") : []);
  if (plan.calm) {
    const part = clamp(t / CALM);
    for (const u of plan.turns) {
      if (u.from) out.push(...pictures(u.from, "o", () => [{ alpha: u.to ? 1 : 1 - part }]));
      if (u.to) out.push(...pictures(u.to, "n", () => [{ alpha: part }]));
    }
    return out;
  }
  const rising = new Set(plan.turns.filter((u) => u.how === "rise" && u.to!.solid === "house").map(keyOf));
  // the new tiles shake when the roof lands, the old ones before they go
  const big = plan.removal ? CRASH : BIG, since = t - big, near = since >= 0 && since < 0.2 ? 0.05 * (1 - since / 0.2) * Math.sin(since * 90) : plan.removal && since < 0 ? 0.02 * Math.sin(t * 110) : 0;
  for (const u of plan.turns) {
    const s = t - u.at, from = out.length;
    if (u.how === "rise") {
      if (u.from && s < 0) out.push(...rest(u.from, "o"));
      if (s >= 0) out.push(...u.to!.solid === "house" ? raised(u.to!, u.at, t) : rest(u.to!, "n", pop(s)));
    } else if (u.how === "fall") {
      if (u.to && s >= 0.1) out.push(...rest(u.to, "n"));
      // it sinks, flatter and flatter, inside the cloud
      if (s < 0) out.push(...rest(u.from!, "o", 1));
      else if (s < 0.16) out.push(...pictures(u.from!, "o", () => [{ tall: 1.06 - 0.96 * smooth(s / 0.16), alpha: 1 - smooth((s - 0.1) / 0.06) }]));
    } else if (s < 0) {
      if (u.from) out.push(...rest(u.from, "o"));
    } else if (u.to) out.push(...rest(u.to, "n", u.how !== "swap" ? pop(s) : plan.removal ? undefined : land(s)));
    if (near && u.how !== "lay" && !(plan.removal && u.how === "swap")) for (let i = from; i < out.length; i++) out[i].x += near, out[i].y -= near;
    // the scaffolding of the waiting time stands until the roof is on
    if (rising.has(keyOf(u)) && t < BIG) {
      const sides = sidesOf(u, rising);
      if (sides) out.push({ kind: "shape", id: `s${keyOf(u)}`, look: "scaffold", x: u.x, y: u.y, up: 0, alpha: 1, size: 1, color: COLORS.timber[1], dx: sides });
    }
  }
  for (const [i, p] of (plan.puffs ?? []).entries()) {
    const shape = puffAt(p, i, t);
    if (shape) out.push(shape);
  }
  return out;
}

/** A cloud or a chip as it is at `t`; null: not yet, or no more. For who draws the buildings in another way. */
export function puffAt(p: GrowPuff, i: number, t: number): GrowShape | null {
  const s = t - p.at, u = s / p.life;
  return u > 0 && u < 1 ? p.look === "chip" ? chipAt(p, i, s, u) : cloudAt(p, i, u) : null;
}

/** Up at once, then smaller while it goes up and falls to pieces (`dy`, 0..1). */
function cloudAt(p: GrowPuff, i: number, u: number): GrowShape {
  const go = 1 - (1 - u) * (1 - u), grow = u < 0.16 ? 0.45 + 0.6 * smooth(u / 0.16) : 1.05 - 0.2 * (u - 0.16);
  return { kind: "shape", id: `d${i}`, look: "dust", x: p.x + p.vx * go, y: p.y + p.vy * go, up: p.up + p.rise * go, alpha: 1 - smooth((u - 0.85) / 0.15) * 0.7, size: p.size * grow, color: p.color, dx: p.turn, dy: smooth((u - 0.38) / 0.62), near: p.near };
}
const chipAt = (p: GrowPuff, i: number, s: number, u: number): GrowShape => (
  { kind: "shape", id: `d${i}`, look: "chip", x: p.x + p.vx * s, y: p.y + p.vy * s, up: Math.max(0, p.up + p.rise * s - 420 * s * s), alpha: 1 - smooth((u - 0.75) / 0.25), size: p.size, color: p.color, dx: p.turn + s * 14 }
);

/** The tiles whose open ground lies there at `t`: the earth of the courts and yards. */
export function earthTiles(plan: GrowPlan, t: number): { x: number; y: number }[] {
  return [
    ...plan.still.filter(isYard),
    ...plan.turns.flatMap((u) => {
      const now = t >= u.at || t >= plan.seconds ? u.to : u.from;
      return now && isYard(now) ? [now] : [];
    }),
  ].map(({ x, y }) => ({ x, y }));
}
