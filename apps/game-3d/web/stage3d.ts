/// <reference lib="dom" />
/**
 * The 3D scene as the menus see it (libs/web/gameUi/stage.ts), with the player's settings put into it.
 * The look comes from the render config; the quality the player chose only says how much of it the machine draws.
 */
import type { RenderConf } from "../../../libs/3d/renderConf.ts";
import type { GameStage } from "../../../libs/web/gameUi/stage.ts";
import { PRESETS, type Quality, type Settings } from "../../../libs/web/gameUi/settings.ts";
import { applyEffects } from "@iso-game/3d/render.ts";
import type { Scene3D } from "@iso-game/3d/scene.ts";
import { setWoodStyle } from "./logPath.ts";

/** Mouse sensitivity at 100 %. */
const MOUSE = 25;
/** Longest wait for the shaders once the ground is drawn, before the game is shown anyway. */
const SHADER_WAIT_MS = 6000;

/** The render config drawn at the player's quality. The occlusion keeps the config's strength, as a share of the usual one. */
export function atQuality(c: RenderConf, quality: Quality): RenderConf {
  const p = PRESETS[quality];
  return {
    ...c,
    detail: p.plants,
    shadow: { ...c.shadow, on: c.shadow.on && p.shadow > 0, quality: p.shadow || c.shadow.quality },
    occlusion: { on: c.occlusion.on && p.occlusion > 0, strength: Math.min(1, p.occlusion * c.occlusion.strength / PRESETS.moyenne.occlusion), reach: p.occlusionReach },
  };
}

/** `render`: the config now (it is read after the page has started). */
export function stage3d(scene: Scene3D, render: () => RenderConf): GameStage {
  /** When the ground was first all there. */
  let drawnAt = 0;
  return {
    get mode() {
      return scene.mode;
    },
    get busy() {
      return scene.busy;
    },
    get spin() {
      return scene.spin;
    },
    set spin(on) {
      scene.spin = on;
    },
    get paused() {
      return scene.paused;
    },
    set paused(on) {
      scene.paused = on;
    },
    gpuName: () => scene.gpuName(),
    loading() {
      const { ready, total } = scene.world.progress();
      // the shaders in view count too, so the bar moves while the graphics card works
      const linking = scene.shaders.pending(), asked = scene.shaders.asked();
      const drawn = scene.world.ready && !!scene.world.centre;
      if (drawn) drawnAt ||= performance.now();
      // past this wait, what is missing shows up in the game
      const done = drawn && (!linking || performance.now() - drawnAt > SHADER_WAIT_MS);
      return { ready: ready + asked - linking, total: total + asked, done };
    },
    play: () => scene.play(),
    leave: () => scene.leave(),
    release: () => scene.player.release(),
    zoom: (px) => void (scene.player.top.px = px),
    apply(s: Settings) {
      document.documentElement.style.setProperty("--zt", String(s.textScale));
      scene.fpsLimit = s.fps;
      setWoodStyle(s.wood);
      scene.player.top.speed = s.cameraSpeed;
      scene.player.opts.sensitivity = MOUSE * s.cameraSpeed;
      applyEffects(scene, atQuality(render(), s.quality));
      scene.setSharpness(p(s).sharpness);
      scene.brightness = s.brightness;
    },
  };
}

const p = (s: Settings) => PRESETS[s.quality];
