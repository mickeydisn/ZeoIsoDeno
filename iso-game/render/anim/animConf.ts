import { SpriteAnimConf } from "./spriteAnimator.ts";

/** Drawn frames each in-between direction is shown when a sprite turns more than 45°. */
export const DIR_TURN_FRAMES_PER_AXIS = 4;

/**
 * Player climb (handlers/game/handler/playerClimb.ts).
 * A step onto a tile higher by more than `lvlDiff` (raw tile lvl) is a climb:
 * the player is blocked at the tile edge and rises `lvlPerTick` raw lvl per
 * game frame (one draw tick) at base speed (PLAYER_SPEED), scaled by the
 * current move speed. Once at the top it steps onto the tile.
 * A key toward another direction while climbing makes the player fall back
 * down to its tile, `fallLvlPerTick` raw lvl per frame (same speed scaling).
 * A step down by more than `lvlDiff` is a fall too, at the same speed.
 */
export const PLAYER_CLIMB_CONF = {
  lvlDiff: 3,
  lvlPerTick: .5,
  fallLvlPerTick: .9,
};

/** Player animation (iso-config/asset-manager/perso-move.json, perso-emo.json). */
export const PLAYER_ANIM_CONF: SpriteAnimConf = {
  walk: { label: "perso-render_Walk", fps: 8 },
  climb: { label: "perso-render_Climb_jetpack", fps: 8 },
  fall: { label: "perso-render_Fall", fps: 8 },
  idle: { label: "perso-render_Idle", frame: 0 },
  emo: {
    group: "perso-render-emote",
    delayMs: 2_000,
    fps: 8,
    loops: 2,
    rotateChance: 1,
    rotateToward: "S",
  },
  turnFramesPerAxis: DIR_TURN_FRAMES_PER_AXIS,
  moveGraceMs: 100,
};
