/**
 * The town totem: the clan's post on its square, which follows the town. Its stage is the age of the town (1 to 4,
 * later ages keep the last one) and it shows one sign, a banner, for each family of composed buildings the town has
 * unlocked (`signs` of the totem's build in the rules). The square (5 x 5 tiles) is drawn as several pictures, so that
 * people walk on its free tiles; a totem of an old save that had no room keeps its 2 x 2, with small pennants. Pure.
 */
import { footprintOf } from "../sites/footprints.ts";
import { keepGrade } from "../land/gradeEarth.ts";
import { tileKey } from "../roads/graph.ts";
import { openBuilds } from "../rules/lookup.ts";
import type { BuildDef, GameState, Placed, Point, Rules, TotemSign, WorldView } from "../types.ts";
import { monoTaken } from "../mono/look.ts";

/** The model of each stage, by the end of its name: the age 1 post, timber, brick and copper, stone and steel. */
export const TOTEM_STAGES = ["", "_timber", "_brick", "_stone"] as const;
export const totemSquare = (stage: number): string => `totem_square${TOTEM_STAGES[stage - 1]}`;
export const totemSmall = (stage: number): string => `totem_small${TOTEM_STAGES[stage - 1]}`;
export const totemProps = (stage: number): string => `totem_props${TOTEM_STAGES[stage - 1]}`;
/** The colours a sign may take: one banner is drawn for each. */
export const BANNERS = ["red", "ochre", "blue", "green", "violet", "brown"] as const;
/** The side of the square, in tiles. */
export const SQUARE = 5;

export interface TotemLook {
  stage: number;
  /** The signs won, in the order of the rules. */
  signs: TotemSign[];
}

/** The build of the town totem: the one whose model is the square. */
export const isTownTotem = (def: BuildDef | undefined): boolean => !!def && def.building === totemSquare(1);

const signsOf = (rules: Rules): TotemSign[] => rules.builds.find(isTownTotem)?.signs ?? [];

export function totemLook(state: GameState, rules: Rules): TotemLook {
  const open = new Set(openBuilds(state, rules).map((b) => b.id));
  const signs = signsOf(rules);
  return { stage: Math.max(1, Math.min(TOTEM_STAGES.length, state.age)), signs: signs.filter((s) => s.builds.some((id) => open.has(id))) };
}

/** Is this totem on its large square? */
export const onSquare = (p: Pick<Placed, "cells">): boolean => p.cells.length >= SQUARE * SQUARE;

// ---------- the square ----------

/** Where things stand on the square, column and row (row 0: the entrance, the side of the camera, between the fires). */
const PROPS: readonly (readonly [string, number, number])[] = [
  ["fire", 1, 0], ["fire", 3, 0], ["seat", 0, 1], ["seat", 4, 1], ["thing", 0, 3], ["thing", 4, 3], ["seat", 2, 4],
];
/** The places of the banners, in the order of the signs of the rules. */
export const BANNER_PLACES: readonly (readonly [number, number])[] = [[0, 4], [4, 0], [0, 2], [4, 2], [1, 4], [3, 4]];

/** How far a banner stands from the middle of its tile, towards the edge of the square. */
const EDGE = 0.4;

/** A tile of the square after `r` quarter turns (as turnPoint turns a model). */
function turned(u: number, v: number, r: number): Point {
  let [x, y] = [u - 2, v - 2];
  for (let i = 0; i < (((r % 4) + 4) % 4); i++) [x, y] = [-y, x];
  return { x: x + 2, y: y + 2 };
}

export interface TotemPart {
  /** Unique within the totem. */
  key: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Flat on the ground, under everything. */
  floor?: true;
  /** Laid over the part: its banners (2 x 2) and its lights. */
  over: { label: string; glow?: true }[];
}

/** The model a monument is drawn with when it is set down anew: a town totem takes its large square. */
export function monumentModel(state: GameState, rules: Rules, p: Placed): string {
  const def = rules.builds.find((b) => b.id === p.build)!;
  return isTownTotem(def) ? totemSquare(totemLook(state, rules).stage) : def.building;
}

const origin = (cells: Point[]): Point => ({ x: Math.min(...cells.map((c) => c.x)), y: Math.min(...cells.map((c) => c.y)) });

/** The pictures of a town totem, finished or being built. */
export function totemParts(state: GameState, rules: Rules, p: Placed): TotemPart[] {
  const look = totemLook(state, rules), square = onSquare(p), at = origin(p.cells);
  const model = square ? totemSquare(look.stage) : totemSmall(look.stage), side = square ? SQUARE : 2;
  const whole = { x: at.x, y: at.y, w: side, h: side };
  if (!p.built) return [{ key: "site", label: `stage_${model}_${Math.max(1, Math.min(3, p.stage ?? 3))}`, ...whole, over: [] }];
  if (!square) {
    return [{ key: "post", label: `bld_${model}`, ...whole, over: look.signs.map((s) => ({ label: `sign_${s.banner}_${model}` })) }];
  }
  const props = totemProps(look.stage);
  const one = (key: string, label: string, u: number, v: number, over: TotemPart["over"] = []): TotemPart => {
    const t = turned(u, v, p.r);
    return { key, label, x: at.x + t.x, y: at.y + t.y, w: 1, h: 1, over };
  };
  return [
    { key: "floor", label: `floor_${model}`, ...whole, floor: true, over: [] },
    { key: "post", label: `core_${model}`, x: at.x + 1, y: at.y + 1, w: 3, h: 3, over: [{ label: `lit_core_${model}`, glow: true }] },
    ...PROPS.map(([kind, u, v], i) => one(`${kind}-${i}`, `${kind}_${props}`, u, v, kind === "fire" ? [{ label: `lit_${kind}_${props}`, glow: true }] : [])),
    // a sign keeps its own place, whatever the others
    ...look.signs.flatMap((s) => {
      const place = BANNER_PLACES[signsOf(rules).findIndex((q) => q.id === s.id)];
      if (!place) return [];
      const t = one(`sign-${s.id}`, `banner_${s.banner}_${props}`, ...place);
      const out = (at: number) => at === 0 ? -EDGE : at === SQUARE - 1 ? EDGE : 0;
      return [{ ...t, x: t.x + out(t.x - at.x), y: t.y + out(t.y - at.y) }];
    }),
  ];
}

/** Every label a totem of these rules can ask for, stage by stage. */
export function totemLabels(rules: Rules): string[] {
  const colours = [...new Set(signsOf(rules).map((s) => s.banner))];
  return TOTEM_STAGES.flatMap((_, i) => {
    const square = totemSquare(i + 1), small = totemSmall(i + 1), props = totemProps(i + 1);
    return [
      ...[square, small].flatMap((m) => [`bld_${m}`, ...[1, 2, 3].map((n) => `stage_${m}_${n}`)]),
      `floor_${square}`, `core_${square}`, `lit_core_${square}`, `seat_${props}`, `fire_${props}`, `thing_${props}`, `lit_fire_${props}`,
      ...colours.flatMap((c) => [`sign_${c}_${small}`, `banner_${c}_${props}`]),
    ];
  });
}

/** What nobody walks through: the middle of the square and what stands on it (of a banner, only its pole); all of a small one. */
export function totemSolidTiles(state: GameState, rules: Rules, p: Placed): { x: number; y: number; w: number; h: number }[] {
  return totemParts(state, rules, p).filter((t) => !t.floor).map((t) => t.key.startsWith("sign-") ? { x: t.x + 0.25, y: t.y + 0.25, w: 0.5, h: 0.5 } : t);
}

// ---------- an old save ----------

/** Has the player nothing on these tiles? */
function free(s: GameState, p: Placed, cells: Point[]): boolean {
  const taken = new Set(s.placed.filter((q) => q !== p).flatMap((q) => [...q.cells.map((c) => tileKey(c.x, c.y)), ...Object.keys(q.over ?? {})]));
  return cells.every((c) => {
    const k = tileKey(c.x, c.y);
    return !taken.has(k) && !monoTaken(s).has(k) && !s.paths[k] && !s.bridges[k] && s.canals?.[k] === undefined && !s.paint?.[k] && !s.planted?.[k] && !s.ramps?.[k] && s.banks?.[k] === undefined;
  });
}

/**
 * The 2 x 2 totem of an older game takes its large square when the ground around it is free and the land takes it (of the
 * four ways to widen it, the first that does); else it stays as it is. Nothing of the player is moved.
 */
export function growTotem(s: GameState, rules: Rules, view?: WorldView): void {
  for (const p of s.placed) {
    const def = rules.builds.find((b) => b.id === p.build);
    if (!isTownTotem(def) || onSquare(p) || footprintOf(def!.building)?.w !== SQUARE) continue;
    const at = origin(p.cells);
    for (const [dx, dy] of [[-1, -1], [-2, -1], [-1, -2], [-2, -2]]) {
      const x = at.x + dx, y = at.y + dy;
      const cells = Array.from({ length: SQUARE * SQUARE }, (_, i) => ({ x: x + i % SQUARE, y: y + Math.floor(i / SQUARE) }));
      if (!free(s, p, cells) || view?.blocked?.(cells)) continue;
      const plot = view?.plot?.(cells, { ...s, placed: s.placed.filter((q) => q !== p) }, p.r);
      if (plot?.refused) continue;
      if (plot) keepGrade(s, plot);
      Object.assign(p, { x, y, cells });
      break;
    }
  }
}
