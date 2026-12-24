/** Puts a render config (libs/3d/renderConf.ts) into the scene: the shape of the ground, then light and effects. */
import type { RenderConf } from "../../libs/3d/renderConf.ts";
import type { Scene3D } from "./scene.ts";

/** What needs the ground to be drawn again. */
export function applyGround(scene: Scene3D, c: RenderConf): void {
  scene.world.setMode(c.ground);
  scene.world.redraw(c.height, c.plants, c.mountains);
}

/** Light, wind, mist, colours. The occlusion redraws the ground only when it changed. */
export function applyEffects(scene: Scene3D, c: RenderConf): void {
  const { world, effects } = scene;
  world.budget = c.detail;
  effects.setShadowOptions({ quality: c.shadow.quality, height: c.shadow.sunHeight, turn: c.shadow.sunTurn });
  scene.shadows = c.shadow.on;
  world.setOcclusion(c.occlusion.on ? c.occlusion.strength : 0, c.occlusion.reach);
  effects.grading = c.grading.on;
  effects.setGrade({ saturation: c.grading.saturation, contrast: c.grading.contrast, warmth: c.grading.warmth, vignette: c.grading.vignette });
  world.setWind(c.wind.on ? c.wind.strength : 0);
  world.setMist(c.mist.on);
  world.setGroundGrain(c.grain.on ? c.grain.strength : 0);
  scene.weather.on = c.weather.on;
  scene.lights.on = c.lights.on;
}
