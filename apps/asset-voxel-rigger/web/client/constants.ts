/** All in-code constants for the Voxel Sprite Rigger */

export const D2R = Math.PI / 180;

/** Sprite sheet tile size */
export const SHEET = {
  TILE_W: 192,
  TILE_H: 224,
  SCALE: 5,
  /** Vertical shift (px, down) of the stack render inside each tile */
  OFFSET_Y: 20,
  /** Camera elevation for orthographic export (degrees) */
  ELEVATION: 28,
} as const;

/** 8 camera azimuths for the sprite sheet (degrees). Character never turns. */
export const AZIMUTHS = [180, -135, -90, -45, 0, 45, 90, 135] as const;

export const AZIMUTH_LABELS = [
  "Back",
  "Back 3/4",
  "Side",
  "Front 3/4",
  "Front",
  "Front 3/4 L",
  "Side L",
  "Back 3/4 L",
] as const;

/** Default orbit camera */
export const CAMERA = {
  FOV: 32,
  NEAR: 0.1,
  FAR: 500,
  TARGET: [0, 9, 0] as const,
  POSITION: [-32, 24, 46] as const,
  /** Default view elevation for snap buttons (degrees) */
  SNAP_ELEVATION: 33,
  /** Start zoom (> 1 = closer, 1 = default distance) */
  START_ZOOM: .5,
} as const;

/** Stack-render defaults */
export const STACK = {
  DEFINITION: 64,
  SLICES: 32,
  SCALE: 6,
  TILT: 35,
  MIN_DEF: 16,
  MAX_DEF: 128,
  MIN_SLICES: 8,
  MAX_SLICES: 64,
} as const;

/** Playback */
export const PLAYBACK = {
  DEFAULT_FPS: 6,
  MIN_FPS: 1,
  MAX_FPS: 12,
  FRAME_COUNT: 4,
} as const;

/** Joint mark (yellow selection spheres) */
export const MARK = {
  RADIUS: 0.5,
  COLOR: 0xffd23f,
  SELECTED_COLOR: 0xff5a36,
  OPACITY: 0.95,
} as const;

/** Grid helper */
export const GRID = {
  SIZE: 30,
  DIVISIONS: 15,
  COLOR_CENTER: 0x8a93a6,
  COLOR_GRID: 0xb8bfcc,
  OPACITY: 0.4,
} as const;

/** Transform gizmo */
export const GIZMO = {
  SIZE: 0.8,
  DEFAULT_MODE: "rotate" as const,
  SPACE: "local" as const,
} as const;

/** Lighting defaults (overridden by appearance.json) */
export const LIGHT = {
  HEMI_SKY: 0xffffff,
  HEMI_GROUND: 0x8d93a0,
  HEMI_INTENSITY: 0.9,
  SUN: 0xffffff,
  SUN_INTENSITY: 0.75,
  SUN_POSITION: [-4, 8, 6] as const,
} as const;

/** Default role → hex colors (mirrored in appearance.json palette) */
export const ROLE_COLORS: Record<string, number> = {
  skin: 0xfbd9b5,
  hair: 0xf98d66,
  orange: 0xe8921e,
  grey: 0xb5bac3,
  greyL: 0xd9dde3,
  dark: 0x3b404d,
  pack: 0xa9afba,
  eye: 0x4a2f2a,
  mouth: 0xb4574f,
  wood: 0x8a5a2b,
  trim: 0x555b6b,
};

/** Preset groups for the UI */
export const PRESET_GROUPS: [string, string[]][] = [
  [
    "Move",
    [
      "Walk",
      "Run",
      "Climb",
      "Climb jetpack",
      "Fall",
      "Idle",
      "Jump",
      "Crouch",
      "Sneak",
      "Fly",
      "Swim",
      "Dash",
      "Slide",
      "Roll",
      "Crawl",
      "Land",
      "Hang",
      "Tiptoe",
    ],
  ],
  [
    "Emote",
    [
      "Laugh",
      "Cry",
      "Angry",
      "Love",
      "Hello",
      "Point at you",
      "Sick",
      "Victory",
      "Shrug",
      "Dance",
      "Clap",
      "Bow",
      "Think",
      "Scared",
      "Salute",
      "Cheer",
      "Facepalm",
      "Flex",
      "Yawn",
      "Dizzy",
    ],
  ],
  [
    "Action",
    [
      "Attack vertical",
      "Attack horizontal",
      "Spin vertical",
      "Jab",
      "Mine",
      "Chop",
      "Plant",
      "Punch",
      "Block",
      "Dig",
      "Smash",
      "Lunge",
      "Fish",
      "Throw",
      "Cast",
      "Parry",
      "Launch",
      "Sweep",
      "Plunge",
      "Spin horizontal",
    ],
  ],
];

/** Action presets that show the stick prop */
export const STICK_PRESETS = new Set(
  PRESET_GROUPS[2][1].filter((k) => k !== "Punch"),
);

/** Presets that show jetpack flame */
export const FLAME_PRESETS = new Set(["Climb jetpack", "Fly"]);

/** Joint UI groups: [section label, [jointKey, displayLabel][]] */
export const JOINT_GROUPS: [string, [string, string][]][] = [
  ["Body", [["hips", "Hips"], ["waist", "Waist"], ["chest", "Chest"], [
    "pack",
    "Pack",
  ]]],
  ["Head", [["neck", "Neck"], ["head", "Head"], ["hairF", "Fringe"], [
    "hairB",
    "Back hair",
  ]]],
  ["Arm L", [["clavL", "Clavicle"], ["shL", "Shoulder"], ["elL", "Elbow"], [
    "wrL",
    "Wrist",
  ]]],
  ["Arm R", [["clavR", "Clavicle"], ["shR", "Shoulder"], ["elR", "Elbow"], [
    "wrR",
    "Wrist",
  ]]],
  ["Leg L", [["hpL", "Hip"], ["knL", "Knee"], ["anL", "Ankle"], [
    "toeL",
    "Toe",
  ]]],
  ["Leg R", [["hpR", "Hip"], ["knR", "Knee"], ["anR", "Ankle"], [
    "toeR",
    "Toe",
  ]]],
];

/** Theme CSS variables (light) */
export const THEME_LIGHT = {
  bg: "#eef0f3",
  panel: "#fff",
  ink: "#1d2330",
  mute: "#667085",
  line: "#d5d9e0",
  acc: "#e8721e",
  accInk: "#fff",
  chip: "#f3f4f7",
} as const;

/** Theme CSS variables (dark) */
export const THEME_DARK = {
  bg: "#171a22",
  panel: "#222733",
  ink: "#eceff5",
  mute: "#98a2b3",
  line: "#363d4d",
  acc: "#e8721e",
  accInk: "#fff",
  chip: "#2c3342",
} as const;
