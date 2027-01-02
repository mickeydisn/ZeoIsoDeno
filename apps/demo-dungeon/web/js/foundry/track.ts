/**
 * Building the tracks of « La Fonderie » piece by piece, as a roller coaster: level, up or down, tricks and stations, and
 * the side tracks that feed them or take the emptied wraps away. Pure; every refusal is a short French reason.
 */
import { back, dirOf, entered, freeSections, groundOf, clash, openCell, shown, spread, stepOf, takes, turned, why } from "./ground.ts";
import { ANY, CLEAR, type Dir, FALL, fallFor, type From, HIGH, isLoose, JUMP, MAKE_NAMES, type Make, type Piece, type Plant, spanOf, type Station, STEP, STATIONS, type To, type Track, type Turn } from "./types.ts";

export { back, dirOf, groundOf, shown, stepOf };
export { lay, route } from "./route.ts";
export { load, save } from "./save.ts";
/** Whether a tile is ground a track may go over at all. */
export const portCellOpen = openCell;

type Rise = -1 | 0 | 1;
export const trackOf = (p: Plant, id: number): Track | undefined => p.tracks.find((t) => t.id === id);
/** What a track carries; "@": the emptied wraps; of a loose one, anything. */
export const itemOf = (p: Plant, t: Track): string => isLoose(t) ? ANY : "port" in t.from ? p.ports[t.from.port]?.gives?.item ?? "?" : "@";
export const isStation = (m: Make): m is Station => (STATIONS as readonly Make[]).includes(m);
/** Whether a station of this make uses up what a track of this `item` brings. */
export function uses(make: Make, item: string): boolean {
  if (item === ANY) return false;
  if (!item.startsWith("@")) return make === "join";
  const s = item.slice(1);
  if (make === "wash") return s === "water";
  if (make === "pack") return ["", "crate", "barrel", "sack"].includes(s);
  if (make === "paint") return ["red", "blue", "yellow"].includes(s);
  return make === "stamp" ? s === "ink" : make === "ribbon" && s === "ribbon";
}
/** The way a track goes at its piece `k`. */
export function dirAt(p: Plant, t: Track, k: number): Dir {
  if (k > 0) return dirOf(p.grid, t.path[k - 1].cell, t.path[k].cell);
  if (t.first !== undefined) return t.first;
  if ("port" in t.from) return back(p.ports[t.from.port].toward);
  const s = trackOf(p, t.from.track)?.path[t.from.piece];
  return s ? dirOf(p.grid, s.cell, t.path[0].cell) : 0;
}
/** The level where one goes from piece `q` to `n`. A piece climbs or falls on its own tile; where the ground itself is higher, on the one before. */
export const passes = (p: Plant, q: Piece, n: Piece): number =>
  q.make in FALL ? q.h - fallFor(q) : q.make === "jump" ? n.h : Math.max(q.h, Math.min(n.h, groundOf(p, n.cell)));
/** The way it leads out of its last piece. */
export const heading = (p: Plant, t: Track): Dir => t.path[t.path.length - 1].face ?? dirAt(p, t, t.path.length - 1);
/** Whether a door of an open order wants what `s` carries with `item` tied to it. */
const tied = (p: Plant, s: Track, item: string): boolean => {
  const main = itemOf(p, s);
  return main !== item && p.ports.some((q, k) => !q.out && q.wants && q.wants !== "any" && (main === ANY || q.wants.item === main) && q.wants.with === item && shown(p, k));
};

/** The station a supply track would feed from this tile at this height. */
export function stationBeside(p: Plant, t: Track, cell: number, h: number): { track: number; piece: number } | undefined {
  const item = itemOf(p, t);
  for (const s of p.tracks) {
    if (s === t) continue;
    for (let k = isLoose(s) ? 0 : 1; k < s.path.length; k++) {
      const q = s.path[k];
      if (q.h !== h || !uses(q.make, item) || (q.make === "join" && !tied(p, s, item))) continue;
      const d = dirAt(p, s, k);
      if (stepOf(p.grid, q.cell, turned(d, 1)) !== cell && stepOf(p.grid, q.cell, turned(d, -1)) !== cell) continue;
      // (one track on each side)
      if (p.tracks.some((o) => o !== t && o.to && "track" in o.to && o.to.track === s.id && o.to.piece === k && o.path.at(-1)!.cell === cell)) continue;
      return { track: s.id, piece: k };
    }
  }
}
/** Sets `to` if the end of the track reaches a way in of its thing, or the side of a station it feeds. */
export function settle(p: Plant, t: Track): void {
  if (t.to) return;
  // (on the first piece of a section: the rest of it comes with it)
  const into = t.path.at(-1)!;
  if (into.fixed !== undefined && t.path.at(-2)?.fixed !== into.fixed) {
    const s = p.sections?.find((o) => o.id === into.fixed);
    if (s) t.path.push(...(s.path[0].cell === into.cell ? s.path : [...s.path].reverse()).slice(1).map((q) => ({ ...q })));
    return;
  }
  const end = t.path.at(-1)!, port = p.portAt.get(end.cell), more = t.path.length > 1 || isLoose(t);
  // (an elevator is left at its top: what it reaches there is the business of the next piece)
  if (spanOf(end.make) > 1 || end.make === "elevator") return;
  if (port !== undefined && more && !p.ports[port].out && shown(p, port) && takes(p, port, itemOf(p, t)) && end.h === groundOf(p, end.cell)) t.to = { port };
  else if (more) t.to = stationBeside(p, t, end.cell, end.h);
}
/** What was laid beside them ties the tracks that wait: a loose one may begin there now, an open one end there. */
export function settleAll(p: Plant): void {
  for (const t of p.tracks) if (isLoose(t)) adopt(p, t);
  for (const t of p.tracks) if (!t.to) settle(p, t);
}

/** A loose track that begins on a free way out, or at the free side of an unwrap station, comes from there. */
function adopt(p: Plant, t: Track): void {
  const [q] = t.path, port = p.portAt.get(q.cell), supply = (item: string) => item.startsWith("@") && t.path.some((o) => isStation(o.make));
  const from = (e: From) => { t.from = e, delete t.first, t.riders = []; };
  if (q.fixed !== undefined || q.make !== "belt") return;
  if (port !== undefined) {
    const { out, gives } = p.ports[port];
    if (out && gives && shown(p, port) && q.h === groundOf(p, q.cell) && !supply(gives.item) && !p.tracks.some((o) => "port" in o.from && o.from.port === port)) from({ port });
    return;
  }
  for (const s of supply("@") ? [] : p.tracks) {
    s.path.forEach((o, piece) => {
      if (s === t || !isLoose(t) || o.make !== "unwrap" || o.h !== q.h || (!piece && !isLoose(s))) return;
      const d = dirAt(p, s, piece);
      if ([1, -1].some((side) => turned(d, side) === t.first && stepOf(p.grid, o.cell, t.first!) === q.cell) && !p.tracks.some((x) => "track" in x.from && x.from.track === s.id && x.from.piece === piece)) from({ track: s.id, piece });
    });
  }
}
/** What was fastened to track `a` from its piece `least` on is now to `b`, `by` pieces further. */
function moved(p: Plant, a: number, b: number, by: number, least = 0): void {
  const on = <E extends From | To | undefined>(e: E): E => e && "track" in e && e.track === a && e.piece >= least ? { track: b, piece: e.piece + by } as E : e;
  for (const o of p.tracks) o.from = on(o.from), o.to = on(o.to);
}
/** A track of its own that comes from nowhere. */
export function loose(p: Plant, path: Piece[], first: Dir, more: Partial<Track> = {}): Track {
  const t: Track = { ...more, id: p.nextId++, from: { port: -1 }, first, path, riders: [], stuck: "", stuckAt: 0 };
  return p.tracks.push(t), t;
}
/** A loose bit of line begun on a tile, on the way `d`, with this piece; or why not. */
export function beginAt(p: Plant, cell: number, d: Dir, make: Make = "belt"): Track | string {
  const no = cell < 0 ? "C’est le vide" : why(p, ANY, cell, groundOf(p, cell));
  if (no) return no;
  if (make !== "belt" && p.portAt.has(cell)) return "Pas sur une entrée";
  const t = loose(p, [{ cell, h: groundOf(p, cell), make }], d);
  return settleAll(p), t;
}
/** The ways a loose bit could go on a tile, the best first: after the end of a line that looks there, then with room before and behind. */
export function waysAt(p: Plant, cell: number): Dir[] {
  const room = (d: Dir) => { const c = stepOf(p.grid, cell, d); return Number(openCell(p, c) && !p.grid.solid[c] && Math.abs(groundOf(p, c) - groundOf(p, cell)) <= 1); };
  const waits = (d: Dir) => Number(p.tracks.some((t) => !t.to && t.path.at(-1)!.cell === stepOf(p.grid, cell, back(d)) && heading(p, t) === d));
  return ([0, 1, 2, 3] as Dir[]).map((d) => ({ d, n: waits(d) * 4 + room(d) * 2 + room(back(d)) })).sort((a, b) => b.n - a.n || a.d - b.d).map((o) => o.d);
}
/** A loose bit of one piece is turned on its tile; what was fastened to it lets go, or takes again. */
export function turnBit(p: Plant, t: Track, d: Dir): void {
  loosen(p, t, 0), delete t.path[0].face, t.first = d, t.to = undefined, settleAll(p);
}
/** One piece alone, that comes from nowhere and may be turned. */
export const isBit = (t: Track): boolean => isLoose(t) && t.path.length === 1 && t.path[0].fixed === undefined;
/** The first `n` pieces of a track are taken away: what is left comes from nowhere. */
export function behead(p: Plant, t: Track, n = 1): void {
  if (n >= t.path.length) return remove(p, t);
  const d = dirAt(p, t, n);
  for (let k = 0; k < n; k++) loosen(p, t, k, true);
  moved(p, t.id, t.id, -n, n);
  t.path = t.path.slice(n), t.from = { port: -1 }, t.first = d, t.riders = [], t.stuck = "";
}
/** Piece `k` is taken out of a track: what was before it ends there, what was after is a loose line. */
export function takeOut(p: Plant, t: Track, k: number): void {
  if (!k) return behead(p, t);
  if (k < t.path.length - 1) {
    const rest = loose(p, t.path.slice(k + 1), dirAt(p, t, k + 1), { look: t.look, to: t.to });
    moved(p, t.id, rest.id, -k - 1, k + 1);
  }
  const d = dirAt(p, t, k);
  cut(p, t, k - 1), t.path[k - 1] = { ...t.path[k - 1], face: d };
}
/** The tile right after the end of `t`, going the way `d`. */
export function afterEnd(p: Plant, t: Track, d: Dir): number {
  const end = t.path.at(-1)!;
  let cell = stepOf(p.grid, end.cell, d);
  for (let n = 1; n < spanOf(end.make) && cell >= 0; n++) cell = stepOf(p.grid, cell, d);
  return cell;
}
/** A platform alone on the map, as a thing one brings a line to: from any side, it turns to it. */
export const isQuay = (t: Track): boolean => isBit(t) && t.path[0].make === "brake";
/** Whether the line `o`, that comes from nowhere, could go on from the end of `t`, led on the way `d`. */
export function follows(p: Plant, t: Track, o: Track, d: Dir): boolean {
  const end = t.path.at(-1)!, straight = end.make !== "belt" && (t.path.length > 1 || isLoose(t)), [q, next] = o.path;
  if (t.to || q.cell !== afterEnd(p, t, d) || (straight && d !== dirAt(p, t, t.path.length - 1))) return false;
  if (itemOf(p, t).startsWith("@") && o.path.some((x) => isStation(x.make))) return false;
  const plain = q.make === "belt" && q.fixed === undefined, off = Math.abs(q.h - (end.h - fallFor(end)));
  if (end.make === "jump" && !(plain && off <= JUMP)) return false;
  if (off > (end.make === "jump" ? JUMP : plain || q.fixed !== undefined || q.make in FALL || q.make === "brake" ? 1 : 0)) return false;
  return plain ? !next || dirOf(p.grid, q.cell, next.cell) !== back(d) : o.first === d || isQuay(o);
}
/** The loose line whose first piece lies right in front of the end of `t`, going the way `d`, if the two can be one. */
export const aheadOf = (p: Plant, t: Track, d = heading(p, t)): Track | undefined => p.tracks.find((o) => o !== t && isLoose(o) && follows(p, t, o, d));
/** The end of `t` goes on with that loose line: the two are one. */
export function link(p: Plant, t: Track, o: Track, d = heading(p, t)): void {
  const n = t.path.length, end = t.path[n - 1], [q, next] = o.path, h = end.h - fallFor(end);
  // (a platform a level lower stands on legs, level with what comes to it)
  if (q.make === "brake" && q.h === h - 1 && (!next || (next.make === "belt" && next.fixed === undefined && Math.abs(next.h - h) <= 1)) && !why({ ...p, tracks: p.tracks.filter((x) => x !== o) }, ANY, q.cell, h)) q.h = h;
  if (d === dirAt(p, t, n - 1)) delete end.face;
  else end.face = d;
  moved(p, o.id, t.id, n);
  p.tracks = p.tracks.filter((x) => x !== o);
  t.path.push(...o.path), t.to = o.to, t.riders = [], t.stuck = "";
  if (t.to && "track" in t.to && !uses(trackOf(p, t.to.track)?.path[t.to.piece]?.make ?? "belt", itemOf(p, t))) t.to = undefined;
  settleAll(p);
}

/** A new track: from a way out, or, for the emptied wraps, from a side of an unwrap station (`side` -1 left, 1 right). */
export function begin(p: Plant, from: From, side?: -1 | 1): Track | string {
  const make = (path: Piece[]): Track => {
    const t: Track = { id: p.nextId++, from, path, riders: [], stuck: "", stuckAt: 0 };
    p.tracks.push(t);
    return t;
  };
  if ("port" in from) {
    const port = p.ports[from.port];
    if (!port?.out || !port.gives || !shown(p, from.port)) return "Ce n’est pas une sortie";
    if (p.tracks.some((t) => "port" in t.from && t.from.port === from.port)) return "Cette sortie a déjà sa voie";
    return make([{ cell: port.cell, h: groundOf(p, port.cell), make: "belt" }]);
  }
  const s = trackOf(p, from.track), q = s?.path[from.piece];
  if (!s || q?.make !== "unwrap") return "Les vides sortent d’une déballeuse";
  if (p.tracks.some((t) => "track" in t.from && t.from.track === from.track && t.from.piece === from.piece)) return "Les vides ont déjà leur voie";
  let reason = "Pas de place à côté de la déballeuse";
  for (const one of side ? [side] : [1, -1] as const) {
    const d = turned(dirAt(p, s, from.piece), one), cell = stepOf(p.grid, q.cell, d);
    if (cell < 0) continue;
    const no = why(p, "@", cell, q.h);
    if (no) { reason = no; continue; }
    const t = make([{ cell, h: q.h, make: "belt" }]);
    // (a pack station right in front takes them at once)
    const ahead = stepOf(p.grid, cell, d), beside = stationBeside(p, t, cell, q.h);
    if (beside && trackOf(p, beside.track)!.path[beside.piece].cell === ahead) t.to = beside;
    return t;
  }
  return reason;
}

/** A piece that stands flat on what comes before it. */
const flat = (m: Make) => m !== "belt" && !(m in FALL);
/** What would be laid: `turn` -1 left, 0 ahead, 1 right; `rise` -1, 0, 1. A level belt on the ground follows the ground. */
export function nextPiece(p: Plant, t: Track, turn: Turn, rise: Rise, make: Make, free = false): Piece | string {
  if (t.to) return "Cette voie est finie";
  const end = t.path.at(-1)!, last = t.path.length > 1 || isLoose(t) ? end.make : "belt", item = itemOf(p, t);
  const straight = last !== "belt";
  if (straight && (turn || heading(p, t) !== dirAt(p, t, t.path.length - 1))) return `Tout droit après : ${MAKE_NAMES[last]}`;
  if (flat(make) && rise) return "Ça se pose à plat";
  if (isStation(make) && item.startsWith("@")) return "Les fournitures ne passent pas par les machines";
  const d = turned(heading(p, t), turn);
  let cell = stepOf(p.grid, end.cell, d);
  for (let n = 1; n < spanOf(last); n++) cell = cell < 0 ? -1 : stepOf(p.grid, cell, d);
  if (!openCell(p, cell)) return "Un bâtiment ou le vide : impossible par là";
  const ground = groundOf(p, cell);
  if (straight && !(last in FALL) && last !== "jump" && ground > end.h) return `À plat après : ${MAKE_NAMES[last]}`;
  let h = end.h + rise;
  if (last in FALL) h = end.h - fallFor(end) + rise;
  else if (last === "jump") {
    // (a raised landing keeps its height; else it comes down or up to the ground)
    if (rise > 0) h = end.h;
    else if (Math.abs(ground - end.h) <= 3) h = ground;
    else return "Trop de dénivelé pour ce saut";
    if (flat(make) && h !== end.h) return "Ça se pose à plat";
  } else if (!straight && !rise && !flat(make) && end.h === groundOf(p, end.cell) && Math.abs(ground - end.h) <= 1) h = ground;
  const way = entered(p, cell, d);
  if (way) {
    // (one goes into a section on plain track, at its height or a level off)
    if (make !== "belt") return "Entre dans ce tronçon par un rail simple";
    return last in FALL || last === "jump" ? "Mets d’abord un rail simple" : Math.abs(way[0].h - end.h) > 1 ? way[0].h > end.h ? "Monte à la hauteur du tronçon" : "Descends à la hauteur du tronçon" : { ...way[0] };
  }
  const no = why(p, item, cell, h, t.id);
  if (no) return freeSections(p).some((s) => s.path.some((q) => q.cell === cell)) && no.startsWith("Une voie") ? "Un tronçon du décor est là : entre par son bout, ou passe plus haut" : no;
  if (make !== "belt" && p.portAt.has(cell) && h < ground + CLEAR) return "Pas sur une entrée";
  const piece: Piece = free && (h > end.h - fallFor(end) || make === "lift") ? { cell, h, make, free } : { cell, h, make };
  if (make === "elevator") piece.up = STEP;
  // (what comes after it goes straight on: it must have where to)
  if (flat(make) && spanOf(make) === 1) { const on = stepOf(p.grid, cell, d); if (!openCell(p, on) || groundOf(p, on) > h) return "Pas de sortie devant"; }
  if (make === "jump") return canLand(p, t, cell, h, d) ? piece : "Pas de place pour atterrir 3 cases plus loin";
  return spanOf(make) > 1 || make in FALL ? fits(p, t, piece, d) || piece : piece;
}
/** "": all of a long or steep piece has its room, and the next one after it. */
function fits(p: Plant, t: Track, q: Piece, d: Dir): string {
  const all = spread(p.grid, q, d), fall = fallFor(q), n = spanOf(q.make), item = itemOf(p, t);
  const last = all[all.length - 1][0], after = last < 0 ? -1 : stepOf(p.grid, last, d);
  if (!openCell(p, after) || all.some(([cell]) => !openCell(p, cell))) return n > 1 ? `Il faut ${n + 1} cases libres devant` : "Pas de place devant";
  const floor = (cell: number) => groundOf(p, cell) + (p.grid.solid[cell] || p.portAt.has(cell) ? CLEAR : 0);
  const short = Math.max(...all.map(([cell, low]) => floor(cell) - low), groundOf(p, after) - (q.h - fall));
  if (short > 0) return fall > 0 ? `Monte encore de ${short} ${short > 1 ? "crans" : "cran"}` : "Le sol gêne : monte d’abord";
  for (const [cell, low, high] of all) {
    const no = why(p, item, cell, low, t.id);
    if (no) return no;
    if (clash(p, cell, low, high)) return "Une voie passe dans ce volume";
  }
  return q.h - fall > groundOf(p, after) + HIGH ? "Trop haut" : "";
}
function canLand(p: Plant, t: Track, cell: number, h: number, d: Dir): boolean {
  let to = cell;
  for (let n = 0; n < JUMP && to >= 0; n++) to = stepOf(p.grid, to, d);
  if (!openCell(p, to)) return false;
  const g = groundOf(p, to);
  return (Math.abs(g - h) <= 3 && !why(p, itemOf(p, t), to, g, t.id)) || (g <= h && h <= g + HIGH && !why(p, itemOf(p, t), to, h, t.id));
}
/** "": laid. The track is finished when it reaches a way in or the side of a station it feeds. */
export function add(p: Plant, t: Track, turn: Turn, rise: Rise, make: Make, free = false): string {
  const piece = nextPiece(p, t, turn, rise, make, free);
  if (typeof piece === "string") return piece;
  // (so that it still points there when the piece is taken away)
  if (turn) t.path[t.path.length - 1].face = turned(heading(p, t), turn);
  t.path.push(piece), t.riders = [];
  settle(p, t);
  if (isStation(make)) settleAll(p);
  return "";
}

/** What was fastened to the pieces of `t` from `k` on (only `k` if `only`), while they are still there: suppliers reopen, waste tracks come from nowhere. */
function loosen(p: Plant, t: Track, k: number, only = false): void {
  const on = (e: From | To | undefined) => !!e && "track" in e && e.track === t.id && (only ? e.piece === k : e.piece >= k);
  for (const o of p.tracks) {
    if (on(o.to)) o.to = undefined, o.riders = [];
    if (on(o.from)) o.first = dirAt(p, o, 0), o.from = { port: -1 }, o.riders = [], o.stuck = "";
  }
}
export function remove(p: Plant, t: Track): void {
  if (!p.tracks.includes(t)) return;
  loosen(p, t, 0);
  p.tracks = p.tracks.filter((o) => o !== t);
}
export function undo(p: Plant, t: Track): void {
  if (t.path.length < 2) return remove(p, t);
  loosen(p, t, t.path.length - 1);
  t.to = undefined, t.riders = [], t.stuck = "", t.path.pop();
}
/** The track is cut after its piece `k`, and is built on from there. */
export function cut(p: Plant, t: Track, k: number): void {
  const n = Math.max(1, Math.min(t.path.length, k + 1));
  loosen(p, t, n);
  t.path.length = n, t.to = undefined, t.riders = [], t.stuck = "";
}

/** "" = piece `k` may become `make`; `k` undefined: `make` may be laid at the end. */
export function canMake(p: Plant, t: Track, k: number | undefined, make: Make): string {
  if (k === undefined) {
    let reason = "";
    for (const turn of [0, -1, 1] as const) {
      for (const rise of [0, 1] as const) {
        const got = nextPiece(p, t, turn, rise, make);
        if (typeof got !== "string") return "";
        reason ||= got;
      }
    }
    return reason;
  }
  const q = t.path[k], before = t.path[k - 1], after = t.path[k + 1];
  if (!q || !before || (!after && t.to)) return "Pas sur le début ni la fin d’une voie";
  if (q.fixed !== undefined) return "Ce tronçon est du décor : il ne change pas";
  if (q.make in FALL || spanOf(q.make) > 1 || make in FALL || spanOf(make) > 1) return "Reconstruis d’ici pour ça";
  if (before.make === "jump" || q.h !== before.h || (after && (after.h !== q.h || dirAt(p, t, k + 1) !== dirAt(p, t, k)))) return "Seulement sur un tronçon droit et plat";
  if (isStation(make) && itemOf(p, t).startsWith("@")) return "Les fournitures ne passent pas par les machines";
  if (make !== "belt" && p.portAt.has(q.cell) && q.h < groundOf(p, q.cell) + CLEAR) return "Pas sur une entrée";
  return "";
}
/** Changes a straight level piece into another make, without building again. */
export function swap(p: Plant, t: Track, k: number, make: Make): string {
  const no = canMake(p, t, k, make);
  if (no || t.path[k].make === make) return no;
  const { cell, h } = t.path[k];
  loosen(p, t, k, true);
  t.path[k] = { cell, h, make }, t.riders = [], t.stuck = "";
  if (isStation(make)) settleAll(p);
  return "";
}
/** What to light up for a track being built: the ways in still free for its thing, the stations that use its supply. */
export function joinsOf(p: Plant, t: Track): To[] {
  const item = itemOf(p, t), found: To[] = [];
  const full = (to: To) => p.tracks.filter((o) => o !== t && o.to && ("port" in to ? "port" in o.to && o.to.port === to.port : "track" in o.to && o.to.track === to.track && o.to.piece === to.piece)).length;
  p.ports.forEach((q, port) => { if (!q.out && shown(p, port) && takes(p, port, item) && !full({ port })) found.push({ port }); });
  for (const s of p.tracks) {
    if (s === t) continue;
    s.path.forEach((q, piece) => { if (uses(q.make, item) && (q.make !== "join" || tied(p, s, item)) && full({ track: s.id, piece }) < 2) found.push({ track: s.id, piece }); });
  }
  return found;
}
