/**
 * For the tests only: a robot that lays the track of « Les Foyers » at once, as no player can. At the end of the track it goes
 * on to a stop, an attraction or the way out; midway it makes a detour and comes back to the track a little further.
 */
import { back, dirOf, farOf, groundOf, inSection, openCell, stepOf, turned } from "../web/js/foundry/ground.ts";
import { route } from "../web/js/foundry/route.ts";
import { frontOf } from "../web/js/foundry/sections.ts";
import { heading, nextPiece, settle } from "../web/js/foundry/track.ts";
import type { Hand } from "../web/js/foyers/hand.ts";
import { cellsOf, type Spot } from "../web/js/foyers/loop.ts";
import { beside, free } from "../web/js/foyers/town.ts";
import type { Piece, Plant, Section, Track, Turn } from "../web/js/foundry/types.ts";

/** Past this, by way of a tile half way: the search of « La Fonderie » goes no further than 100. */
const LEG = 60;
/** Ways back tried, and the tiles past the cursor they are looked for in. */
const BACKS = 10, AHEAD = 60;

/** `p` with only these tracks. */
const only = (p: Plant, ...tracks: Track[]): Plant => ({ ...p, tracks });
const middle = (p: Plant, a: number, b: number): number | undefined => {
  const { w } = p.grid, x = (a % w + b % w) / 2, y = (Math.floor(a / w) + Math.floor(b / w)) / 2;
  let best: number | undefined, far = 9;
  for (let c = 0; c < p.grid.level.length; c++) {
    const d = Math.abs(c % w - x) + Math.abs(Math.floor(c / w) - y);
    if (d < far && openCell(p, c) && !p.grid.solid[c] && !p.portAt.has(c)) far = d, best = c;
  }
  return best;
};
/** From the end of `t` to the nearest of these tiles that can be got to; `then`: one from which that one can still be got to, if there is. */
function reach(p: Plant, t: Track, rest: Track | undefined, aims: readonly number[], then?: number): Piece[] | string {
  const end = t.path.at(-1)!.cell, near = [...aims].sort((a, b) => farOf(p.grid, end, a) - farOf(p.grid, end, b)).slice(0, then === undefined ? 4 : 8);
  let why = "Pas de place à côté", any: Piece[] | undefined;
  for (const aim of near) {
    // (straight there, or by way of a tile half way when it is far, or when the search gave up)
    const half = middle(p, end, aim), ways = [[aim], ...(half === undefined ? [] : [[half, aim]])];
    if (farOf(p.grid, end, aim) > LEG) ways.reverse();
    for (const stages of ways) {
      const as: Track = { ...t, path: [...t.path], to: undefined }, got: Piece[] = [];
      let no = "";
      for (const cell of stages) {
        const leg = route(only(p, as, ...(rest ? [rest] : [])), as, cell);
        if (typeof leg === "string") { no = leg; break; }
        as.path.push(...leg), got.push(...leg);
      }
      // (not into a corner where its own track shuts it in)
      if (!no && then !== undefined && typeof reach(p, as, undefined, [then]) === "string") { any ??= got; break; }
      if (!no) return got;
      why = no.startsWith("Pas de chemin") ? "Pas de chemin jusque-là : la voie gêne, ou c’est trop loin" : no;
    }
  }
  return any ?? why;
}
/** From the end of `t` into a section and through it. */
function through(p: Plant, t: Track, rest: Track | undefined, s: Section, then?: number): Piece[] | string {
  const front = frontOf(p, s), early = stepOf(p.grid, front, back(s.first));
  let why = "";
  // (straight to its way in; if it comes there from over it, by way of the tile before)
  for (const stages of [[front], [early, front]]) {
    const as: Track = { ...t, path: t.path, to: undefined };
    let no = "";
    for (const cell of stages) {
      if (as.path.at(-1)!.cell === cell) continue;
      const way = reach(p, as, rest, [cell]);
      if (typeof way === "string") { no = way; break; }
      as.path = [...as.path, ...way];
    }
    if (no) { why ||= no; continue; }
    if (as.path === t.path) as.path = bent(t.path);
    const q = only(p, as, ...(rest ? [rest] : [])), turn = ([0, 1, -1] as Turn[]).find((n) => turned(heading(q, as), n) === s.first);
    // (the ground before it may be a level off)
    const got = turn === undefined ? "La voie arrive par l’autre côté" : nextPiece(q, as, turn, 0, "belt");
    if (typeof got === "string") { why ||= got; continue; }
    as.path = [...as.path, got], settle(q, as);
    if (then !== undefined && typeof reach(p, as, undefined, [then]) === "string") { why ||= "De là, la voie ne pourrait plus aller à la sortie"; continue; }
    return as.path.slice(t.path.length);
  }
  return why;
}
/** The whole path of the track once pulled to one of `aims` (free tiles beside a stop, or the way in of the gate; `then`: where it must still be able to go), and where it then is; or why not. */
export function pulled(p: Plant, t: Track, at: number, aims: readonly number[] | Section, then?: number): { path: Piece[]; at: number; /** It ends where the track ended. */ whole: boolean } | string {
  const last = at >= t.path.length - 1;
  if (last && t.to) return "La voie est finie. Recule où le détour doit partir";
  const into = (from: Track, rest: Track | undefined, then?: number) => "path" in aims ? through(p, from, rest, aims, then) : reach(p, from, rest, aims, then);
  const head: Track = { ...t, path: t.path.slice(0, at + 1).map((q) => ({ ...q })), to: undefined };
  if (last) {
    const way = into(head, undefined, then);
    return typeof way === "string" ? way : { path: [...bent(head.path), ...way], at: at + way.length, whole: false };
  }
  // (midway: it leaves and comes back on plain track laid on the ground, where nothing binds it)
  if (head.path[at].make !== "belt" || inSection(t.path, at)) return "Pars d’un rail simple";
  const plain = (j: number) => t.path[j].make === "belt" && t.path[j + 1]?.make === "belt" && t.path[j - 1].make === "belt" && !t.path[j].arc && t.path[j].h === groundOf(p, t.path[j].cell) && !p.portAt.has(t.path[j].cell);
  let why = "Pas de place pour revenir sur la voie", tried = 0;
  for (let j = at + 1; j < Math.min(t.path.length - 1, at + AHEAD) && tried < BACKS; j += 2) {
    // (what it already goes through is not left out)
    if (t.path[j].fixed !== undefined) break;
    if (!plain(j)) continue;
    tried++;
    const rest: Track = { ...t, id: -1, path: t.path.slice(j + 1) };
    const out = into(head, rest);
    if (typeof out === "string") { why = out; continue; }
    const away: Track = { ...head, path: [...head.path, ...out] }, home = reach(p, away, rest, [t.path[j].cell]);
    if (typeof home === "string") { why = home; continue; }
    const path = [...bent(head.path), ...out, ...home], n = path.length, before = path[n - 2];
    if (before && dirOf(p.grid, before.cell, path[n - 1].cell) === back(dirOf(p.grid, path[n - 1].cell, t.path[j + 1].cell))) continue;
    return { path: [...path, ...rest.path.map((q) => ({ ...q }))], at: at + out.length, whole: true };
  }
  return why;
}
/** The last piece no longer leads out where it did. */
const bent = (path: Piece[]): Piece[] => path.map((q, i) => {
  if (i < path.length - 1) return q;
  const { face: _face, arc: _arc, ...rest } = q;
  return rest;
});

/** The track of a hand brought to a stop, through an attraction or to the way out; why not, or "". */
export function pull({ drive, t, nearest }: Hand, to: Spot | Section): string {
  const k = drive.track;
  if (!k) return "pas de voie";
  if (to === "out") drive.step(k.path.length);
  else if (k.to && drive.at === k.path.length - 1) drive.enter(k, nearest(to));
  const aims = typeof to === "object" ? to : to === "out" ? cellsOf(t, to) : [...new Set(cellsOf(t, to).flatMap((c) => beside(t.plant.grid, c)))].filter((c) => free(t, c) && !t.plant.portAt.has(c));
  const got = pulled(t.plant, k, drive.at, aims, to === "out" ? undefined : cellsOf(t, "out")[0]);
  if (typeof got === "string") return got;
  drive["note"]();
  k.path = got.path, k.riders = [], drive.step(got.at - drive.at);
  if (to === "out") k.to = { port: t.in }, drive.leave();
  return "";
}
