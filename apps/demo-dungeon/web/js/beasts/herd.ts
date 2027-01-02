/** All the beasts of a dungeon on the screen: their figures, their emojis and what they do to the ground. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Arena, type Fought } from "./arena.ts";
import { Bar, Bubble, Effects, type Lent } from "./effects.ts";
import { Figure } from "./figure.ts";
import type { Level } from "./hero.ts";
import { Guide } from "../shared/guide.ts";

export class Herd {
  readonly group = new THREE.Group();
  readonly arena: Arena;
  private figures: Figure[];
  private bubbles: Bubble[];
  private bars: Bar[];
  private effects: Effects;
  /** Not where another one leads (grand/view.ts). */
  private guide: Guide | null;

  /** `arena`: one that is run elsewhere (grand/contest.ts). */
  constructor(made: Fought, level: Level, arena?: Arena, lent?: Lent) {
    this.arena = arena ?? new Arena(made, level);
    this.effects = new Effects(lent);
    this.guide = lent ? null : new Guide(this.arena.grid, this.arena.ground);
    const glow = new THREE.Color(this.arena.folk.colors[1]);
    this.figures = this.arena.beasts.map((b) => new Figure(b, glow));
    // (a 3D game draws the beasts smaller: the arena's scale, 1 otherwise; their bubbles and bars keep their size)
    for (const f of this.figures) f.body.scale.setScalar(this.arena.scale);
    this.bubbles = this.arena.beasts.map((b, i) => new Bubble(b, this.figures[i].tall));
    this.bars = this.arena.beasts.map((b, i) => new Bar(b, this.figures[i].tall));
    this.group.add(...this.figures.map((f) => f.body), ...this.bubbles.map((b) => b.sprite), ...this.bars.map((b) => b.group), this.effects.group);
    if (this.guide) this.group.add(this.guide.group);
  }
  /** `clock`: that of the dungeon, by which they appear. */
  draw(clock: number): void {
    for (const f of this.figures) f.update(clock);
    for (const b of this.bubbles) b.update();
    for (const b of this.bars) b.update();
    this.effects.draw(this.arena), this.leads();
  }
  /** To the nearest seal, then to the boss. */
  private leads(): void {
    const { guide, arena: { prey, ready, won, seals, beasts, time } } = this;
    if (!guide) return;
    guide.start();
    const shut = seals.filter((s) => !s.done), all = shut.length ? shut : beasts.filter((b) => b.role === "boss" && b.life > 0), far = (o: { x: number; y: number }) => Math.hypot(o.x - prey!.x, o.y - prey!.y);
    if (prey && ready && !won && all.length) {
      const { x, y, z } = all.reduce((a, b) => far(b) < far(a) ? b : a);
      guide.lead(prey, { look: "dungeon", ...(shut.length ? {} : { what: "boss" }), x, y, z: z + (shut.length ? 1.6 : 0.6) }, time);
    }
    guide.end();
  }
  dispose(): void {
    for (const f of this.figures) f.dispose();
    for (const b of this.bubbles) b.dispose();
    for (const b of this.bars) b.dispose();
    this.effects.dispose(), this.guide?.dispose();
  }
}
