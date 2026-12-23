/** The held click: gestures on the aimed plant, one after the other, or the work on a site. */
import { centerOf } from "@iso-engine/game/graph.ts";
import type { Placed, Rules } from "@iso-engine/game/types.ts";
import type { GameSession } from "../session.ts";
import type { PlayContext } from "./context.ts";
import type { PlantSeen } from "./scene.ts";

/** Work on a site is sent this often (seconds). */
const WORK_EVERY = 0.1;

export class Gather {
  /** The click (or its key) is held on something to harvest. */
  holding = false;
  /** The site the held click is building. */
  working: number | null = null;
  /** Gestures of the held click so far. */
  private row = 0;
  private held = 0;
  private workT = 0;

  constructor(private play: PlayContext) {}

  release(): void {
    this.holding = false;
    this.working = null;
  }

  /** The nearest site the player can work on from here. */
  site(): Placed | null {
    const s = this.play.session?.state, me = s?.player, { rules } = this.play;
    if (!s || !me || !rules) return null;
    let best: Placed | null = null, bestD = rules.settings.workReach + 1;
    for (const p of s.placed) {
      if (p.built) continue;
      const c = centerOf(p), d = Math.hypot(c.x - me.x, c.y - me.y);
      if (d <= bestD) best = p, bestD = d;
    }
    return best;
  }

  /** The site `id`, when the player can work on it from here. */
  private reachable(id: number): Placed | null {
    const s = this.play.session?.state, me = s?.player, { rules } = this.play;
    const p = s?.placed.find((x) => x.id === id);
    if (!me || !p || p.built || !rules) return null;
    const c = centerOf(p);
    return Math.hypot(c.x - me.x, c.y - me.y) <= rules.settings.workReach + 1 ? p : null;
  }

  /** Each frame: the work on the held site goes on. */
  build(dt: number, s: GameSession): void {
    const p = this.working === null ? null : this.reachable(this.working);
    if (!p) {
      this.working = null;
      return;
    }
    this.workT += dt;
    if (this.workT < WORK_EVERY) return;
    s.dispatch({ type: "work", id: p.id, dt: this.workT });
    this.workT = 0;
  }

  /** Each frame: a held click makes a gesture on the aimed plant, one every `gestureSeconds`. */
  harvest(dt: number, rules: Rules, s: GameSession): void {
    const every = rules.settings.gestureSeconds + 0.02, { hud } = this.play.screen, p = this.play.aim.plant;
    if (!this.holding || !p) {
      this.held = every; // the first gesture comes at once
      if (!this.holding) this.row = 0;
      return hud.holding(null);
    }
    this.held += dt;
    if (this.held >= every) {
      this.held = 0;
      // from the second gesture of a held click, the same plants right beside come too
      const near = this.row++ ? this.plantsRound(p) : undefined;
      s.dispatch({ type: "harvest", x: p.x, y: p.y, sheet: p.sheet, label: p.label, near });
    }
    // the ring that fills at the mouse (on foot: at the middle of the screen)
    const { camera, player } = this.play.scene, box = camera.box(), at = player.top ? this.play.pointer : { x: box.width / 2, y: box.height / 2 };
    hud.holding(Math.min(1, this.held / every), at.x, at.y);
  }

  /** The plants of the same kind on the tiles round `p`. */
  private plantsRound(p: PlantSeen): PlantSeen[] {
    const out: PlantSeen[] = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const o = this.play.scene.land.plantAt(p.x + dx, p.y + dy);
      if (o && o.sheet === p.sheet && !(o.x === p.x && o.y === p.y)) out.push(o);
    }
    return out;
  }
}
