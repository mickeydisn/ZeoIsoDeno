/**
 * The mayor as the scene shows him: himself, with a gold line round him and a lantern in his hand, and the big pylon that
 * draws the city. He walks leg by leg (iso-game/page/mayorBody.ts), and the drawing alone plays each leg.
 */
import type { MayorBody } from "../../../../../../iso-game/page/mayorBody.ts";
import type { SceneBeam, SceneDir, SceneSprite, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import type { GameState, Point } from "../../../../../../libs/engine/game/types.ts";
import { castLabel } from "./cast.ts";
import { walkFps } from "./folk.ts";
import { dirOf } from "./walk.ts";

const GOLD = "#ffc94a", PULL = "#a45cff";
/** A small soft light, at the height of his hand. */
const LANTERN: SceneBeam = { yaw: 0, ahead: 0, up: 1.5, r: 2, color: "#ffb866" };
const FPS: Record<string, number> = { stand: 2, work: 6, gather: 7, chop: 8, mine: 8 };

const round = (v: number) => Math.round(v * 1000) / 1000;

export class MayorIso {
  private dir: SceneDir = "S";
  /** The leg being walked, as it was told: the drawing counts from when it heard of it. */
  private told: { leg: unknown; s: SceneSprite } | null = null;

  clear(): void {
    this.told = null;
  }

  things(s: GameState, body: MayorBody, now: number, deck: (p: Point) => number): SceneThing[] {
    const m = s.mayor;
    if (!m || m.mode === "off") return [];
    const out: SceneThing[] = [];
    if (m.pull) {
      const { x, y } = m.pull;
      out.push({ kind: "sprite", id: "mayor-pull", label: "banner_violet_totem_props", x, y, w: 1, h: 1, dir: "NE", clear: true });
      out.push({ kind: "mark", id: "mayor-pull-flag", shape: "flag", x, y, w: 1, h: 1, up: 0, color: PULL });
    }
    if (m.self) out.push(this.sprite(body, now, deck));
    return out;
  }

  private sprite(body: MayorBody, now: number, deck: (p: Point) => number): SceneSprite {
    const { leg } = body, at = body.at(now), base = { kind: "sprite" as const, id: "mayor", w: 1, h: 1, clear: true as const, outline: GOLD, outlineWidth: 1, beam: LANTERN };
    if (!leg) {
      this.told = null;
      const does = body.doing(now) || "stand", lift = deck(at), to = body.faces;
      if (to && Math.hypot(to.x - at.x, to.y - at.y) > 0.1) this.dir = dirOf(to.x - at.x, to.y - at.y);
      return { ...base, ...(lift ? { lift } : {}), label: castLabel(`man_mayor_m_${does}`), x: round(at.x), y: round(at.y), dir: this.dir, fps: FPS[does] ?? 2 };
    }
    if (this.told?.leg !== leg) {
      const { from, to } = leg, far = Math.hypot(to.x - from.x, to.y - from.y), start = deck(at), end = deck(to), up = start || end;
      if (far > 0.05) this.dir = dirOf(to.x - from.x, to.y - from.y);
      this.told = {
        leg,
        s: {
          ...base, ...(up ? { lift: start } : {}), label: castLabel("man_mayor_m_walk"), x: round(at.x), y: round(at.y), dir: this.dir, fps: walkFps(far / leg.ms * 1000),
          move: { x: to.x, y: to.y, ms: Math.max(1, Math.round(leg.at + leg.ms - now)), ...(up ? { lift: end } : {}) },
        },
      };
    }
    return this.told.s;
  }
}
