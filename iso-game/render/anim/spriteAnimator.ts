/**
 * Sprite animation state machine, for any moving sprite (player now,
 * entities later: each owns one SpriteAnimator with its own SpriteAnimConf).
 *
 * The frames come from "anim" asset groups (iso-config/asset-manager, imgType
 * "anim"): asset `<label>_<DIR>_<frame>`, DIR in ASSET_DIRS_ANIM, frame in
 * [0, ASSET_ANIM_FRAMES).
 *
 * States:
 *  - walk:  moving, `walk.label` at `walk.fps`;
 *  - climb: `climbing` (blocked on a step, rising), `climb.label` looping;
 *  - fall:  `falling` (dropping down a step), `fall.label` looping;
 *  - idle:  still, frame `idle.frame` of `idle.label`;
 *  - emo:   still for `emo.delayMs`: a random label of the group `emo.group`
 *           plays `emo.loops` times, then idle again (and so on). Each emo
 *           may also turn the sprite 45° toward `emo.rotateToward`
 *           (`emo.rotateChance`).
 *
 * The displayed direction turns through every axis in between when it
 * changes by more than 45° (DirectionTurner, `turnFramesPerAxis`).
 */
import { ASSET_ANIM_FRAMES } from "@iso-engine/config/paths.ts";
import { DirectionTurner, dirStepToward } from "../../world/entity/directionTurner.ts";

export type SpriteAnimConf = {
  walk: { label: string; fps: number };
  /** Played (looping) while the input says `climbing`. */
  climb: { label: string; fps: number };
  /** Played (looping) while the input says `falling`. */
  fall: { label: string; fps: number };
  idle: { label: string; frame: number };
  emo: {
    /** Asset group whose labels are picked at random. */
    group: string;
    /** Still time before an emo starts (and between two emos). */
    delayMs: number;
    fps: number;
    loops: number;
    /** 0..1: chance that an emo also turns the sprite 45° toward rotateToward. */
    rotateChance: number;
    /** Direction the idle turns go to ("S": facing the camera). */
    rotateToward: string;
  };
  /** Drawn frames each in-between direction is shown during a turn > 45°. */
  turnFramesPerAxis: number;
  /** Time after the last position change during which the sprite still walks. */
  moveGraceMs: number;
};

export type SpriteAnimInput = {
  /** ms (performance.now()). */
  now: number;
  /** Float world position. */
  x: number;
  y: number;
  /** Facing direction while moving (one of ASSET_DIRS_ANIM). */
  dir: string;
  /** True while the sprite climbs a step (position frozen, rising). */
  climbing?: boolean;
  /** True while the sprite falls down a step (rising back to 0). */
  falling?: boolean;
  /** Labels of an asset group (for the random emo). */
  labelsOf?: (group: string) => string[];
};

type AnimMode = "idle" | "walk" | "climb" | "fall" | "emo";

export class SpriteAnimator {
  private mode: AnimMode = "idle";
  private animStart = 0;
  private idleSince = -1;
  private lastMoveAt = -Infinity;
  private lastX = NaN;
  private lastY = NaN;
  private emoLabel = "";
  private emoEnd = 0;
  /** Direction set by an emo, kept until the sprite moves. */
  private facing: string | null = null;
  private turner: DirectionTurner;

  constructor(public conf: SpriteAnimConf) {
    this.turner = new DirectionTurner(conf.turnFramesPerAxis);
  }

  /** The asset key to draw now (call once per drawn frame). */
  update(input: SpriteAnimInput): string {
    const [label, dir, frame] = this.pick(input);
    return frameKey(label, this.turner.update(dir), frame);
  }

  /** Label, wanted direction and frame for now. */
  private pick(input: SpriteAnimInput): [string, string, number] {
    const { now, x, y, dir } = input;
    if (this.idleSince < 0) this.idleSince = now;

    if (x !== this.lastX || y !== this.lastY) {
      if (!Number.isNaN(this.lastX)) this.lastMoveAt = now;
      this.lastX = x;
      this.lastY = y;
    }
    if (input.falling) return this.updateMoving(now, dir, "fall");
    if (input.climbing) return this.updateMoving(now, dir, "climb");

    const moving = now - this.lastMoveAt <= this.conf.moveGraceMs;
    if (moving) return this.updateMoving(now, dir, "walk");
    return this.updateStill(now, dir, input.labelsOf);
  }

  private updateMoving(
    now: number,
    dir: string,
    mode: "walk" | "climb" | "fall",
  ): [string, string, number] {
    this.setMode(mode, now);
    this.facing = null;
    this.idleSince = now;

    const { label, fps } = this.conf[mode];
    return [label, dir, this.frameAt(now, fps)];
  }

  private updateStill(
    now: number,
    dir: string,
    labelsOf?: (group: string) => string[],
  ): [string, string, number] {
    if (this.mode === "walk" || this.mode === "climb" || this.mode === "fall") {
      this.setMode("idle", now);
      this.idleSince = now;
    }
    const facing = this.facing ?? dir;

    if (this.mode === "emo") {
      if (now < this.emoEnd) {
        return [this.emoLabel, facing, this.frameAt(now, this.conf.emo.fps)];
      }
      this.setMode("idle", now);
      this.idleSince = now;
    }

    if (now - this.idleSince >= this.conf.emo.delayMs) {
      this.idleSince = now;
      const labels = labelsOf?.(this.conf.emo.group) ?? [];
      if (labels.length > 0) {
        const emo = this.conf.emo;
        this.emoLabel = labels[Math.floor(Math.random() * labels.length)];
        this.setMode("emo", now);
        this.emoEnd = now + emo.loops * ASSET_ANIM_FRAMES * 1000 / emo.fps;
        if (Math.random() < emo.rotateChance) {
          this.facing = dirStepToward(facing, emo.rotateToward);
        }
        return [this.emoLabel, this.facing ?? dir, 0];
      }
    }
    return [this.conf.idle.label, facing, this.conf.idle.frame];
  }

  private setMode(mode: AnimMode, now: number) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.animStart = now;
  }

  private frameAt(now: number, fps: number): number {
    return Math.floor((now - this.animStart) / 1000 * fps) % ASSET_ANIM_FRAMES;
  }
}

/** Asset key of one frame: `<label>_<DIR>_<frame>`. */
export const frameKey = (label: string, dir: string, frame: number): string =>
  `${label}_${dir}_${frame}`;

/** Labels of the asset group `group`, from a loader's config list. */
export const groupLabels = (
  assetList: { group: string; images: { label: string }[] }[] | undefined,
  group: string,
): string[] =>
  (assetList ?? [])
    .filter((g) => g.group === group)
    .flatMap((g) => g.images.map((im) => im.label));
