/**
 * The buildings that grow or lose parts, and the grounds marked for what will come: the effect of libs/engine/generator/building/growEffect,
 * played here on the clock of the drawing. The page sends the tiles before and after once, nothing at each frame.
 */
import { type GrowPiece, growFrame, type GrowPlan, planGrowth, waitFrame } from "../../../../libs/engine/generator/building/growEffect/mod.ts";
import type { MarkGrowth, MarkSite, SceneMark } from "@iso-game/protocol/scene.ts";

interface Playing {
  mark: SceneMark;
  since: number;
  /** Milliseconds of the last picture of it. */
  last: number;
  plan?: GrowPlan;
  /** The marked ground does not move: made once. */
  site?: GrowPiece[];
  box: { x: number; y: number; w: number; h: number };
}

const boxOf = (tiles: readonly { x: number; y: number }[]): Playing["box"] => {
  const xs = tiles.map((t) => t.x), ys = tiles.map((t) => t.y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
};

/** Ms a growth that is played whole goes on between two pictures, at most: a drawing that stops does not skip it. */
const STEP = 60;

export class Growths {
  /** One played whole is over. */
  onOver: (id: string) => void = () => {};
  private playing = new Map<string, Playing>();
  /** Milliseconds of the last frame that asked: what was not asked since is forgotten. */
  private frame = 0;
  private asked = new Map<string, number>();

  /** Before the marks of a frame. */
  begin(): void {
    for (const [id, at] of this.asked) if (at !== this.frame) this.asked.delete(id), this.playing.delete(id);
    this.frame++;
  }

  /** What to draw of a mark now; `sees`: is a footprint on the screen. Null: nothing. */
  pieces(m: Extract<SceneMark, MarkGrowth | MarkSite>, now: number, sees: (b: Playing["box"]) => boolean): { pieces: GrowPiece[]; moving: boolean; plan?: GrowPlan } | null {
    this.asked.set(m.id, this.frame);
    let p = this.playing.get(m.id);
    if (p?.mark !== m) {
      // the view turned: the same scene, from where it was
      p = { mark: m, since: p?.since ?? now, last: p?.last ?? now, box: boxOf(m.shape === "growth" ? [...m.from, ...m.to] : m.coming) };
      if (m.shape === "growth") p.plan = planGrowth(m);
      this.playing.set(m.id, p);
    }
    if (m.shape === "growth" && m.whole) p.since += Math.max(0, now - p.last - STEP);
    // the seconds of the plan gone by at a moment
    const pace = m.shape === "growth" ? m.pace ?? 1 : 1, { since } = p, gone = (at: number) => (at - since) / 1000 * pace;
    const over = p.plan && gone(p.last) >= p.plan.seconds;
    p.last = now;
    if (p.plan && !over && gone(now) >= p.plan.seconds && m.shape === "growth" && m.whole) this.onOver(m.id);
    const t = gone(now), moving = !!p.plan && t < p.plan.seconds;
    // off the screen it asks for no frame
    if (!sees(p.box)) return null;
    return { pieces: p.plan ? growFrame(p.plan, t) : p.site ??= waitFrame(m as MarkSite), moving, plan: p.plan };
  }
}
