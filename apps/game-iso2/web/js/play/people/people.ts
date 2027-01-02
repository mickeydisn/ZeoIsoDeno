/**
 * The citizens as sprites: each walks from where it is drawn to where the rules say it is (they tick 4 times a second),
 * the worker plays the way alone, so a thing is only sent when its goal changes. Pure.
 */
import type { Citizen, GameState, Placed, Rules } from "../../../../../../libs/engine/game/types.ts";
import { LAMPS, tintOf } from "../../../../../../libs/engine/core/placed/lamps.ts";
import { citizenTrade, type Trade } from "../../../../../../libs/engine/game/people/trades.ts";
import type { SceneDir, SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import { turnedDir } from "../../../../../../libs/engine/iso/turn.ts";
import { mapTurn } from "../../../../../../libs/web/gameUi/map/followMath.ts";
import { dirOf } from "./walk.ts";
import { castLabel } from "./cast.ts";
import { abed, byTheFire, facing, goodsOver, held, resting, standAt, walkFps, working } from "./folk.ts";

/** Farther than this from where it is drawn, it is put there at once (tiles, for a game at its plain speed). */
const JUMP = 4;
/** Real time between two ticks of a game at its plain speed (ms), and the longest one believed: more is a pause. */
const BEAT = 250, PAUSE = 600;
/** A walker takes a new way at most this often (ms): at speed x4 the ticks come 15 times a second. */
const AIM = 100;
/** A way lasts a little more than the time to the next one: it never stops between two. */
const OVER = 1.15;
/** Seconds between two looks at the trade of a citizen (finding its work place takes a search). */
const TRADE_EVERY = 2;
/** A walker stops this long after its last way ends (ms): between two ticks it does not mark time. */
const REST = 120;
/** One who is drawn aside (before a building, on a free cell) comes and goes at most this much faster than it walks. */
const HURRY = 1.6;
const FPS = { stand: 2, work: 6, sit: 1 };

interface Shown {
  /** The levels a bridge or a way up raises both ends of its way: found again when the way or the game changes, not at each frame. */
  raised?: { s: GameState; from: unknown; to: unknown; start: number; end: number };
  trade: Trade;
  tradeAt: number;
  /** The colour of the quarter it works in, looked for with the trade. */
  dot?: string;
  /** The way being walked. */
  from: { x: number; y: number };
  to: { x: number; y: number };
  at: number;
  ms: number;
  dir: SceneDir;
  /** Where the rules had it at the last tick, its pace (tiles a game second), and whether they just put it elsewhere. */
  rule: { x: number; y: number; pace: number; put: boolean };
}

const placeOf = (w: Shown, now: number) => {
  const k = w.ms > 0 ? Math.min(1, (now - w.at) / w.ms) : 1;
  return { x: w.from.x + (w.to.x - w.from.x) * k, y: w.from.y + (w.to.y - w.from.y) * k };
};

/** The colour of the light of the quarter a citizen works in; none without a job or out of a quarter. */
export function quarterDot(s: GameState, rules: Rules, z: Citizen): string | undefined {
  const job = z.job === null ? undefined : s.placed.find((p) => p.id === z.job);
  const quarter = job?.part ? s.placed.find((p) => p.id === job.part!.of) : job;
  const family = quarter && rules.builds.find((b) => b.id === quarter.build)?.grows?.family;
  return family ? LAMPS.tints[tintOf(family)].pool : undefined;
}

export class People {
  private shown = new Map<number, Shown>();
  /** The last tick seen, and the real time between two of them: how fast the game goes (`step`: its own seconds between them). */
  private tick = { time: -1, at: 0, beat: BEAT, step: BEAT / 1000 };

  clear(): void {
    this.shown.clear();
  }

  /** Where each one is drawn now (the middle of its body), for what bumps into it. */
  *places(now: number): Generator<{ x: number; y: number }> {
    for (const w of this.shown.values()) {
      const p = placeOf(w, now);
      yield { x: p.x + 0.5, y: p.y + 0.5 };
    }
  }

  /** The way a citizen is drawn on, for what goes with it (the horse of a carrier). */
  wayOf(id: number, now: number): { x: number; y: number; dir: SceneDir; move?: { x: number; y: number; ms: number } } | undefined {
    const w = this.shown.get(id);
    return w && (w.ms > 0 && now < w.at + w.ms + REST ? { ...w.from, dir: w.dir, move: { ...w.to, ms: Math.round(w.ms) } } : { ...w.to, dir: w.dir });
  }

  /** `now` in ms. `inside`: gone into its hut, not drawn. `deck`: the levels a bridge raises who is there. */
  things(s: GameState, rules: Rules, now: number, inside: (z: Citizen) => boolean, deck: (x: number, y: number) => number = () => 0, walkable?: (p: Placed) => ReadonlySet<string> | null): SceneSprite[] {
    const out: SceneSprite[] = [], alive = new Set<number>(), { tick } = this;
    if (s.time !== tick.time) {
      const gap = now - tick.at;
      if (gap > 0 && gap < PAUSE) tick.beat += (gap - tick.beat) * 0.3;
      if (tick.time >= 0 && s.time > tick.time) tick.step = Math.min(1, s.time - tick.time);
      tick.time = s.time, tick.at = now;
    }
    // the ways taken: one for each tick, or for a few when they come fast
    const span = tick.beat * Math.max(1, Math.ceil(AIM / tick.beat - 0.05));
    for (const z of s.citizens) {
      alive.add(z.id);
      let w = this.shown.get(z.id);
      const goal = standAt(s, z, walkable);
      if (!w) this.shown.set(z.id, w = { trade: "none", tradeAt: -Infinity, from: goal, to: goal, at: now, ms: 0, dir: "S", rule: { x: z.x, y: z.y, pace: rules.settings.citizenSpeed, put: false } });
      const { rule } = w, gone = Math.hypot(z.x - rule.x, z.y - rule.y);
      if (gone > 0.01) rule.put = gone > JUMP, rule.pace = Math.max(1, Math.min(6, gone / tick.step)), rule.x = z.x, rule.y = z.y;
      if (now - w.tradeAt > TRADE_EVERY * 1000) w.trade = citizenTrade(s, rules, z), w.dot = quarterDot(s, rules, z), w.tradeAt = now + (z.id % 10) * 50;
      if ((goal.x !== w.to.x || goal.y !== w.to.y) && (now >= w.at + w.ms || now - w.at > span - tick.beat / 2)) this.go(w, this.near(w, goal, now, span), now, span);
      if (abed(z) || inside(z)) continue;
      out.push(this.sprite(w, z, s, rules, now, deck));
    }
    for (const id of this.shown.keys()) if (!alive.has(id)) this.shown.delete(id);
    return out;
  }

  /** The goal, or as far toward it as one can walk until the next way: nobody leaps to the place it is drawn at. */
  private near(w: Shown, goal: { x: number; y: number }, now: number, span: number): { x: number; y: number } {
    const from = placeOf(w, now), far = Math.hypot(goal.x - from.x, goal.y - from.y), most = w.rule.pace * this.tick.step * span / this.tick.beat * HURRY;
    // put elsewhere by the rules, it is there at once (`go`)
    if (far <= most || w.rule.put) return goal;
    return { x: from.x + (goal.x - from.x) * most / far, y: from.y + (goal.y - from.y) * most / far };
  }

  private go(w: Shown, z: { x: number; y: number }, now: number, span: number): void {
    const from = placeOf(w, now), dx = z.x - from.x, dy = z.y - from.y, far = Math.hypot(dx, dy);
    const jump = far > JUMP * Math.max(1, span / this.tick.beat, BEAT / this.tick.beat);
    // it is there when the next way comes: the pace is the one of the rules, whatever the speed of the game
    Object.assign(w, { from: jump ? { x: z.x, y: z.y } : from, to: { x: z.x, y: z.y }, at: now, ms: jump ? 0 : span * OVER });
    if (far > 0.05) w.dir = dirOf(dx, dy);
  }

  private sprite(w: Shown, z: Citizen, s: GameState, rules: Rules, now: number, deck: (x: number, y: number) => number): SceneSprite {
    const walks = w.ms > 0 && now < w.at + w.ms + REST;
    const rest = walks ? undefined : resting(z), fire = walks || rest ? undefined : byTheFire(s, rules, z);
    const gesture = walks ? (held(z) ? "carry" : "walk") : rest ? rest.gesture : fire ? "sit" : working(z) ? "work" : "stand";
    const dir = rest?.dir ?? fire ?? (gesture === "work" ? facing(s, { ...z, ...w.to }) : undefined) ?? w.dir;
    // the legs go at the pace of the ground covered
    const way = Math.hypot(w.to.x - w.from.x, w.to.y - w.from.y), fps = gesture === "walk" || gesture === "carry" ? walkFps(w.ms > 0 ? way / w.ms * 1000 : 0) : FPS[gesture];
    const over = goodsOver(z, turnedDir(mapTurn.turn, dir));
    const base = {
      kind: "sprite" as const, id: `man-${z.id}`, label: castLabel(`man_${w.trade}_${z.id % 2 ? "f" : "m"}_${gesture}`), w: 1, h: 1, dir, fps, ...(over ? { over } : {}), ...(w.dot ? { dot: w.dot } : {}),
    };
    // the same words while it walks: the worker keeps the time it received them
    let raised = w.raised;
    if (raised?.s !== s || raised.from !== w.from || raised.to !== w.to) raised = w.raised = { s, from: w.from, to: w.to, start: deck(w.from.x, w.from.y), end: deck(w.to.x, w.to.y) };
    const up = raised.end, from = walks ? raised.start : up, lift = from || up ? { lift: from } : {};
    return walks ? { ...base, ...lift, ...w.from, move: { ...w.to, ms: Math.round(w.ms), ...(from || up ? { lift: up } : {}) } } : { ...base, ...lift, ...w.to };
  }
}
