/**
 * The citizens as sprites: each walks from where it is drawn to where the rules say it is (they tick 4 times a second),
 * the worker plays the way alone, so a thing is only sent when its goal changes. Pure.
 */
import type { Citizen, GameState, Placed, Rules } from "../../../../../libs/engine/game/types.ts";
import { citizenTrade, type Trade } from "../../../../../libs/engine/game/trades.ts";
import type { SceneDir, SceneSprite } from "../../../../../iso-game/protocol/scene.ts";
import { dirOf } from "./walk.ts";
import { byTheFire, facing, goodsOver, standAt, walkFps, working } from "./folk.ts";

/** Farther than this from where it is drawn, it is put there at once (tiles). */
const JUMP = 4;
/** Seconds between two looks at the trade of a citizen (finding its work place takes a search). */
const TRADE_EVERY = 2;
/** A walker stops this long after its last way ends (ms): between two ticks it does not mark time. */
const REST = 120;
const FPS = { stand: 2, work: 6, sit: 1 };

interface Shown {
  trade: Trade;
  tradeAt: number;
  /** The way being walked. */
  from: { x: number; y: number };
  to: { x: number; y: number };
  at: number;
  ms: number;
  dir: SceneDir;
}

const placeOf = (w: Shown, now: number) => {
  const k = w.ms > 0 ? Math.min(1, (now - w.at) / w.ms) : 1;
  return { x: w.from.x + (w.to.x - w.from.x) * k, y: w.from.y + (w.to.y - w.from.y) * k };
};

export class People {
  private shown = new Map<number, Shown>();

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

  /** `now` in ms. `inside`: gone into its hut, not drawn. `deck`: the levels a bridge raises who is there. */
  things(s: GameState, rules: Rules, now: number, inside: (z: Citizen) => boolean, deck: (x: number, y: number) => number = () => 0, walkable?: (p: Placed) => ReadonlySet<string> | null): SceneSprite[] {
    const speed = rules.settings.citizenSpeed, out: SceneSprite[] = [], alive = new Set<number>();
    for (const z of s.citizens) {
      alive.add(z.id);
      let w = this.shown.get(z.id);
      const goal = standAt(s, z, walkable);
      if (!w) this.shown.set(z.id, w = { trade: "none", tradeAt: -Infinity, from: goal, to: goal, at: now, ms: 0, dir: "S" });
      if (now - w.tradeAt > TRADE_EVERY * 1000) w.trade = citizenTrade(s, rules, z), w.tradeAt = now + (z.id % 10) * 50;
      if (goal.x !== w.to.x || goal.y !== w.to.y) this.go(w, goal, now, speed);
      if (inside(z)) continue;
      out.push(this.sprite(w, z, s, rules, now, deck));
    }
    for (const id of this.shown.keys()) if (!alive.has(id)) this.shown.delete(id);
    return out;
  }

  private go(w: Shown, z: { x: number; y: number }, now: number, speed: number): void {
    const from = placeOf(w, now), dx = z.x - from.x, dy = z.y - from.y, far = Math.hypot(dx, dy);
    const jump = far > JUMP;
    // a little faster when it is late, so it never lags far behind
    Object.assign(w, { from: jump ? { x: z.x, y: z.y } : from, to: { x: z.x, y: z.y }, at: now, ms: jump ? 0 : far / (speed * (far > 0.5 ? 1.5 : 1)) * 1000 });
    if (far > 0.05) w.dir = dirOf(dx, dy);
  }

  private sprite(w: Shown, z: Citizen, s: GameState, rules: Rules, now: number, deck: (x: number, y: number) => number): SceneSprite {
    const walks = w.ms > 0 && now < w.at + w.ms + REST;
    const fire = walks ? undefined : byTheFire(s, rules, z);
    const gesture = walks ? (z.carry?.n ? "carry" : "walk") : fire ? "sit" : working(z) ? "work" : "stand";
    const dir = fire ?? (gesture === "work" ? facing(s, { ...z, ...w.to }) : undefined) ?? w.dir;
    // the legs go at the pace of the ground covered
    const way = Math.hypot(w.to.x - w.from.x, w.to.y - w.from.y), fps = gesture === "walk" || gesture === "carry" ? walkFps(w.ms > 0 ? way / w.ms * 1000 : 0) : FPS[gesture];
    const over = goodsOver(z);
    const base = {
      kind: "sprite" as const, id: `man-${z.id}`, label: `man_${w.trade}_${z.id % 2 ? "f" : "m"}_${gesture}`, w: 1, h: 1, dir, fps, ...(over ? { over } : {}),
    };
    // the same words while it walks: the worker keeps the time it received them
    const up = deck(w.to.x, w.to.y), from = walks ? deck(w.from.x, w.from.y) : up, lift = from || up ? { lift: from } : {};
    return walks ? { ...base, ...lift, ...w.from, move: { ...w.to, ms: Math.round(w.ms), ...(from || up ? { lift: up } : {}) } } : { ...base, ...lift, ...w.to };
  }
}
