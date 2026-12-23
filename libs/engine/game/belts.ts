/**
 * Belts: paths of the kind "strap" (steam, age 6, a quarter as fast) or "belt", directed by the way they were drawn. A belt takes from the
 * building at its first tile (the output of a workshop, a reserve) and puts into the building at its
 * last tile (the input of a workshop, school or generator, or a reserve), `settings.beltPerMin`
 * pieces a minute, with no citizen. It needs electric power at one end.
 *
 *   state.belts: [{ tiles: ["x,y"...], acc }]   one per line, in the order it was drawn
 */
import { isBelt } from "./roads.ts";
import type { Ctx } from "./ctx.ts";
import { accepts, isOff, keptOf } from "./conf.ts";
import { tileKey } from "./graph.ts";
import { powerAt } from "./power.ts";
import { buildOf } from "./rules.ts";
import { addTo, amountOf, depotRoom, takeFrom } from "./walking.ts";
import type { Belt, GameState, Placed, Point, Rules, Stack, Why } from "./types.ts";

const point = (k: string): Point => {
  const [x, y] = k.split(",").map(Number);
  return { x, y };
};
const next = (a: string, b: string) => {
  const p = point(a), q = point(b);
  return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) === 1;
};

/** After a `path` action: records the new line of belt, or cuts the lines where tiles were taken off. */
export function beltStroke(c: Ctx, tiles: Point[], on: boolean) {
  const { s } = c;
  const laid = (k: string) => isBelt(s.paths[k]);
  const known = new Set((s.belts ?? []).flatMap((b) => b.tiles));
  const lines: Belt[] = [];
  const cut = (belt: Belt) => {
    let run: string[] = [];
    for (const k of [...belt.tiles, ""]) {
      if (k && laid(k)) run.push(k);
      else if (run.length) {
        lines.push({ tiles: run, acc: 0 });
        run = [];
      }
    }
  };
  for (const b of s.belts ?? []) cut(b);
  if (on) {
    let run: string[] = [];
    const push = () => {
      if (!run.length) return;
      const before = lines.find((l) => next(l.tiles[l.tiles.length - 1], run[0]));
      if (before) before.tiles = [...before.tiles, ...run];
      else lines.push({ tiles: run, acc: 0 });
      run = [];
    };
    for (const t of tiles) {
      const k = tileKey(t.x, t.y);
      if (!laid(k) || known.has(k) || run.includes(k)) continue;
      if (run.length && !next(run[run.length - 1], k)) push();
      run.push(k);
    }
    push();
  }
  if (lines.length) s.belts = lines;
  else delete s.belts;
}

/** The buildings (built) that touch the tile. */
function touching(s: GameState, k: string): Placed[] {
  const t = point(k);
  return s.placed.filter((p) => p.built && !isOff(p) && p.cells.some((c) => Math.max(Math.abs(c.x - t.x), Math.abs(c.y - t.y)) <= 1));
}

/** How many of `item` the building can still take from a belt. */
export function roomFor(rules: Rules, p: Placed, item: string): number {
  const def = buildOf(rules, p.build);
  if (def?.role === "depot") return accepts(p, item) ? depotRoom(p, def) : 0;
  if (def?.workshop) return def.workshop.in.some((x) => x.id === item) ? def.workshop.inCap - amountOf(p.input, item) : 0;
  if (def?.school) return rules.unlocks.some((u) => u.cost.some((x) => x.id === item)) ? def.school.inCap - amountOf(p.input, item) : 0;
  if (def?.power?.fuel?.item === item) return rules.settings.fuelCap - amountOf(p.input, item);
  return 0;
}

/** What can be taken from the building: the output of a workshop, or a reserve above its `keep`. */
export function offered(rules: Rules, p: Placed): Stack[] {
  const def = buildOf(rules, p.build);
  if (def?.workshop || def?.extractor) return p.store;
  if (def?.role !== "depot") return [];
  return p.store.map((x) => ({ id: x.id, n: x.n - keptOf(p, x.id) })).filter((x) => x.n > 0);
}

const isSource = (rules: Rules, p: Placed) => {
  const def = buildOf(rules, p.build);
  return def?.role === "depot" || !!def?.workshop;
};
const isTarget = (rules: Rules, p: Placed) => {
  const def = buildOf(rules, p.build);
  return def?.role === "depot" || !!def?.workshop || !!def?.school || !!def?.power?.fuel;
};

/** Where a belt goes from and to, the power it gets, and why it does not run. */
export function beltState(s: GameState, rules: Rules, belt: Belt): { from: Placed | null; to: Placed | null; power: number; why: Why | null } {
  const first = belt.tiles[0], last = belt.tiles[belt.tiles.length - 1];
  const froms = touching(s, first).filter((p) => isSource(rules, p));
  // at its end, and the workshops it passes beside
  // the tiles beside the middle of the line: one look per building, however long the line
  const reach = new Set(belt.tiles.slice(1, -1).map(point).flatMap((p) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => tileKey(p.x + dx, p.y + dy)))));
  const beside = s.placed.filter((p) => p.built && !isOff(p) && !!buildOf(rules, p.build)?.workshop && !froms.includes(p) && p.cells.some((c) => reach.has(tileKey(c.x, c.y))));
  const tos = [...new Set([...beside, ...touching(s, last).filter((p) => isTarget(rules, p))])];
  // the best pair: something to carry that fits
  let from = froms[0] ?? null, to = tos.find((p) => p !== from) ?? null;
  for (const f of froms) {
    const t = tos.find((p) => p !== f && offered(rules, f).some((x) => roomFor(rules, p, x.id) > 0));
    if (t) {
      from = f;
      to = t;
      break;
    }
  }
  // the strap asks for no current: steam comes at age 6, long before any electric network
  const power = s.paths[first] === "strap" ? 1 : Math.max(powerAt(s, rules, point(first)), powerAt(s, rules, point(last)));
  const why = !from ? { code: "belt_no_source" } : !to ? { code: "belt_no_target" } : power <= 0 ? { code: "no_power" } : null;
  return { from, to, power, why };
}

/** Does a belt end at this building (it can be fed with no carrier)? */
export const beltFeeds = (s: GameState, p: Placed) =>
  !!s.belts?.some((b) => {
    const t = point(b.tiles[b.tiles.length - 1]);
    return p.cells.some((c) => Math.max(Math.abs(c.x - t.x), Math.abs(c.y - t.y)) <= 1);
  });

export function stepBelts(c: Ctx, dt: number) {
  const { s, rules } = c;
  if (!s.belts) return;
  // replaced, never changed in place: a tick shares the old lines (see clone.ts)
  s.belts = s.belts.map((belt) => {
    const { from, to, power, why } = beltState(s, rules, belt);
    if (why || !from || !to) return belt.acc ? { ...belt, acc: 0 } : belt;
    let acc = belt.acc + rules.settings.beltPerMin / (s.paths[belt.tiles[0]] === "strap" ? 240 : 60) * power * dt;
    let item = offered(rules, from).find((x) => roomFor(rules, to, x.id) > 0)?.id;
    for (const st of offered(rules, from)) {
      const n = Math.min(Math.floor(acc), st.n, roomFor(rules, to, st.id));
      if (n <= 0) continue;
      const def = buildOf(rules, to.build)!;
      takeFrom(from.store, st.id, n);
      addTo(def.role === "depot" ? to.store : to.input, st.id, n);
      acc -= n;
      item = st.id;
      break;
    }
    return { ...belt, acc: Math.min(acc, 1), ...(item ? { item } : {}) };
  });
}
