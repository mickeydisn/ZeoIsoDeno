/** The blocks cut in shapes: the role of each tile, the shapes of any length and the houses two wide. */
import { type BodyTile, type Core, lineFits, shapeBodies } from "@iso-engine/generator/building/grow/research/standing/bodies.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import { shapeSlim, SLIM_PARTS, type SlimCell, slimExample, slimMates, type SlimPart } from "@iso-engine/generator/building/grow/research/standing/slim.ts";
import { HALL_DOORS, HALL_PARTS } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { cap, key, spot } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import { familyOf } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { GrowCell } from "@iso-engine/game/growing/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import type { Configs, Quarter } from "./quarters.ts";
import { allTiles, kindOf } from "./tiles.ts";
import { turnedLayout } from "./laid.ts";
import type { Block } from "./blocks.ts";
import type { Entry } from "./entries.ts";

/** Is the block cut into shapes of any length (the config has bodies of it, that are not the end of a wing or a tower)? */
export function isCut(cfg: BuildingConfig, target: string): boolean {
  const body = familyOf(cfg)?.family.bodies?.[target];
  return !!body && !body.head && !body.tower;
}

/** The picture of a card: a cut shape straight and short (3 long, more for a way through), the others as they are. */
export function cardLayout(cfg: BuildingConfig, q: Quarter, b: Pick<Block, "target">): LayoutTile[] {
  if (isSlim(cfg, b.target)) return slimCut(cfg, slimShapes(cfg, b.target)[0].cells)?.layout ?? [];
  if (isCut(cfg, b.target)) return bodyShape(cfg, b.target, shapesFor(cfg, b.target)[0])?.layout ?? [];
  return turnedLayout(cfg, q, b, 0);
}

/** One tile on its own. */
export const single = (cfg: BuildingConfig, name: string | undefined): LayoutTile[] => name ? layoutOf(cfg, [name], [[0, 0, 0, 0, 0]]) : [];

/* ---------------------------------------------------------------- the cut */

export const ROLES = {
  wall: { name: "mur", color: "rgba(70,140,255,.55)" },
  door: { name: "porte", color: "rgba(235,50,40,.65)" },
  corner: { name: "coin", color: "rgba(250,200,30,.6)" },
  notch: { name: "coin rentrant", color: "rgba(220,60,220,.6)" },
  gable: { name: "pignon", color: "rgba(60,190,80,.6)" },
  middle: { name: "rangée du milieu (faîte)", color: "rgba(150,150,150,.55)" },
  passage: { name: "passage", color: "rgba(255,130,20,.65)" },
  inside: { name: "intérieur", color: "rgba(150,150,150,.55)" },
  end: { name: "bout", color: "rgba(60,190,80,.6)" },
  lone: { name: "seule", color: "rgba(0,190,200,.55)" },
  roof: { name: "toit", color: "rgba(160,110,60,.6)" },
  sign: { name: "enseigne", color: "rgba(235,50,40,.65)" },
} as const;
export type Role = keyof typeof ROLES;

export const PART_NAMES: Record<string, string> = { Lone: "seul", End: "bout", Line: "ligne", Turn: "angle", Fork: "T", Cross: "croix" };

/**
 * What tile `index` (row * 3 + column, at turn 0) of a part of a hall is: from the sides the part goes on by and the
 * side of its door. `way`: the middle row of a body that is a way through.
 */
export function hallRole(part: string, index: number, way = false): Role {
  const col = index % 3, row = Math.floor(index / 3), open = HALL_PARTS[part];
  if (way && part === "Line" && row === 1) return "passage";
  // the middle tile of each side: N, E, S, W
  if (index === [1, 5, 7, 3][HALL_DOORS[part]]) return "door";
  const at = [row === 0, col === 2, row === 2, col === 0];
  const out = [0, 1, 2, 3].filter((s) => at[s] && !open.includes(s));
  // an outer tile of the square, between two arms: the walls turn inward there
  if (!out.length && [0, 1, 2, 3].some((s) => at[s] && at[(s + 1) % 4])) return "notch";
  if (part === "End" && out.includes(0)) return "gable";
  return out.length > 1 ? "corner" : out.length ? "wall" : "middle";
}

/** A shape of a body: its centre line. `n` cells long for the straight ones. */
export interface Shape {
  id: string;
  name: string;
  line: [number, number][];
}
const straight = (n: number): Shape => ({ id: `I${n}`, name: `Droit, ${n} de long`, line: Array.from({ length: n }, (_, i): [number, number] => [i, 0]) });
export const SHAPES: readonly Shape[] = [
  straight(3),
  straight(5),
  straight(7),
  { id: "L", name: "En L", line: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] },
  { id: "T", name: "En T", line: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1], [2, 2]] },
  { id: "U", name: "En U", line: [[0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [5, 1], [5, 2]] },
];

/** The centre line of a shape for one kind; a way through runs across the middle of a straight one. */
export function lineOf(cfg: BuildingConfig, target: string, shape: Shape): Map<string, Core> {
  const way = !!familyOf(cfg)?.family.bodies?.[target]?.passage && shape.id.startsWith("I");
  const mid = Math.floor(shape.line.length / 2);
  return new Map(shape.line.map(([x, y], i) => [key(x, y), { kind: target, unit: 0, ...(way && i === mid ? { pass: true } : {}) }]));
}

/** The shapes the game may lay with a kind (`lineFits`); a way through only shows in those that have room for it. */
export function shapesFor(cfg: BuildingConfig, target: string): Shape[] {
  const passage = !!familyOf(cfg)?.family.bodies?.[target]?.passage;
  return SHAPES.filter((s) => {
    const line = lineOf(cfg, target, s);
    return (!passage || [...line.values()].some((c) => c.pass)) && lineFits(line, [...line.keys()]);
  });
}

export interface Cut {
  layout: LayoutTile[];
  /** Role of the tile at "x,y". */
  roles: Map<string, Role>;
  /** Tile names laid, with their role. */
  used: Map<string, { part: string; index: number; role: Role }>;
}

/** A shape as the game lays it (`shapeBodies`). Null: the config has not all of its tiles. */
export function bodyShape(cfg: BuildingConfig, target: string, shape: Shape | undefined): Cut | null {
  if (!shape) return null;
  const bodies = familyOf(cfg)?.family.bodies;
  if (!bodies?.[target]) return null;
  const line = lineOf(cfg, target, shape);
  const tiles: [string, BodyTile][] = [...shapeBodies(line, bodies).tiles];
  const have = new Set(allTiles(cfg).map((t) => t.name));
  if (tiles.some(([, t]) => !have.has(t.name))) return null;
  const roles = new Map<string, Role>(), used: Cut["used"] = new Map();
  for (const [k, t] of tiles) {
    const [, part, n] = /(Lone|End|Line|Turn|Fork)(\d+)$/.exec(t.name)!;
    // the rest of a unit with a way through is of the kind of its roof
    const role = hallRole(part, +n, !!bodies[target].passage && t.name.startsWith(cap(target)));
    roles.set(k, role);
    used.set(t.name, { part, index: +n, role });
  }
  const cells = tiles.map(([k, t], i): GrowCell => [...spot(k), i, t.turn, 0]);
  return { layout: layoutOf(cfg, tiles.map(([, t]) => t.name), cells), roles, used };
}

/* ---------------------------------------------------------------- the houses two wide */

export const isSlim = (cfg: BuildingConfig, target: string): boolean => kindOf(cfg, target)?.how === "slim";

export const SLIM_NAMES: Readonly<Record<SlimPart, string>> = {
  Head0: "coin à enseigne", Head1: "coin à porte", Tail0: "coin du fond, gauche", Tail1: "coin du fond, droit",
  Line: "façade à échoppe", Door: "façade à porte", Bend: "angle d’un L ou d’un U", Notch: "coin rentrant",
};
const SLIM_ROLES: Readonly<Record<SlimPart, Role>> = { Head0: "corner", Head1: "door", Tail0: "corner", Tail1: "corner", Line: "wall", Door: "door", Bend: "corner", Notch: "notch" };

/** The kinds that may share a house with `target`, and those of its quarter that never do. */
export function matesOf(cfg: BuildingConfig, target: string): { share: string[]; never: string[] } {
  const family = familyOf(cfg)!.family, share = slimMates(family, target);
  return { share, never: Object.entries(family.kinds).flatMap(([t, k]) => k.how === "slim" && t !== target && !share.includes(t) ? [t] : []) };
}

/** The small houses a detail shows: one trade alone first, then with a second one of its roof when there is one. */
export function slimShapes(cfg: BuildingConfig, target: string): { id: string; name: string; cells: SlimCell[] }[] {
  const mate = matesOf(cfg, target).share[0], alone = slimExample([target], "I"), both = mate ? [target, mate] : [target];
  return [
    { id: "I", name: "Seul, 2 × 2", cells: alone },
    // the second trade takes the free end, one row further
    ...(mate ? [{ id: "I3", name: "Deux métiers, 2 × 3", cells: [...alone, { x: 0, y: 2, kind: mate, unit: 1 }, { x: 1, y: 2, kind: mate, unit: 1 }] }] : []),
    { id: "L", name: "En L", cells: slimExample(both, "L") },
    // one trade alone never grows long enough for a U
    ...(mate ? [{ id: "U", name: "En U", cells: slimExample(both, "U") }] : []),
  ];
}

/** A house as the game draws it (`shapeSlim`). Null: the config has not all of its tiles. */
export function slimCut(cfg: BuildingConfig, cells: SlimCell[]): Cut | null {
  const { tiles } = shapeSlim(cells), have = new Set(allTiles(cfg).map((t) => t.name));
  if (tiles.some((t) => !have.has(t.name))) return null;
  const roles = new Map<string, Role>(), used: Cut["used"] = new Map();
  for (const t of tiles) {
    roles.set(key(t.x, t.y), SLIM_ROLES[t.part]);
    used.set(t.name, { part: t.part, index: 0, role: SLIM_ROLES[t.part] });
  }
  const at = tiles.map((t, i): GrowCell => [t.x, t.y, i, t.turn, 0]);
  return { layout: layoutOf(cfg, tiles.map((t) => t.name), at), roles, used };
}

/** The 8 tiles of a trade. */
export const slimTiles = (target: string) => SLIM_PARTS.map(({ part }) => ({ name: `${cap(target)}${part}`, part, role: SLIM_ROLES[part] }));

/** How many pictures of the game these blocks are cut from: the distinct sheets of their tiles. */
export function sheetsOf(entries: readonly Entry[], configs: Configs, groups: readonly { src?: string; images?: { label: string; src?: string }[] }[]): number {
  const src = new Map<string, string>();
  for (const g of groups) for (const i of g.images ?? []) src.set(i.label, i.src ?? g.src ?? "");
  const out = new Set<string>();
  for (const e of entries) {
    if (e.label) {
      const found = src.get(e.label);
      if (found) out.add(found);
      continue;
    }
    const names = new Set(e.tiles);
    for (const t of allTiles(configs.get(e.quarter.config)!)) {
      if (!names.has(t.name!)) continue;
      for (const a of (t.variants ?? []).flatMap((v) => v.assets)) {
        const label = (a.key ?? "").split("#")[0];
        const found = src.get(label) ?? src.get(label.replace(/_(NE|NW|SE|SW)$/, ""));
        if (found) out.add(found);
      }
    }
  }
  return out.size;
}
