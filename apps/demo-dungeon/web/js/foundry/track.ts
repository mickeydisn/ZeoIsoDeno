/**
 * Building the tracks of « La Fonderie » piece by piece, as a roller coaster: level, up or down, tricks and stations, and
 * the side tracks that feed them or take the emptied wraps away. Pure; every refusal is a short French reason.
 */
import { back, dirOf, entered, freeSections, groundOf, clash, openCell, shown, spread, stepOf, takes, turned, why } from "./ground.ts";
import { CLEAR, type Dir, FALL, fallFor, type From, HIGH, JUMP, MAKE_NAMES, type Make, type Piece, type Plant, spanOf, type Station, STEP, STATIONS, type To, type Track, type Turn } from "./types.ts";

export { back, dirOf, groundOf, shown, stepOf };
export { lay, route } from "./route.ts";
export { load, save } from "./save.ts";
/** Whether a tile is ground a track may go over at all. */
export const portCellOpen = openCell;

type Rise = -1 | 0 | 1;
export const trackOf = (p: Plant, id: number): Track | undefined => p.tracks.find((t) => t.id === id);
/** What a track carries; "@": the emptied wraps. */
export const itemOf = (p: Plant, t: Track): string => "port" in t.from ? p.ports[t.from.port]?.gives?.item ?? "?" : "@";
export const isStation = (m: Make): m is Station => (STATIONS as readonly Make[]).includes(m);
/** Whether a station of this make uses up what a track of this `item` brings. */
export function uses(make: Make, item: string): boolean {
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
  return main !== item && p.ports.some((q, k) => !q.out && q.wants && q.wants !== "any" && q.wants.item === main && q.wants.with === item && shown(p, k));
};

/** The station a supply track would feed from this tile at this height. */
export function stationBeside(p: Plant, t: Track, cell: number, h: number): { track: number; piece: number } | undefined {
  const item = itemOf(p, t);
  for (const s of p.tracks) {
    if (s === t) continue;
    for (let k = 1; k < s.path.length; k++) {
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
  const end = t.path.at(-1)!, port = p.portAt.get(end.cell);
  // (an elevator is left at its top: what it reaches there is the business of the next piece)
  if (spanOf(end.make) > 1 || end.make === "elevator") return;
  if (port !== undefined && t.path.length > 1 && !p.ports[port].out && shown(p, port) && takes(p, port, itemOf(p, t)) && end.h === groundOf(p, end.cell)) t.to = { port };
  else if (t.path.length > 1) t.to = stationBeside(p, t, end.cell, end.h);
}
/** A station may have been laid beside the end of a supply track that waits. */
export function settleAll(p: Plant): void {
  for (const t of p.tracks) if (!t.to) settle(p, t);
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
  const end = t.path.at(-1)!, last = t.path.length > 1 ? end.make : "belt", item = itemOf(p, t);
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

/** What was fastened to the pieces of `t` from `k` on (only `k` if `only`): suppliers reopen, waste tracks go. */
function loosen(p: Plant, t: Track, k: number, only = false): void {
  const on = (e: From | To | undefined) => !!e && "track" in e && e.track === t.id && (only ? e.piece === k : e.piece >= k);
  for (const o of [...p.tracks]) {
    if (on(o.to)) o.to = undefined, o.riders = [];
    if (on(o.from)) remove(p, o);
  }
}
export function remove(p: Plant, t: Track): void {
  if (!p.tracks.includes(t)) return;
  p.tracks = p.tracks.filter((o) => o !== t);
  loosen(p, t, 0);
}
export function undo(p: Plant, t: Track): void {
  t.to = undefined, t.riders = [], t.stuck = "", t.path.pop();
  if (!t.path.length) remove(p, t);
  else loosen(p, t, t.path.length);
}
/** The track is cut after its piece `k`, and is built on from there. */
export function cut(p: Plant, t: Track, k: number): void {
  t.path.length = Math.max(1, Math.min(t.path.length, k + 1)), t.to = undefined, t.riders = [], t.stuck = "";
  loosen(p, t, t.path.length);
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
  t.path[k] = { cell, h, make }, t.riders = [], t.stuck = "";
  loosen(p, t, k, true);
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
