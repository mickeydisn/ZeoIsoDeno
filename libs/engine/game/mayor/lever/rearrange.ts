/**
 * What the mayor takes away, looked at once at each review (daily.ts): a quarter whose workshops serve nothing any
 * more, a quarter too far that it puts up again where the plan has a plot today (the new one first, the old one only
 * once the new one works), and the streets and short cuts nobody walks on. A street goes only when every building keeps
 * its way, no walk counted gets much longer, and the city stays open on its sides.
 */
import { choose, middle } from "../../cityMayor/decide.ts";
import { cityNow, keepFree } from "../../cityMayor/ground.ts";
import { newMayor, type Skipped } from "../../cityMayor/types.ts";
import { builtTiles, ringKeys } from "../../sites/built.ts";
import { courtTiles, opensOn, pathLevels } from "../../people/courts.ts";
import { bedsOf } from "../../research/effects.ts";
import { type Field, type Grid, grow, newField, newGrid } from "../../roads/field.ts";
import { growCost, kindOf } from "../../growing/lookup.ts";
import { homesNow, lodgedAt } from "../../people/homes.ts";
import { isBelt } from "../../roads/roads.ts";
import { tableBuilds } from "../../work/tableWork.ts";
import { AROUND, keyOf, type Tile, tileOf } from "../../streets/tiles.ts";
import type { BuildDef, GameState, Placed, Point } from "../../types.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Need } from "../know/daily.ts";
import { HABITS } from "../know/habits.ts";
import { CITY } from "../place/landConfig.ts";
import { idleTiles } from "../see/occupancy.ts";
import { outs } from "../../rules/lookup.ts";
import type { Act } from "../act/option.ts";
import type { Steps } from "../act/steps.ts";
import { WORTH } from "../wish/worth.ts";
import { homes as moreHomes } from "./homes.ts";
import { dist } from "../../common.ts";

/** A quarter on its way out; `at`: where the one that replaces it goes, `to`: its number once it is founded. */
export interface Move {
  id: number;
  since: number;
  share: number;
  at?: Point;
  to?: number;
}

/** Kept in the note of the mayor, so that a game taken up again finishes what was begun. */
export interface Moves {
  /** The first review looked at, and the last one counted. */
  from: number;
  seen: number;
  /** The review at which each quarter was first seen, and the reviews in a row it served nothing. */
  born: Record<number, number>;
  still: Record<number, number>;
  move: Move | null;
  /** The review of the last quarter taken down, and the quarters that are left alone until a review. */
  down: number;
  left: Record<number, number>;
  /** The tiles of street taken away: not to be laid again (cityPlan.ts). */
  closed: string[];
  /** What was done, in words. */
  log: string[];
}

export const noMoves = (): Moves => ({ from: -1, seen: -1, born: {}, still: {}, move: null, down: -1, left: {}, closed: [], log: [] });

/** Reviews a quarter is too young to go, a move may take, and one that failed is left alone. */
const YOUNG = 4, LONGEST = 6, ALONE = 8;
/** Stretches of street offered at one review, and tried at most. */
const STREETS = 2, TRIES = 20;
/** A way from the middle of the city gets longer by this much at most; tiles cut off beside the stretch taken. */
const LONGER = 1.08, STRANDED = 6;
/** Tiles round a site where the streets stay, and the path tiles a new quarter would open on. */
const SITE = 8, DOOR = 8;

type Offer = { need: Need; act: Act };

const rootOf = (s: GameState, id: number) => {
  const q = s.placed.find((x) => x.id === id);
  return q?.part ? s.placed.find((x) => x.id === q.part!.of) : q;
};

export class Rearrange {
  private turn = -1;
  private stretches: Tile[][] = [];

  constructor(private brain: Knowledge) {}

  private get moves(): Moves {
    return this.brain.daily.note.moves;
  }

  private defName = (id: string) => this.brain.p.def(id).name ?? id;
  private title = (q: Placed) => `${this.defName(q.build)} n°${q.id}`;
  private write(text: string): void {
    this.moves.log.push(`minute ${Math.round(this.brain.p.s.time / 60)} : ${text}`);
  }

  /** What there is to take away, or to do for a move begun. */
  next(): Offer[] {
    const { daily } = this.brain;
    if (!daily.note.turn) return [];
    if (daily.note.turn !== this.turn) this.look();
    const out: Offer[] = [], move = this.moves.move && this.step(this.moves.move);
    if (move) out.push(move);
    for (const tiles of this.stretches) {
      const t = tiles[0];
      const what = `a enlevé une rue (${t.x},${t.y}), ${tiles.length} cases`;
      out.push({ need: { kind: "idle", item: `(${t.x},${t.y})`, share: WORTH.tidy() }, act: { do: "pay", sort: "street", what, cost: [], run: () => this.close(tiles, what) } });
    }
    return out;
  }

  private look(): void {
    const { p, daily } = this.brain, turn = daily.note.turn, m = this.moves, first = m.from < 0;
    this.turn = turn;
    if (first) m.from = turn;
    const quarters = p.s.placed.filter((q) => q.grow && !q.part);
    // those that stood before the mayor looked are old
    for (const q of quarters) m.born[q.id] ??= first ? -YOUNG : turn;
    if (m.seen !== turn) {
      for (const q of quarters) m.still[q.id] = this.useless(q) ? (m.still[q.id] ?? 0) + 1 : 0;
      m.seen = turn;
    }
    p.quarters.leaving = m.move?.id;
    this.stretches = this.streets();
    if (m.move || turn <= m.down) return;
    const old = quarters.filter((q) => this.mayGo(q));
    const gone = old.find((q) => m.still[q.id] >= HABITS.lever.stillReviews && this.parts(q).some((x) => p.def(x.build).workshop || p.def(x.build).extractor));
    if (gone && !this.holds(gone, ["depot", "relay"])) m.move = { id: gone.id, since: turn, share: WORTH.tidy() };
    else m.move = this.tooFar(old);
    p.quarters.leaving = m.move?.id;
  }

  // ---------- which quarter ----------

  private parts = (q: Placed) => this.brain.p.parts(q.id);
  private holds = (q: Placed, roles: string[]) => this.parts(q).some((x) => roles.includes(this.brain.p.def(x.build).role ?? ""));

  /** Never an outpost, a site, a great work, the house of the studies, nor what the city has just put up. */
  private mayGo(q: Placed): boolean {
    const { p, daily } = this.brain, m = this.moves, turn = daily.note.turn, g = p.def(q.build).grows!;
    if (!q.built || !q.grow!.grown.length || q.grow!.order || q.rise || p.land.isOutpost(q) || turn - m.born[q.id] < YOUNG || (m.left[q.id] ?? 0) > turn) return false;
    // the first homes: the paths start there
    if (dist(q, p.land.camp) < 30) return false;
    if (q.grow!.done.some((u) => kindOf(g, u.kind)?.role === "monument")) return false;
    return [q, ...this.parts(q)].every((x) => x.built && !p.def(x.build).school && p.def(x.build).ageUp === undefined && p.def(x.build).role !== "launchpad");
  }

  /** Do its posts serve nothing now: the deposit is spent, or nobody works there and nothing it makes is asked for? */
  private useless(q: Placed): boolean {
    const { brain } = this, { p, daily } = brain;
    const posts = this.parts(q).filter((x) => p.def(x.build).workshop || p.def(x.build).extractor || p.def(x.build).planter);
    if (!posts.length || !brain.bill) return false;
    if (posts.every((x) => p.def(x.build).extractor && x.empty)) return true;
    if ((daily.note.worked[q.id] ?? 0) > HABITS.lever.stillWork) return false;
    const asked = new Set(daily.note.needs.flatMap((n) => n.item ?? []));
    return posts.every((x) => {
      const def = p.def(x.build);
      if (def.planter) return false;
      return tableBuilds(p.rules, x).concat(def).every((b) => {
        const item = b.extractor?.item ?? b.workshop?.out[0].id;
        return !item || (outs(b, item) > 0 && !asked.has(item) && !brain.bill.need.get(item) && (b.extractor ? !brain.low(item) : p.have(item) >= 20));
      });
    });
  }

  /** The plot the plan would give to one more of this build today; no street is laid to find one. */
  private plot(def: BuildDef, item?: string): Point | null {
    const { p } = this.brain, { camp } = p.land, mayor = { ...newMayor(p.s.mayor?.seed ?? 1), mode: "orders" as const, orders: [{ do: "quarter" as const, build: def.id }] };
    const cells = Array.from({ length: 25 }, (_, i) => ({ x: camp.x + i % 5, y: camp.y + Math.floor(i / 5) }));
    const ask = cityNow({ ...p.s, mayor }, p.rules, p.world.view, cells);
    if (!ask) return null;
    keepFree(ask.land, (x, y) => p.land.isOutpost({ x, y }));
    const needs = item && ask.needs.some((n) => n.item === item) ? ask.needs.filter((n) => n.item === item) : ask.needs;
    // what the plan would pave first (the square of the camp) is passed over: the plot is what is asked
    const skipped: Skipped[] = [];
    for (let n = 0; n < 3; n++) {
      const sections = choose({ ...ask, want: mayor.orders[0], needs, pull: camp }, skipped), found = sections.find((s) => s.quarter)?.quarter;
      if (found) return p.land.isOutpost(found) ? null : { x: found.x, y: found.y };
      skipped.push(...sections.map((s) => ({ ...middle(s), what: s.what, why: "refused" as const })));
    }
    return null;
  }

  /** The quarter whose walks would get the shortest on another plot, when that pays for it soon. */
  private tooFar(old: Placed[]): Move | null {
    const { p, daily } = this.brain, note = daily.note, all = Object.values(note.doing).reduce((a, b) => a + b, 0);
    const made = Object.values(note.flow).reduce((a, b) => a + b, 0);
    if (!all || !made) return null;
    const root = new Map(note.trips.flatMap(([i, j]) => [i, j]).map((id) => [id, rootOf(p.s, id)?.id]));
    const walked = (q: Placed) => note.trips.filter(([i, j]) => (root.get(i) === q.id) !== (root.get(j) === q.id));
    const list = old.map((q) => ({ q, trips: walked(q) })).map((x) => ({ ...x, time: x.trips.reduce((n, t) => n + t[2], 0) }))
      .filter((x) => x.time / all >= HABITS.lever.moveGain).sort((a, b) => b.time - a.time).slice(0, 3);
    if (!list.length) return null;
    const grid = this.gridOf(p.s.paths), at = (f: Field, i: number) => f.rank[i] < 0 ? Infinity : f.len[i];
    for (const { q, trips } of list) {
      const def = p.def(q.build), dug = this.parts(q).flatMap((x) => p.def(x.build).extractor ?? []);
      // a mine stands on its deposit
      if (def.grows!.kinds.some((k) => k.near === "ore" && q.grow!.done.some((u) => u.kind === k.id))) continue;
      const spot = this.plot(def, dug[0]?.item);
      if (!spot || dug.some((ex) => ex.item !== "meat" && ex.item !== "hide" && p.land.standing(spot, ex.radius + 4, ex.item) < ex.need)) continue;
      const near = [...grid.id.values()].filter((i) => Math.hypot(grid.x[i] - spot.x, grid.y[i] - spot.y) <= DOOR);
      let gain = 0;
      for (const [i, j, time] of trips) {
        const [mine, other] = root.get(i) === q.id ? [i, j] : [j, i], there = this.doors(grid, other), here = this.doors(grid, mine);
        if (!there.length || !here.length) continue;
        const f = this.field(grid, there), now = Math.min(...here.map((k) => at(f, k)));
        const then = Math.min(...near.map((k) => at(f, k) + Math.hypot(grid.x[k] - spot.x, grid.y[k] - spot.y)));
        if (now > 0 && now < Infinity && then < Infinity) gain += time * (now - then) / now;
      }
      const share = gain / all;
      if (share < HABITS.lever.moveGain) continue;
      // its price as seconds of work, against the seconds of all that it saves in a second
      const price = growCost(def.grows!, q.grow!.done).concat(p.cost(def)).reduce((n, c) => n + c.n, 0) * note.doing.work / (made * 1200);
      if (price / (share * p.s.citizens.length) > HABITS.lever.payback) continue;
      return { id: q.id, since: note.turn, share, at: spot };
    }
    return null;
  }

  // ---------- the move ----------

  private need = (move: Move): Need => ({ kind: move.at ? "move" : "useless", id: move.id, share: move.share });

  private drop(move: Move, why: string): null {
    const { p, daily } = this.brain, q = p.at(move.id);
    // the beds it closed open again
    if (q) for (const x of [q, ...this.parts(q)]) if (x.conf?.beds === 0) p.send({ type: "configure", id: x.id, set: { beds: bedsOf(p.s, p.rules, x, true) } });
    this.moves.left[move.id] = daily.note.turn + ALONE;
    this.moves.move = null;
    p.quarters.leaving = undefined;
    if (q) daily.unsure(this.need(move), why);
    return null;
  }

  /** The next act of a move: found the new quarter, order its units, then take the old one down. */
  private step(move: Move): Offer | null {
    const { brain } = this, { p, daily } = brain, q = p.at(move.id);
    if (!q) return this.drop(move, "le quartier n'est plus là");
    const need = this.need(move), offer = (act: Act): Offer => ({ need, act });
    if (move.at) {
      if (daily.note.turn - move.since > LONGEST) return this.drop(move, "le remplaçant n'est pas en marche à temps");
      const def = p.def(q.build);
      if (move.to === undefined) {
        const item = this.parts(q).flatMap((x) => p.def(x.build).extractor?.item ?? [])[0], found = p.quarters.place(def, item, move.at);
        if (found.do !== "pay") return null;
        const what = `a commencé à déplacer ${this.title(q)} (${q.x},${q.y} vers ${move.at.x},${move.at.y})`;
        return offer({ ...found, what, run: () => this.found(move, found.run, what) });
      }
      const next = p.at(move.to);
      if (!next) return this.drop(move, "le remplaçant n'est plus là");
      if (!next.built || !next.grow!.grown.length || next.grow!.order) return null;
      const g = def.grows!, wanted = q.grow!.done.map((u) => u.kind).filter((k) => {
        const gives = kindOf(g, k)?.gives;
        return (gives?.work || gives?.beds || gives?.capacity) && p.quarters.count(next, k) < p.quarters.count(q, k);
      });
      if (wanted.length) {
        const act = p.quarters.within(next, wanted);
        return act && act.do !== "wait" ? offer(act) : null;
      }
      const posts = this.parts(next).filter((x) => p.def(x.build).workshop || p.def(x.build).extractor);
      if (this.parts(next).some((x) => !x.built) || (posts.length && !daily.note.worked[next.id])) return null;
    }
    // those who sleep there first get a bed elsewhere
    const homes = [q, ...this.parts(q)], lodged = homes.reduce((n, x) => n + lodgedAt(p.s, x.id), 0);
    if (lodged) {
      const free = [...homesNow(p.s, p.rules).free].reduce((n, [id, beds]) => n + (homes.some((x) => x.id === id) ? 0 : beds), 0);
      const open = homes.filter((x) => bedsOf(p.s, p.rules, x) > 0);
      if (free >= lodged) for (const x of open) p.send({ type: "configure", id: x.id, set: { beds: 0 } });
      else if (open.length) return daily.note.turn - move.since > LONGEST ? this.drop(move, "pas assez de lits ailleurs") : offer(moreHomes(brain) ?? { do: "wait", what: "lits" });
      return null;
    }
    const what = move.at ? `a déplacé ${this.title(q)}` : `a démonté ${this.title(q)}, qui ne servait plus`;
    return offer({ do: "pay", sort: "clear", build: q.build, what, cost: [], run: () => this.takeDown(move, what) });
  }

  private *found(move: Move, run: () => Steps<boolean>, what: string): Steps<boolean> {
    const { p } = this.brain, had = new Set(p.s.placed.map((x) => x.id)), build = p.at(move.id)!.build;
    if (!(yield* run())) return false;
    const next = p.s.placed.find((x) => !had.has(x.id) && x.build === build);
    if (!next) return false;
    const q = p.at(move.id)!;
    // the plan found it a place no nearer: it stays as one more, the old one too
    if (dist(next, move.at!) > dist(q, move.at!) / 2) return this.drop(move, "le remplaçant n'a pas pu se mettre plus près"), true;
    move.to = next.id;
    move.since = this.brain.daily.note.turn;
    this.write(what);
    return true;
  }

  private *takeDown(move: Move, what: string): Steps<boolean> {
    const { brain } = this, { p, daily } = brain, q = p.at(move.id);
    if (!q) return false;
    yield* p.empty([]);
    const cell = [...q.cells].sort((a, b) => dist(a, p.pos) - dist(b, p.pos))[0] ?? q;
    yield* p.walkTo(cell, 2);
    const no = p.send({ type: "dismantle", id: q.id }).find((e) => e.type === "refused");
    if (no) return this.drop(move, `le jeu refuse de démonter (${no.type === "refused" ? no.reason : ""})`), false;
    this.moves.move = null;
    this.moves.down = daily.note.turn;
    p.quarters.leaving = undefined;
    daily.given(this.need(move), what);
    this.write(what);
    brain.stale();
    return true;
  }

  // ---------- the streets ----------

  private gridOf(paths: GameState["paths"]): Grid {
    const { p } = this.brain, s = { ...p.s, paths }, { view } = p.world;
    const courts = courtTiles(s, () => pathLevels(s, view));
    return newGrid(paths, builtTiles(s.placed), p.rules.settings.pathKinds, view.water, { tiles: courts, level: courts.size ? pathLevels(s, view) : undefined, opens: opensOn });
  }

  private doors(g: Grid, id: number): number[] {
    const q = this.brain.p.at(id);
    return q ? [...ringKeys(q.cells), ...q.cells.map((c) => keyOf(c.x, c.y))].flatMap((k) => g.id.get(k) ?? []) : [];
  }

  private field(g: Grid, doors: number[]): Field {
    const f = newField(g, { x: g.x[doors[0]], y: g.y[doors[0]] }, doors);
    while (grow(g, f));
    return f;
  }

  /** The stretches nobody walked on lately that may go, the longest first. */
  private streets(): Tile[][] {
    const { p, daily } = this.brain, s = p.s, note = daily.note, quiet = note.turn - HABITS.lever.quiet;
    // enough reviews watched to say so
    if (note.turn - this.moves.from < HABITS.lever.quiet) return [];
    const sites = s.placed.filter((q) => !q.built || (q.grow && !q.grow.grown.length));
    const idle = new Set(idleTiles(Object.keys(s.paths), (k) => note.steps[k] > quiet).filter((k) => {
      const t = tileOf(k);
      return !isBelt(s.paths[k]) && !p.land.isOutpost(t) && Math.hypot(t.x - p.land.camp.x, t.y - p.land.camp.y) <= CITY && !sites.some((q) => dist(q, t) < SITE);
    }));
    const list: Tile[][] = [];
    while (idle.size) {
      const first = idle.values().next().value!, group = [tileOf(first)];
      idle.delete(first);
      for (const t of group) for (const [x, y] of AROUND) if (idle.delete(keyOf(t.x + x, t.y + y))) group.push({ x: t.x + x, y: t.y + y });
      if (group.length >= HABITS.lever.stretch) list.push(group);
    }
    list.sort((a, b) => b.length - a.length);
    const out: Tile[][] = [];
    for (let n = 0; n < list.length && out.length < STREETS && n < TRIES; n++) {
      const tiles = list[n];
      if (this.spare(tiles)) out.push(tiles);
      // part of it leads somewhere: its two halves, along its length
      else if (tiles.length >= 2 * HABITS.lever.stretch) {
        const span = (k: "x" | "y") => Math.max(...tiles.map((t) => t[k])) - Math.min(...tiles.map((t) => t[k]));
        const k = span("x") > span("y") ? "x" : "y", sorted = [...tiles].sort((a, b) => a[k] - b[k]);
        list.push(sorted.slice(0, tiles.length >> 1), sorted.slice(tiles.length >> 1));
      }
    }
    return out;
  }

  /** May these tiles go? Nobody is cut off, no walk gets much longer, the city keeps its ways out. */
  private spare(tiles: Tile[]): boolean {
    const { p, daily } = this.brain, s = p.s, { camp } = p.land, gone = new Set(tiles.map((t) => keyOf(t.x, t.y)));
    const paths = Object.fromEntries(Object.entries(s.paths).filter(([k]) => !gone.has(k))) as GameState["paths"];
    const before = this.gridOf(s.paths), after = this.gridOf(paths);
    // the middle of the city: the reserve nearest to the camp
    const heart = s.placed.filter((q) => q.built && p.def(q.build).role === "depot" && this.doors(before, q.id).length).sort((a, b) => dist(a, camp) - dist(b, camp))[0];
    if (!heart || !this.doors(after, heart.id).length) return false;
    const a = this.field(before, this.doors(before, heart.id)), b = this.field(after, this.doors(after, heart.id));
    const at = (f: Field, list: number[]) => Math.min(Infinity, ...list.map((k) => f.rank[k] < 0 ? Infinity : f.len[k]));
    for (const q of s.placed) {
      const old = this.doors(before, q.id), now = this.doors(after, q.id);
      if (old.length && !now.length) return false;
      const was = at(a, old);
      if (was < Infinity && at(b, now) > was * LONGER + 2) return false;
    }
    for (const [i, j] of daily.note.trips) {
      const from = this.doors(before, i), to = this.doors(before, j);
      if (!from.length || !to.length) continue;
      const was = at(this.field(before, from), to), then = this.doors(after, i), there = this.doors(after, j);
      if (was < Infinity && (!then.length || at(this.field(after, then), there) > was * (1 + HABITS.lever.longer) + 2)) return false;
    }
    // how far the streets go on each of the eight sides
    let stranded = 0;
    const reach = (g: Grid, f: Field) => {
      const sides = new Array(8).fill(0);
      for (const i of f.order) {
        const dx = g.x[i] - camp.x, dy = g.y[i] - camp.y, side = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
        sides[side] = Math.max(sides[side], Math.hypot(dx, dy));
      }
      return sides;
    };
    for (const [k, i] of before.id) if (s.paths[k] && !gone.has(k) && a.rank[i] >= 0 && !(b.rank[after.id.get(k)!] >= 0)) stranded++;
    if (stranded > STRANDED) return false;
    const now = reach(after, b);
    return reach(before, a).map((far, side) => ({ far, side })).sort((x, y) => y.far - x.far).slice(0, 3).every((x) => now[x.side] >= x.far - 2);
  }

  private *close(tiles: Tile[], what: string): Steps<boolean> {
    const { p } = this.brain;
    this.stretches = this.stretches.filter((x) => x !== tiles);
    const left = tiles.filter((t) => p.s.paths[keyOf(t.x, t.y)]);
    // the city changed since the review
    if (!left.length || !this.spare(left)) return false;
    yield* p.empty([]);
    if (p.send({ type: "path", tiles: left, on: false }).some((e) => e.type === "refused")) return false;
    this.moves.closed.push(...left.map((t) => keyOf(t.x, t.y)));
    this.brain.daily.given({ kind: "idle", item: `(${tiles[0].x},${tiles[0].y})`, share: WORTH.tidy() }, what);
    this.write(what);
    // the next one is tried again on what stands now
    return true;
  }
}
