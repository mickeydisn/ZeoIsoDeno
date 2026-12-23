/**
 * The second towns of the 2D page, drawn from the state: buildings on their terraces, streets, fences, fields,
 * harbour and a few people. The plan is townPlan.ts (as the 3D). Nothing is saved; a far town costs nothing. Pure.
 */
import { clockOf } from "../../../../../libs/engine/game/clock.ts";
import { fieldStage } from "../../../../../libs/engine/game/crops.ts";
import { TOWN_KIT } from "../../../../../libs/engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { modelOf } from "../../../../../libs/engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { fieldPicture } from "../../../../../libs/engine/asset/isoLife/nature.ts";
import { walkerAt } from "../../../../../libs/engine/game/townDay.ts";
import { townPeople, townRank } from "../../../../../libs/engine/game/townLife.ts";
import { planCover, type PlanThing, type TownPlan, townPlan } from "../../../../../libs/engine/game/townPlan.ts";
import type { Trade } from "../../../../../libs/engine/game/trades.ts";
import type { GameState, Point, Rules } from "../../../../../libs/engine/game/types.ts";
import type { Town } from "../../../../../libs/engine/game/worldTypes.ts";
import type { SceneSprite, SceneThing } from "../../../../../iso-game/protocol/scene.ts";
import { townSizes } from "./earthThings.ts";
import { turnDir } from "./marks.ts";
import { pathThings } from "./network/paths.ts";
import { dirOf } from "./walk.ts";

/** A town farther than this from the player and from the middle of the screen is not drawn (tiles). */
export const TOWN_FAR = 60;
/** People seen at once in one town. */
const WALKERS = 30;
/** Seconds between two places sent for a walker; the worker moves it in between. */
export const WALK_STEP = 0.25;
const TRADES: Trade[] = ["none", "farmer", "builder", "cook"];
/** The way a front looks at turn 0 to 3: south, west, north, east (townLaying.ts). */
const FRONTS = [[0, 1], [-1, 0], [0, -1], [1, 0]];

export interface TownGround {
  wet(x: number, y: number): boolean;
  level(x: number, y: number): number;
  /** The things of this town the relief leaves no flat plot for (plot.ts `gradeTown`). */
  dropped(t: Town): PlanThing[];
}

interface Drawn {
  key: string;
  plan: TownPlan;
  things: SceneThing[];
  cover: string[];
  /** The tiles a click opens the town on. */
  tiles: Set<string>;
}

export class Towns {
  private drawn = new Map<number, Drawn>();

  constructor(private ground: TownGround) {}

  private lay(s: GameState, rules: Rules, t: Town): Drawn {
    const fields = `${Math.floor(s.time / 30)}`;
    const key = `${t.biome}:${t.x},${t.y}:${t.homes ?? ""}:${townRank(t)}:${t.choice ?? ""}:${s.age}:${Object.keys(s.paths).length}:${fields}`;
    const old = this.drawn.get(t.id);
    if (old?.key === key) return old;
    const plan = townPlan(t, townSizes(rules), this.ground.wet, this.ground.wet);
    const gone = new Set(this.ground.dropped(t).map((a) => `${a.x},${a.y}`));
    const things: SceneThing[] = [], tiles = new Set<string>();
    let n = 0;
    const draw = (build: string, x: number, y: number, r = 0, w = 1, h = 1) => {
      const def = rules.builds.find((b) => b.id === build);
      const model = TOWN_KIT.includes(build) ? build : def && modelOf(def, Math.abs(Math.round(x * 7 + y)), Math.max(s.age, def.age));
      if (model) things.push({ kind: "sprite", id: `town-${t.id}-${n++}`, label: `bld_${model}`, x, y, w, h, dir: turnDir(r, w, h), clear: true });
    };
    for (const a of plan.things) {
      if (gone.has(`${a.x},${a.y}`)) continue;
      draw(a.build, a.x, a.y, a.r, a.w, a.h);
      for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) tiles.add(`${a.x + i},${a.y + j}`);
    }
    for (const p of plan.props) {
      if (p.type === "field" || p.type === "garden") {
        const label = fieldPicture(fieldStage({ ...p, garden: p.type === "garden" }, s.time, rules.settings.dayMinutes));
        for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) things.push({ kind: "sprite", id: `town-${t.id}-${n++}`, label, x: p.x + i, y: p.y + j, w: 1, h: 1, dir: "NE" });
        if (p.type === "field") draw("bourgade_scarecrow", p.x + (p.w >> 1), p.y + 1);
      } else if (p.type === "stall") draw("bourgade_stall", p.x, p.y, 0, 2, 1);
      else if (p.type === "well") draw("bourgade_well", p.x, p.y);
      else if (p.type === "logs") { for (let i = 0; i < p.w; i++) draw("tas_de_bois", p.x + i, p.y); } else {
        // rails north, south and east of the yard, a gate on its south side
        for (let i = 0; i < p.w; i++) draw("bourgade_fence", p.x + i, p.y - 0.5), draw(i === 1 ? "bourgade_gate" : "bourgade_fence", p.x + i, p.y + p.h - 0.5);
        for (let j = 0; j < p.h; j++) draw("bourgade_fence", p.x + p.w - 0.5, p.y + j, 1);
      }
    }
    const paving = Object.fromEntries(Object.entries(plan.paving).filter(([k]) => !s.paths[k]));
    const streets = pathThings({ paths: paving, placed: [], bridges: {} } as unknown as GameState, { level: this.ground.level, water: this.ground.wet });
    things.push(...streets.map((p) => ({ ...p, id: `town-${t.id}-${p.id}` })));
    for (const k of Object.keys(paving)) tiles.add(k);
    if (plan.port) this.harbour(plan.port, townRank(t), draw);
    const d = { key, plan, things, cover: planCover(plan), tiles };
    this.drawn.set(t.id, d);
    return d;
  }

  /** The quay at the first wet tile, its nets on the bank, a crane from the burg on, the boats beyond. */
  private harbour(p: NonNullable<TownPlan["port"]>, rank: number, draw: (build: string, x: number, y: number, r?: number, w?: number, h?: number) => void): void {
    const r = Math.max(0, FRONTS.findIndex(([x, y]) => x === p.dx && y === p.dy));
    const at = (out: number, side: number) => [p.x + p.dx * out - p.dy * side, p.y + p.dy * out + p.dx * side] as const;
    const put = (build: string, out: number, side: number, w = 1, h = 1) => {
      const [x, y] = at(out, side);
      if ([0, 1].every((i) => this.ground.wet(x + (i % w), y + (i % h)))) draw(build, x, y, r, w, h);
    };
    put("bourgade_quay", 0, 0, 2, 2);
    put("bourgade_quay", 2, 0, 2, 2);
    draw("bourgade_nets", ...at(-2, -2), r, 2, 1);
    if (rank >= 3) draw("bourgade_crane", ...at(-3, 2), r, 2, 2);
    put("barque_peche", 3, 3);
    if (rank >= 2) put("voilier", 6, -3);
  }

  /** The things of the towns near `near`; `now` in seconds. */
  things(s: GameState, rules: Rules, near: Point[], now: number): SceneThing[] {
    const clock = clockOf(s.time, rules.settings, s.clockStart), out: SceneThing[] = [];
    for (const t of s.towns ?? []) {
      if (!near.some((p) => Math.max(Math.abs(t.x - p.x), Math.abs(t.y - p.y)) < TOWN_FAR)) continue;
      const d = this.lay(s, rules, t);
      out.push(...d.things);
      for (let i = 0; i < Math.min(townPeople(t), WALKERS); i++) {
        const walker = this.walker(d.plan, t.id, i, clock, now);
        if (walker) out.push(walker);
      }
    }
    return out;
  }

  private walker(plan: TownPlan, town: number, i: number, k: { hour: number; rise: number; set: number }, now: number): SceneSprite | null {
    const w = walkerAt(plan, i, k.hour, k.rise, k.set, now);
    if (!w || this.ground.wet(Math.floor(w.x), Math.floor(w.y))) return null;
    const next = walkerAt(plan, i, k.hour, k.rise, k.set, now + WALK_STEP) ?? w, gesture = w.moving ? "walk" : "stand";
    const round = (v: number) => Math.round((v - 0.5) * 100) / 100, ms = WALK_STEP * 1000;
    return {
      kind: "sprite", id: `town-${town}-man-${i}`, label: `man_${TRADES[i % TRADES.length]}_${(i + town) % 2 ? "f" : "m"}_${gesture}`,
      x: round(w.x), y: round(w.y), w: 1, h: 1, dir: dirOf(Math.sin(w.turn), Math.cos(w.turn)), fps: w.moving ? 9 : 2,
      ...(w.moving ? { move: { x: round(next.x), y: round(next.y), ms } } : {}),
    };
  }

  /** The tiles that hide their plants: under every town (worked out once per look of a town). */
  covered(s: GameState, rules: Rules): string[] {
    return (s.towns ?? []).flatMap((t) => this.lay(s, rules, t).cover);
  }

  /** The town drawn on this tile, or null. */
  at(x: number, y: number): number | null {
    for (const [id, d] of this.drawn) if (d.tiles.has(`${x},${y}`)) return id;
    return null;
  }

  clear(): void {
    this.drawn.clear();
  }
}
