/** The short pictures of an action: a plant that sways, leaves, dust, splinters. Each lives a moment, then goes. Pure. */
import { fxLabel, type Puff } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import type { SceneSprite, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";

/** Seconds a plant sways, a cut one goes, and a puff lasts (6 frames). */
const SWAY = 0.35, FALL = 0.5, PUFF = 0.6;

interface Effect {
  from: number;
  seconds: number;
  /** The thing `t` seconds after the start. */
  thing(t: number): SceneThing;
  end?: () => void;
}

/** A label may end with the way it is turned (a stone's picture does): that is the direction of the sprite, not a part of its name. */
const still = (id: string, label: string, x: number, y: number): SceneSprite => {
  const turned = /^(.+)_(NE|NW|SW|SE)$/.exec(label);
  return { kind: "sprite", id, label: turned?.[1] ?? label, x, y, w: 1, h: 1, dir: (turned?.[2] ?? "NE") as SceneSprite["dir"] };
};

export class Effects {
  private all = new Map<string, Effect>();
  private clock = 0;

  /** The plant of tile (x, y) sways; `end`: its own picture is shown again. */
  sway(x: number, y: number, label: string, end: () => void): void {
    this.add(`sway-${x},${y}`, SWAY, (t) => ({ ...still(`sway-${x},${y}`, label, x, y), x: x + Math.round(Math.sin(t * 40) * 4 * (1 - t / SWAY)) / 100, y: y - Math.round(Math.sin(t * 40) * 4 * (1 - t / SWAY)) / 100 }), end);
  }
  /** The plant goes: it sinks and fades. */
  fall(x: number, y: number, label: string): void {
    this.all.delete(`sway-${x},${y}`);
    this.add(`fall-${x},${y}`, FALL, (t) => ({ ...still(`fall-${x},${y}`, label, x, y), alpha: Math.round((1 - t / FALL) * 20) / 20, lift: -Math.round(t * 20) / 20 }));
  }
  /** A puff of the sheet `life_fx` ("leaves", "dust", "sparks"...). */
  puff(kind: Puff, x: number, y: number, lift = 0): void {
    this.add(`fx-${kind}-${x},${y}`, PUFF, (t) => ({ ...still(`fx-${kind}-${x},${y}`, fxLabel(kind), x, y), frame: Math.min(5, Math.floor(t / PUFF * 6)), lift }));
  }

  /** Something of the caller's that lives `seconds` (a spark on a wire). */
  run(id: string, seconds: number, thing: (t: number) => SceneThing): void {
    this.add(id, seconds, thing);
  }

  private add(id: string, seconds: number, thing: Effect["thing"], end?: () => void): void {
    this.all.set(id, { from: this.clock, seconds, thing, end });
  }

  /** One of them is on its way. */
  get playing(): boolean {
    return this.all.size > 0;
  }

  clear(): void {
    this.all.clear();
  }

  step(dt: number): SceneThing[] {
    this.clock += dt;
    const out: SceneThing[] = [];
    for (const [id, e] of this.all) {
      const t = this.clock - e.from;
      if (t < e.seconds) out.push(e.thing(t));
      else this.all.delete(id), e.end?.();
    }
    return out;
  }
}
