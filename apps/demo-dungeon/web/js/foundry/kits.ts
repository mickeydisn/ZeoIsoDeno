/**
 * « Modèles de voie »: ready-made bits of track, copied from the map or built in, turned about their anchor and laid again.
 * Shared by La Fonderie, Le Rempart and Les Foyers. Pure; every refusal is a short French reason.
 */
import { back, clash, dirOf, groundOf, inYard, openCell, shown, spread, stepOf, turned, why } from "./ground.ts";
import { cash, COST, costOf } from "./money.ts";
import { lineAt, uniteAll } from "./meet.ts";
import { aheadOf, afterEnd, begin, dirAt, heading, loose, remove, settleAll } from "./track.ts";
import { ANY, CLEAR, type Dir, fallFor, HIGH, isLoose, type Make, MAKE_NAMES, type Piece, type Plant, spanOf, type Track } from "./types.ts";

/** One piece: tile and level from the anchor, in the frame of the kit unturned. */
export interface KitPiece { x: number; y: number; h: number; make: Make; arc?: 1 | 2 | 3; face?: Dir; free?: boolean; up?: number }
export interface KitLine { first: Dir; path: KitPiece[] }
/** `at`: which end is the anchor (end 0: entry, 1: exit); that piece is at 0,0,0. `lift`: levels the anchor stood over the ground. */
export interface Kit { id: string; name: string; own: boolean; lift: number; at: { line: number; end: 0 | 1 }; lines: KitLine[] }
/** Pieces in one kit. */
export const KIT_MOST = 200;

const belts = (hs: readonly number[], x = 0, y = 0, d: Dir = 0): KitPiece[] =>
  hs.map((h, i) => ({ x: x + i * [1, 0, -1, 0][d], y: y + i * [0, 1, 0, -1][d], h, make: "belt" }));
const preset = (id: string, name: string, lift: number, ...lines: KitLine[]): Kit => ({ id, name, own: false, lift, at: { line: 0, end: 0 }, lines });
const rail = (x: number, y: number, h: number, more: Partial<KitPiece> = {}): KitPiece => ({ x, y, h, make: "belt", ...more });
export const PRESETS: readonly Kit[] = [
  // (up as the chain pulls, then straight down)
  preset("fall", "Montée et chute", 0, { first: 0, path: [...belts([0, 1, 2, 3, 4]), rail(5, 0, 4, { make: "drop" }), rail(7, 0, 0)] }),
  // (the same, sent back the way it came by two short curves)
  preset("u", "Demi-tour", 0, { first: 0, path: [...belts([0, 1, 2, 3, 4, 4]), rail(5, 1, 4), rail(4, 1, 4, { make: "drop" }), rail(2, 1, 0), rail(1, 1, 0)] }),
  // (two U, one after the other, on three lanes side by side: up 1, back, up 3, back, a steep fall of 4, a small hump, and out the way it came in)
  preset("knot", "Nœud", 0, {
    first: 0,
    path: [
      ...belts([0, 0, 0, 1, 1]), ...belts([1, 2, 3, 4, 4], 4, 1, 2),
      rail(0, 2, 4), rail(1, 2, 4, { make: "drop" }), ...belts([0, 1, 0, 0], 3, 2),
    ],
  }),
  // (in on the first of three lanes, up 1, a wide turn to the third, up 3, back on the middle one, in the air over the wide turn, then the steep fall)
  preset("over", "Nœud croisé", 0, {
    first: 0,
    path: [
      rail(0, 0, 0), rail(1, 0, 0), rail(2, 0, 1, { arc: 1 }), rail(3, 0, 1, { arc: 2 }), rail(3, 1, 1, { arc: 3 }), ...belts([1, 2, 3, 4], 3, 2, 2),
      ...belts([4, 4, 4, 4], 0, 1), rail(4, 1, 4, { make: "drop" }), rail(6, 1, 0),
    ],
  }),
  preset("cross", "Croisement", 0, {
    first: 0,
    path: [rail(0, 0, 0), rail(1, 0, 0, { make: "lift" }), rail(3, 0, 4), rail(4, 0, 4, { make: "drop" }), rail(6, 0, 0)],
  }, { first: 1, path: belts([0, 1, 1, 1, 0], 3, -2, 1) }),
];

/** Corners of a rectangle of tiles, both included, in any order. */
export interface Box { x0: number; y0: number; x1: number; y1: number }
/** What is copied before an anchor is chosen: plain copies of pieces, on their tiles of the plant. */
export interface Grab { lines: { first: Dir; path: Piece[] }[] }

const copyOf = ({ cell, h, make, arc, face, free, up }: Piece): Piece => {
  const q: Piece = { cell, h, make };
  if (arc) q.arc = arc;
  if (face !== undefined) q.face = face;
  if (free) q.free = true;
  if (up !== undefined) q.up = up;
  return q;
};
export function grab(p: Plant, box: Box): Grab {
  const { w } = p.grid, x0 = Math.min(box.x0, box.x1), x1 = Math.max(box.x0, box.x1), y0 = Math.min(box.y0, box.y1), y1 = Math.max(box.y0, box.y1);
  const inside = (c: number) => c >= 0 && c % w >= x0 && c % w <= x1 && Math.floor(c / w) >= y0 && Math.floor(c / w) <= y1;
  const lines: Grab["lines"] = [];
  let count = 0;
  for (const t of p.tracks) {
    let run: number[] = [];
    const close = () => {
      while (run.length && t.path[run.at(-1)!].make === "jump") run.pop();
      if (!run.length) return;
      // (only the first line may be cut short)
      if (count + run.length > KIT_MOST) {
        if (count) return void (run = []);
        run.length = KIT_MOST;
        while (run.length && t.path[run.at(-1)!].make === "jump") run.pop();
      }
      const a = run[0], z = run.at(-1)!, path = run.map((k) => copyOf(t.path[k]));
      path.forEach((q, i) => {
        if (!q.arc) return;
        const from = i - q.arc + 1;
        if (![1, 2, 3].every((n) => path[from + n - 1] && t.path[a + from + n - 1].arc === n)) delete q.arc;
      });
      if (z < t.path.length - 1) {
        const on = dirAt(p, t, z + 1);
        if (on === dirAt(p, t, z)) delete path.at(-1)!.face;
        else path.at(-1)!.face = on;
      }
      lines.push({ first: dirAt(p, t, a), path }), count += path.length;
      run = [];
    };
    t.path.forEach((q, k) => {
      if (q.fixed === undefined && spread(p.grid, q, dirAt(p, t, k)).every(([c]) => inside(c))) run.push(k);
      else close();
    });
    close();
  }
  return { lines };
}

/** `d`: the way the track goes there. */
export interface End { line: number; end: 0 | 1; cell: number; h: number; d: Dir }
export function endsOf(p: Plant, g: Grab): End[] {
  return g.lines.flatMap(({ first, path }, line): End[] => {
    const a = path[0], z = path.at(-1)!, n = path.length;
    return [
      { line, end: 0, cell: a.cell, h: a.h, d: first },
      { line, end: 1, cell: z.cell, h: z.h, d: z.face ?? (n > 1 ? dirOf(p.grid, path[n - 2].cell, z.cell) : first) },
    ];
  });
}
/** The entry of the longest line. */
export function anchorOf(g: Grab): { line: number; end: 0 | 1 } {
  let line = 0;
  g.lines.forEach((l, i) => { if (l.path.length > g.lines[line].path.length) line = i; });
  return { line, end: 0 };
}
export function kitOf(p: Plant, g: Grab, at: { line: number; end: 0 | 1 }, name: string, id: string): Kit {
  const { w } = p.grid, path = g.lines[at.line].path, a = at.end ? path.at(-1)! : path[0];
  const lines = g.lines.map((l): KitLine => ({
    first: l.first,
    path: l.path.map(({ cell, h, make, ...more }) => ({ x: cell % w - a.cell % w, y: Math.floor(cell / w) - Math.floor(a.cell / w), h: h - a.h, make, ...more })),
  }));
  return { id, name, own: true, lift: a.h - groundOf(p, a.cell), at: { ...at }, lines };
}
/** Turned `turn` quarters clockwise (Dir + turn) about the anchor. */
export function turnedKit(k: Kit, turn: number): Kit {
  const n = ((turn % 4) + 4) % 4;
  const piece = (q: KitPiece): KitPiece => {
    let { x, y } = q;
    for (let i = 0; i < n; i++) [x, y] = [0 - y, x];
    return { ...q, x, y, ...(q.face !== undefined && { face: turned(q.face, n) }) };
  };
  return { ...k, at: { ...k.at }, lines: k.lines.map((l) => ({ first: turned(l.first, n), path: l.path.map(piece) })) };
}

/** A kit put on the plant, or why not. `cell`, `base`: the tile and level of its anchor. Pieces off the map are not in `lines`. */
export interface Put { cell: number; base: number; lines: { first: Dir; path: Piece[] }[]; why: string; bad: number[]; gold: number; joins: { entry: boolean; exit: boolean } }
type Spot = Pick<Piece, "cell" | "h">;
const OFF = "Ça dépasse de la carte", BUSY = "Une voie est déjà là : monte ou descends", LOW = "Le sol est plus haut ici : monte le modèle";
const short = (n: number) => `Il te manque ${n} pièces d’or`;

/** The kit with its anchor on `cell` at level `base`, judged against the ground and what stands on it. */
function place(p: Plant, k: Kit, cell: number, base: number): Pick<Put, "lines" | "why" | "bad"> {
  const { w, h: tall } = p.grid, ax = cell % w, ay = Math.floor(cell / w), bad = new Set<number>();
  let reason = "", off = false;
  const no = (c: number, why: string) => { bad.add(c), reason ||= why; };
  const lines = k.lines.map(({ first, path }) => {
    const laid: Piece[] = [];
    path.forEach(({ x, y, h, ...more }, i) => {
      const px = ax + x, py = ay + y;
      if (cell < 0 || px < 0 || py < 0 || px >= w || py >= tall) return void (off = true);
      const q: Piece = { ...more, cell: py * w + px, h: base + h };
      laid.push(q);
      const prev = path[i - 1], d = prev ? (x > prev.x ? 0 : y > prev.y ? 1 : x < prev.x ? 2 : 3) : first;
      for (const [c, low, high] of spread(p.grid, q, d)) {
        if (c < 0) { off = true; continue; }
        const open = openCell(p, c), ground = groundOf(p, c);
        if (open && low < ground) no(c, LOW);
        else if (open && low > ground + HIGH) no(c, "Trop haut");
        else {
          // (a way in only takes the end of a line, a plain rail on the ground)
          const at = p.portAt.get(c), door = at !== undefined && low < ground + CLEAR;
          const got = door && !(i === path.length - 1 && q.make === "belt" && q.h === ground && !p.ports[at].out)
            ? (!shown(p, at) ? "Future porte : contourne" : p.ports[at].out ? "C’est une sortie : passe plus haut" : "Une entrée : finis-y au ras du sol, ou passe plus haut")
            : why(p, ANY, c, low) || (clash(p, c, low, high) ? BUSY : "");
          if (got) no(c, inYard(p, c) ? got : "La barrière est là : reste dans l’enceinte");
        }
      }
    });
    return { first, path: laid };
  }).filter((l) => l.path.length);
  return { lines, why: off ? OFF : reason, bad: [...bad] };
}

/** The level an end that waits, or a way out, gives to the entry of the anchor's line. */
function offered(p: Plant, cell: number, d: Dir): number | undefined {
  for (const t of p.tracks) {
    const end = t.path.at(-1)!;
    if (!t.to && heading(p, t) === d && afterEnd(p, t, d) === cell) return end.h - fallFor(end);
  }
  const port = wayOut(p, stepOf(p.grid, cell, back(d)));
  return port === undefined ? undefined : groundOf(p, p.ports[port].cell);
}
/** The free way out on this tile. */
function wayOut(p: Plant, cell: number): number | undefined {
  const port = cell < 0 ? undefined : p.portAt.get(cell);
  if (port === undefined || !p.ports[port].out || !p.ports[port].gives || !shown(p, port)) return undefined;
  return p.tracks.some((t) => "port" in t.from && t.from.port === port) ? undefined : port;
}

export function putKit(p: Plant, k: Kit, cell: number, turn: number, nudge: number): Put {
  const kit = turnedKit(k, turn), floor = (cell < 0 ? 0 : groundOf(p, cell)) + k.lift;
  const fits = (h: number) => !place(p, kit, cell, h).why;
  const wish = cell >= 0 && !kit.at.end ? offered(p, cell, kit.lines[kit.at.line].first) : undefined;
  const level = wish !== undefined && fits(wish) ? wish : [0, 1, 2, 3, 4].map((n) => floor + n).find(fits) ?? floor;
  const base = level + nudge, got = place(p, kit, cell, base);
  const put: Put = { cell, base, ...got, gold: costOf(p, got.lines.flatMap((l) => l.path)), joins: { entry: false, exit: false } };
  if (put.why) return put;
  const sim: Plant = { ...p, tracks: structuredClone(p.tracks) }, { first, last, stubs } = layPut(sim, put);
  put.gold += stubs * COST.belt;
  put.joins = joinsAt(sim, first, last);
  const missing = put.gold - cash(p);
  if (missing > 0) put.why = short(missing);
  return put;
}
/** Whether the line from `first` to `last` goes on from, or into, something. */
function joinsAt(p: Plant, first: Spot, last: Spot): Put["joins"] {
  const a = lineAt(p, first), z = lineAt(p, last);
  const before = (on: { t: Track; at: number }) => on.at > 0 || !isLoose(on.t);
  const after = (on: { t: Track; at: number }) => on.at < on.t.path.length - 1 || !!on.t.to;
  // (it may have been taken from its other end)
  const round = !!a && !!z && a.t === z.t && a.at > z.at;
  return { entry: !!a && (round ? after(a) : before(a)), exit: !!z && (round ? before(z) : after(z)) };
}

/**
 * Lays a kit that fits: loose lines, each begun on the way out right behind it if there is one, then what touches is one.
 * `first`, `last`: the ends of the anchor's line; `far`: the one that is not the anchor; `stubs`: rails added on ways out.
 */
export function layPut(p: Plant, put: Put): { first: Spot; last: Spot; far: Spot; stubs: number } {
  const spot = ({ cell, h }: Piece): Spot => ({ cell, h }), here = (q: Piece) => q.cell === put.cell && q.h === put.base;
  const entry = put.lines.find((l) => here(l.path[0])), own = entry ?? put.lines.find((l) => here(l.path.at(-1)!)) ?? put.lines[0];
  const first = spot(own.path[0]), last = spot(own.path.at(-1)!);
  const laid = put.lines.map((l) => loose(p, l.path.map((q) => ({ ...q })), l.first));
  let stubs = 0;
  for (const o of laid) {
    const d = o.first!, port = wayOut(p, stepOf(p.grid, o.path[0].cell, back(d)));
    if (port === undefined) continue;
    const at = p.ports[port].cell, ground = groundOf(p, at);
    if (Math.abs(o.path[0].h - ground) > 1 || clash(p, at, ground, ground)) continue;
    const got = begin(p, { port });
    if (typeof got === "string") continue;
    if (d !== dirAt(p, got, 0)) got.path[0].face = d;
    if (aheadOf(p, got, d) === o) stubs++;
    else remove(p, got);
  }
  settleAll(p), uniteAll(p);
  return { first, last, far: entry ? last : first, stubs };
}

/** The anchor's tile and the turn that put the entry of its line on `cell`, going the way `d`. */
function onto(p: Plant, k: Kit, cell: number, d: Dir): { cell: number; turn: number } | undefined {
  const turn = (d - k.lines[k.at.line].first + 4) % 4, q = turnedKit(k, turn).lines[k.at.line].path[0];
  const { w, h } = p.grid, x = cell % w - q.x, y = Math.floor(cell / w) - q.y;
  return cell < 0 || x < 0 || y < 0 || x >= w || y >= h ? undefined : { cell: y * w + x, turn };
}
/** Where a finger on this tile means to go: after an open end, or a free way out; undefined: just the tile. */
export function snap(p: Plant, k: Kit, cell: number): { cell: number; turn: number } | undefined {
  if (cell < 0) return undefined;
  for (const t of p.tracks) {
    if (t.to) continue;
    const d = heading(p, t), on = afterEnd(p, t, d);
    if ((cell === on || cell === t.path.at(-1)!.cell) && openCell(p, on)) return onto(p, k, on, d);
  }
  for (const c of [cell, ...([0, 1, 2, 3] as Dir[]).map((d) => stepOf(p.grid, cell, d))]) {
    const port = wayOut(p, c);
    if (port === undefined) continue;
    // (on the way out itself, or on the building it belongs to: straight out of it, or by a side if only there it fits)
    const ahead = back(p.ports[port].toward), own = c === cell || !openCell(p, cell);
    const ways = (own ? [ahead, turned(ahead, 1), turned(ahead, 3)] : [dirOf(p.grid, c, cell)]).flatMap((d) => {
      const on = stepOf(p.grid, c, d), got = openCell(p, on) ? onto(p, k, on, d) : undefined;
      return got ? [got] : [];
    });
    if (ways.length) return ways.find((o) => !putKit(p, k, o.cell, o.turn, 0).why) ?? ways[0];
  }
}
/** Right after the end of this open line (for a kit asked for while one builds). */
export function after(p: Plant, k: Kit, t: Track): { cell: number; turn: number } | undefined {
  if (t.to) return undefined;
  const d = heading(p, t);
  return onto(p, k, afterEnd(p, t, d), d);
}

const pieces = (k: Kit): KitPiece[] => k.lines.flatMap((l) => l.path);
/** The makes it uses, but for plain rails. */
export const makesOf = (k: Kit): Make[] => [...new Set(pieces(k).map((q) => q.make))].filter((m) => m !== "belt");
const fallOfPiece = (q: KitPiece): number => fallFor({ ...q, cell: 0 });
/** The tiles and levels it takes: x0 to x1, y0 to y1, low to high. */
function bounds(k: Kit): { x0: number; y0: number; x1: number; y1: number; low: number; high: number } {
  const xs: number[] = [], ys: number[] = [], hs: number[] = [];
  for (const { first, path } of k.lines) {
    path.forEach((q, i) => {
      const prev = path[i - 1], d = prev ? (q.x > prev.x ? 0 : q.y > prev.y ? 1 : q.x < prev.x ? 2 : 3) : first;
      const far = (q.make === "jump" ? 1 : spanOf(q.make)) - 1;
      xs.push(q.x, q.x + far * [1, 0, -1, 0][d]), ys.push(q.y, q.y + far * [0, 1, 0, -1][d]), hs.push(q.h, q.h - fallOfPiece(q));
    });
  }
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), low: Math.min(...hs), high: Math.max(...hs) };
}
export const sizeOf = (k: Kit): { pieces: number; wide: number; deep: number; tall: number; gold: number } => {
  // (as on flat ground, its legs with it)
  const b = bounds(k), all = pieces(k), flat = plantFor(k);
  return { pieces: all.length, wide: b.x1 - b.x0 + 1, deep: b.y1 - b.y0 + 1, tall: b.high - b.low, gold: costOf(flat, flat.tracks.flatMap((t) => t.path)) };
};
/** A little ground of its own that holds the kit, to be drawn: tracks are loose lines. */
export function plantFor(k: Kit, turn = 0): Plant {
  const kit = turnedKit(k, turn), b = bounds(kit), w = b.x1 - b.x0 + 3, h = b.y1 - b.y0 + 3;
  const p: Plant = {
    grid: { x: 0, y: 0, w, h, level: new Int16Array(w * h), solid: new Uint8Array(w * h) },
    machines: [], house: new Map(), ports: [], portAt: new Map(), tracks: [], nextId: 1, orders: [], rank: 0, time: 0, delivered: 0, earned: 0, last: [], events: [],
  };
  for (const { first, path } of kit.lines) {
    loose(p, path.map(({ x, y, h: level, ...more }) => ({ ...more, cell: (y - b.y0 + 1) * w + x - b.x0 + 1, h: level - b.low })), first);
  }
  return p;
}

type Bag = Record<string, unknown>;
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
const within = (v: unknown, low: number, high: number): v is number => Number.isInteger(v) && (v as number) >= low && (v as number) <= high;
const FAR = 1000;

function pieceFrom(v: unknown): KitPiece | undefined {
  const [x, y, h, make, arc, face, free, up] = list(v);
  if (!within(x, -FAR, FAR) || !within(y, -FAR, FAR) || !within(h, -2 * HIGH, 2 * HIGH) || typeof make !== "string" || !Object.hasOwn(MAKE_NAMES, make)) return undefined;
  if (!within(arc, 0, 3) || !within(face, -1, 3) || !within(free, 0, 1) || !within(up, 0, HIGH)) return undefined;
  return { x, y, h, make: make as Make, ...(arc && { arc: arc as 1 | 2 | 3 }), ...(face >= 0 && { face: face as Dir }), ...(free && { free: true }), ...(up && { up }) };
}
function kitFrom(v: unknown): Kit | undefined {
  const k = (v && typeof v === "object" ? v : {}) as Bag, [line, end] = list(k.a), lines: KitLine[] = [];
  if (typeof k.i !== "string" || !k.i || typeof k.n !== "string" || !k.n || !within(k.l, -HIGH, HIGH)) return undefined;
  let count = 0;
  for (const one of list(k.p)) {
    const [first, raw] = list(one), path: KitPiece[] = [];
    if (!within(first, 0, 3) || !list(raw).length || (count += list(raw).length) > KIT_MOST) return undefined;
    for (const r of list(raw)) {
      const q = pieceFrom(r), was = path.at(-1);
      // (each comes right after the one before, straight)
      if (!q || (was && ((q.x !== was.x && q.y !== was.y) || Math.abs(q.x - was.x) + Math.abs(q.y - was.y) !== spanOf(was.make)))) return undefined;
      path.push(q);
    }
    lines.push({ first: first as Dir, path });
  }
  if (!within(line, 0, lines.length - 1) || !within(end, 0, 1)) return undefined;
  const a = lines[line].path.at(end ? -1 : 0)!;
  if (a.x || a.y || a.h) return undefined;
  return { id: k.i, name: k.n, own: true, lift: k.l, at: { line, end: end as 0 | 1 }, lines };
}
/** Kept kits: read strictly (anything odd is left out). */
export const kitsFrom = (v: unknown): Kit[] => list(v).map(kitFrom).filter((k): k is Kit => !!k);
/** Kept kits, written short. */
export const kitsTo = (all: readonly Kit[]): unknown =>
  all.map((k) => ({
    i: k.id,
    n: k.name,
    l: k.lift,
    a: [k.at.line, k.at.end],
    p: k.lines.map((l) => [l.first, l.path.map((q) => [q.x, q.y, q.h, q.make, q.arc ?? 0, q.face ?? -1, q.free ? 1 : 0, q.up ?? 0])]),
  }));
