/**
 * The ground tools of the player (game version 5): raise, lower, flatten, smooth, and paint. Heights are whole
 * levels kept in `state.earth`, as the paths do (grade.ts). Nothing under a building, a line, water, a town or a
 * trade village moves, and a tool never leaves a step higher than `STEP` between two tiles: nobody is shut in a
 * hole. Paint is looks only. Pure.
 */
import { finite, Refusal } from "./common.ts";
import type { Ctx } from "./ctx.ts";
import { revealed } from "./fog.ts";
import { type Change, giveBack, type GradeLand } from "./grade.ts";
import { GROUND_SETS, SET_FIRST } from "./groundSets.ts";
import { tileKey } from "./graph.ts";
import { placeOf } from "./parts.ts";
import type { GameState, Point, Rules } from "./types.ts";

export type GroundTool = "raise" | "lower" | "flatten" | "smooth" | "paint";
export const GROUND_TOOLS: readonly GroundTool[] = ["raise", "lower", "flatten", "smooth", "paint"];
/** The highest step a tool makes between two tiles side by side (a person climbs 2.8). */
export const STEP = 2;
/** The ground round a trade village never changes, this far from its place. */
export const VILLAGE_KEEP = 10;
/** Tiles one gesture may change at once. */
export const MOST_TILES = 4000;

export interface Coat {
  id: number;
  name: string;
  color: string;
  /** The set it belongs to (groundSets.ts); none: a plain ground. */
  set?: string;
}

/** The grounds one can paint, by their number in `state.paint` (from 1; 0: the ground of the map again). */
export const COATS: readonly Coat[] = [
  { id: 1, name: "Herbe", color: "#7eae4b" },
  { id: 2, name: "Fleurs", color: "#8dbb55" },
  { id: 3, name: "Terre", color: "#b1855a" },
  { id: 4, name: "Ocre", color: "#cf8a3c" },
  { id: 5, name: "Sable", color: "#e8cd8a" },
  { id: 6, name: "Pierre", color: "#9aa0aa" },
  { id: 7, name: "Neige", color: "#eef3f8" },
  ...GROUND_SETS.flatMap((set, i) => set.shades.map((color, j) => ({ id: SET_FIRST + i * 3 + j, name: `${set.name} ${j + 1}`, color, set: set.id }))),
];

/** The tiles of a brush `size` wide on `at`: a square, its corners rounded off from 5 up. */
export function brushTiles(at: Point, size: number): Point[] {
  const r = (size - 1) >> 1, out: Point[] = [];
  for (let dx = -r; dx <= r; dx++) {
    for (let dy = -r; dy <= r; dy++) if (size < 5 || dx * dx + dy * dy <= r * r + 1) out.push({ x: at.x + dx, y: at.y + dy });
  }
  return out;
}

/** The widest brush the researches done allow. */
export const brushMax = (s: Pick<GameState, "unlocks">, rules: Rules): number =>
  rules.unlocks.reduce((most, u) => s.unlocks.includes(u.id) ? Math.max(most, u.effects.brush ?? 1) : most, 1);

/** The tools of the player: those made, then those a known research gives (read each time, so that older games have them). */
export function ownedTools(s: Pick<GameState, "tools" | "unlocks">, rules: Rules): string[] {
  const given = rules.unlocks.flatMap((u) => u.effects.tools && s.unlocks.includes(u.id) ? u.effects.tools : []);
  return given.length ? [...new Set([...s.tools, ...given])] : s.tools;
}

/** The tool of the player that does this work, or undefined. */
export function groundItem(s: Pick<GameState, "tools" | "unlocks">, rules: Rules, tool: GroundTool) {
  const mine = ownedTools(s, rules);
  return rules.items.find((i) => i.ground?.includes(tool) && mine.includes(i.id));
}

/** Why a tool cannot be used, in words, naming the thing to make. */
export const needsTool = (rules: Rules, tool: GroundTool): string => rules.items.find((i) => i.ground?.includes(tool))?.name ?? tool;

/** The ground of the trade villages. */
export function villageKeep(s: GameState, rules: Rules): (x: number, y: number) => boolean {
  const at = (rules.neighbours ?? []).map((n) => placeOf(s, rules, n));
  return (x, y) => at.some((p) => Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) <= VILLAGE_KEEP);
}

export interface GroundPlan {
  /** The tiles that will change level. */
  change: Change[];
  /** The tiles the tool may not change now: occupied, water, or the step would be too high. */
  refused: Point[];
}

const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** What `tool` does to the levels of `tiles`. `level`: what a flattening brings them to. */
export function planGround(tool: GroundTool, tiles: Point[], land: GradeLand, level = 0): GroundPlan {
  const refused: Point[] = [], want = new Map<string, { at: Point; from: number; to: number }>();
  for (const at of tiles) {
    const { x, y } = at, key = tileKey(x, y);
    if (land.water(x, y) || (tool !== "paint" && (land.built(x, y) || land.kept?.(x, y) || land.line(x, y) || land.viaduct?.(x, y)))) {
      refused.push(at);
      continue;
    }
    if (tool === "paint" || want.has(key)) continue;
    const from = land.level(x, y);
    let to = tool === "raise" ? from + 1 : tool === "lower" ? from - 1 : level;
    if (tool === "smooth") {
      let sum = 0, n = 0;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (!land.water(x + dx, y + dy)) sum += land.level(x + dx, y + dy), n++;
      to = Math.round(sum / n);
    }
    // what a building beside holds would not stay: refused rather than changed unseen
    const range = land.range?.(x, y);
    if (range) to = Math.max(Math.min(from, range[0]), Math.min(Math.max(from, range[1]), to));
    if (to !== from) want.set(key, { at, from, to });
    else if (range && (tool === "raise" || tool === "lower")) refused.push(at);
  }
  // held within a step of the four tiles beside, as they will be: a tile only ever moves less, so this ends
  const now = new Map([...want].map(([k, w]) => [k, w.to]));
  for (let again = true; again;) {
    again = false;
    for (const [k, { at, from }] of want) {
      const to = now.get(k)!;
      if (to === from) continue;
      let next = to;
      for (const [dx, dy] of SIDES) {
        const x = at.x + dx, y = at.y + dy;
        if (land.water(x, y)) continue;
        const beside = now.get(tileKey(x, y)) ?? land.level(x, y);
        next = to > from ? Math.max(from, Math.min(next, beside + STEP)) : Math.min(from, Math.max(next, beside - STEP));
      }
      if (next !== to) now.set(k, next), again = true;
    }
  }
  const change: Change[] = [];
  for (const [k, { at, from }] of want) {
    const to = now.get(k)!;
    if (to === from) refused.push(at);
    else change.push({ x: at.x, y: at.y, from, to });
  }
  return { change, refused };
}

/** The same with what the rules alone know: the trade villages. */
export function groundPlan(s: GameState, rules: Rules, view: Ctx["view"], tool: GroundTool, tiles: Point[], level?: number): GroundPlan {
  return view?.ground?.(tool, tiles, s, level, villageKeep(s, rules)) ?? { change: [], refused: [] };
}

const whole = (t: unknown): t is Point => Number.isInteger((t as Point)?.x) && Number.isInteger((t as Point)?.y);

/** The action `ground`: one gesture of a tool on `tiles`. `level`: the level a flattening aims at. `coat`: a paint of COATS, 0 to clean. */
export function ground(c: Ctx, tool: GroundTool, tiles: Point[], level?: number, coat = 0): void {
  const { s, rules } = c;
  if (!GROUND_TOOLS.includes(tool) || !Array.isArray(tiles) || !tiles.every(whole) || tiles.length > MOST_TILES) throw new Refusal("unknown");
  if (tool === "flatten" && !Number.isInteger(level)) throw new Refusal("unknown");
  if (tool === "paint" && !(coat === 0 || COATS.some((k) => k.id === coat))) throw new Refusal("unknown");
  if (!groundItem(s, rules, tool)) throw new Refusal("ground_tool", { item: needsTool(rules, tool) });
  if (!c.view?.ground) throw new Refusal("unknown");
  if (!tiles.every((t) => revealed(s, rules, t.x, t.y))) throw new Refusal("in_fog");
  const plan = groundPlan(s, rules, c.view, tool, tiles, level);
  let n = 0;
  if (tool === "paint") {
    const no = new Set(plan.refused.map((t) => tileKey(t.x, t.y))), paint = { ...s.paint };
    for (const t of tiles) {
      const k = tileKey(t.x, t.y);
      if (no.has(k) || (paint[k] ?? 0) === coat) continue;
      if (coat) paint[k] = coat;
      else delete paint[k];
      n++;
    }
    if (n) s.paint = paint;
  } else if (plan.change.length) {
    const earth = { ...s.earth };
    for (const t of plan.change) earth[tileKey(t.x, t.y)] = t.to;
    s.earth = earth;
    n = plan.change.length;
  }
  if (!n) throw new Refusal("ground_nothing");
  c.events.push({ type: "groundChanged", n });
}

/** Tiles to set back (undo, redo): [x, y, value], null for none. */
export interface GroundBack {
  earth?: [number, number, number | null][];
  paint?: [number, number, number | null][];
}

export function groundBack(c: Ctx, { earth, paint }: GroundBack): void {
  const ok = (l: GroundBack["earth"]) => !l || (Array.isArray(l) && l.every(([x, y, v]) => finite(x, y) && (v === null || Number.isInteger(v))));
  if (!ok(earth) || !ok(paint)) throw new Refusal("unknown");
  if (earth?.length) giveBack(c.s, earth);
  if (paint?.length) {
    const next = { ...c.s.paint };
    for (const [x, y, v] of paint) {
      if (v) next[tileKey(x, y)] = v;
      else delete next[tileKey(x, y)];
    }
    c.s.paint = next;
  }
  c.events.push({ type: "groundChanged", n: (earth?.length ?? 0) + (paint?.length ?? 0) });
}
