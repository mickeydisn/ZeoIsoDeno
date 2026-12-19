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

/** Jetpack fog settings */
export interface JetCfg {
  base: number;
  gain: number;
  size: number;
  reach: number;
  spread: number;
  color: string;
}

/** Head particle settings (mode = pattern name, see HEAD_PATTERNS) */
export interface HeadCfg {
  mode: string;
  count: number;
  radius: number;
  height: number;
  size: number;
  trail: number;
  turns: number;
  color: string;
}

/** Speed trail settings (joints = rig joint names the trail streams from) */
export interface SpeedCfg {
  joints: string[];
  length: number;
  width: number;
  history: number;
  segments: number;
  taper: number;
  opacity: number;
  dir: Vec3;
  color: string;
}

/** Look of a part group (key = group id) or of one part (key = part id, e.g. "head.3") */
export interface PartStyle {
  /** false hides it (default: shown) */
  visible?: boolean;
  /** Color override (hex) */
  color?: string;
  /** Size multiplier (a group scales its parts around the joint) */
  scale?: number;
  /** Edge rounding, 0 (sharp) to 1 (fully round) */
  round?: number;
}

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
    jet: JetCfg;
    head: HeadCfg;
    speed: SpeedCfg;
  };
  palette: Record<string, string>;
  parts: Record<string, string>;
  /** Part groups / single parts: visibility, color, size, round edges */
  styles: Record<string, PartStyle>;
  /** Default edge rounding of all parts (0-1); a species sets it, styles override it */
  round?: number;
  /** Character species (see libs/3d-web/character/species.ts), e.g. "Fox" */
  species: string;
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
  jet: boolean;
  head: boolean;
  speed: boolean;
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
  /** Edge rounding radius (0 = sharp box) */
  r: number;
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
