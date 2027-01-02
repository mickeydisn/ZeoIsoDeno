/** The units asked for, one after the other: which drawing, how many, what comes with them. Pure. */
import { standOf } from "../standing/stands.ts";
import { drawingsOf } from "../../quarters/siteKinds.ts";
import { hash, key, SIDES } from "../researchTiles.ts";
import { addPiece } from "../standing/pieces.ts";
import { place } from "./place.ts";
import type { Site } from "../site.ts";
import { raise, reshape, tilesOf } from "../standing/standing.ts";
import type { Stamp, Step } from "../types.ts";

/** What a piece stands on. */
function ontoOf({ KINDS, cellsOf }: Site, s: Stamp, all: readonly Stamp[]): Stamp | undefined {
  const { kind, at: [i, j] } = KINDS[s.kind].onto!;
  return all.find((h) => h.kind === kind && ((c) => c.x === s.x && c.y === s.y)(cellsOf(h)[i + j * KINDS[kind].w]));
}
/** The drawings of a target, the best first: an end is that of a house that stands already, the first house is the plainest, else any of them. */
function choices({ family, stamps, bodies, ask }: Site, target: string, n: number): string[] {
  const all = drawingsOf(family, target), roofs = new Set(stamps.flatMap((s) => bodies[s.kind] ? [bodies[s.kind].roof] : []));
  const first = all.every((k) => bodies[k]?.head) ? all.find((k) => roofs.has(bodies[k].roof)) ?? all[0] : bodies[all[0]] && !roofs.has(bodies[all[0]].roof) ? all[0] : all[Math.floor(all.length * hash(ask.seed, n, 71))];
  return [...new Set([first, ...all])];
}
/** The next side of the ring to cover: never the front, those far from the camera first. */
function coverSide(site: Site, kind: string): Stamp[] | null {
  const { stamps, KINDS, us, vs, at, u0, u1, v1, front } = site;
  const had = new Set(stamps.filter((s) => standOf(KINDS[s.kind]).over).map((s) => key(s.x, s.y)));
  // the walk behind the start, then on its two sides, each run one way round
  const sides = [2, 1, 3].map((q) => {
    const run = q === 2 ? [...us].reverse().map((u) => at(u, v1 + 1)) : (q === 1 ? vs : [...vs].reverse()).map((v) => at(q === 1 ? u1 + 1 : u0 - 1, v));
    return { d: (front + q) % 4, cells: run };
  }).filter((s) => s.cells.slice(1, -1).some((p) => !had.has(key(p.x, p.y))));
  const best = sides.sort((a, b) => (SIDES[b.d][0] + SIDES[b.d][1]) - (SIDES[a.d][0] + SIDES[a.d][1]))[0];
  return best ? best.cells.filter((p) => !had.has(key(p.x, p.y))).map((p) => ({ kind, ...p, turn: (best.d + 1) % 2, look: "Lone", up: site.side!.up })) : null;
}

/** Places the units asked for and gives the tiles laid for each. Null: there is no room. */
export function placeUnits(site: Site): Step[] | null {
  const { ask, encode, kept, age, KINDS, stamps, reserved, cellsOf } = site;
  const steps: Step[] = [], done = ask.from?.done.reduce((a, d) => a + d.n, 0) ?? 0;
  ask.units.forEach((unit, i) => {
    const put: Parameters<typeof addPiece>[4] = (t) => { const cell = encode(t); kept.push(cell), steps.push({ cell, unit: i }); };
    if (unit.way) return addPiece(site, unit.way, unit.group ?? 1, done + i, put);
    const [target, ...others] = choices(site, unit.target, done + i), kind = KINDS[target];
    if (!kind || kind.age > age) return;
    const add = (s: Stamp) => {
      stamps.push(s), raise(site, s), tilesOf(site, s).forEach(put);
      if (s.line) reshape(site);
    };
    if (standOf(kind).over) return (coverSide(site, target) ?? []).forEach(add);
    // a small decoration comes several at a time, a field too: as many as find a place, at least one
    const group: Stamp[] = [], [few, many] = kind.patch ?? [1, 1];
    for (let j = 0; j < (kind.how === "thing" ? unit.group ?? 1 : few + Math.floor((many - few + 1) * hash(ask.seed, done + i, 91))); j++) {
      let s = place(site, target, done + i, group);
      // no room left but where the streets would go: they give way, and the room kept before the heads
      if (!s && !j && (reserved.size || !site.tight)) reserved.clear(), site.tight = true, s = place(site, target, done + i, group);
      // another of its drawings may find room
      for (const other of j ? [] : others) s ??= place(site, other, done + i, group);
      if (!s) break;
      group.push(s), add(s);
    }
    if (kind.with && group.length) {
      const against = kind.how === "field" ? new Set(group.flatMap(cellsOf).map((p) => key(p.x, p.y))) : undefined;
      const more = place(site, kind.with, done + i, [], against);
      if (more) add(more);
    }
  });
  if (ask.units.length && !steps.length) return null;
  // what other pieces stand on is not taken from under them
  const pieces = stamps.filter((s) => KINDS[s.kind]?.onto);
  if (pieces.some((s) => !ontoOf(site, s, stamps))) return null;
  return steps;
}
