/**
 * Appearance config: loads config/appearance.json and applies to scene.
 */

// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { AppearanceConfig } from "../../../../libs/3d/character/types.ts";
import { ROLE_COLORS } from "../../../../libs/3d/character/constants.ts";
import { applyStyles } from "../../../../libs/3d/character/partStyle.ts";

/** Default role → hex palette (a fresh copy each call) */
export function defaultPalette(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(ROLE_COLORS).map(([k, v]) => [
      k,
      "#" + v.toString(16).padStart(6, "0"),
    ]),
  );
}

const DEFAULT: AppearanceConfig = {
  background: null,
  exportBackground: null,
  fov: 32,
  light: {
    sky: "#ffffff",
    ground: "#8d93a0",
    skyIntensity: 0.9,
    sun: "#ffffff",
    sunIntensity: 0.75,
    sunPosition: [-4, 8, 6],
  },
  fx: {
    trail: "#ffffff",
    jet: {
      base: 4,
      gain: 2,
      size: 1.1,
      reach: 7,
      spread: 4.5,
      color: "#ffffff",
    },
    head: {
      mode: "spin",
      count: 6,
      radius: 4.6,
      height: 1.5,
      size: 0.7,
      trail: 3,
      turns: 1,
      color: "#ffffff",
    },
    speed: {
      joints: ["chest", "anL", "anR"],
      length: 12,
      width: 2.6,
      history: 1.5,
      segments: 10,
      taper: 0.8,
      opacity: 0.55,
      dir: [0, 0, -1],
      color: "#ffffff",
    },
  },
  palette: defaultPalette(),
  parts: {},
  styles: {},
  species: "Human",
};

export async function loadAppearance(): Promise<AppearanceConfig> {
  try {
    const res = await fetch("./config/appearance.json");
    if (!res.ok) return structuredClone(DEFAULT);
    const data = await res.json();
    return {
      ...structuredClone(DEFAULT),
      ...data,
      palette: { ...DEFAULT.palette, ...data.palette },
      fx: {
        ...DEFAULT.fx,
        ...data.fx,
        jet: { ...DEFAULT.fx.jet, ...data.fx?.jet },
        head: { ...DEFAULT.fx.head, ...data.fx?.head },
        speed: { ...DEFAULT.fx.speed, ...data.fx?.speed },
      },
    };
  } catch {
    return structuredClone(DEFAULT);
  }
}

export function dumpConfig(
  cfg: AppearanceConfig,
  cam: THREE.PerspectiveCamera,
  hemi: THREE.HemisphereLight,
  sun: THREE.DirectionalLight,
  parts: THREE.Mesh[],
): string {
  return JSON.stringify(
    {
      background: cfg.background,
      exportBackground: cfg.exportBackground,
      fov: cam.fov,
      light: {
        sky: "#" + hemi.color.getHexString(),
        ground: "#" + hemi.groundColor.getHexString(),
        skyIntensity: hemi.intensity,
        sun: "#" + sun.color.getHexString(),
        sunIntensity: sun.intensity,
        sunPosition: sun.position.toArray(),
      },
      fx: {
        trail: cfg.fx.trail,
        jet: cfg.fx.jet,
        head: cfg.fx.head,
        speed: cfg.fx.speed,
      },
      species: cfg.species,
      palette: cfg.palette,
      parts: cfg.parts,
      styles: cfg.styles,
      round: cfg.round,
      _ids: Object.fromEntries(
        parts.map((m) => [m.userData.part, m.userData.role]),
      ),
    },
    null,
    1,
  );
}

export function applyConfig(
  cfg: AppearanceConfig,
  raw: Partial<AppearanceConfig>,
  view: HTMLElement,
  cam: THREE.PerspectiveCamera,
  hemi: THREE.HemisphereLight,
  sun: THREE.DirectionalLight,
  parts: THREE.Mesh[],
): void {
  if ("background" in raw) {
    cfg.background = raw.background ?? null;
    view.style.background = cfg.background || "";
  }
  if ("exportBackground" in raw) {
    cfg.exportBackground = raw.exportBackground ?? null;
  }
  if (raw.fov) {
    cam.fov = +raw.fov;
    cam.updateProjectionMatrix();
  }
  const L: Partial<AppearanceConfig["light"]> = raw.light || {};
  if (L.sky) hemi.color.set(L.sky);
  if (L.ground) hemi.groundColor.set(L.ground);
  if (L.skyIntensity != null) hemi.intensity = +L.skyIntensity;
  if (L.sun) sun.color.set(L.sun);
  if (L.sunIntensity != null) sun.intensity = +L.sunIntensity;
  if (Array.isArray(L.sunPosition)) {
    sun.position.fromArray(L.sunPosition.map(Number));
  }
  if (raw.fx) {
    if (raw.fx.trail) cfg.fx.trail = raw.fx.trail;
    if (raw.fx.jet) Object.assign(cfg.fx.jet, raw.fx.jet);
    if (raw.fx.head) Object.assign(cfg.fx.head, raw.fx.head);
    if (raw.fx.speed) Object.assign(cfg.fx.speed, raw.fx.speed);
  }
  if (raw.palette) Object.assign(cfg.palette, raw.palette);
  if (raw.parts) cfg.parts = raw.parts;
  if (raw.styles) cfg.styles = raw.styles;
  if (raw.round != null) cfg.round = +raw.round;

  applyStyles(cfg, parts);
}
