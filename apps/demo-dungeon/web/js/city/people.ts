/** Those of the town: their rounds (stealth/route.ts), how they walk, what they see (stealth/sight.ts). Pure. */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import type { Spot } from "../beasts/arena.ts";
import { type Field, fieldTo, follow, middle, straight, tileAt } from "../beasts/field.ts";
import { between, EYE, far, HALF } from "../stealth/keepers.ts";
import { route } from "../stealth/route.ts";
import { beam } from "../stealth/sight.ts";
import { type Grid, levelAt, walk } from "../walk.ts";
import { type Actor, type Kind, N, type State } from "./table.ts";

export { between, far };

export class People {
  private fields = new Map<number, Field>();
  constructor(readonly grid: Grid, readonly scale: number) {}
  ground = (x: number, y: number): number => Math.max(0, levelAt(this.grid, x, y)) * LEVEL_Z;

  make(kind: Kind, at: Spot, look = 0, more: Partial<Actor> = {}): Actor {
    return { kind, x: at.x, y: at.y, z: this.ground(at.x, at.y), look, state: "round", clock: 0, way: [{ x: at.x, y: at.y }], at: 0, pause: 1, spot: at, sees: false, gauge: 0, purse: 0, wait: 0, extra: false, emoji: "", said: 0, goes: 0, ...more };
  }
  set(a: Actor, state: State): void {
    if (a.state !== state) a.clock = 0;
    a.state = state;
  }
  say(a: Actor, emoji: string, seconds = 1.5): void {
    a.emoji = emoji, a.said = seconds;
  }
  /** A round by these places and back, along the ways, at right angles: the corners of it. */
  round(places: Spot[]): Spot[] {
    const out: Spot[] = [];
    places.forEach((p, k) => {
      out.push(p);
      const way = route(this.grid, p, places[(k + 1) % places.length], HALF, new Set());
      way.forEach((i, n) => {
        if (n && n < way.length - 1 && way[n + 1] - i !== i - way[n - 1]) out.push(middle(this.grid, i));
      });
    });
    return out;
  }
  private fieldAt(p: Spot): Field {
    const i = tileAt(this.grid, p.x, p.y), had = this.fields.get(i) ?? fieldTo(this.grid, p.x, p.y);
    if (this.fields.size > 60) this.fields.clear();
    this.fields.set(i, had);
    return had;
  }
  /** One step toward a place; true: it is there. */
  go(a: Actor, to: Spot, pace: number, dt: number): boolean {
    const d = far(a, to);
    if (d < 0.15) return true;
    const next = straight(this.grid, a, to, HALF * this.scale).whole ? to : follow(this.grid, this.fieldAt(to), a.x, a.y);
    if (!next) return true;
    const way = Math.atan2(next.y - a.y, next.x - a.x), long = Math.min(far(a, next), pace * this.scale * dt);
    this.turn(a, way, dt, 7);
    const there = walk(this.grid, a, Math.cos(way) * long, Math.sin(way) * long, HALF * this.scale);
    a.goes = far(a, there) / dt, a.x = there.x, a.y = there.y;
    return false;
  }
  turn(a: Actor, to: number, dt: number, fast: number): void {
    const off = between(to, a.look);
    a.look += Math.sign(off) * Math.min(Math.abs(off), fast * dt);
  }
  /** Its round; `rest`: seconds it stands at a place, looking about. */
  keep(a: Actor, pace: number, dt: number, rest = 2): void {
    if (a.pause > 0) {
      a.pause -= dt, a.look += Math.sin(a.pause * 2) * 1.2 * dt;
      return;
    }
    if (this.go(a, a.way[a.at], pace, dt)) a.at = (a.at + 1) % a.way.length, a.pause = a.at % 4 === 1 ? rest : 0;
  }
  /** Whether it sees that place: how far and how wide of its kind, walls stop it. `wide`: times its reach. */
  sees(a: Actor, p: Spot, wide = 1): boolean {
    if (a.state === "down") return false;
    const [reach, open] = N.sight[a.kind], d = far(a, p);
    if (d > reach * wide * this.scale) return false;
    if (d < 0.6 * this.scale) return true;
    const way = Math.atan2(p.y - a.y, p.x - a.x);
    // (who is after somebody looks all round a little)
    if (Math.abs(between(way, a.look)) > (a.state === "chase" ? open + 1.2 : open) / 2) return false;
    return beam(this.grid, a, this.ground(a.x, a.y) + EYE, way, d) >= d - 0.05;
  }
}
