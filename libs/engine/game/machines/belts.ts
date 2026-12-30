/**
 * Belts: paths of the kind "strap" (steam, age 5, a quarter as fast) or "belt", directed by the way they were drawn. A belt takes from the
 * building at its first tile (the output of a workshop or mine, a reserve), its pieces ride it (beltLine.ts) and
 * go into the workshops it passes beside and into the building at its last tile, `settings.beltPerMin` pieces a
 * minute at most, with no citizen. An electric belt needs power at one end.
 * A line that ends beside another line pours onto it (joining); a line that starts beside another one, with no
 * building there, takes one piece in two from it (splitting).
 *
 * Drawn across a building, a path or a rail, a line goes under it (tunnels.ts).
 *
 *   state.belts: [{ tiles: ["x,y"...], under?, acc, line: [[item, position]...] }]   one per line, in the order it was drawn
 */
import { isBelt } from "../roads/roads.ts";
import { advance, endOf, GAP, insert, type Stop } from "./beltLine.ts";
import type { Ctx } from "../ctx.ts";
import { isOff } from "../conf.ts";
import { armEnds, armsOf } from "./arms.ts";
import { layoutSig, remember } from "./beltLayout.ts";
import { give, offered, roomFor, wants } from "./beltEnds.ts";
import { tileKey } from "../roads/graph.ts";
import { powerAt } from "./power.ts";
import { buildOf } from "../rules/lookup.ts";
import { cutUnder } from "../roads/tunnels.ts";
import { addTo, takeFrom } from "../goods/piles.ts";
import type { Belt, BeltPiece, GameState, Placed, Point, Rules, Why } from "../types.ts";

const point = (k: string): Point => {
  const [x, y] = k.split(",").map(Number);
  return { x, y };
};
const next = (a: string, b: string) => {
  const p = point(a), q = point(b);
  return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) === 1;
};

/** A line with its hidden tiles, if it has some. */
const tunnelled = (tiles: string[], under: Set<string>): { under?: string[] } => {
  const hidden = tiles.filter((k) => under.has(k));
  return hidden.length ? { under: hidden } : {};
};

/**
 * After a `path` action: records the new line of belt (`hidden`: the tiles of the stroke that go under), or cuts
 * the lines where tiles were taken off. Gives back the number of hidden tiles that went with a mouth.
 */
export function beltStroke(c: Ctx, tiles: Point[], on: boolean, hidden: Set<string> = new Set()): number {
  const { s } = c;
  const laid = (k: string) => isBelt(s.paths[k]);
  const known = new Set((s.belts ?? []).flatMap((b) => b.tiles.filter((k) => !b.under?.includes(k))));
  const lines: Belt[] = [];
  let gone = 0;
  const cut = (belt: Belt) => {
    let run: string[] = [], from = 0;
    const kept: BeltPiece[] = [];
    const under = cutUnder(belt, laid);
    gone += (belt.under?.length ?? 0) - under.size;
    [...belt.tiles, ""].forEach((k, i) => {
      if (k && (under.has(k) || (!belt.under?.includes(k) && laid(k)))) {
        if (!run.length) from = i;
        run.push(k);
      } else if (run.length) {
        const mine = (belt.line ?? []).filter(([, at]) => at >= from && at < i);
        kept.push(...mine);
        lines.push({ tiles: run, ...tunnelled(run, under), acc: 0, ...(mine.length ? { line: mine.map(([id, at]): BeltPiece => [id, at - from]) } : {}) });
        run = [];
      }
    });
    const lost = (belt.line ?? []).filter((x) => !kept.includes(x));
    const back = lost.length ? touching(s, belt.tiles[0]).find((p) => isSource(c.rules, p)) : null;
    if (back) { for (const [id] of lost) addTo(back.store, id, 1); }
  };
  for (const b of s.belts ?? []) cut(b);
  if (on) {
    let run: string[] = [];
    const push = () => {
      if (!run.length) return;
      const before = lines.find((l) => next(l.tiles[l.tiles.length - 1], run[0]));
      if (before) {
        const under = new Set([...(before.under ?? []), ...run.filter((k) => hidden.has(k))]);
        before.tiles = [...before.tiles, ...run];
        Object.assign(before, tunnelled(before.tiles, under));
      } else lines.push({ tiles: run, ...tunnelled(run, hidden), acc: 0 });
      run = [];
    };
    for (const t of tiles) {
      const k = tileKey(t.x, t.y);
      if ((!hidden.has(k) && (!laid(k) || known.has(k))) || run.includes(k)) continue;
      if (run.length && !next(run[run.length - 1], k)) push();
      run.push(k);
    }
    push();
  }
  if (lines.length) s.belts = lines;
  else delete s.belts;
  return gone;
}

/** The buildings (built) that touch the tile. */
function touching(s: GameState, k: string): Placed[] {
  const t = point(k);
  return s.placed.filter((p) => p.built && !isOff(p) && p.cells.some((c) => Math.max(Math.abs(c.x - t.x), Math.abs(c.y - t.y)) <= 1));
}

const isSource = (rules: Rules, p: Placed) => {
  const def = buildOf(rules, p.build);
  return def?.role === "depot" || !!def?.workshop || !!def?.extractor;
};
const isTarget = (rules: Rules, p: Placed) => {
  const def = buildOf(rules, p.build);
  return def?.role === "depot" || !!def?.workshop || !!def?.school || !!def?.power?.fuel;
};

const beside = (a: string, b: string) => {
  const p = point(a), q = point(b);
  return Math.abs(p.x - q.x) + Math.abs(p.y - q.y) === 1;
};

const BESIDE = new WeakMap<string[], WeakMap<string[], [number, number]>>();

/** Is this tile of the line under something? */
export const isHidden = (belt: Belt, k: string) => !!belt.under?.includes(k);

/** The first tile of `other` (not its last) beside the tile `k`, or -1. */
function tileBeside(other: string[], belt: string[], end: 0 | 1): number {
  let of = BESIDE.get(other);
  if (!of) BESIDE.set(other, of = new WeakMap());
  let found = of.get(belt);
  if (!found) {
    const at = (k: string) => other.findIndex((t, n) => n < other.length - 1 && beside(t, k));
    of.set(belt, found = [at(belt[0]), at(belt[belt.length - 1])]);
  }
  return found[end];
}

/** The other line the start (0) or the end (1) of a line touches, and the tile of it (by its index). */
function lineBeside(s: GameState, belt: Belt, end: 0 | 1): { belt: Belt; i: number } | null {
  for (const other of s.belts ?? []) {
    if (other.tiles === belt.tiles) continue;
    const i = tileBeside(other.tiles, belt.tiles, end);
    if (i >= 0 && !isHidden(other, other.tiles[i])) return { belt: other, i };
  }
  return null;
}

/** Who stands around a line (places in `s.placed`): worked out once, kept until a building changes. */
function around(s: GameState, rules: Rules, belt: Belt) {
  const first = belt.tiles[0], last = belt.tiles[belt.tiles.length - 1];
  const at = (p: Placed) => s.placed.indexOf(p);
  const froms = touching(s, first).filter((p) => isSource(rules, p)).map(at);
  // the workshops it passes beside, with the first tile that touches them
  const passed: { n: number; i: number }[] = [];
  const near = new Map<string, number>();
  for (let i = belt.tiles.length - 2; i > 0; i--) {
    if (isHidden(belt, belt.tiles[i])) continue;
    const t = point(belt.tiles[i]);
    for (const dx of [-1, 0, 1]) { for (const dy of [-1, 0, 1]) near.set(tileKey(t.x + dx, t.y + dy), i); }
  }
  s.placed.forEach((p, n) => {
    if (!p.built || isOff(p) || !buildOf(rules, p.build)?.workshop || froms.includes(n)) return;
    const tiles = p.cells.map((c) => near.get(tileKey(c.x, c.y))).filter((i): i is number => i !== undefined);
    if (tiles.length) passed.push({ n, i: Math.min(...tiles) });
  });
  const ends = touching(s, last).filter((p) => isTarget(rules, p)).map(at);
  // an arm the player placed may feed it, or empty it
  const arms = armsOf(s, rules).map(armEnds);
  const fed = arms.some((a) => belt.tiles.includes(a.front) && !isHidden(belt, a.front)), drained = arms.some((a) => belt.tiles.includes(a.back) && !isHidden(belt, a.back));
  return { froms, passed, ends, fed, drained };
}

/** Where a belt goes from and to, the power it gets, and why it does not run. */
export function beltState(s: GameState, rules: Rules, belt: Belt, sig = layoutSig(s)) {
  const first = belt.tiles[0], last = belt.tiles[belt.tiles.length - 1];
  const here = remember(belt.tiles, sig, () => around(s, rules, belt));
  const froms = here.froms.map((n) => s.placed[n]), ends = here.ends.map((n) => s.placed[n]);
  const passed = here.passed.map((x) => ({ p: s.placed[x.n], i: x.i }));
  const tos = [...new Set([...passed.map((x) => x.p), ...ends])];
  // the best pair: something to carry that fits
  let from = froms[0] ?? null, to = tos.find((p) => p !== from) ?? null;
  for (const f of froms) {
    const t = tos.find((p) => p !== f && offered(rules, f).some((x) => roomFor(s, rules, p, x.id) > 0));
    if (t) {
      from = f;
      to = t;
      break;
    }
  }
  const split = from ? null : lineBeside(s, belt, 0);
  const join = ends.some((p) => p !== from) ? null : lineBeside(s, belt, 1);
  // the strap asks for no current: steam comes at age 5, long before any electric network
  const power = s.paths[first] === "strap" ? 1 : Math.max(powerAt(s, rules, point(first)), powerAt(s, rules, point(last)));
  const { fed, drained } = here;
  const why: Why | null = !from && !split && !fed ? { code: "belt_no_source" } : !to && !join && !drained ? { code: "belt_no_target" } : power <= 0 ? { code: "no_power" } : null;
  return { from, to, passed, ends, split, join, fed, drained, power, why };
}

/** Does a belt end at this building, or an arm put in it (it can then be fed with no carrier)? */
export const beltFeeds = (s: GameState, rules: Rules, p: Placed) =>
  armsOf(s, rules).some((a) => p.cells.some((c) => tileKey(c.x, c.y) === armEnds(a).front)) || !!s.belts?.some((b) => {
    const t = point(b.tiles[b.tiles.length - 1]);
    return p.cells.some((c) => Math.max(Math.abs(c.x - t.x), Math.abs(c.y - t.y)) <= 1);
  });

/** Is what this building makes taken by a line that starts beside it, or by an arm? It then needs no reserve. */
export const beltDrains = (s: GameState, rules: Rules, p: Placed) =>
  !!s.belts?.some((b) => touching(s, b.tiles[0]).includes(p)) || armsOf(s, rules).some((a) => p.cells.some((c) => tileKey(c.x, c.y) === armEnds(a).back));

/** Pieces a second of a line at full power. */
export const beltRate = (s: GameState, rules: Rules, belt: Belt) => rules.settings.beltPerMin / (s.paths[belt.tiles[0]] === "strap" ? 240 : 60);

/**
 * The item to take from the source: the one the buildings lack the most. When they are full the line goes on
 * filling, the kinds in turn (it shows the jam): the end takes what fits from its last tile, so none blocks another.
 */
function pick(s: GameState, rules: Rules, from: Placed, tos: Placed[], line: BeltPiece[]): string | null {
  const wanted = offered(rules, from).filter((x) => x.n >= 1 && tos.some((p) => wants(s, rules, p, x.id)));
  const riding = (id: string) => line.filter((x) => x[0] === id).length;
  const lack = (id: string) => tos.reduce((n, p) => n + Math.max(0, roomFor(s, rules, p, id)), 0) - riding(id);
  const best = [...wanted].sort((a, b) => lack(b.id) - lack(a.id))[0];
  if (!best) return null;
  return lack(best.id) > 0 ? best.id : wanted.sort((a, b) => riding(a.id) - riding(b.id))[0].id;
}

export function stepBelts(c: Ctx, dt: number) {
  const { s, rules } = c;
  if (!s.belts) return;
  // replaced, never changed in place: a tick shares the old lines (see clone.ts)
  const next = s.belts.map((b): Belt => ({ ...b, line: b.line ?? [] }));
  // a list is copied only when a piece is put on it (a line where nothing happens keeps its own)
  const mine = new Set<BeltPiece[]>();
  const own = (b: Belt) => {
    if (!mine.has(b.line!)) mine.add(b.line = [...b.line!]);
    return b.line!;
  };
  const work: GameState = { ...s, belts: next };
  const sig = layoutSig(s), states = next.map((belt) => beltState(work, rules, belt, sig));
  next.forEach((belt, n) => {
    const st = states[n], power = st.why?.code === "no_power" ? 0 : st.power > 0 ? st.power : 1;
    const step = beltRate(s, rules, belt) * GAP * power * dt, end = endOf(belt.tiles.length);
    if (!power) return;
    const stops: Stop[] = st.passed.filter((x) => !st.ends.includes(x.p)).map((x) => ({ at: x.i + 0.5, take: (item) => give(s, rules, x.p, item) }));
    for (const p of st.ends) { if (p !== st.from) stops.push({ at: end, reach: 1, take: (item) => give(s, rules, p, item) }); }
    // the branches that start beside this line: one piece in two goes onto them, all of it when they are full
    next.forEach((branch, k) => {
      const split = states[k].split;
      if (split?.belt !== belt) return;
      stops.push({
        at: split.i + 0.5,
        take: (item, passes) => {
          if (!belt.turn && insert(own(branch), item, 0)) return (belt.turn = true);
          if (passes) belt.turn = false;
          return false;
        },
      });
    });
    const join = st.join;
    if (join) stops.push({ at: end, take: (item) => insert(own(join.belt), item, join.i + 0.5) });
    belt.line = advance(belt.line!, step, end, stops);
  });
  next.forEach((belt, n) => {
    const st = states[n];
    if (st.why) return void (belt.acc = 0);
    let acc = belt.acc + beltRate(s, rules, belt) * st.power * dt;
    let line = belt.line!;
    // a line pouring onto this one has pieces waiting: the source leaves room between its own for them
    const space = next.some((b, k) => states[k].join?.belt === belt && b.line!.length) ? GAP * 2.5 : GAP;
    // one piece after the other at the start of the line, as long as there is room
    while (acc >= 1) {
      const tail = line.length ? line[line.length - 1][1] : Infinity;
      if (tail < space - 1e-6) break;
      const at = Math.round(Math.max(0, Math.min(tail - space, (acc - 1) * GAP)) * 1000) / 1000;
      if (!st.from) break; // a branch is fed by the line it leaves (above)
      const tos = [...new Set([...st.ends, ...st.passed.map((x) => x.p)])];
      const id = pick(s, rules, st.from, tos, line) ?? (st.join || st.drained ? offered(rules, st.from).find((x) => x.n >= 1)?.id : null);
      if (!id) break;
      takeFrom(st.from.store, id, 1);
      (line = own(belt)).push([id, at]);
      acc -= 1;
    }
    belt.acc = Math.min(acc, 1);
  });
  s.belts = next.map((belt) => {
    const out: Belt = { tiles: belt.tiles, acc: belt.acc };
    if (belt.under) out.under = belt.under;
    if (belt.line!.length) out.line = belt.line;
    if (belt.turn) out.turn = true;
    const item = belt.line![0]?.[0] ?? belt.item;
    if (item) out.item = item;
    return out;
  });
}
