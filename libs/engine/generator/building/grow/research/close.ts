/** After the ways: the ground about the quarter and its plants, the levels, the paving, and the answer. Pure. */
import type { GrowAnswer } from "../../../../game/growTypes.ts";
import { jointAt } from "./bodies.ts";
import { slimFault, slimHouses } from "./slim.ts";
import { LOOKS } from "../quarters/siteKinds.ts";
import { around, groundShape, key, type Spot, spot } from "./researchTiles.ts";
import { pick, settle } from "./levels.ts";
import type { Site } from "./site.ts";
import { housesOf, slimCells } from "./standing.ts";
import type { Shaped, Step } from "./types.ts";
import type { Ways } from "./ways.ts";

/** The ground about it: one tile, what is shut in, and the trees a little farther, then the plants. */
function plantAbout(site: Site, { from, closed, way, roofs, inner, ageAt, can }: Ways): void {
  const { manners, streets, stamps, isThing } = site;
  const about = new Set<string>(), round = (k: string) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => key(spot(k)[0] + i, spot(k)[1] + j)));
  for (const k of inner) for (const n of round(k)) if (!inner.has(n) && can(n)) about.add(n);
  /** What the ground about it shuts in is ground too. */
  const shutIn = () => {
    const box = [...inner, ...about].map(spot), x0 = Math.min(...box.map((c) => c[0])) - 1, x1 = Math.max(...box.map((c) => c[0])) + 1, y0 = Math.min(...box.map((c) => c[1])) - 1, y1 = Math.max(...box.map((c) => c[1])) + 1;
    // a grid with a rim of its own: 1 ground, or outside once the walk round has come there
    const w = x1 - x0 + 3, met = new Uint8Array(w * (y1 - y0 + 3)).fill(1), at = (x: number, y: number) => (y - y0 + 1) * w + x - x0 + 1, outside = [at(x0, y0)];
    for (let y = y0; y <= y1; y++) met.fill(0, at(x0, y), at(x1, y) + 1);
    for (const [x, y] of box) met[at(x, y)] = 1;
    met[outside[0]] = 1;
    for (const i of outside) for (const d of [-w, 1, w, -1]) if (!met[i + d]) met[i + d] = 1, outside.push(i + d);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (!met[at(x, y)] && can(key(x, y))) about.add(key(x, y));
  };
  shutIn();
  // nothing grows on the walk to a thing
  const clear = new Set<string>(), trees: Spot[] = [], plants = new Map<string, string>();
  const covered = (k: string) => roofs.has(k);
  for (const s of stamps.filter(isThing)) {
    const by = around(key(s.x, s.y));
    if (!by.some((n) => way.has(n) || covered(n))) for (let k = by.find((n) => from.has(n)) ?? ""; k && !way.has(k) && !covered(k); k = from.get(k) ?? "") clear.add(k);
  }
  for (const k of new Set([...about].flatMap(round))) {
    const [x, y] = spot(k);
    if (clear.has(k) || !can(k) || round(k).some((n) => inner.has(n)) || pick(site, k, 31) > manners.trees || trees.some((t) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) < 3)) continue;
    trees.push({ x, y }), about.add(k), plants.set(k, `Grove${LOOKS[Math.floor(3 * pick(site, k, 32))]}`);
  }
  if (streets) shutIn();
  for (const k of about) {
    if (plants.has(k) || clear.has(k) || !around(k).some((n) => inner.has(n)) || pick(site, k, 31) > 0.46) continue;
    plants.set(k, `Plants${ageAt(...spot(k))}${LOOKS[Math.floor(3 * pick(site, k, 32))]}`);
  }
  for (const k of about) {
    const [x, y] = spot(k), name = plants.get(k) ?? "Grass";
    closed.push({ x, y, name, turn: name.startsWith("P") ? Math.max(0, around(k).findIndex((n) => way.has(n))) : Math.floor(4 * pick(site, k, 33)) });
  }
}
/** The paving of the ways, each tile drawn by those beside it. */
function pave(site: Site, { way, through, inner, out, out2, closed }: Ways): void {
  const { stamps, isThing, front } = site;
  const posts = new Set(stamps.filter(isThing).map((s) => key(s.x, s.y)));
  for (const [k, a] of way) {
    if (through.has(k)) continue;
    const [x, y] = spot(k), { shape, turn } = groundShape([0, 1, 2, 3].filter((d) => (k === out || k === out2) && d === front || inner.has(around(k)[d]) && !posts.has(around(k)[d])));
    closed.push({ x, y, name: `Ground${a}${shape}${LOOKS[Math.floor(3 * pick(site, k, 34))]}`, turn });
  }
}
/** What a unit taken back leaves broken is built again (shrink.ts): a head without its house, two houses that touch. */
function broken(site: Site, shape: Shaped): number {
  const { bodies, KINDS, isSlim } = site;
  const alone = shape.own.filter((s) => s.line?.[0].head && !around(s.line![0].k).some((n) => shape.line.has(n) && shape.line.get(n)!.head === undefined)).length;
  const houseAt = new Map(housesOf(site, shape).flatMap((h) => [...h.tiles].map((t) => [t, h] as const)));
  // a slim house no order could have made, or two that touch, even by a corner
  const slim = slimHouses(slimCells(shape.own.filter(isSlim))), slimAt = new Map(slim.flatMap((h, i) => h.map((c) => [key(c.x, c.y), i] as const)));
  const wrong = slim.filter((h) => slimFault(h) || new Set(h.map((c) => KINDS[c.kind].roof)).size > 1).length;
  const near = [...slimAt].filter(([t, i]) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => (slimAt.get(key(spot(t)[0] + a, spot(t)[1] + b)) ?? i) !== i)).length;
  // a tower that is no joint any more
  const flat = [...shape.line].filter(([k, c]) => { const at = c.tower && jointAt(shape.line, k); return at === null || (at && (bodies[c.tower!].joint ?? at) !== at); }).length + shape.own.filter((s) => s.line && bodies[s.kind].tower).length - [...shape.line.values()].filter((c) => c.tower).length;
  return alone + wrong + near + flat + [...houseAt].filter(([t, h]) => around(t).some((n) => houseAt.has(n) && houseAt.get(n) !== h)).length;
}
/** Closes the quarter round its ways and gives the answer. */
export function close(site: Site, ways: Ways, steps: Step[]): GrowAnswer {
  const { ask, names, kept, encode, earth, front } = site;
  plantAbout(site, ways);
  const ground = settle(site, ways);
  pave(site, ways);
  const lost = ask.units.length ? 0 : broken(site, ways.shape);
  const shown = ways.closed.map(encode);
  if (earth.flat) return { ok: true, names, grown: kept, closed: shown, steps, unresolved: lost, ...(!ask.from ? { gate: front } : {}) };
  const relief = [...kept, ...shown].map(([x, y]) => ground.get(key(x, y)) ?? 0);
  return { ok: true, names, grown: kept, closed: shown, steps, unresolved: lost, relief, ...(!ask.from ? { gate: front } : {}) };
}
