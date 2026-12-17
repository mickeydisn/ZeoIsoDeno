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
  fx: {
    trail: "#ffffff",
    flame: "#fff6dc",
    flameCloudiness: 2.2,
    flameAngle: 25,
  },
  palette: Object.fromEntries(
    Object.entries(ROLE_COLORS).map(([k, v]) => [
      k,
      "#" + v.toString(16).padStart(6, "0"),
    ]),
  ),
  parts: {},
};

function finiteNumber(value: number, name: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new TypeError(`${name} must be a finite number`);
  }
  return parsed;
}

export async function loadAppearance(): Promise<AppearanceConfig> {
  try {
    const res = await fetch("./config/appearance.json");
    if (!res.ok) return structuredClone(DEFAULT);
    const data = await res.json();
    return {
      ...structuredClone(DEFAULT),
      ...data,
      fx: { ...DEFAULT.fx, ...data.fx },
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
        flame: cfg.fx.flame,
        flameCloudiness: cfg.fx.flameCloudiness,
        flameAngle: cfg.fx.flameAngle,
      },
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
    }
    if (raw.fx.flameCloudiness != null) {
      cfg.fx.flameCloudiness = THREE.MathUtils.clamp(
        finiteNumber(raw.fx.flameCloudiness, "fx.flameCloudiness"),
        0,
        3,
      );
    }
    if (raw.fx.flameAngle != null) {
      cfg.fx.flameAngle = THREE.MathUtils.clamp(
        finiteNumber(raw.fx.flameAngle, "fx.flameAngle"),
        0,
        60,
      );
    }
  }
  flame.rotation.x = THREE.MathUtils.degToRad(cfg.fx.flameAngle);
  flame.children.forEach((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const material = child.material as THREE.MeshBasicMaterial;
    material.color.set(cfg.fx.flame);
    if (!child.userData.cloudBaseScale) return;

    const [x, y, z] = child.userData.cloudBaseScale as [number, number, number];
    const cloudiness = cfg.fx.flameCloudiness;
    const size = 0.65 + cloudiness * 0.2;
    child.scale.set(x * size, y * size, z * size);
    material.opacity = child.userData.cloudBaseOpacity * cloudiness;
  });
  if (raw.palette) Object.assign(cfg.palette, raw.palette);
  if (raw.parts) cfg.parts = raw.parts;

  parts.forEach((m) => {
    const u = m.userData;
    const v = cfg.parts[u.part] || cfg.palette[u.role];
    if (v) (m.material as THREE.MeshLambertMaterial).color.set(v);
  });
}
