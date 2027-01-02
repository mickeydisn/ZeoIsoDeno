/**
 * What lies on the three lanes, laid from the score bar after bar: each obstacle falls on an accent of the music, each coin is
 * a note of the melody. A way through is chosen first (`way`), and nothing is ever put on it that it does not pass; a rolling
 * train always leaves the lane beside it open. All places are beats along the line. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { BAR, type Level, type Note, Score } from "./score.ts";

export type Lane = -1 | 0 | 1;
export const LANES: readonly Lane[] = [-1, 0, 1];
/** Beats a jump and a slide last, and a change of lane. */
export const JUMP = 1.25, SLIDE = 1.1, MOVE = 0.3;
/** How high a jump goes, tiles. */
export const HIGH = 1.2;
/** Half the length of a gap, beats. */
export const GAP = 0.25;
/** crate: jumped; gap: jumped; gantry: slid under; train: left. */
export type ObstacleKind = "crate" | "gap" | "gantry" | "train";
export interface Obstacle { kind: ObstacleKind; lane: Lane; at: number; long: number; done: boolean }
export type Act = "jump" | "slide" | "left" | "right";
/** What an arrow on the roof asks for: `side`: left or right, whichever is open; `to`: the way it points. */
export interface Cue { at: number; lane: Lane; act: "jump" | "slide" | "side"; to: -1 | 0 | 1; of: Obstacle; answered: boolean }
export interface Coin { at: number; lane: Lane; up: number; note: Note; taken: boolean; told: boolean }
export type BonusKind = "magnet" | "shield" | "lights";
export interface Bonus { at: number; lane: Lane; kind: BonusKind; taken: boolean }
/** One bar of the line. */
export interface Piece { obstacles: Obstacle[]; cues: Cue[]; coins: Coin[]; bonuses: Bonus[]; way: { at: number; act: Act }[] }

/** How high a jump is, `u` of the way through it. */
export const arc = (u: number): number => u <= 0 || u >= 1 ? 0 : 4 * HIGH * u * (1 - u);
const LOW: Record<Level, number> = { easy: 0.35, normal: 0.6, hard: 0.85 };
/** Bars between two bonuses. */
const BONUS_EACH = 9;

export class Line {
  readonly score: Score;
  private pieces: Piece[] = [];
  private lane: Lane = 0;
  /** The last obstacle that is jumped or slid under, of the way and of each lane. */
  private last = -9;
  private lows = [-9, -9, -9];
  /** What was laid lately, to look back on. */
  private near: Obstacle[] = [];
  private next = 0;
  private path: { at: number; lane: Lane }[] = [{ at: -99, lane: 0 }];
  private jumps: number[] = [];

  constructor(readonly seed: number, readonly level: Level) {
    this.score = new Score(seed, level);
  }

  piece(n: number): Piece {
    // (the way of a bar depends on those before; its coins on what the next one asks for)
    while (this.next <= n) this.lay(this.next++);
    return this.pieces[n];
  }
  drop(n: number): void {
    if (n >= 0) delete this.pieces[n];
    this.score.drop(n);
  }

  private busy(lane: number, from: number, to: number): boolean {
    return this.near.some((o) => o.lane === lane && o.at < to && o.at + o.long > from);
  }
  /** Is there a lane beside `lane` that one may flee to at `at`? */
  private flees(lane: Lane, at: number): boolean {
    return LANES.some((l) => Math.abs(l - lane) === 1 && !this.busy(l, at - 1.2, at + 0.9));
  }
  /** Lays it, unless a train that comes there would then leave no way out. */
  private put(o: Obstacle): boolean {
    this.near.push(o);
    if (this.near.every((t) => t.kind !== "train" || Math.abs(t.at - o.at) > 6 || this.flees(t.lane, t.at))) return true;
    this.near.pop();
    return false;
  }

  private lay(n: number): void {
    const { score, level } = this, bar = score.bar(n), rng = subRng(this.seed, `metro line ${n} ${level}`), piece: Piece = { obstacles: [], cues: [], coins: [], bonuses: [], way: [] };
    this.near = this.near.filter((o) => o.at + o.long > n * BAR - 8);
    const give = (kind: ObstacleKind, lane: Lane, at: number, long = 0): boolean => {
      const o: Obstacle = { kind, lane, at, long, done: false }, low = kind !== "train";
      if (this.busy(lane, at - (low ? 0.6 : 1.5), at + Math.max(0.6, long + 0.6)) || (low && at - this.lows[lane + 1] < 1.9) || !this.put(o)) return false;
      if (low) this.lows[lane + 1] = at;
      else this.lows[lane + 1] = at + long - 1;
      piece.obstacles.push(o);
      const to = low ? 0 : LANES.find((l) => Math.abs(l - lane) === 1 && l === this.lane) ?? LANES.find((l) => Math.abs(l - lane) === 1 && !this.busy(l, at - 1.2, at + 0.9)) ?? 0;
      piece.cues.push({ at: at - 0.5, lane, act: kind === "train" ? "side" : kind === "gantry" ? "slide" : "jump", to: low ? 0 : Math.sign(to - lane) as -1 | 1, of: o, answered: false });
      return true;
    };
    for (const at of bar.accents) {
      const from = this.lane, cue = at - 0.5, sides = LANES.filter((l) => Math.abs(l - from) === 1 && !this.busy(l, cue - 0.6, at + 1.4));
      const lowOk = at - this.last >= 1.9, turn = sides.length > 0 && (!lowOk || rng() < 0.42);
      if (turn) {
        // up in the melody is to the right
        const rises = bar.melody.length > 1 && bar.melody[bar.melody.length - 1].midi > bar.melody[0].midi, to = sides.length > 1 && rises ? sides[1] : sides[Math.floor(rng() * sides.length)];
        this.lane = to;
        if (!give("train", from, at, 1.5 + Math.floor(rng() * 3))) { this.lane = from; continue; }
        piece.way.push({ at: cue, act: to > from ? "right" : "left" }), this.path.push({ at: cue + 0.1, lane: to });
        if (rng() < LOW[level] * 0.7) this.decoy(rng() < 0.5 ? "crate" : "gantry", at, rng, give);
      } else if (lowOk) {
        const r = rng(), kind: ObstacleKind = r < 0.36 ? "gantry" : r < 0.66 ? "gap" : "crate", lay = this.lows[from + 1];
        if (!give(kind, from, at)) { this.lows[from + 1] = lay; continue; }
        this.last = at, piece.way.push({ at: cue, act: kind === "gantry" ? "slide" : "jump" });
        if (kind !== "gantry") this.jumps.push(cue);
        // now and then all three lanes at once
        if (rng() < 0.3) for (const l of LANES) l !== from && give(kind, l, at);
        else if (rng() < LOW[level]) this.decoy(rng() < 0.4 ? "train" : kind === "gantry" ? "crate" : "gantry", at, rng, give);
      }
    }
    this.pieces[n] = piece;
    // the coins follow the way; the first accent of the next bar begins with it, its coins are laid after
    for (const note of bar.melody) {
      let lane: Lane = 0;
      for (const p of this.path) if (p.at <= note.at) lane = p.lane;
      const jump = this.jumps.find((j) => note.at > j && note.at < j + JUMP);
      piece.coins.push({ at: note.at, lane, up: jump === undefined ? 0 : arc((note.at - jump) / JUMP), note, taken: false, told: false });
    }
    if (n % BONUS_EACH === 5 && bar.section !== "turn") {
      const at = n * BAR + 2, kinds: BonusKind[] = ["magnet", "shield", "lights"], lane = [...this.path].reverse().find((p) => p.at <= at)!.lane, jump = this.jumps.find((j) => at > j && at < j + JUMP);
      if (jump === undefined) piece.bonuses.push({ at, lane, kind: kinds[Math.floor(rng() * 3)], taken: false });
    }
    if (this.path.length > 12) this.path.splice(0, this.path.length - 12);
    if (this.jumps.length > 12) this.jumps.splice(0, this.jumps.length - 12);
  }
  /** Something on a lane beside the way. */
  private decoy(kind: ObstacleKind, at: number, rng: () => number, give: (kind: ObstacleKind, lane: Lane, at: number, long?: number) => boolean): void {
    const free = LANES.filter((l) => l !== this.lane && !this.busy(l, at - 1.5, at + 1.5));
    if (free.length) give(kind, free[Math.floor(rng() * free.length)], at, kind === "train" ? 1.5 + Math.floor(rng() * 3) : 0);
  }
}
