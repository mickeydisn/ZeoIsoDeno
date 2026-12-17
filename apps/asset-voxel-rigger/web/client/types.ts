/** Shared types for the Voxel Sprite Rigger */

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

/** Per-joint capture: position + quaternion */
export interface JointState {
  p: Vec3;
  q: Quat;
}

/** Full pose = map of joint name → JointState */
export type Pose = Record<string, JointState>;

/** Compact pose definition used by preset builders (degrees or raw radians after Q()) */
export type PoseDef = Record<string, number | Vec3> & {
  dy?: number;
  dz?: number;
};

/** Appearance config (matches config/appearance.json) */
export interface AppearanceConfig {
  background: string | null;
  exportBackground: string | null;
  fov: number;
  light: {
    sky: string;
    ground: string;
    skyIntensity: number;
    sun: string;
    sunIntensity: number;
    sunPosition: Vec3;
  };
  fx: {
    trail: string;
    flame: string;
    flameCloudiness: number;
    flameAngle: number;
  };
  palette: Record<string, string>;
  parts: Record<string, string>;
}

/** Stack-render runtime state */
export interface StackState {
  D: number;
  N: number;
  sc: number;
  el: number;
  on: boolean;
  dirty: boolean;
  prog: number;
}

/** Overlay toggles */
export interface OverlayState {
  stick: boolean;
  fx: boolean;
  flame: boolean;
}

/** Baked slice data for one frame */
export interface BakedSlices {
  slices: HTMLCanvasElement[][];
  N: number;
  E: number;
  ymin: number;
  ymax: number;
}

/** Mesh box descriptor used by the stack baker */
export interface BoxDesc {
  iv: number[];
  e: number[];
  hx: number;
  hy: number;
  hz: number;
  c: [number, number, number];
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

export type TransformMode = "rotate" | "translate";
export type PresetFactory = () => Pose[];
