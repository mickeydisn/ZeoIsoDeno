/// <reference lib="dom" />
/**
 * Met les paramètres dans le moteur, tout de suite. Seule cette fonction touche la scène :
 * settings.ts ne sait rien de la page.
 */
import type { Scene3D } from "../scene.ts";
import { PRESETS, type Settings } from "./settings.ts";
import { setWoodStyle } from "./logPath.ts";

/** Le soleil du jeu (comme les curseurs de l'éditeur à l'ouverture). */
const SUN = { height: 40, turn: 135 };
/** Sensibilité de la souris à 100 % (comme le curseur de l'éditeur). */
const MOUSE = 25;

/**
 * `all` à faux : on ne règle que ce qui sert au jeu (zoom, vitesse, textes), sans toucher aux effets
 * que l'éditeur règle à la main (page sans `?jeu`).
 */
export function applySettings(s: Settings, scene: Scene3D, all: boolean): void {
  document.documentElement.style.setProperty("--zt", String(s.textScale));
  scene.fpsLimit = s.fps;
  setWoodStyle(s.wood);
  scene.player.top.speed = s.cameraSpeed;
  scene.player.opts.sensitivity = MOUSE * s.cameraSpeed;
  if (!all) return;
  const p = PRESETS[s.quality];
  scene.shadows = p.shadow > 0;
  if (p.shadow) scene.effects.setShadowOptions({ quality: p.shadow, ...SUN });
  scene.world.setOcclusion(p.occlusion, p.occlusionReach);
  scene.world.budget = p.plants;
  scene.setSharpness(p.sharpness);
  scene.brightness = s.brightness;
}
