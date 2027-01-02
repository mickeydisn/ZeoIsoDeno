/**
 * How one drives in « La Fonderie », as the track builders of old do: a cursor on a tile. Off a track it walks the grid. On
 * a track it goes back and forth along it; at its end (or midway) one turns the way out, picks a piece, and builds it: the
 * cursor moves onto it. What followed a piece changed midway waits (the tail) and is joined again if one comes back to it.
 * Every change can be taken back. Pure.
 */
import { type Gesture, paste } from "./copy.ts";
import { back, clash, dirOf, freeSections, groundOf, inSection, spread, stepOf, turned, why as blocked } from "./ground.ts";
import { layPut, type Put } from "./kits.ts";
import { cash, COST, costOf } from "./money.ts";
import { load, save } from "./save.ts";
import { type Meet, lineAt, meet, unite, uniteAll } from "./meet.ts";
import { begin, beginAt, behead, canMake, cut, dirAt, heading, isBit, isStation, itemOf, loose, nextPiece, remove, settle, settleAll, swap, trackOf, turnBit, undo, waysAt } from "./track.ts";
import { ANY, CLEAR, type Dir, FALL, fallFor, HIGH, STEP, type From, type Make, type Piece, type Plant, spanOf, type To, type Track, type Turn } from "./types.ts";

/** The shapes of plain track: a side, short or wide, level, up or down. */
export type Side = "wideLeft" | "left" | "right" | "wideRight";
export type Shape = "ahead" | "up" | "down" | Side | `${"up" | "down"}-${Side}`;
/** A piece of the menu: a shape, a trick or a machine. */
export type Pick = Shape | Exclude<Make, "belt">;
/** What a shape does; undefined: a trick or a machine. */
export function shapeOf(pick: Pick): { side: Turn; wide: boolean; rise: -1 | 0 | 1 } | undefined {
  const [first, second] = pick.split("-"), rise = first === "up" ? 1 : first === "down" ? -1 : 0, way = rise ? second : first;
  if (way === undefined || way === "ahead") return { side: 0, wide: false, rise };
  return ({ left: { side: -1, wide: false, rise }, right: { side: 1, wide: false, rise }, wideLeft: { side: -1, wide: true, rise }, wideRight: { side: 1, wide: true, rise } } as const)[way];
}
/** A way and a slope put together. */
export const shaped = (way: "ahead" | Side, rise: -1 | 0 | 1): Shape => {
  const slope = rise > 0 ? "up" : "down";
  return !rise ? way : way === "ahead" ? slope : `${slope}-${way}`;
};
/** The pick stays after it was built: straight on, and the slopes (a spiral goes on turning). */
export const stays = (pick: Pick): boolean => {
  const shape = shapeOf(pick);
  return pick === "lift" || pick === "elevator" || !!shape && (!shape.side || !!shape.rise);
};
/** What a way of the cross does now. `turn`: the way out is turned there; `no`: nothing, and why. */
export type Move = "walk" | "back" | "forward" | "turn" | "leave" | "no";
export interface Told { move: Move; why: string }
/** What « build » would lay, and where that would end; a reason if it cannot. */
export type Plan = { pieces: Piece[]; to?: To; /** One more storey on the elevator under the cursor. */ raise?: boolean; /** Emptied wraps: a track of their own begins on this side. */ side?: -1 | 1; /** Another line, or a way out, is right there: the two become one. */ link?: Meet } | string;
export interface Tail { path: Piece[]; to?: To; /** The way its first piece goes. */ first: Dir; look?: Track["look"] }
interface Kept { plant: string; cell: number; id?: number; at: number; tail?: Tail }
const UNDOS = 40, DECOR = "Ce tronçon est du décor : il ne change pas";

export class Drive {
  cell = 0;
  track?: Track;
  /** The piece of the track the cursor is on. */
  at = 0;
  pick: Pick = "ahead";
  /** What climbs is laid without a chain. */
  free = false;
  tail?: Tail;
  /** Midway: the way one turned to, off the track. */
  private aside?: Dir;
  private history: Kept[] = [];
  constructor(readonly p: Plant, cell: number) {
    this.cell = cell;
  }
  get undos(): number { return this.history.length; }
  get piece(): Piece | undefined { return this.track?.path[this.at]; }
  /** The height the cursor is at, in levels. */
  get h(): number { return this.piece?.h ?? Math.max(0, groundOf(this.p, this.cell)); }
  private get last(): boolean { return !!this.track && this.at === this.track.path.length - 1; }
  /** The cursor is on the last piece of a track not finished. */
  get open(): boolean { return this.last && !this.track!.to; }
  /** The way the track goes on from the cursor. */
  get ahead(): Dir | undefined { return this.track && (this.last ? heading(this.p, this.track) : dirAt(this.p, this.track, this.at + 1)); }
  /** The way the next piece would go. */
  get facing(): Dir | undefined { return this.aside ?? this.ahead; }

  private note(): void {
    this.history.push({ plant: JSON.stringify(save(this.p)), cell: this.cell, id: this.track?.id, at: this.at, tail: structuredClone(this.tail) });
    if (this.history.length > UNDOS) this.history.shift();
  }
  /** The cursor is put on a tile, off any track. */
  put(cell: number): void {
    if (cell >= 0 && this.p.grid.level[cell] >= 0) this.cell = cell;
    this.leave();
  }
  /** The cursor is put on a piece of a track. */
  enter(t: Track, at = t.path.length - 1): void {
    if (this.track !== t) this.leave(t);
    this.track = t, this.at = Math.max(0, Math.min(t.path.length - 1, at)), this.cell = t.path[this.at].cell;
    this.aside = undefined;
  }
  /** What waited to be joined again stays there, as a loose line; lines that touch are one, but for `but`, that one goes to. */
  leave(but?: Track): void {
    this.lets(), this.track = undefined, this.at = 0, this.aside = undefined, this.pick = "ahead";
    uniteAll(this.p, but);
  }
  private lets(): void {
    const { p, tail } = this;
    this.tail = undefined;
    if (!tail) return;
    // (what was built since may stand in the way of some of it)
    const way = (i: number) => i ? dirOf(p.grid, tail.path[i - 1].cell, tail.path[i].cell) : tail.first, runs: number[][] = [], own = new Set(freeSections(p).map((s) => s.id));
    tail.path.forEach((q, i) => { if (this.stands(q, way(i), ANY, own)) runs.at(-1)?.at(-1) === i - 1 ? runs.at(-1)!.push(i) : runs.push([i]); });
    for (const run of runs) {
      const last = run.at(-1) === tail.path.length - 1;
      loose(p, run.map((i) => tail.path[i]), way(run[0]), { look: tail.look, to: last && this.goes(tail.to) ? tail.to : undefined });
    }
    settleAll(p);
  }
  /** Whether a piece of what was cut still has its place. */
  private stands(q: Piece, d: Dir, item: string, own: ReadonlySet<number>, self?: number): boolean {
    return q.fixed !== undefined ? own.has(q.fixed) : !blocked(this.p, item, q.cell, q.h, self) && !spread(this.p.grid, q, d).some(([c, low, high]) => clash(this.p, c, low, high));
  }
  /** Whether what a track went to is still there, and free. */
  private goes(to: To | undefined): boolean {
    if (!to) return false;
    if ("port" in to) return !this.p.tracks.some((t) => t.to && "port" in t.to && t.to.port === to.port);
    const q = trackOf(this.p, to.track)?.path[to.piece];
    return !!q && isStation(q.make);
  }
  /** A machine, or a bit of line, set on the map: a loose line of one piece, and one is on it. On a plain piece of a line, it takes its place. */
  set(cell: number, make: Make): string {
    const { p } = this, short = COST[make] - cash(p);
    if (short > 0) return `Il te manque ${short} pièces d’or`;
    this.leave(), this.note();
    let no = "";
    for (const t of make === "belt" ? [] : p.tracks) {
      const k = t.path.findIndex((q) => q.cell === cell && q.make === "belt" && q.h === groundOf(p, cell));
      if (k < 0) continue;
      no = canMake(p, t, k, make);
      if (no) break;
      return swap(p, t, k, make), this.enter(t, k), "";
    }
    const [d] = waysAt(p, cell), got = cell < 0 ? "C’est le vide" : beginAt(p, cell, d, make);
    if (typeof got === "string") return this.history.pop(), no || got;
    // (what looks right at it, and what it looks at: they are one)
    uniteAll(p);
    const on = lineAt(p, { cell, h: groundOf(p, cell) })!;
    return this.enter(on.t, on.at), "";
  }
  /** A kit that fits is laid, as one change to take back; the cursor goes to the far end of the anchor's line. "": laid. */
  stamp(put: Put): string {
    const { p } = this, short = put.gold - cash(p);
    if (put.why) return put.why;
    if (short > 0) return `Il te manque ${short} pièces d’or`;
    this.leave(), this.note();
    // (what waited to be joined again may stand there now)
    if (put.lines.some((l) => l.path.some((q) => clash(p, q.cell, q.h, q.h)))) return this.history.pop(), "Une voie est déjà là : monte ou descends";
    const on = lineAt(p, layPut(p, put).far);
    if (!on) return this.cell = put.cell, "";
    this.enter(on.t, on.at);
    if (on.t.to) this.leave();
    return "";
  }
  /** A new track from a way out or from the side of an unwrap machine; "": begun, the cursor is on it. */
  start(from: From, side?: -1 | 1): string {
    this.note();
    const got = begin(this.p, from, side);
    if (typeof got === "string") return this.history.pop(), got;
    this.enter(got);
    if (got.to) this.leave();
    return "";
  }

  /** What the way `d` of the cross would do now. Changes nothing. */
  tell(d: Dir): Told {
    const { p, track: t } = this, no = (why: string): Told => ({ move: "no", why });
    if (!t) {
      const to = stepOf(p.grid, this.cell, d);
      return to < 0 || p.grid.level[to] < 0 ? no("C’est le bord") : { move: "walk", why: "" };
    }
    const here = dirAt(p, t, this.at), { make } = t.path[this.at];
    if (isBit(t) && !t.to && d !== here) return { move: "turn", why: "" };
    if (d === back(here)) return { move: this.at ? "back" : "leave", why: "" };
    if (!this.last && d === this.ahead) return { move: "forward", why: "" };
    if (inSection(t.path, this.at)) return no(DECOR);
    if (d !== here && make === "unwrap") return { move: "turn", why: "" };
    if (this.last && t.to) return no("Cette voie est reliée. Recule pour la changer");
    if (d !== here && this.at && make !== "belt") return no("Tout droit après cette pièce");
    return { move: "turn", why: "" };
  }
  go(d: Dir): Told {
    const told = this.tell(d), { p, track: t } = this;
    if (told.move === "walk") this.cell = stepOf(p.grid, this.cell, d);
    else if (told.move === "leave") this.leave();
    else if (told.move === "back" || told.move === "forward") this.step(told.move === "back" ? -1 : 1);
    else if (told.move === "turn") {
      // (the end of a track is bent at once; the side of an unwrap machine is for the emptied wraps)
      if (isBit(t!)) turnBit(p, t!, d), this.aside = undefined;
      else if (this.open && t!.path[this.at].make !== "unwrap") this.bend(t!, this.at, d);
      else this.aside = d === this.ahead ? undefined : d;
    }
    return told;
  }
  private bend(t: Track, k: number, d: Dir): void {
    if (d === dirAt(this.p, t, k)) delete t.path[k].face;
    else t.path[k].face = d;
  }

  /** What « build » would lay from here. */
  plan(pick = this.pick): Plan {
    const { p, track: t } = this;
    if (!t) return "Commence sur la sortie d’un bâtiment";
    const d = this.facing!, here = dirAt(p, t, this.at);
    if (d !== here && t.path[this.at].make === "unwrap") {
      const taken = p.tracks.some((o) => "track" in o.from && o.from.track === t.id && o.from.piece === this.at);
      return taken ? "Les emballages vides sortent déjà par une voie" : { pieces: [], side: turned(here, 1) === d ? 1 : -1 };
    }
    if (this.last && t.to) return "Cette voie est reliée. Recule pour la changer";
    if (inSection(t.path, this.at)) return DECOR;
    const on = this.last ? meet(p, t, d) : undefined;
    if (on) return on.how === "door" && cash(p) < COST.belt ? `Il te manque ${COST.belt - cash(p)} pièces d’or` : { pieces: [], link: on };
    if (pick === "elevator" && this.last && t.path[this.at].make === "elevator") return this.raised();
    const as: Track = { ...t, path: t.path.slice(0, this.at + 1).map((q) => ({ ...q })), to: undefined };
    this.bend(as, this.at, d);
    const shape = shapeOf(pick), { side, wide, rise } = shape ?? { side: 0 as Turn, wide: false, rise: 0 as const }, make: Make = shape ? "belt" : pick as Make;
    const had = p.tracks;
    p.tracks = had.map((o) => o === t ? as : o);
    try {
      for (let n = 1; n <= (wide ? 3 : 1); n++) {
        const turn = wide && n === 3 ? side : 0, got = nextPiece(p, as, turn, n === 2 ? 0 : rise, make, this.free);
        if (typeof got === "string") return got;
        if (turn) as.path[as.path.length - 1].face = turned(d, turn);
        as.path.push(got), settle(p, as);
        if (as.to || got.fixed !== undefined) break;
        if (wide) got.arc = n as 1 | 2 | 3;
        else if (side) got.face = turned(d, side);
      }
    } finally {
      p.tracks = had;
    }
    const pieces = as.path.slice(this.at + 1), short = costOf(p, pieces) - cash(p);
    return this.last && short > 0 ? `Il te manque ${short} pièces d’or` : { pieces, to: as.to };
  }
  /** Whether the copied bit may be laid from here: at the end of a track being built. */
  get canPaste(): boolean { return this.last && !this.track!.to; }
  /** Lays the copied bit from the end of the track, as far as it goes; one change to take back. */
  paste(gestures: readonly Gesture[]): { laid: number; why: string; joined: boolean } {
    if (!this.canPaste) return { laid: 0, why: "Va au bout de la voie", joined: false };
    const t = this.track!;
    this.note();
    this.aside = undefined;
    const got = paste(this.p, t, gestures);
    if (!got.laid) this.history.pop();
    else this.enter(t);
    return { ...got, joined: !!t.to };
  }
  /** The elevator under the cursor, a storey higher: if there is the room and the money. */
  private raised(): Plan {
    const { p } = this, t = this.track!, q = t.path[this.at], top = q.h - fallFor(q) + STEP, item = itemOf(p, t);
    if (top > groundOf(p, q.cell) + HIGH) return "Trop haut";
    for (let h = top - STEP + 1; h <= top; h++) if (clash(p, q.cell, h + CLEAR - 1, h) && blocked(p, item, q.cell, h + CLEAR - 1)) return "Une voie est déjà là-haut";
    if (cash(p) < COST.elevator) return `Il te manque ${COST.elevator - cash(p)} pièces d’or`;
    return { pieces: [], raise: true };
  }
  /** Lays the picked piece, and goes onto it. `joined`: the track came to its end, or to its tail. */
  build(): { why: string; joined?: "end" | "tail"; /** Nothing new: it was there. */ same?: boolean } {
    const { p, track: t } = this, plan = this.plan();
    if (!t || typeof plan === "string") return { why: typeof plan === "string" ? plan : "" };
    if (plan.raise) {
      const q = t.path[this.at];
      this.note(), q.up = -fallFor(q) + STEP, t.riders = [];
      return { why: "" };
    }
    if (plan.side) {
      const why = this.start({ track: t.id, piece: this.at }, plan.side);
      return { why, joined: !why && !this.track ? "end" : undefined };
    }
    if (plan.link) return this.note(), this.links(plan.link, this.facing!);
    const d = this.facing!, { pieces } = plan, [first] = pieces, next = t.path[this.at + 1];
    // (the section one goes through already)
    if (next?.fixed !== undefined && next.fixed === first.fixed && !this.aside) return this.step(pieces.length), { why: "", same: true };
    if (next && !this.aside && pieces.length === 1 && next.cell === first.cell && next.h === first.h && !this.turns(first)) {
      if (next.make === first.make && !next.free !== !first.free) {
        this.note(), next.free = first.free, t.riders = [], this.step(1), this.done();
        return { why: "" };
      }
      if (next.make === first.make) return this.step(1), { why: "", same: true };
      if (!canMake(p, t, this.at + 1, first.make)) {
        this.note(), swap(p, t, this.at + 1, first.make), this.step(1), this.done();
        return { why: "" };
      }
    }
    const short = costOf(p, pieces) - cash(p);
    if (short > 0) return { why: `Il te manque ${short} pièces d’or` };
    this.note();
    if (next) this.split(this.at, this.at + 1);
    this.bend(t, this.at, d);
    t.path.push(...pieces), t.riders = [], t.to = plan.to;
    if (isStation(first.make)) settleAll(p);
    this.step(pieces.length), this.done();
    if (t.to) return this.leave(), { why: "", joined: "end" };
    if (this.rejoin()) return { why: "", joined: "tail" };
    const on = meet(p, t);
    return on && on.how !== "door" ? this.links(on, heading(p, t)) : { why: "" };
  }
  /** This line and what is right ahead are one; the cursor goes to its end. */
  private links(m: Meet, d: Dir): { why: string; joined: "end" | "tail" } {
    const t = this.track = unite(this.p, this.track!, m, d);
    if (t.to) return this.leave(), { why: "", joined: "end" };
    return this.enter(t), { why: "", joined: "tail" };
  }
  /** Whether the next piece laid would turn another way than the track does there now. */
  private turns(first: Piece): boolean {
    const t = this.track!;
    return first.face !== undefined && (this.at + 2 >= t.path.length || dirAt(this.p, t, this.at + 2) !== first.face);
  }
  private done(): void {
    this.aside = undefined;
    if (!stays(this.pick)) this.pick = "ahead";
  }
  /** Along the track, some pieces. */
  step(by: number): void {
    this.aside = undefined;
    if (this.track) this.at = Math.max(0, Math.min(this.track.path.length - 1, this.at + by)), this.cell = this.track.path[this.at].cell;
  }
  /** The track is cut after piece `k`; what was from `rest` on becomes the tail. */
  private split(k: number, rest: number): void {
    const t = this.track!, { p } = this;
    const path = t.path.slice(rest).map((q) => ({ ...q })), { to, look } = t, d = dirAt(p, t, k + 1), first = path.length ? dirAt(p, t, rest) : d;
    cut(p, t, k), this.bend(t, k, d), this.lets();
    this.tail = path.length ? { path, to, first, look } : undefined;
  }
  /** The end of the track lies on its tail: the two are one again. */
  private rejoin(): boolean {
    const { p, track: t, tail } = this;
    if (!t || !tail) return false;
    const end = t.path.at(-1)!, j = tail.path.findIndex((q) => q.cell === end.cell && q.h === end.h);
    const stuck = (make: Make) => spanOf(make) > 1 || make in FALL;
    if (j < 0 || stuck(end.make) || stuck(tail.path[j].make)) return false;
    const rest = tail.path.slice(j + 1), stiff = end.make !== "belt" || tail.path[j].make !== "belt", here = heading(p, t);
    const make = end.make === "belt" ? tail.path[j].make : end.make;
    if (rest.length) {
      const on = dirOf(p.grid, end.cell, rest[0].cell);
      // (one who turned away here means to leave it)
      if (on === back(dirAt(p, t, t.path.length - 1)) || (end.face !== undefined && end.face !== on) || (stiff && (on !== here || rest[0].h !== end.h))) return false;
    } else if (!tail.to) return false;
    if (stiff && t.path.length > 1 && t.path[t.path.length - 2].h !== end.h) return false;
    // (what was built since may stand in the way of the rest)
    const item = itemOf(p, t), own = new Set(freeSections(p).map((s) => s.id));
    if (rest.some((q, i) => !this.stands(q, dirOf(p.grid, i ? rest[i - 1].cell : end.cell, q.cell), item, own, t.id))) return false;
    const path = [...t.path.slice(0, -1), { ...end, make }, ...rest.map((q) => ({ ...q }))];
    t.path = path, t.to = this.goes(tail.to) ? tail.to : undefined, t.riders = [];
    settleAll(p), this.tail = undefined;
    return true;
  }
  /** The piece under the cursor is taken away (a wide curve whole), and one goes back; midway, the rest is a line of its own; without its first piece, the line stays, loose. */
  erase(): void {
    const { p, track: t } = this;
    if (!t) return;
    this.note(), this.aside = undefined;
    if (!this.at) {
      const { fixed } = t.path[0], n = fixed === undefined ? 1 : t.path.filter((q) => q.fixed === fixed).length;
      return behead(p, t, n), settleAll(p), this.leave();
    }
    // (a section comes away whole: it stays on the ground)
    const { fixed } = t.path[this.at];
    if (fixed !== undefined) {
      const a = t.path.findIndex((q) => q.fixed === fixed), b = t.path.findLastIndex((q) => q.fixed === fixed), { tail } = this;
      if (b < t.path.length - 1) this.split(a - 1, b + 1), this.lets();
      else cut(p, t, a - 1), this.tail = tail;
      return this.step(a - 1 - this.at);
    }
    if (!this.last) return this.split(this.at - 1, this.at + 1), this.bend(t, this.at - 1, dirOf(p.grid, t.path[this.at - 1].cell, this.cell)), this.lets(), this.step(-1);
    const { tail } = this;
    let { arc } = t.path[this.at];
    const q = t.path[this.at];
    // (an elevator stacked comes down one storey at a time)
    if (q.make === "elevator" && -fallFor(q) > STEP) return void (q.up = -fallFor(q) - STEP, t.riders = []);
    do undo(p, t), this.step(-1); while (arc && --arc && t.path[this.at]?.arc === arc && this.at);
    this.tail = tail;
  }
  destroy(): void {
    if (this.track) this.note(), this.tail = undefined, remove(this.p, this.track), this.leave();
  }
  takeBack(): boolean {
    const was = this.history.pop();
    if (!was) return false;
    this.tail = undefined;
    // (the colours are not part of what is taken back)
    const looks = new Map(this.p.tracks.map((t) => [t.id, t.look]));
    load(this.p, JSON.parse(was.plant));
    for (const t of this.p.tracks) if (looks.has(t.id)) t.look = looks.get(t.id);
    const t = was.id === undefined ? undefined : trackOf(this.p, was.id);
    this.leave(t), this.cell = was.cell;
    if (t) this.enter(t, was.at), this.tail = was.tail;
    return true;
  }
}
