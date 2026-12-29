/** All the beasts of a dungeon on the screen: their figures, their emojis and what they do to the ground. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Packed } from "../pack.ts";
import { Arena } from "./arena.ts";
import { Bar, Bubble, Effects } from "./effects.ts";
import { Figure } from "./figure.ts";
import type { Level } from "./hero.ts";

export class Herd {
  readonly group = new THREE.Group();
  readonly arena: Arena;
  private figures: Figure[];
  private bubbles: Bubble[];
  private bars: Bar[];
  private effects = new Effects();

  constructor(made: Packed, level: Level) {
    this.arena = new Arena(made, level);
    const glow = new THREE.Color(this.arena.folk.colors[1]);
    this.figures = this.arena.beasts.map((b) => new Figure(b, glow));
    this.bubbles = this.figures.map((f) => new Bubble(f.beast, f.tall));
    this.bars = this.figures.map((f) => new Bar(f.beast, f.tall));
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
