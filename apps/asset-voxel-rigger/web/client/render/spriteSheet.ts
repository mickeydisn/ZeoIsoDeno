/**
 * 8-direction × 4-frame transparent sprite sheet export.
 * Camera orbits the still character — the character never turns.
 */

// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { AZIMUTHS, D2R, SHEET } from "../../../../../libs/3d/character/constants.ts";
import type { Pose } from "../../../../../libs/3d/character/types.ts";
import { capture, loadRaw } from "../../../../../libs/3d/character/pose.ts";

export interface SpriteSheetResult {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

export function renderSpriteSheet(opts: {
  scene: THREE.Scene;
  joints: Record<string, THREE.Group>;
  names: string[];
  frames: Pose[];
  load: (f: Pose) => void;
  helpers: THREE.Group;
  marks: THREE.Mesh[];
  exportBackground: string | null;
  lightTo: (cam: THREE.Camera) => void;
  lightFrom: (cam: THREE.Camera) => void;
  /** Zoom (ortho px per unit); defaults to SHEET.SCALE */
  scale?: number;
}): SpriteSheetResult {
  const { TILE_W: W, TILE_H: H, ELEVATION } = SHEET;
  const S = opts.scale ?? SHEET.SCALE;
  const {
    scene,
    joints,
    names,
    frames,
    load,
    helpers,
    marks,
    exportBackground,
    lightTo,
    lightFrom,
  } = opts;

  const r = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  r.setPixelRatio(1);
  r.setSize(W, H);
  r.setClearColor(0x000000, 0);

  const oc = new THREE.OrthographicCamera(
    -W / 2 / S,
    W / 2 / S,
    // shift the frustum up so the character lands OFFSET_Y px lower in the tile
    (H / 2 + SHEET.OFFSET_Y) / S,
    (-H / 2 + SHEET.OFFSET_Y) / S,
    0.1,
    300,
  );
  scene.add(oc);
  lightTo(oc);

  const el = ELEVATION * D2R;
  const Tg = new THREE.Vector3(0, 12, 0);

  const cv = document.createElement("canvas");
  cv.width = W * 4;
  cv.height = H * 8;
  const x = cv.getContext("2d")!;

  if (exportBackground) {
    x.fillStyle = exportBackground;
    x.fillRect(0, 0, cv.width, cv.height);
  }

  const keep = capture(joints, names);
  helpers.visible = false;
  marks.forEach((m) => (m.visible = false));

  try {
    AZIMUTHS.forEach((a, row) => {
      const az = a * D2R;
      oc.position.set(
        Tg.x + Math.sin(az) * Math.cos(el) * 80,
        Tg.y + Math.sin(el) * 80,
        Tg.z + Math.cos(az) * Math.cos(el) * 80,
      );
      oc.lookAt(Tg);
      for (let f = 0; f < 4; f++) {
        load(frames[f]);
        r.render(scene, oc);
        x.drawImage(r.domElement, f * W, row * H);
      }
    });
  } finally {
    // dispose() alone leaves the GL context alive; browsers cap live
    // contexts (~16) and evict the oldest — i.e. the main viewport.
    r.dispose();
    r.forceContextLoss();
    scene.remove(oc);
    lightFrom(oc);
    helpers.visible = true;
    loadRaw(joints, names, keep);
  }

  return { canvas: cv, width: cv.width, height: cv.height };
}
