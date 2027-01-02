/** A free piece of way asked for (wayPieces.ts). Pure. */
import { LOOKS } from "../../quarters/siteKinds.ts";
import { hash, key, type Placed, spot } from "../researchTiles.ts";
import { findPiece, flanks, freshOf, middleOf, nextTo } from "../../wayPieces.ts";
import { changed, point, type Site } from "../site.ts";
import { allReached, reached, standIn } from "./stand.ts";
import { raise, thingCells, tilesOf } from "./standing.ts";
import type { Stamp } from "../types.ts";

/**
 * A free piece of way (wayPieces.ts): a stretch made two tiles wide, or a little square with a way on each side.
 * What it paves is kept; the square holds a small thing or two, or plants. False: there is no room for one.
 */
export function addPiece(site: Site, how: "wide" | "plaza", long: number, n: number, put: (t: Placed) => void): void {
  const { age, ask, names, KINDS, ring, lane, wide, ups, beds, free, local, first, reserved, earth, court, MID, stamps } = site;
  const ground = reached(site);
  if (!ground) return;
  const shut = ask.from?.closed ?? [], { full, room: held } = standIn(site);
  const ways = new Set([...ring.keys(), ...lane, ...wide.keys(), ...shut.filter((c) => names[c[2]].startsWith("Ground")).map((c) => key(c[0], c[1]))].filter((k) => ground.has(k)));
  const upOf = new Map(shut.map((c, i) => [key(c[0], c[1]), ask.from?.relief?.[(ask.from?.grown.length ?? 0) + i] ?? 0]));
  for (const [k, v] of ups) upOf.set(k, v);
  const at0 = (k: string) => upOf.get(k) ?? 0, things0 = thingCells(site);
  const usable = new Map<string, boolean>(), may = (k: string) => ground.has(k) && free(...spot(k)) && local(point(k)).v >= first && !full.has(k) && !wide.has(k) && !lane.has(k) && !ring.has(k) && !reserved.has(k) && (how === "plaza" || !ways.has(k));
  const open = (k: string, from: string) => {
    let is = usable.get(k);
    if (is === undefined) usable.set(k, is = may(k));
    return is && held.holds(k, at0(from));
  };
  const piece = findPiece(how, {
    ways,
    along: (k, first) => !wide.has(k) && (earth.flat || (at0(k) === at0(first) && held.holds(k, at0(first)))),
    open,
    // a square must not cut the quarter in two
    keeps: (p) => how !== "plaza" || allReached(site, [], p.strip),
    // between what stands and ground still free, near the court, away from the other pieces
    worth: (p) => {
      const c = middleOf([...p.strip, ...p.side]), [behind, ahead] = flanks(p);
      const built = (l: string[]) => l.filter((k) => [k, ...nextTo(k)].some((m) => full.has(m) && !things0.has(m))).length;
      const near = freshOf(p).some((k) => nextTo(k).some((m) => wide.has(m) && !p.stretch.includes(m)));
      // ground that was not paved yet is better: the piece adds something
      const fresh = freshOf(p).filter((k) => !ways.has(k)).length;
      return (how === "plaza" ? 1.2 * built(behind) - 0.6 * built(ahead) + 0.8 * fresh : p.side.length) - (near ? 3 : 0) - 0.15 * Math.hypot(c.x - court.x, c.y - court.y)
        // between a street and the front there is no room for houses along it
        - (how === "plaza" && reserved.size && ![...behind, ...ahead].some((k) => !reserved.has(k) && !ring.has(k) && local(point(k)).v > MID.y + 1) ? 4 : 0);
    },
  }, long, (...m) => hash(ask.seed, n, ...m));
  if (!piece) return;
  const up = at0(piece.stretch[0]);
  const lay = (k: string, paving: number) => {
    const [x, y] = spot(k);
    wide.set(k, paving), ups.set(k, up), put({ x, y, name: `Ground${paving}SingleA`, turn: 0 });
  };
  // the square: a thing or two where its age has some, else paving of an older one
  const thing = Object.keys(KINDS).filter((k) => KINDS[k].how === "thing" && /^thing\d/.test(k) && KINDS[k].age <= age).sort((a, b) => KINDS[b].age - KINDS[a].age)[0];
  const size = piece.strip.length, two = size > 3 && hash(ask.seed, n, 65) < 0.6;
  const posts = piece.planted || !thing ? [] : two ? [0, size - 1] : [Math.floor(size * hash(ask.seed, n, 66))];
  piece.strip.forEach((k, i) => {
    const [x, y] = spot(k);
    if (piece.planted) beds.add(k), ups.set(k, up), put({ x, y, name: `Plants${age}${LOOKS[Math.floor(3 * hash(ask.seed, x, y, 67))]}`, turn: Math.floor(4 * hash(ask.seed, x, y, 68)) });
    else if (posts.includes(i)) {
      const s: Stamp = { kind: thing, x, y, turn: 0, look: LOOKS[Math.floor(3 * hash(ask.seed, x, y, 67))], up };
      stamps.push(s), raise(site, s), tilesOf(site, s).forEach(put);
    } else lay(k, Math.max(1, age - 2));
  });
  for (const k of [...piece.stretch, ...piece.side, ...piece.link]) lay(k, age);
  changed(site);
}
