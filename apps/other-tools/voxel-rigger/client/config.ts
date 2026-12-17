/**
 * Appearance config: loads config/appearance.json and applies to scene.
 */

import * as THREE from "three";
import type { AppearanceConfig } from "./types.ts";
import { ROLE_COLORS } from "./constants.ts";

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
  fx: { trail: "#ffffff", flame: "#fff6dc" },
  palette: Object.fromEntries(
    Object.entries(ROLE_COLORS).map(([k, v]) => [
      k,
      "#" + v.toString(16).padStart(6, "0"),
    ]),
  ),
  parts: {},
};

export async function loadAppearance(): Promise<AppearanceConfig> {
  try {
    const res = await fetch("./config/appearance.json");
    if (!res.ok) return structuredClone(DEFAULT);
    const data = await res.json();
    return { ...structuredClone(DEFAULT), ...data };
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
      fx: { trail: cfg.fx.trail, flame: cfg.fx.flame },
      palette: cfg.palette,
      parts: cfg.parts,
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
  flame: THREE.Group,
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
  const L = raw.light || {};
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
    if (raw.fx.flame) {
      cfg.fx.flame = raw.fx.flame;
      flame.children.forEach((m) => {
        if (m instanceof THREE.Mesh) {
          (m.material as THREE.MeshBasicMaterial).color.set(cfg.fx.flame);
        }
      });
    }
  }
  if (raw.palette) Object.assign(cfg.palette, raw.palette);
  if (raw.parts) cfg.parts = raw.parts;

  parts.forEach((m) => {
    const u = m.userData;
    const v = cfg.parts[u.part] || cfg.palette[u.role];
    if (v) (m.material as THREE.MeshLambertMaterial).color.set(v);
  });
}
