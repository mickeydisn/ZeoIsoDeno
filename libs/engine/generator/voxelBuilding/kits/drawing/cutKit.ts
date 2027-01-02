/**
 * The machinery of the cut buildings, of the dungeons (dungeonsCut.ts) as of the outposts (outpostsCut.ts): a building is a
 * centre line widened to three tiles and laid tile by tile, as the homes are (`shapeBodies`). Each part is drawn on 3x3
 * tiles about its middle and cut into its tiles (`cutPolys`). A building with a `Lone` part may stand on one cell. Pure.
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import { type Body, type Core, shapeBodies } from "../../../building/grow/research/standing/bodies.ts";
import { cap } from "../../../building/grow/research/researchTiles.ts";
import { tone } from "../../model/tone.ts";
import type { ColoredFace } from "../../types.ts";
import type { Primitive, Rng, Vec3 } from "../homes/homesTools.ts";
import { cutPolys, polysOf } from "../research/researchTools.ts";
import { range } from "./shapes.ts";

/** A building laid as a cut shape: the kinds `shapeBodies` reads, and the words of the inventory. */
export interface CutBuilding {
  /** A cross of four ways has tiles too, drawn by the annex of the T. */
  cross?: boolean;
  /** Its own rows, ends, bends and Ts. */
  kind: string;
  /** What ends a wing, takes a bend, takes a T. */
  head: string;
  bend: string;
  fork: string;
  name: string;
  /** The three rows of its `Line`. */
  looks: readonly string[];
}
/** The drawing of each part of a kind, on its 3x3; `at`: the row of a `Line`. */
export type CutParts = Readonly<Record<string, (rng: Rng, at: number) => Primitive[]>>;
/** The parts of what joins a building: the whole 3x3 each. */
export type CutJoined = Readonly<Record<string, Record<string, (rng: Rng) => Primitive[]>>>;

export interface CutShape {
  id: string;
  name: string;
  line: [number, number][];
  /** Its first three cells are what ends the wing. */
  head?: true;
  /** An annex in each bend and on each T. */
  annexes?: true;
}
export interface CutLaid {
  x: number;
  y: number;
  name: string;
  turn: number;
}
export type Spot = [number, number];
type Polys = ReturnType<typeof polysOf>;

/** `n` cells from (x, y), one step (dx, dy) at a time. */
const go = (n: number, x: number, y: number, dx: number, dy: number): Spot[] => range(n).map((i) => [x + i * dx, y + i * dy]);
const ELL = [...go(5, 0, 0, 1, 0), ...go(4, 4, 1, 0, 1)], TEE = [...go(7, 0, 0, 1, 0), ...go(4, 3, 1, 0, 1)];
const U = [...go(5, 0, 0, 0, 1), ...go(6, 1, 4, 1, 0), ...go(5, 7, 4, 0, -1)];

export const at = ([x, y]: Spot): string => `${x},${y}`;
/** The ways that go on from a cell of a line, N, E, S, W. */
export const ways = (has: ReadonlySet<string>, [x, y]: Spot): boolean[] => [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => has.has(at([x + dx, y + dy])));
export const bent = ([n, e, s, w]: boolean[]): boolean => +n + +e + +s + +w === 2 && !(n && s) && !(e && w);

/** Of the mortar behind the blocks only the long faces show, in their joints: the rest is left out, to stay light. */
const lean = (polys: Polys): Polys => polys.filter(({ pts, role }) => {
  if (role !== "dMortar") return true;
  const span = (i: number) => Math.max(...pts.map((p) => p[i])) - Math.min(...pts.map((p) => p[i]));
  return span(2) > 0.05 && Math.hypot(span(0), span(1)) > 0.31;
});

/** The tiles, shapes and pictures of a set of cut buildings. */
export function cutSet<R extends CutBuilding>(set: { ruins: Readonly<Record<string, R>>; names: Readonly<Record<string, string>>; own: Readonly<Record<string, CutParts>>; joined: CutJoined; palette: Readonly<Record<string, string>> }) {
  const { ruins, names, own, joined, palette } = set;
  const bodies: Readonly<Record<string, Body>> = Object.fromEntries(Object.values(ruins).flatMap((r): [string, Body][] => [
    [r.kind, { roof: r.kind, plain: 0, cycle: true }],
    [r.head, { roof: r.kind, plain: 0, head: 3 }],
    [r.bend, { roof: r.kind, plain: 0, tower: [r.kind], joint: "Turn" }],
    [r.fork, { roof: r.kind, plain: 0, tower: [r.kind], joint: "Fork" }],
  ]));
  /** Every tile there is, building by building. */
  const tiles: readonly { name: string; ruin: string; kind: string; part: string; index: number }[] = Object.entries(ruins)
    .flatMap(([ruin, r]) => [r.kind, r.head, r.bend, r.fork].flatMap((kind) => Object.keys(own[kind] ?? joined[kind]).flatMap((part) => range(part === "End" ? 3 : 9).map((index) => ({ name: `${cap(kind)}${part}${index}`, ruin, kind, part, index })))));

  const drawn = new Map<string, Polys>();
  /** The faces of one tile ("DnaveLine4") at turn 0, about its middle. */
  function tile(name: string): Polys {
    const [, first, rest, part, n] = /^([A-Z])([a-z]+)(End|Line|Turn|Fork|Head|Cross|Lone)(\d)$/.exec(name)!, kind = first.toLowerCase() + rest;
    const i = +n, col = i % 3, row = Math.floor(i / 3), line = part === "Line";
    // a row of a line is one tile long: the middle row of a module of its own
    const id = `${kind} ${part}${line ? row : ""}`;
    if (!drawn.has(id)) drawn.set(id, lean(polysOf(own[kind] ? own[kind][part](subRng(7, `cut ${id}`), row) : joined[kind][part](subRng(7, `cut ${id}`)))));
    return cutPolys(drawn.get(id)!, 3, 3, col, line ? 1 : row);
  }

  /** The faces of a tile turned `q` quarters and set on the cell (x, y), in tiles from the corner of the picture. */
  function tileFaces(name: string, q = 0, x = 0, y = 0): ColoredFace[] {
    const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q];
    return tile(name).map(({ pts, role }, n) => {
      const z = pts.reduce((a, p) => a + p[2], 0) / pts.length, k = (0.82 + 0.18 * Math.max(0, Math.min(1, z * 1.6))) * (0.97 + ((n * 7919) % 61) / 1000);
      return { pts: pts.map(([a, b, h]): Vec3 => [a * c - b * s + x + 0.5, a * s + b * c + y + 0.5, h]), color: tone(palette[role] ?? "#ff00ff", k) };
    });
  }

  /** The shapes shown for a building. */
  function shapes(ruin: string): CutShape[] {
    const r = ruins[ruin], [head, bend, fork] = [r.head, r.bend, r.fork].map((k) => names[k].toLowerCase());
    return ([
      ...own[r.kind].Lone ? [{ id: "lone", name: "Seul", line: go(1, 0, 0, 1, 0) }] : [],
      { id: "I3", name: "Droit, 3 de long", line: go(3, 0, 0, 1, 0) },
      { id: "I7", name: "Droit, 7 de long", line: go(7, 0, 0, 1, 0) },
      { id: "L", name: "En L", line: ELL },
      { id: "T", name: "En T", line: TEE },
      { id: "head", name: `Aile finie : ${head}`, line: go(7, 0, 0, 1, 0), head: true },
      { id: "bend", name: `En L, dans l’angle : ${bend}`, line: ELL, annexes: true },
      { id: "fork", name: `En T : ${fork}`, line: TEE, annexes: true },
      { id: "all", name: `En U : ${head}, deux fois ${bend}`, line: U, head: true, annexes: true },
      ...r.cross ? [{ id: "cross", name: `En croix : ${fork}`, line: [...go(7, 0, 3, 1, 0), ...go(3, 3, 0, 0, 1), ...go(3, 3, 4, 0, 1)], annexes: true }] : [],
    ] as CutShape[]).map((s) => ({ ...s, id: `${ruin}-${s.id}` }));
  }

  /** A house on a centre line, as the game would lay it: the tiles it stands on, each with its name and turn. */
  function lay(ruin: string, line: Spot[], head: Spot[], annexed: (p: Spot) => boolean): CutLaid[] {
    const r = ruins[ruin], has = new Set(line.map(at)), heads = head.map(at);
    if (line.length === 1 && own[r.kind].Lone) return range(9).map((i) => ({ x: line[0][0] + i % 3 - 1, y: line[0][1] + Math.floor(i / 3) - 1, name: `${cap(r.kind)}Lone${i}`, turn: 0 }));
    const cores = new Map<string, Core>(line.map((p) => {
      const w = ways(has, p), many = w.filter(Boolean).length, row = heads.indexOf(at(p));
      const tower = !annexed(p) ? undefined : many > 2 ? r.fork : bent(w) ? r.bend : undefined;
      return [at(p), { kind: row < 0 ? r.kind : r.head, unit: row < 0 ? 0 : 1, ...(row < 0 ? {} : { head: row }), ...(tower ? { tower } : {}) }];
    }));
    const out = shapeBodies(cores, bodies).tiles;
    // a cross: laid as a T, its nine tiles then take those of the cross
    if (r.cross) {
      for (const [x, y] of line.filter((p) => ways(has, p).every(Boolean))) {
        const unit = out.get(at([x, y]))!.unit;
        for (let i = 0; i < 9; i++) out.set(at([x + i % 3 - 1, y + Math.floor(i / 3) - 1]), { name: `${cap(r.fork)}Cross${i}`, turn: 0, unit });
      }
    }
    return [...out].map(([k, t]) => {
      const [x, y] = k.split(",").map(Number);
      return { x, y, name: t.name, turn: t.turn };
    });
  }

  /** A shape of a building laid: its tiles and all their faces. */
  function shape(ruin: string, s: CutShape): { laid: CutLaid[]; tiles: Spot[]; faces: ColoredFace[] } {
    // one tile of room all round: the line is widened to three
    const line = s.line.map(([x, y]): Spot => [x + 1, y + 1]);
    const laid = lay(ruin, line, s.head ? line.slice(0, 3) : [], () => !!s.annexes);
    return { laid, tiles: laid.map((t): Spot => [t.x, t.y]), faces: laid.flatMap((t) => tileFaces(t.name, t.turn, t.x, t.y)) };
  }

  return { ruins, names, bodies, tiles, tile, tileFaces, shapes, lay, shape };
}
export type CutSet = ReturnType<typeof cutSet>;
