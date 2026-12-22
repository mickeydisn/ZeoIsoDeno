/// <reference lib="dom" />
/** Voxel Rigger: the 3D scene, the character and the state the modules share. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/controls/OrbitControls.d.ts"
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  CAMERA,
  GRID,
  LIGHT,
} from "../../../../../libs/3d/character/constants.ts";
import type {
  AppearanceConfig,
  OverlayState,
  Pose,
} from "../../../../../libs/3d/character/types.ts";
import { buildCharacter } from "../../../../../libs/3d/character/buildCharacter.ts";
import { loadRaw } from "../../../../../libs/3d/character/pose.ts";
import { buildPresets } from "../../../../../libs/3d/character/presets.ts";
import { createStackState } from "../render/stackView.ts";
import { createFx } from "../render/fx.ts";
import { createSpecies } from "../../../../../libs/3d/character/species.ts";

export const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector(s) as T;

/** Write the live summary shown in a closed section's title. */
export const sum = (id: string, text: string) => {
  const el = document.getElementById(id);
  if (el && el.textContent !== text) el.textContent = text;
};

/** What changes while working: one object, read and written by every module. */
export const S = {
  cfg: null as unknown as AppearanceConfig,
  frames: [] as Pose[],
  presets: {} as ReturnType<typeof buildPresets>,
  cur: 0,
  playing: false,
  sel: null as string | null,
  lastSel: null as string | null,
  currentPreset: "Walk",
  /** Playback time, in frames. */
  playTime: 0,
  dragging: false,
  down: null as [number, number] | null,
  autoT: 0,
  sheetAnim: 0,
};

// ── scene bootstrap ──────────────────────────────────────────────
export const view = $("#view");

export const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
});

export const scene = new THREE.Scene();

export const cam = new THREE.PerspectiveCamera(
  CAMERA.FOV,
  1,
  CAMERA.NEAR,
  CAMERA.FAR,
);

export const target = new THREE.Vector3(...CAMERA.TARGET);

export const orbit = new OrbitControls(cam, renderer.domElement);

export const hemi = new THREE.HemisphereLight(
  LIGHT.HEMI_SKY,
  LIGHT.HEMI_GROUND,
  LIGHT.HEMI_INTENSITY,
);

export const sun = new THREE.DirectionalLight(LIGHT.SUN, LIGHT.SUN_INTENSITY);

export const lightTo = (c: THREE.Object3D) => {
  c.add(sun);
  c.add(sun.target);
};

export const helpers = new THREE.Group();

export const grid = new THREE.GridHelper(
  GRID.SIZE,
  GRID.DIVISIONS,
  GRID.COLOR_CENTER,
  GRID.COLOR_GRID,
);

// ── character ────────────────────────────────────────────────────
export const rig = buildCharacter(scene);

export const { joints, marks, stick, parts, jointNames: NAMES } = rig;

export const fxG = new THREE.Group();

export const species = createSpecies(rig, () => S.cfg.palette);

// ── state ────────────────────────────────────────────────────────
export const overlays: OverlayState = {
  stick: false,
  fx: false,
  jet: false,
  head: false,
  speed: false,
};

export const stackState = createStackState();

export const fx = createFx({
  world: rig.world,
  joints,
  names: NAMES,
  stick,
  fxG,
  overlays,
  getFrames: () => S.frames,
  getCfg: () => S.cfg,
});

export const load = (f: Pose) => {
  loadRaw(joints, NAMES, f);
  const i = S.frames.indexOf(f);
  if (i >= 0) fx.update(i);
};

export function showFx(f: Pose) {
  fx.update(Math.max(0, S.frames.indexOf(f)));
}

export function bindStage() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  view.appendChild(renderer.domElement);

  scene.add(cam);

  orbit.target.copy(target);

  scene.add(hemi);

  sun.position.set(...LIGHT.SUN_POSITION);

  lightTo(cam);

  scene.add(helpers);

  (grid.material as THREE.Material).transparent = true;

  (grid.material as THREE.Material).opacity = GRID.OPACITY;

  helpers.add(grid);

  scene.add(fxG);
}
