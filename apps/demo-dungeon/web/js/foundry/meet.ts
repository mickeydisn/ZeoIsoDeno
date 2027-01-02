/**
 * Two lines that touch are one: the end of one with the beginning of another, or end to end, where one of the two can be taken
 * the other way round; and a line that comes back to a way out begins there. Also the bits of the ground, taken in hand. Pure.
 */
import { back, freeSections, groundOf, shown } from "./ground.ts";
import { aheadOf, afterEnd, begin, dirAt, follows, heading, isStation, link, loose } from "./track.ts";
import { isLoose, type Piece, type Plant, type Section, type Track } from "./types.ts";

/** What lies ahead of the end of a line. on: another begins there; it: another ends there, and is turned round; me: this one is turned round; door: a free way out, where this one then begins. */
export type Meet = { how: "on" | "it" | "me"; o: Track; at: Piece } | { how: "door"; port: number; at: Piece };

/** Whether a line can be ridden from either end: it comes from nowhere, goes nowhere, and all its pieces are level. */
export const turnable = (p: Plant, t: Track): boolean => isLoose(t) && !t.to && t.path.every((q) => q.fixed !== undefined ? !!p.sections?.find((s) => s.id === q.fixed)?.both : q.make === "belt" || q.make === "brake" || isStation(q.make));
/** A line as it is from its other end. */
function round(p: Plant, t: Track): Track {
  const first = back(heading(p, t)), out = back(dirAt(p, t, 0)), as: Track = { ...t, first, riders: [], stuck: "", path: [...t.path].reverse().map((q) => {
    const o = { ...q };
    delete o.face;
    if (o.arc) o.arc = 4 - o.arc as 1 | 2 | 3;
    return o;
  }) };
  if (out !== dirAt(p, as, as.path.length - 1)) as.path.at(-1)!.face = out;
  return as;
}
/** It is taken from its other end, with what is fastened to it. */
export function turnRound(p: Plant, t: Track): void {
  const n = t.path.length - 1;
  for (const o of p.tracks) for (const e of [o.from, o.to]) if (e && "track" in e && e.track === t.id) e.piece = n - e.piece;
  Object.assign(t, round(p, t));
}
/** What the end of `t` meets on the way `d`. */
export function meet(p: Plant, t: Track, d = heading(p, t)): Meet | undefined {
  if (t.to) return undefined;
  const on = aheadOf(p, t, d);
  if (on) return { how: "on", o: on, at: on.path[0] };
  const cell = afterEnd(p, t, d), mine = turnable(p, t);
  if (cell < 0) return undefined;
  const me = mine ? round(p, { ...t, path: t.path.map((q, i) => i === t.path.length - 1 ? { ...q, face: d } : q) }) : undefined;
  for (const o of p.tracks) {
    const at = o.path.at(-1)!;
    if (o === t || o.to || at.cell !== cell) continue;
    if (turnable(p, o) && follows(p, t, round(p, o), d)) return { how: "it", o, at };
    if (me && follows(p, o, me, back(d))) return { how: "me", o, at };
  }
  const port = p.portAt.get(cell), end = t.path.at(-1)!;
  if (!me || port === undefined || !p.ports[port].out || !p.ports[port].gives || !shown(p, port) || p.tracks.some((o) => "port" in o.from && o.from.port === port)) return undefined;
  if (Math.abs(groundOf(p, cell) - end.h) > 1 || (p.ports[port].gives!.item.startsWith("@") && t.path.some((q) => isStation(q.make)))) return undefined;
  return { how: "door", port, at: { cell, h: groundOf(p, cell), make: "belt" } };
}
/** The two are one; which it is. */
export function unite(p: Plant, t: Track, m: Meet, d = heading(p, t)): Track {
  if (m.how === "on") return link(p, t, m.o, d), t;
  if (m.how === "it") return turnRound(p, m.o), link(p, t, m.o, d), t;
  const o = m.how === "door" ? begin(p, { port: m.port }) : m.o;
  if (typeof o === "string") return t;
  return t.path.at(-1)!.face = d, turnRound(p, t), link(p, o, t, back(d)), o;
}
/** Whether all of it is a bit of the ground, as it was. */
const untouched = (t: Track): boolean => isLoose(t) && !t.to && t.path[0].fixed !== undefined && t.path.every((q) => q.fixed === t.path[0].fixed);
/** A line whose end looks at the end of another is one with it, but for the one in hand; a bit of the ground nothing was added to is the ground's again. */
export function uniteAll(p: Plant, but?: Track): void {
  p.tracks = p.tracks.filter((t) => t === but || !untouched(t));
  for (let left = p.tracks.length; left > 0; left--) {
    const found = p.tracks.flatMap((t) => { const m = t === but ? undefined : meet(p, t); return m && m.how !== "door" && m.o !== but ? [{ t, m }] : []; })[0];
    if (!found) return;
    unite(p, found.t, found.m);
  }
}
/** A free bit of the ground, as a line one may build on from; one that goes both ways leaves by the end nearest to piece `k`. */
export function takeSection(p: Plant, s: Section, k: number): Track | undefined {
  if (!freeSections(p).includes(s)) return undefined;
  const t = loose(p, s.path.map((q) => ({ ...q })), s.first);
  if (s.both && k < (s.path.length - 1) / 2) turnRound(p, t);
  return t;
}
/** The ways a line in hand may be taken by a finger on its piece `k`: from its first piece, one goes on from there if it can be turned round. */
export function grasp(p: Plant, t: Track, k?: number): { t: Track; at?: number } {
  const s = t.id < 0 ? p.sections?.find((o) => o.id === t.path[0].fixed) : undefined;
  if (s) return { t: takeSection(p, s, k ?? t.path.length - 1) ?? t };
  if (k === 0 && t.path.length > 1 && turnable(p, t)) return turnRound(p, t), { t };
  return { t, at: k };
}
/** The line that has a piece there now. */
export const lineAt = (p: Plant, q: Pick<Piece, "cell" | "h">): { t: Track; at: number } | undefined => {
  for (const t of p.tracks) { const at = t.path.findIndex((o) => o.cell === q.cell && o.h === q.h); if (at >= 0) return { t, at }; }
};
