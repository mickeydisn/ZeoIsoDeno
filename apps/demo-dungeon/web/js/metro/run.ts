/**
 * The rules of « Dernier métro »: one run along the line (line.ts). All goes by beats; the clock is that of the music, told by
 * `step`. No picture, no sound, no clock of its own: what happens is told in `events`. Pure.
 */
import { type Act, arc, type Bonus, type BonusKind, type Coin, type Cue, GAP, JUMP, type Lane, LANES, Line, MOVE, type Obstacle, type Piece, SLIDE } from "./line.ts";
import { AGE_BEATS, BAR, beatAt, bpmAt, type Level, secondsAt, TILES_OF } from "./score.ts";

/** Seconds from the beat: a perfect act, a good one. Beats within which a second stumble ends the run. */
const EXACT: Record<Level, number> = { easy: 0.125, normal: 0.1, hard: 0.085 }, GOOD = 0.21, AGAIN = 9;
/** Beats one is safe after a stumble or a shield; bonuses last. */
const SAFE = 1.6;
export const LASTS = 16;
/** Perfects for one more on the multiplier, and the most it goes to. */
const EACH = 3;
export const TOP = 8;
/** An act a little too early waits for the ground, this many beats at most; before the ground, a slide comes down at once. */
const WAITS = 0.55, DIVE = 0.14;
/** Beats of the line kept behind, and laid ahead. */
const BEHIND = 8, AHEAD = 32;

export type Happening =
  | { what: "act"; act: Act }
  | { what: "land" }
  | { what: "perfect" | "good"; cue: Cue; chain: number }
  | { what: "coin"; coin: Coin }
  | { what: "bonus"; kind: BonusKind }
  | { what: "stumble" | "shield" | "end"; of: Obstacle | null }
  | { what: "age"; n: number }
  | { what: "more"; times: number };

export class Run {
  readonly line: Line;
  /** Seconds and beats since the start of the music. */
  time = 0;
  beat = 0;
  /** The lane one goes to, and where one is between two. */
  lane: Lane = 0;
  x = 0;
  private from = 0;
  private moved = -9;
  /** Beats at which the jump and the slide began; -9: none. */
  jumped = -9;
  slid = -9;
  private hold: { act: Act; at: number } | null = null;
  over = false;
  /** Beat of the last stumble, and until which nothing hurts. */
  stumbled = -99;
  safe = -9;
  score = 0;
  coins = 0;
  perfects = 0;
  chain = 0;
  best = 0;
  times = 1;
  private gauge = 0;
  magnet = -9;
  lights = -9;
  shield = false;
  events: Happening[] = [];
  /** What is about: the pieces from behind to ahead, in their order. */
  pieces: Piece[] = [];
  private first = 0;
  private laid = 0;

  constructor(readonly seed: number, readonly level: Level) {
    this.line = new Line(seed, level);
    this.lay();
  }
  /** How high the feet are. */
  get z(): number {
    return arc((this.beat - this.jumped) / JUMP);
  }
  get aloft(): boolean {
    return this.beat - this.jumped < JUMP;
  }
  get sliding(): boolean {
    return this.beat - this.slid < SLIDE;
  }
  get tiles(): number {
    return Math.max(0, this.beat) * TILES_OF[this.level];
  }
  /** 0 to 1: how lit the town is. */
  get lit(): number {
    return this.beat < this.lights ? 1 : Math.min(1, 0.3 + 0.1 * (this.times - 1));
  }
  /** Share of the way to the next times. */
  get full(): number {
    return this.times >= TOP ? 1 : this.gauge / EACH;
  }

  private lay(): void {
    while (this.laid * BAR < this.beat + AHEAD) this.pieces.push(this.line.piece(this.laid++));
    while ((this.first + 1) * BAR < this.beat - BEHIND) this.pieces.shift(), this.line.drop(this.first++);
  }
  private seconds(beats: number): number {
    return beats * 60 / bpmAt(this.level, this.beat);
  }

  /** Something is asked at a beat (that of the touch: now by default). */
  act(act: Act, at = this.beat): void {
    if (this.over) return;
    const aside = act === "left" || act === "right";
    if (act === "jump" && this.aloft) { if (this.jumped + JUMP - this.beat < WAITS) this.hold = { act, at }; return; }
    if (aside && !LANES.includes(this.lane + (act === "left" ? -1 : 1) as Lane)) return;
    this.judge(act, at);
    this.does(act);
  }
  private does(act: Act): void {
    const { beat } = this;
    if (act === "jump") this.jumped = beat, this.slid = -9;
    else if (act === "slide") {
      // from the air one comes down at once
      if (this.aloft) this.jumped = -9;
      this.slid = beat;
    } else this.from = this.x, this.lane = this.lane + (act === "left" ? -1 : 1) as Lane, this.moved = beat;
    this.events.push({ what: "act", act });
  }
  /** On the arrow, on the beat? */
  private judge(act: Act, at: number): void {
    const kind = act === "left" || act === "right" ? "side" : act;
    let cue: Cue | null = null, off = GOOD;
    for (const p of this.pieces) for (const c of p.cues) {
      const d = Math.abs(this.seconds(c.at - at));
      if (!c.answered && c.act === kind && c.lane === this.lane && d < off) cue = c, off = d;
    }
    if (!cue) return;
    cue.answered = true, this.best = Math.max(this.best, ++this.chain);
    const exact = off <= EXACT[this.level];
    this.score += (exact ? 50 : 20) * this.worth;
    if (exact) {
      this.perfects++;
      if (this.times < TOP && ++this.gauge >= EACH) this.gauge = 0, this.events.push({ what: "more", times: ++this.times });
    }
    this.events.push({ what: exact ? "perfect" : "good", cue, chain: this.chain });
  }
  private get worth(): number {
    return this.times * (this.beat < this.lights ? 2 : 1);
  }

  /** `dt` seconds later. */
  step(dt: number): void {
    // (never more than a sixtieth of a second at once: nothing is jumped over)
    for (let left = Math.min(dt, 1); left > 1e-6 && !this.over; left -= 1 / 60) this.small(Math.min(left, 1 / 60));
  }
  private small(dt: number): void {
    const was = this.beat, wasLane = Math.round(this.x), flew = this.aloft;
    this.time += dt;
    const now = this.beat = beatAt(this.level, this.time);
    this.lay();
    const u = Math.min(1, (now - this.moved) / MOVE);
    this.x = this.from + (this.lane - this.from) * (1 - (1 - u) ** 2);
    if (now >= 0) this.score += (now - Math.max(0, was)) * 10 * this.worth;
    if (flew && !this.aloft) {
      this.events.push({ what: "land" });
      const { hold } = this;
      this.hold = null;
      if (hold && now - hold.at < WAITS + 0.1) this.judge(hold.act, now), this.does(hold.act);
    }
    if (now > 0 && Math.floor(now / AGE_BEATS) > Math.floor(Math.max(0, was) / AGE_BEATS)) this.events.push({ what: "age", n: Math.floor(now / AGE_BEATS) });
    const on = Math.round(this.x) as Lane;
    for (const p of this.pieces) {
      for (const c of p.coins) if (!c.taken && now >= c.at && was < c.at + 0.12 && this.reaches(c, 0.9)) c.taken = true, this.coins++, this.score += 5 * this.worth, this.events.push({ what: "coin", coin: c });
      for (const b of p.bonuses) if (!b.taken && now >= b.at - 0.1 && was < b.at + 0.1 && b.lane === on) this.take(b);
      for (const o of p.obstacles) if (!o.done && !this.over) this.meets(o, was, now, on, wasLane);
    }
  }
  /** Will this coin be taken, as things go? For the sound, that must know a little before. */
  takes(c: Coin): boolean {
    return !this.over && this.reaches(c, 1.05);
  }
  private reaches(c: Coin, high: number): boolean {
    if (this.beat < this.magnet) return true;
    const z = arc((c.at - this.jumped) / JUMP);
    return (c.lane === this.lane || Math.abs(this.x - c.lane) < 0.55) && Math.abs(z - c.up) < high;
  }
  private take(b: Bonus): void {
    b.taken = true, this.score += 50 * this.worth;
    if (b.kind === "shield") this.shield = true;
    else this[b.kind] = this.beat + LASTS;
    this.events.push({ what: "bonus", kind: b.kind });
  }
  private meets(o: Obstacle, was: number, now: number, on: Lane, before: number): void {
    const half = o.kind === "gap" ? GAP : o.kind === "crate" ? 0.09 : o.kind === "gantry" ? 0.05 : 0, from = o.at - half, to = o.at + o.long + half;
    if (now < from || was > to) { if (was > to) o.done = true; return; }
    if (o.lane !== on || now < this.safe) return;
    const { z } = this, dives = this.sliding && now - this.slid >= 0;
    if (o.kind === "crate" && z > 0.28) return;
    // (the edge is kind: one that jumps just there still goes over)
    if (o.kind === "gap" && (this.aloft || now < from + DIVE)) return;
    if (o.kind === "gantry" && dives) return;
    this.hurt(o, before !== on || (o.kind === "train" && was > o.at + 0.1));
  }
  private hurt(o: Obstacle, side: boolean): void {
    const { level, beat } = this, low = o.kind !== "train";
    o.done = low;
    this.safe = beat + SAFE;
    if (this.shield) { this.shield = false, o.done = true, this.events.push({ what: "shield", of: o }); return; }
    // one was on the way out: only its side is touched
    const leaves = Math.abs(this.x - this.lane) > 0.05 && this.lane !== o.lane, mild = side || leaves || (low && level === "easy") || (o.kind === "crate" && level === "normal");
    if (!mild || beat - this.stumbled < AGAIN) { this.over = true, this.events.push({ what: "end", of: o }); return; }
    this.stumbled = beat, this.chain = this.gauge = 0, this.times = Math.max(1, Math.ceil(this.times / 2));
    // thrown back to where one came from
    if (!low && this.lane === o.lane) this.lane = this.back(o), this.from = this.x, this.moved = beat;
    if (o.kind === "gap") this.jumped = beat;
    this.events.push({ what: "stumble", of: o });
  }
  private back(o: Obstacle): Lane {
    const open = (l: Lane) => !this.pieces.some((p) => p.obstacles.some((q) => q.kind === "train" && q.lane === l && q.at < this.beat + 1 && q.at + q.long > this.beat));
    const near = LANES.filter((l) => Math.abs(l - o.lane) === 1);
    return near.filter(open).sort((a, b) => Math.abs(a - this.from) - Math.abs(b - this.from))[0] ?? near[0];
  }
  /** Seconds of a beat of the music. */
  timeOf(beat: number): number {
    return secondsAt(this.level, beat);
  }
}
