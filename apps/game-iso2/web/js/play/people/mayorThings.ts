/**
 * The mayor as the scene shows him: himself, with a gold line round him and a lantern in his hand, and the big pylon that
 * draws the city. The drawing alone plays his whole way (iso-game/page/mayorBody.ts), shown by a light line.
 */
import { type MayorBody, seen } from "../../../../../../iso-game/page/mayorBody.ts";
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
  /** The way being walked, as it was told; the line of it, and where he was then. */
  private told: { way: unknown; s: SceneSprite } | null = null;
  private lined: { way: unknown; at: Point } | null = null;
  private drawn: SceneThing[] = [];

  clear(): void {
    this.told = this.lined = null, this.drawn = [];
  }

  things(s: GameState, body: MayorBody, now: number, deck: (p: Point) => number, ground: (p: Point) => number): SceneThing[] {
    const m = s.mayor;
    if (!m || m.mode === "off") return [];
    const out: SceneThing[] = [];
    if (m.pull) {
      const { x, y } = m.pull;
      out.push({ kind: "sprite", id: "mayor-pull", label: "banner_violet_totem_props", x, y, w: 1, h: 1, dir: "NE", clear: true });
      out.push({ kind: "mark", id: "mayor-pull-flag", shape: "flag", x, y, w: 1, h: 1, up: 0, color: PULL });
    }
    if (m.self) out.push(this.sprite(body, now, deck), ...this.line(body, now, ground));
    return out;
  }

  private sprite(body: MayorBody, now: number, deck: (p: Point) => number): SceneSprite {
    const { way } = body, base = { kind: "sprite" as const, id: "mayor", w: 1, h: 1, clear: true as const, outline: GOLD, outlineWidth: 1, beam: LANTERN };
    if (!way) {
      this.told = null;
      const at = body.at(now), does = body.doing(now) || "stand", lift = deck(at), to = body.faces;
      if (to && Math.hypot(to.x - at.x, to.y - at.y) > 0.1) this.dir = dirOf(to.x - at.x, to.y - at.y);
      return { ...base, ...(lift ? { lift } : {}), label: castLabel(`man_mayor_m_${does}`), x: round(at.x), y: round(at.y), dir: this.dir, fps: FPS[does] ?? 2 };
    }
    if (this.told?.way !== way) {
      const { from } = way.legs[0], lifts = way.legs.map((l) => deck(l.to)), start = deck(from), up = start || lifts.some((z) => z);
      const legs = way.legs.map(({ from, to, ms }, i) => ({ x: to.x, y: to.y, ms, dir: this.dir = dirOf(to.x - from.x, to.y - from.y), ...(up ? { lift: lifts[i] } : {}) }));
      const fps = walkFps(seen(from, way.legs[0].to, body.turn) / way.legs[0].ms * 1000);
      this.told = {
        way,
        s: {
          ...base, ...(up ? { lift: start } : {}), label: castLabel("man_mayor_m_walk"), x: from.x, y: from.y, dir: legs[0].dir, fps,
          move: { ...legs[0], ...(legs.length > 1 ? { then: legs.slice(1) } : {}), at: performance.timeOrigin + way.at },
        },
      };
    }
    return this.told.s;
  }

  /** His way still to walk, a light line on the ground; it is told again at each tile, not at each picture. */
  private line(body: MayorBody, now: number, ground: (p: Point) => number): SceneThing[] {
    const ahead = body.ahead(now);
    if (!body.way || !ahead.length) return this.drawn = [];
    const at = body.at(now), last = this.lined;
    if (last?.way === body.way && Math.hypot(at.x - last.at.x, at.y - last.at.y) < 1) return this.drawn;
    this.lined = { way: body.way, at };
    const points: [number, number, number][] = [];
    let from = at;
    const add = (p: Point) => points.push([p.x + 0.5, p.y + 0.5, ground(p)]);
    add(at);
    for (const to of ahead) {
      // (it follows the hills)
      const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)));
      for (let i = 1; i <= n; i++) add({ x: from.x + (to.x - from.x) * i / n, y: from.y + (to.y - from.y) * i / n });
      from = to;
    }
    return this.drawn = [{ kind: "mark", id: "mayor-way", shape: "line", points, color: "#ffffff", width: 2, alpha: 0.52, bare: true }];
  }
}
