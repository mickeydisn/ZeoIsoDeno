/** Keeping « La Fonderie »: its tracks and the progress of its orders; what does not fit the arena is dropped. Pure. */
import { farOf } from "./ground.ts";
import { lookFrom } from "./looks.ts";
import { costOf, START } from "./money.ts";
import { rankedAgain } from "./plant.ts";
import { type Dir, type From, HIGH, isLoose, type Make, MAKE_NAMES, type Piece, type Plant, spanOf, STEP, STOCK, type Supply, SUPPLIES, type To, type Track, type Wrap } from "./types.ts";

export function save(p: Plant): unknown {
  return {
    v: 1,
    rank: p.rank,
    delivered: p.delivered,
    earned: Math.round(p.earned),
    orders: p.orders.map((o) => ({ got: o.got, pep: o.pep, state: o.state, wild: o.wild })),
    tracks: p.tracks.map((t) => ({
      id: t.id,
      from: { ...t.from },
      to: t.to && { ...t.to },
      first: isLoose(t) ? t.first : undefined,
      look: t.look && { ...t.look },
      path: t.path.map((q) => [q.cell, q.h, q.make, q.stock?.join(",") ?? "", q.waste?.join(",") ?? "", q.extras?.join(",") ?? "", q.arc ?? 0, q.face ?? -1, q.free ? 1 : 0, q.up ?? 0, q.fixed ?? 0]),
    })),
  };
}
type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag => v && typeof v === "object" ? v as Bag : {};
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
const int = (v: unknown): v is number => Number.isInteger(v);
const end = (v: unknown): From | undefined => {
  const e = bag(v);
  return int(e.port) ? { port: e.port } : int(e.track) && int(e.piece) ? { track: e.track, piece: e.piece } : undefined;
};
const goods = (v: unknown): Supply[] => String(v ?? "").split(",").filter((s): s is Supply => (SUPPLIES as readonly string[]).includes(s)).slice(0, STOCK);

function trackFrom(p: Plant, v: unknown): Track | undefined {
  const t = bag(v), from = end(t.from), path: Piece[] = [];
  for (const one of list(t.path)) {
    const [cell, h, make, stock, waste, extras, arc, face, free, up, fixed] = list(one);
    if (!int(cell) || !int(h) || p.grid.level[cell] === undefined || p.grid.level[cell] < 0 || p.house.has(cell) || !(String(make) in MAKE_NAMES)) return undefined;
    const q: Piece = { cell, h, make: make as Make };
    // (only on the section it was of, as it stands now)
    if (fixed) {
      if (!p.sections?.some((s) => s.id === fixed && s.path.some((o) => o.cell === cell && o.h === h && o.make === make))) return undefined;
      q.fixed = fixed as number;
    }
    if (stock) q.stock = goods(stock);
    if (waste) q.waste = goods(waste) as Wrap[];
    if (typeof extras === "string" && extras) q.extras = extras.split(",").filter(Boolean).slice(0, STOCK);
    if (arc === 1 || arc === 2 || arc === 3) q.arc = arc;
    if (face === 0 || face === 1 || face === 2 || face === 3) q.face = face;
    if (free === 1) q.free = true;
    if (make === "elevator") q.up = int(up) && up > 0 ? Math.min(HIGH, up) : STEP;
    // (a figure kept from when it was shorter: that track is gone, and paid back)
    const was = path[path.length - 1];
    if (was && farOf(p.grid, was.cell, cell) !== spanOf(was.make)) return undefined;
    path.push(q);
  }
  if (!int(t.id) || !from || !path.length || ("port" in from && from.port >= 0 && !p.ports[from.port]?.gives)) return undefined;
  const nowhere = isLoose({ from }), first = [0, 1, 2, 3].includes(t.first as number) ? t.first as Dir : 0;
  const to: To | undefined = end(t.to);
  return { id: t.id, from, ...(nowhere && { first }), to: to && "port" in to && !p.ports[to.port]?.wants ? undefined : to, path, look: lookFrom(t.look), riders: [], stuck: "", stuckAt: 0 };
}
/** Progress never goes back (so that « undo » keeps what was delivered); the tracks are those kept. */
export function load(p: Plant, kept: unknown): void {
  const k = bag(kept);
  if (k.v !== 1) return;
  if (int(k.rank) && k.rank !== p.rank && !p.tracks.length && !p.time) rankedAgain(p, k.rank);
  const rank = { shut: 0, open: 1, done: 2 };
  list(k.orders).forEach((v, i) => {
    const o = p.orders[i], s = bag(v);
    if (!o) return;
    if (typeof s.got === "number" && s.got >= o.got) o.got = s.got, o.pep = typeof s.pep === "number" ? s.pep : o.pep;
    if ((s.state === "open" || s.state === "done") && rank[s.state] > rank[o.state]) o.state = s.state;
    if (s.wild === true) o.wild = true;
  });
  if (typeof k.delivered === "number") p.delivered = Math.max(p.delivered, k.delivered);
  const old = p.tracks;
  p.tracks = list(k.tracks).map((v) => trackFrom(p, v)).filter((t): t is Track => !!t);
  p.earned = typeof k.earned === "number" ? Math.max(p.earned, k.earned) : START + p.tracks.reduce((n, t) => n + costOf(p, t.path), 0);
  // (what is fastened to a piece that is gone is let loose)
  const there = (e: From | To) => !("track" in e) || !!p.tracks.find((t) => t.id === e.track)?.path[e.piece];
  for (const t of p.tracks) if (!there(t.from)) t.from = { port: -1 }, t.first = 0;
  for (const t of p.tracks) if (t.to && !there(t.to)) t.to = undefined;
  p.nextId = Math.max(p.nextId, 1 + Math.max(0, ...p.tracks.map((t) => t.id)), 1 + Math.max(0, ...old.map((t) => t.id)));
}
