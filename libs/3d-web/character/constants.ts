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
  // species roles (see libs/3d-web/character/species.ts)
  muzzle: 0xe8d5b5,
  nose: 0x2a2220,
  bone: 0xd8c9a8,
  shell: 0x5a7d3a,
  shellD: 0x3f5a2a,
  tail: 0xa06a3a,
  tailB: 0xf2e8d8,
  earIn: 0xd9a58e,
  // finer body roles: each defaults to its astronaut look (near-identical hex,
  // but unique so a mesh's role can be found from its color)
  belly: 0xb5bac2,
  sleeve: 0xb5bac4,
  glove: 0x3b404e,
  pad: 0xd9dde4,
  padD: 0x3b404c,
  // outfit roles (human characters, see libs/3d-web/character/species.ts)
  hat: 0xc0392b,
  cloth: 0xf4f4f4,
  accent: 0x2f6fb0,
  metal: 0xa7adb6,
  prop: 0x6b4a2e,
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
      "Backflip",
      "Skid",
      "Stumble",
      "Strafe",
      "Float",
      "Limp",
      "Backpedal",
      "Hop",
      "Skip",
      "March",
      "Waddle",
      "Sprint",
      "Leap",
      "Double jump",
      "Wall slide",
      "Climb down",
      "Tumble",
      "Moonwalk",
      "Hover",
      "Glide",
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
      "Idea",
      "Poisoned",
      "Breathe",
      "Nervous",
      "Sleepy",
      "Shy",
      "Excited",
      "Panic",
      "Thumbs up",
      "Peace",
      "Blow kiss",
      "Fist pump",
      "Proud",
      "Impatient",
      "Beckon",
      "Shush",
      "Sneeze",
      "Cough",
      "Shiver",
      "Mind blown",
      "Pout",
      "Tired",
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
      "Kick",
      "Hurt",
      "Die",
      "Get up",
      "Pickup",
      "Push",
      "Poke",
      "Bat swing",
      "Paddle",
      "Sweep floor",
      "Flag wave",
      "Conduct",
      "Lean on stick",
      "Aim",
      "Uppercut",
      "Roundhouse",
      "Dodge",
      "Pull",
      "Lift",
      "Duck",
    ],
  ],
];

/** Action presets performed without the stick prop */
export const NO_STICK_PRESETS = new Set([
  "Punch",
  "Kick",
  "Hurt",
  "Die",
  "Get up",
  "Pickup",
  "Push",
  "Uppercut",
  "Roundhouse",
  "Dodge",
  "Pull",
  "Lift",
  "Duck",
]);

/** Action presets that show the stick prop */
export const STICK_PRESETS = new Set(
  PRESET_GROUPS[2][1].filter((k) => !NO_STICK_PRESETS.has(k)),
);

/** Presets that emit jetpack fog */
export const JET_PRESETS = new Set([
  "Climb jetpack",
  "Fly",
  "Hover",
  "Glide",
]);

/** Head particle patterns (cfg.fx.head.mode) */
export const HEAD_PATTERNS = [
  "spin",
  "dizzy",
  "wiggle",
  "eight",
  "spiral",
  "rise",
  "sick",
  "poison",
  "idea",
  "breath",
  "sweat",
  "anger",
  "cry",
  "rain",
  "sparkle",
  "shock",
  "halo",
  "love",
  "thought",
] as const;

/** Presets that show head particles, with the pattern they use */
export const HEAD_PRESETS: Record<string, string> = {
  Dizzy: "dizzy",
  Cast: "spin",
  Angry: "anger",
  Scared: "sweat",
  Sick: "sick",
  Laugh: "sparkle",
  Think: "thought",
  Love: "love",
  Cheer: "sparkle",
  Victory: "halo",
  Yawn: "breath",
  Cry: "cry",
  Facepalm: "sweat",
  Idea: "idea",
  Poisoned: "poison",
  Breathe: "breath",
  Nervous: "sweat",
  Sleepy: "rise",
  Shy: "love",
  Excited: "sparkle",
  Panic: "shock",
  Hurt: "shock",
  Die: "halo",
  Stumble: "dizzy",
  Flex: "shock",
  Sneeze: "sick",
  Cough: "breath",
  Shiver: "breath",
  "Mind blown": "shock",
  Pout: "anger",
  Tired: "rise",
  Proud: "sparkle",
  "Thumbs up": "sparkle",
  "Blow kiss": "love",
  "Fist pump": "sparkle",
  Impatient: "sweat",
};

/** Presets that show the speed trail, with the joints it streams from */
export const SPEED_PRESETS: Record<string, string[]> = {
  Run: ["chest", "anL", "anR"],
  Dash: ["chest", "hips", "anL", "anR"],
  Slide: ["hips", "anL", "anR"],
  Fly: ["chest", "anL", "anR"],
  Roll: ["hips", "chest"],
  Fall: ["shL", "shR", "anL", "anR"],
  Jump: ["anL", "anR"],
  Swim: ["anL", "anR"],
  Crawl: ["anL", "anR"],
  Backflip: ["hips", "anL", "anR"],
  Skid: ["anL", "anR", "hips"],
  Strafe: ["anL", "anR"],
  Kick: ["anR", "toeR"],
  Stumble: ["chest"],
  Panic: ["chest"],
  Sprint: ["chest", "anL", "anR"],
  Leap: ["anL", "anR"],
  "Double jump": ["hips", "anL", "anR"],
  Tumble: ["hips", "chest"],
  Moonwalk: ["anL", "anR"],
  Glide: ["chest", "anL", "anR"],
  Uppercut: ["shR"],
  Roundhouse: ["anR", "toeR"],
  Dodge: ["chest"],
};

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
  ["Extras", [["earL", "Ear L"], ["earR", "Ear R"], ["tail1", "Tail 1"], [
    "tail2",
    "Tail 2",
  ], ["tail3", "Tail 3"]]],
];

/**
 * Part groups for the Parts panel: [id, label, joints whose meshes belong to it].
 * A group can be hidden, recolored, resized and rounded as a whole.
 */
export const PART_GROUPS: [string, string, string[]][] = [
  ["body", "Body", ["hips", "waist", "chest"]],
  ["pack", "Jetpack", ["pack"]],
  ["neck", "Neck", ["neck"]],
  ["head", "Head", ["head"]],
  ["hair", "Hair", ["hairF", "hairB"]],
  ["ears", "Ears", ["earL", "earR"]],
  ["tail", "Tail", ["tail1", "tail2", "tail3"]],
  ["armL", "Arm L", ["clavL", "shL", "elL", "wrL"]],
  ["armR", "Arm R", ["clavR", "shR", "elR", "wrR"]],
  ["legL", "Leg L", ["hpL", "knL", "anL", "toeL"]],
  ["legR", "Leg R", ["hpR", "knR", "anR", "toeR"]],
  ["stick", "Stick", ["stick"]],
];

/** Parts panel slider ranges */
export const PART_STYLE = {
  MIN_SCALE: 0.2,
  MAX_SCALE: 2.5,
} as const;
