/** All the beasts of a dungeon on the screen: their figures, their emojis and what they do to the ground. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Arena, type Fought } from "./arena.ts";
import { Bar, Bubble, Effects, type Lent } from "./effects.ts";
import { Figure } from "./figure.ts";
import type { Level } from "./hero.ts";

export class Herd {
  readonly group = new THREE.Group();
  readonly arena: Arena;
  private figures: Figure[];
  private bubbles: Bubble[];
  private bars: Bar[];
  private effects: Effects;

  /** `arena`: one that is run elsewhere (grand/contest.ts). */
  constructor(made: Fought, level: Level, arena?: Arena, lent?: Lent) {
    this.arena = arena ?? new Arena(made, level);
    this.effects = new Effects(lent);
    const glow = new THREE.Color(this.arena.folk.colors[1]);
    this.figures = this.arena.beasts.map((b) => new Figure(b, glow));
    this.bubbles = this.arena.beasts.map((b, i) => new Bubble(b, this.figures[i].tall));
    this.bars = this.arena.beasts.map((b, i) => new Bar(b, this.figures[i].tall));
    this.group.add(...this.figures.map((f) => f.body), ...this.bubbles.map((b) => b.sprite), ...this.bars.map((b) => b.group), this.effects.group);
  }
  /** `clock`: that of the dungeon, by which they appear. */
  draw(clock: number): void {
    for (const f of this.figures) f.update(clock);
    for (const b of this.bubbles) b.update();
    for (const b of this.bars) b.update();
    this.effects.draw(this.arena);
  }
  dispose(): void {
    for (const f of this.figures) f.dispose();
    for (const b of this.bubbles) b.dispose();
    for (const b of this.bars) b.dispose();
    this.effects.dispose();
  }
}
