/**
 * Species system: turns the base astronaut into an animal character by
 * recolouring the base roles and adding modular voxel parts (ears, snout,
 * tail, antlers, shell...). Extra joints (earL/earR, tail1-3) are animated by
 * `decorate()` so every preset gets a free tail / ear sway.
 */

// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { CharacterRig } from "./buildCharacter.ts";
import type { Pose, Quat, Vec3 } from "./types.ts";
import { sculptMeshes, skeletonOf } from "./sculpt/load.ts";
import type { SculptData } from "./sculpt/load.ts";
import { ASTRONAUT_HEIGHT, ASTRONAUT_PALETTE, ASTRONAUT_SKELETON, buildAstronaut } from "./astronaut.ts";
import type { AstronautBuild, AstronautContext } from "./astronaut.ts";
import { MAN } from "./sculpt/man.data.ts";
import { WOMAN } from "./sculpt/woman.data.ts";

type OutfitItem =
  | "cap"
  | "beanie"
  | "headband"
  | "ponytail"
  | "mohawk"
  | "beard"
  | "beardLong"
  | "glasses"
  | "headphones"
  | "hood"
  | "helmet"
  | "robe"
  | "coat"
  | "shirtTie"
  | "apron"
  | "toolbelt"
  | "hammer"
  | "studs"
  | "guitar"
  | "cape"
  | "staff"
  | "briefcase"
  | "tray"
  | "shield"
  | "dagger"
  | "tablet";

type EarKind = "round" | "point" | "long" | "small" | "tuft";

interface TailSeg {
  len: number;
  w: number;
  h: number;
  /** vertical offset of this segment's joint (curls the tail up/down) */
  lift: number;
  /** one band per role along the segment (ringed tails use two roles) */
  roles: string[];
}

export interface SpeciesDef {
  /** Overrides on top of the default palette (role → hex) */
  palette: Record<string, string>;
  ears?: { kind: EarKind; role: string; scale: number };
  snout?: { len: number; w: number; h: number; nose?: number };
  tail?: TailSeg[];
  extras?: ("antlers" | "mask" | "stripe" | "shell")[];
  /** Human characters: clothes, hair, headgear and props (see OUTFIT) */
  outfit?: OutfitItem[];
  /** "human" or "animal" (default): groups the species menu */
  kind?: "human" | "animal";
  hideHair?: boolean;
  hidePack?: boolean;
  /** Default edge rounding of every part, 0 (blocky) to 1 */
  round?: number;
  /**
   * "folk": the base boxes are removed and a sculpted body
   * (`sculpt`) hangs on the same joints, with the same animations.
   */
  body?: "folk" | "built";
  sculpt?: SculptData;
  /**
   * "built": a body drawn by hand (`character/astronaut.ts`) instead of a sculpture. It
   * gives the skeleton (`skeleton`), the height of the character, and `build`, which
   * makes the meshes on the joints and a `tick` for what moves by itself (the cape).
   */
  build?: (ctx: AstronautContext) => AstronautBuild;
  height?: number;
  /** Parts of the sculpture left out. */
  hide?: string[];
  /** New base positions of some joints (restored when the species changes) */
  skeleton?: Record<string, Vec3>;
}

const seg = (
  len: number,
  w: number,
  h: number,
  lift: number,
  ...roles: string[]
): TailSeg => ({ len, w, h, lift, roles });

const ringed = (): TailSeg[] => [
  seg(3, 2.6, 2.6, 0.5, "tail", "tailB"),
  seg(3, 2.8, 2.8, 0.4, "tail", "tailB"),
  seg(2.4, 2.4, 2.4, 0.2, "tail", "tailB"),
];

export const SPECIES: Record<string, SpeciesDef> = {
  Human: { palette: {} },
  Bear: {
    palette: {
      skin: "#8a5a3a",
      hair: "#6b4128",
      orange: "#7a4a30",
      grey: "#6b4128",
      greyL: "#a07a55",
      dark: "#3a2418",
      muzzle: "#c9a27a",
      nose: "#2a1a14",
      earIn: "#b07a5a",
      tail: "#8a5a3a",
    },
    ears: { kind: "round", role: "hair", scale: 1 },
    snout: { len: 1.6, w: 2.6, h: 1.8 },
    tail: [seg(1.6, 2, 2, 0, "tail")],
    hideHair: true,
  },
  Raccoon: {
    palette: {
      skin: "#8d8d8d",
      hair: "#4a4a4f",
      orange: "#7d7d82",
      grey: "#4a4a4f",
      greyL: "#a8a8ad",
      dark: "#23252b",
      muzzle: "#e6e3dc",
      nose: "#1a1a1a",
      earIn: "#cfcfcf",
      tail: "#8d8d8d",
      tailB: "#2b2b30",
    },
    ears: { kind: "small", role: "hair", scale: 1.1 },
    snout: { len: 2.2, w: 2.2, h: 1.6 },
    tail: ringed(),
    extras: ["mask"],
    hideHair: true,
  },
  Deer: {
    palette: {
      skin: "#c08a54",
      hair: "#8a5a2a",
      orange: "#b07a48",
      grey: "#8a5a2a",
      greyL: "#f0dfc0",
      dark: "#4a3a2a",
      muzzle: "#f0dfc0",
      nose: "#3a2a20",
      bone: "#cdb68a",
      earIn: "#f0dfc0",
      tail: "#c08a54",
      tailB: "#f5ead6",
    },
    ears: { kind: "point", role: "skin", scale: 1.1 },
    snout: { len: 2.4, w: 2, h: 1.6 },
    tail: [seg(1.6, 1.6, 2.2, 0.6, "tailB")],
    extras: ["antlers"],
    hideHair: true,
  },
  Rabbit: {
    palette: {
      skin: "#cdb08a",
      hair: "#b89868",
      orange: "#c4a47c",
      grey: "#b89868",
      greyL: "#f0e4d0",
      dark: "#7a6a58",
      muzzle: "#f0e4d0",
      nose: "#d48a8a",
      earIn: "#e8b8b0",
      tail: "#f2e8d8",
    },
    ears: { kind: "long", role: "skin", scale: 1 },
    snout: { len: 1.2, w: 2.2, h: 1.6 },
    tail: [seg(1.8, 2.4, 2.4, 0.4, "tail")],
    hideHair: true,
  },
  Badger: {
    palette: {
      skin: "#3a3a3f",
      hair: "#2a2a2e",
      orange: "#4a4a50",
      grey: "#2a2a2e",
      greyL: "#8a8e96",
      dark: "#15161a",
      muzzle: "#e8e8ea",
      nose: "#111111",
      earIn: "#cfcfd2",
      tail: "#4a4a50",
    },
    ears: { kind: "small", role: "hair", scale: 1 },
    snout: { len: 2.4, w: 2, h: 1.5 },
    tail: [seg(2.6, 2.2, 2.2, 0.2, "tail")],
    extras: ["stripe"],
    hideHair: true,
  },
  Fox: {
    palette: {
      skin: "#e8742a",
      hair: "#c8561a",
      orange: "#d9651f",
      grey: "#4a3626",
      greyL: "#f5ead8",
      dark: "#2a1a10",
      muzzle: "#f5ead8",
      nose: "#1a1a1a",
      earIn: "#3a2a1a",
      tail: "#e8742a",
      tailB: "#f5ead8",
    },
    ears: { kind: "point", role: "skin", scale: 1.2 },
    snout: { len: 3, w: 1.8, h: 1.5 },
    tail: [
      seg(3, 3, 3, 0.5, "tail"),
      seg(3, 3.4, 3.4, 0.6, "tail"),
      seg(2.8, 2.6, 2.6, 0.5, "tailB"),
    ],
    hideHair: true,
  },
  Turtle: {
    palette: {
      skin: "#6fa34a",
      hair: "#4f7a34",
      orange: "#5f9440",
      grey: "#5a8a3c",
      greyL: "#c9b88a",
      dark: "#3f5a2a",
      shell: "#5a7d3a",
      shellD: "#3f5a2a",
      muzzle: "#8fbf5f",
      nose: "#2a3a1a",
      tail: "#6fa34a",
    },
    snout: { len: 1.6, w: 2.8, h: 1.6 },
    tail: [seg(2, 1.4, 1.2, -0.2, "tail")],
    extras: ["shell"],
    hideHair: true,
    hidePack: true,
  },
  Wolf: {
    palette: {
      skin: "#7a7f88",
      hair: "#4f535c",
      orange: "#6a6f78",
      grey: "#4f535c",
      greyL: "#c9ccd2",
      dark: "#2d3036",
      muzzle: "#c9ccd2",
      nose: "#15161a",
      earIn: "#c9ccd2",
      tail: "#6a6f78",
      tailB: "#c9ccd2",
    },
    ears: { kind: "point", role: "hair", scale: 1.3 },
    snout: { len: 3.2, w: 2, h: 1.6 },
    tail: [
      seg(3, 2.4, 2.4, 0.2, "tail"),
      seg(3, 2.8, 2.8, 0.1, "tail"),
      seg(2.6, 2.2, 2.2, 0, "tailB"),
    ],
    hideHair: true,
  },
  Mouse: {
    palette: {
      skin: "#a8825a",
      hair: "#8a6a44",
      orange: "#9a7650",
      grey: "#8a6a44",
      greyL: "#e6cfa8",
      dark: "#5a4630",
      muzzle: "#e6cfa8",
      nose: "#d4837f",
      earIn: "#e0a0a0",
      tail: "#d9a59a",
    },
    ears: { kind: "round", role: "skin", scale: 1.6 },
    snout: { len: 1.8, w: 1.4, h: 1.2 },
    tail: [
      seg(4, 0.7, 0.7, 0.3, "tail"),
      seg(4, 0.7, 0.7, 0.4, "tail"),
      seg(3.5, 0.6, 0.6, 0.5, "tail"),
    ],
    hideHair: true,
  },
  Otter: {
    palette: {
      skin: "#7a5a3a",
      hair: "#5a4028",
      orange: "#6e5034",
      grey: "#5a4028",
      greyL: "#d9c3a0",
      dark: "#3a2a1a",
      muzzle: "#d9c3a0",
      nose: "#1a1a1a",
      earIn: "#b99a78",
      tail: "#6a4a2e",
    },
    ears: { kind: "small", role: "skin", scale: 0.9 },
    snout: { len: 1.8, w: 2.4, h: 1.6 },
    tail: [
      seg(3, 2.2, 1.8, 0, "tail"),
      seg(3, 2, 1.5, 0, "tail"),
      seg(2.6, 1.4, 1.1, 0, "tail"),
    ],
    hideHair: true,
  },
  Lynx: {
    palette: {
      skin: "#b88a54",
      hair: "#8a6238",
      orange: "#a87a48",
      grey: "#8a6238",
      greyL: "#e6d3b0",
      dark: "#3a2a1a",
      muzzle: "#e6d3b0",
      nose: "#c07a6a",
      earIn: "#3a2a1a",
      tail: "#b88a54",
      tailB: "#2a2a2a",
    },
    ears: { kind: "tuft", role: "skin", scale: 1.2 },
    snout: { len: 1.4, w: 2.4, h: 1.6 },
    tail: [seg(2.2, 1.8, 1.8, 0.3, "tail", "tailB")],
    hideHair: true,
  },
  Cat: {
    palette: {
      skin: "#e89a4a",
      hair: "#d07a2a",
      orange: "#e08a3a",
      grey: "#d07a2a",
      greyL: "#f8ead6",
      dark: "#8a5a2a",
      muzzle: "#f8ead6",
      nose: "#d48a8a",
      earIn: "#e8b8b0",
      tail: "#e89a4a",
    },
    ears: { kind: "point", role: "skin", scale: 1 },
    snout: { len: 1.2, w: 2.2, h: 1.5 },
    tail: [
      seg(3, 1.4, 1.4, 0.6, "tail"),
      seg(3, 1.4, 1.4, 0.8, "tail"),
      seg(3, 1.4, 1.4, 0.8, "tail"),
    ],
    hideHair: true,
  },
  Shiba: {
    palette: {
      skin: "#d79a52",
      hair: "#b87a38",
      orange: "#d08a45",
      grey: "#b87a38",
      greyL: "#f6ecd8",
      dark: "#6a4a2a",
      muzzle: "#f6ecd8",
      nose: "#1a1a1a",
      earIn: "#f6ecd8",
      tail: "#d79a52",
      tailB: "#f6ecd8",
    },
    ears: { kind: "point", role: "skin", scale: 1 },
    snout: { len: 2.2, w: 2.2, h: 1.6 },
    tail: [
      seg(2.2, 2.2, 2.2, 0.8, "tail"),
      seg(2, 2.2, 2.2, 1.4, "tail"),
      seg(1.8, 2, 2, 1.4, "tailB"),
    ],
    hideHair: true,
  },
  "Red panda": {
    palette: {
      skin: "#c65a2a",
      hair: "#9a3a1a",
      orange: "#b84e22",
      grey: "#3a2a20",
      greyL: "#f6ecd8",
      dark: "#2a1a14",
      muzzle: "#f6ecd8",
      nose: "#1a1a1a",
      earIn: "#f6ecd8",
      tail: "#c65a2a",
      tailB: "#3a2a20",
    },
    ears: { kind: "round", role: "hair", scale: 1.1 },
    snout: { len: 1.6, w: 2.4, h: 1.6 },
    tail: ringed(),
    hideHair: true,
  },
  Koala: {
    palette: {
      skin: "#9aa0a6",
      hair: "#7a8086",
      orange: "#8a9096",
      grey: "#7a8086",
      greyL: "#c4c8ce",
      dark: "#4a4e56",
      muzzle: "#c4c8ce",
      nose: "#1a1a1a",
      earIn: "#e6d3d3",
    },
    ears: { kind: "round", role: "skin", scale: 2 },
    snout: { len: 1.6, w: 2.6, h: 2.4, nose: 1.6 },
    hideHair: true,
  },
};

/**
 * Clothed human palette: the top colors the chest, belly, sleeves and shoulder
 * pads; the pants the hips and legs; hands are bare skin.
 */
const dressed = (
  skin: string,
  hair: string,
  top: string,
  pants: string,
  shoes: string,
  more: Record<string, string> = {},
): Record<string, string> => ({
  skin,
  hair,
  orange: top,
  belly: top,
  sleeve: top,
  pad: top,
  padD: top,
  greyL: top,
  trim: top,
  glove: skin,
  grey: pants,
  dark: shoes,
  ...more,
});

const HUMANS: Record<string, SpeciesDef> = {
  Wizard: {
    palette: dressed("#f0c8a0", "#dcdcdc", "#ece6d6", "#e2dccb", "#6b4a2e", {
      accent: "#4fc3d9",
      prop: "#8a6a44",
    }),
    outfit: ["beardLong", "robe", "staff"],
    hidePack: true,
  },
  Worker: {
    palette: dressed("#e0b08a", "#6b4128", "#7d7a5c", "#3d5a80", "#5a3a20", {
      accent: "#6b4a2e",
      prop: "#8a6a44",
      metal: "#9aa0a8",
    }),
    outfit: ["toolbelt", "hammer"],
    hidePack: true,
  },
  Drifter: {
    palette: dressed("#8a5a3a", "#1e1e1e", "#4f5a34", "#2e3440", "#3a2a1a", {
      hat: "#2a2a2a",
    }),
    outfit: ["beanie", "beard", "coat"],
    hideHair: true,
    hidePack: true,
  },
  Businessman: {
    palette: dressed("#e8c09a", "#1a1a1a", "#1c1f26", "#1c1f26", "#111111", {
      cloth: "#ffffff",
      accent: "#c0392b",
      prop: "#5a3a20",
    }),
    outfit: ["shirtTie", "briefcase"],
    hidePack: true,
  },
  Maid: {
    palette: dressed("#f2cfa8", "#6b3e22", "#1c1c1f", "#1c1c1f", "#111111", {
      cloth: "#ffffff",
      metal: "#c9ccd2",
    }),
    outfit: ["apron", "ponytail", "headband", "tray"],
    hidePack: true,
  },
  Rapper: {
    palette: dressed("#6b4128", "#1a1a1a", "#9aa0a8", "#6b6a52", "#e8e8e8", {
      hat: "#c0392b",
      pack: "#4a4a4a",
    }),
    outfit: ["cap"],
  },
  Nerd: {
    palette: dressed("#e8c09a", "#4a2f1e", "#8a8f99", "#2e4a7a", "#e8e8e8", {
      accent: "#1a1a1a",
      pack: "#3d5a80",
    }),
    outfit: ["glasses", "headphones"],
  },
  Punk: {
    palette: dressed("#f0d0b0", "#f0d0b0", "#1a1a1a", "#1a1a1a", "#111111", {
      hat: "#3a9a3a",
      accent: "#b02a2a",
      prop: "#2a2a2a",
      metal: "#c9ccd2",
    }),
    outfit: ["mohawk", "studs", "guitar"],
    hideHair: true,
    hidePack: true,
  },
  Rogue: {
    palette: dressed("#c08a64", "#2a1a10", "#3a3a2a", "#2e2a20", "#3a2a1a", {
      cloth: "#4a4a44",
      metal: "#c9ccd2",
      prop: "#5a3a20",
    }),
    outfit: ["hood", "dagger"],
    hideHair: true,
    hidePack: true,
  },
  Knight: {
    palette: dressed("#e8c09a", "#e8c09a", "#a7adb6", "#8a9099", "#6a7078", {
      glove: "#6a7078",
      metal: "#b8bec7",
      cloth: "#1f3a6e",
      accent: "#1f3a6e",
    }),
    outfit: ["helmet", "cape", "shield"],
    hideHair: true,
    hidePack: true,
  },
  "Office worker": {
    palette: dressed("#f0c8a0", "#e8b84a", "#4a7ab8", "#4a7ab8", "#3a2a1a", {
      cloth: "#ffffff",
      accent: "#2a2a2a",
    }),
    outfit: ["shirtTie", "tablet"],
    hidePack: true,
  },
};
for (const [name, def] of Object.entries(HUMANS)) {
  SPECIES[name] = { ...def, kind: "human" };
}

/** The sculpted characters (`sculpt/`): colours of their roles. */
const folkPalette = (more: Record<string, string>): Record<string, string> => ({
  skin: "#c9956c",
  lips: "#a8604e",
  hair: "#3a271b",
  white: "#e9e2d6",
  iris: "#5b3a22",
  pupil: "#0c0a09",
  // the astronaut
  suit: "#cbc3ae",
  shell: "#d3cdbc",
  boot: "#6f4229",
  sole: "#2f241d",
  belt: "#5f3f28",
  accent: "#a04e2a",
  metal: "#a9a69c",
  pack: "#c9bd9f",
  packD: "#a99a78",
  glove: "#7a4a30",
  visor: "#cfe0e8",
  // the people of the first age
  fur: "#7d5c3e",
  furB: "#5a4632",
  bone: "#e2d6bd",
  ...more,
});

/** The town's inhabitants (the ones `actors.ts` picks first). */
export const CITY_FOLK = ["Chasseur", "Cueilleuse", "Ancien", "Tanneuse"];
/** The player. */
export const PLAYER_SPECIES = "Astronaute";

const sculpted = (sculpt: SculptData, palette: Record<string, string>, hide: string[] = []): SpeciesDef => ({
  palette: folkPalette(palette),
  body: "folk",
  sculpt,
  hide,
  skeleton: skeletonOf(sculpt),
});

const FOLKS: Record<string, SpeciesDef> = {
  Astronaute: {
    palette: folkPalette(ASTRONAUT_PALETTE),
    body: "built",
    build: buildAstronaut,
    skeleton: ASTRONAUT_SKELETON,
    height: ASTRONAUT_HEIGHT,
  },
  Chasseur: sculpted(MAN, {}),
  Cueilleuse: sculpted(WOMAN, { skin: "#c08a62", lips: "#a5604c", hair: "#2f2018", fur: "#a5835a", furB: "#6b523a" }),
  Ancien: sculpted(MAN, { skin: "#b88460", hair: "#a39a8c", fur: "#5d5146", furB: "#8a7a64", iris: "#5a6a72" }),
  Tanneuse: sculpted(WOMAN, { skin: "#d2a07a", hair: "#8a4a26", fur: "#6b4a32", furB: "#a08560", iris: "#4d6a48" }, ["teeth"]),
};
for (const [name, def] of Object.entries(FOLKS)) {
  SPECIES[name] = { ...def, kind: "human", round: 0 };
}

/** Animals get softly rounded parts by default; humans only a little. */
export const SPECIES_ROUND = 0.3;
export const HUMAN_ROUND = 0.1;
for (const [name, def] of Object.entries(SPECIES)) {
  if (name === "Human") continue;
  def.round ??= def.kind === "human" ? HUMAN_ROUND : SPECIES_ROUND;
  // finer body roles follow the species' base colors unless set
  const p = def.palette;
  if (p.grey) p.sleeve ??= p.grey, p.belly ??= p.grey;
  if (p.dark) p.glove ??= p.dark, p.padD ??= p.dark;
  if (p.greyL) p.pad ??= p.greyL;
}

const EXTRA_JOINTS = ["earL", "earR", "tail1", "tail2", "tail3"];

export function createSpecies(
  rig: CharacterRig,
  getPalette: () => Record<string, string>,
) {
  const { joints } = rig;
  const added: THREE.Mesh[] = [];
  const counters: Record<string, number> = {};
  const defaults = Object.fromEntries(
    EXTRA_JOINTS.map((n) => [n, [...(joints[n].userData.base as number[])]]),
  );
  /** Base position of every joint, for the species that move the skeleton. */
  const allBase: Record<string, number[]> = Object.fromEntries(
    Object.keys(joints).map((n) => [n, [...(joints[n].userData.base as number[])]]),
  );
  /** Joints whose base was moved by the current species. */
  const moved = new Set<string>();
  /** Base meshes taken off by a "folk" species, and where they hung. */
  const detached: [THREE.Mesh, THREE.Object3D][] = [];
  /** What the present species does each frame (the cape), if anything. */
  let ticker: ((dt: number) => void) | null = null;

  /** A mesh of any shape on a joint (or tool group); `add` below is the box version. */
  function addGeo(
    parent: THREE.Object3D,
    role: string,
    geo: THREE.BufferGeometry,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshLambertMaterial({ color: getPalette()[role] ?? "#ff00ff" }),
    );
    m.position.set(x, y, z);
    parent.add(m);
    const n = parent.name || "root";
    counters[n] = counters[n] ?? 0;
    m.userData.part = `${n}.s${counters[n]++}`;
    m.userData.role = role;
    m.userData.species = true;
    added.push(m);
    rig.parts.push(m);
    return m;
  }

  function add(
    parent: THREE.Object3D,
    role: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) {
    return addGeo(parent, role, new THREE.BoxGeometry(w, h, d), x, y, z);
  }

  function clear() {
    ticker = null;
    // give the base body back
    for (const [m, parent] of detached) parent.add(m);
    rig.parts.unshift(...detached.map(([m]) => m));
    detached.length = 0;
    for (const n of moved) {
      joints[n].userData.base = [...allBase[n]];
      joints[n].position.set(allBase[n][0], allBase[n][1], allBase[n][2]);
    }
    moved.clear();
    for (const m of added) {
      m.parent?.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      const i = rig.parts.indexOf(m);
      if (i >= 0) rig.parts.splice(i, 1);
    }
    added.length = 0;
    for (const k of Object.keys(counters)) delete counters[k];
    joints.hairF.visible = joints.hairB.visible = joints.pack.visible = true;
    for (const n of EXTRA_JOINTS) {
      joints[n].userData.base = [...defaults[n]];
      joints[n].position.set(defaults[n][0], defaults[n][1], defaults[n][2]);
    }
  }

  function ear(
    j: THREE.Group,
    s: number,
    kind: EarKind,
    sc: number,
    role: string,
  ) {
    switch (kind) {
      case "round":
        add(j, role, 2 * sc, 2 * sc, 0.9 * sc, s * 0.2, sc, 0);
        add(j, "earIn", 1.1 * sc, 1.1 * sc, 0.4 * sc, s * 0.2, sc, 0.35 * sc);
        break;
      case "small":
        add(j, role, 1.5 * sc, 1.5 * sc, 0.8 * sc, 0, 0.7 * sc, 0);
        add(j, "earIn", 0.8 * sc, 0.8 * sc, 0.3 * sc, 0, 0.7 * sc, 0.3 * sc);
        break;
      case "long":
        add(j, role, 1.4 * sc, 3 * sc, 0.9 * sc, 0, 1.5 * sc, 0);
        add(j, role, 1.4 * sc, 2.6 * sc, 0.9 * sc, s * 0.3 * sc, 4.2 * sc, 0);
        add(
          j,
          "earIn",
          0.7 * sc,
          4 * sc,
          0.4 * sc,
          s * 0.1 * sc,
          2.6 * sc,
          0.35 * sc,
        );
        break;
      case "tuft":
      case "point":
        add(j, role, 1.7 * sc, 1.8 * sc, sc, 0, 0.9 * sc, 0);
        add(j, role, 1.1 * sc, 1.4 * sc, 0.9 * sc, s * 0.2 * sc, 2.3 * sc, 0);
        add(j, "earIn", 0.8 * sc, 1.5 * sc, 0.4 * sc, 0, 1.3 * sc, 0.4 * sc);
        if (kind === "tuft") {
          add(j, "tailB", 0.5, 1.3, 0.5, s * 0.2 * sc, 3.6 * sc, 0);
        }
        break;
    }
  }

  /** Human clothes / headgear / props, in head, body and left-hand space. */
  function outfit(x: OutfitItem) {
    const { head, chest, waist, hips, wrL } = joints;
    const both = (f: (s: number) => void) => [-1, 1].forEach(f);
    switch (x) {
      case "cap":
        add(head, "hat", 5.6, 1.4, 5.6, 0, 5.5, -0.1);
        add(head, "hat", 4.6, 0.3, 2.6, 0, 4.95, 3.2);
        break;
      case "beanie":
        add(head, "hat", 5.6, 2, 5.6, 0, 5.4, -0.1);
        add(head, "hat", 5.8, 0.6, 5.8, 0, 4.6, -0.1);
        break;
      case "headband":
        add(head, "cloth", 5.4, 0.6, 0.8, 0, 5.3, 1.9);
        add(head, "cloth", 2.4, 0.9, 0.5, 0, 5.8, 2.1);
        break;
      case "ponytail":
        add(head, "hair", 1.8, 1.8, 1.6, 0, 5, -3);
        add(head, "hair", 1.4, 3.6, 1.4, 0, 3.2, -3.4);
        break;
      case "mohawk":
        [2.2, 2.8, 2.4, 1.8].forEach((h, k) =>
          add(head, "hat", 0.9, h, 1.3, 0, 5.3 + h / 2, 1.8 - k * 1.3)
        );
        break;
      case "beard":
        add(head, "hair", 4.6, 1.6, 0.6, 0, 0.9, 2.5);
        both((s) => add(head, "hair", 0.6, 2.4, 2, s * 2.4, 1.4, 1.6));
        break;
      case "beardLong":
        outfit("beard");
        add(head, "hair", 3.4, 2.8, 0.6, 0, -0.8, 2.6);
        add(head, "hair", 2.6, 0.5, 0.4, 0, 1.75, 2.75);
        break;
      case "glasses":
        both((s) => {
          add(head, "accent", 1.6, 0.25, 0.25, s * 1.1, 3.2, 2.6);
          add(head, "accent", 1.6, 0.25, 0.25, s * 1.1, 2.05, 2.6);
          add(head, "accent", 0.25, 1.4, 0.25, s * 1.8, 2.6, 2.6);
          add(head, "accent", 0.25, 1.4, 0.25, s * 0.4, 2.6, 2.6);
        });
        break;
      case "headphones":
        add(head, "accent", 5.8, 0.6, 0.9, 0, 5.6, 0);
        both((s) => {
          add(head, "accent", 0.5, 2.4, 0.8, s * 2.75, 4.4, 0);
          add(head, "accent", 0.8, 2, 2, s * 2.75, 2.8, 0);
        });
        break;
      case "hood":
        add(head, "cloth", 5.8, 0.8, 5.6, 0, 5.3, -0.2);
        both((s) => add(head, "cloth", 0.6, 5, 5, s * 2.75, 2.8, -0.2));
        add(head, "cloth", 5.8, 5, 0.6, 0, 2.8, -2.75);
        add(head, "cloth", 3, 1.5, 1.5, 0, 4.6, -3.4);
        break;
      case "helmet":
        add(head, "metal", 5.6, 1, 5.6, 0, 5.3, 0);
        both((s) => add(head, "metal", 0.5, 5.2, 5.6, s * 2.75, 2.6, 0));
        add(head, "metal", 5.6, 5.2, 0.5, 0, 2.6, -2.75);
        add(head, "metal", 5.6, 1.4, 0.5, 0, 4, 2.75);
        add(head, "metal", 5.6, 2.4, 0.5, 0, 1.4, 2.75);
        add(head, "accent", 0.6, 1.6, 3, 0, 6.4, -0.5);
        break;
      case "robe":
        add(hips, "orange", 5.8, 3, 3.6, 0, -1.6, 0);
        add(waist, "cloth", 5.6, 0.5, 3.4, 0, 0.1, 0);
        break;
      case "coat":
        add(hips, "orange", 5.8, 2.6, 3.6, 0, -1.3, 0);
        add(chest, "orange", 4.6, 1.2, 1, 0, 3.2, -1.6);
        break;
      case "shirtTie":
        add(chest, "cloth", 1.8, 2.6, 0.2, 0, 1.9, 1.75);
        add(chest, "accent", 0.6, 2.4, 0.25, 0, 1.8, 1.85);
        break;
      case "apron":
        add(chest, "cloth", 3.8, 2.2, 0.25, 0, 1.8, 1.75);
        add(chest, "cloth", 3, 0.5, 0.25, 0, 3, 1.75);
        add(waist, "cloth", 4.8, 1.8, 0.25, 0, 0.6, 1.7);
        add(hips, "cloth", 5, 2.6, 0.25, 0, -0.6, 1.75);
        break;
      case "toolbelt":
        add(hips, "accent", 5.8, 0.7, 3.6, 0, 0.9, 0);
        both((s) => add(hips, "accent", 1.4, 1.4, 1, s * 2, 0.1, 1.9));
        break;
      case "hammer":
        add(hips, "prop", 0.4, 2.6, 0.4, 2.9, -0.2, 0.6);
        add(hips, "metal", 0.8, 0.7, 1.6, 2.9, 1.1, 0.6);
        break;
      case "studs":
        for (const [sx, sy] of [[-2, 2.8], [2, 2.8], [-2, 1.2], [2, 1.2]]) {
          add(chest, "metal", 0.4, 0.4, 0.3, sx, sy, 1.8);
        }
        break;
      case "guitar":
        add(chest, "accent", 3.2, 3.8, 0.8, 0.8, 0.2, -2.6).rotation.z = 0.5;
        add(chest, "prop", 0.5, 5, 0.4, -1, 3.9, -2.6).rotation.z = 0.5;
        break;
      case "cape":
        add(chest, "cloth", 5.8, 7.5, 0.4, 0, -0.6, -1.95);
        break;
      case "staff":
        add(wrL, "prop", 0.5, 13, 0.5, 0, 1.8, 1.3);
        add(wrL, "accent", 1.4, 1.4, 1.4, 0, 8.6, 1.3);
        break;
      case "briefcase":
        add(wrL, "prop", 0.9, 2.4, 3.4, 0, -2.6, 0.2);
        break;
      case "tray":
        add(wrL, "metal", 3.6, 0.2, 3.6, -1.6, -1.6, 0);
        add(wrL, "cloth", 0.8, 0.9, 0.8, -1.6, -1.05, 0.6);
        break;
      case "shield":
        add(wrL, "metal", 0.5, 4.6, 3.8, -1.3, -1.2, 0.4);
        add(wrL, "accent", 0.2, 2.6, 1.8, -1.6, -1.2, 0.4);
        break;
      case "dagger":
        add(hips, "metal", 0.35, 2.6, 0.6, -2.9, -0.8, 0.6);
        add(hips, "prop", 0.5, 1, 0.5, -2.9, 0.8, 0.6);
        break;
      case "tablet":
        add(wrL, "accent", 0.3, 3, 2.4, -1.1, -1.4, 0.6);
        break;
    }
  }

  /** Build the parts for a species; returns the joints whose base moved. */
  function apply(name: string): string[] {
    clear();
    const d = SPECIES[name] ?? SPECIES.Human;
    const head = joints.head;
    if (d.hideHair) joints.hairF.visible = joints.hairB.visible = false;
    if (d.hidePack) joints.pack.visible = false;

    if (d.body === "folk" || d.body === "built") {
      // the base astronaut's boxes are taken off (not hidden: the parts panel
      // would show them again); `clear` puts them back. A hand-built body has its
      // own tool, so the rigger's stick is taken off too.
      for (const m of [...rig.parts]) {
        if (m.userData.species || (d.body === "folk" && m.parent?.name === "stick")) continue;
        detached.push([m, m.parent!]);
        m.parent!.remove(m);
        rig.parts.splice(rig.parts.indexOf(m), 1);
      }
      for (const [n, b] of Object.entries(d.skeleton ?? {})) {
        if (!joints[n]) continue;
        joints[n].userData.base = [...b];
        joints[n].position.set(b[0], b[1], b[2]);
        moved.add(n);
      }
      if (d.body === "built" && d.build) {
        const made = d.build({ joints, stick: rig.stick, palette: getPalette() });
        for (const m of made.meshes) {
          m.userData.species = true;
          added.push(m as THREE.Mesh);
        }
        ticker = made.tick;
      }
      if (d.sculpt) {
        for (const m of sculptMeshes(d.sculpt, joints, getPalette(), d.hide)) {
          joints.hips.parent!.add(m);
          m.userData.species = true;
          added.push(m);
        }
      }
      return [...EXTRA_JOINTS, ...moved];
    }

    if (d.ears) {
      ear(joints.earL, -1, d.ears.kind, d.ears.scale, d.ears.role);
      ear(joints.earR, 1, d.ears.kind, d.ears.scale, d.ears.role);
    }
    if (d.snout) {
      const { len, w, h } = d.snout;
      const nose = d.snout.nose ?? Math.min(1.1, w * 0.55);
      add(head, "muzzle", w, h, len, 0, 1.5, 2.2 + len / 2);
      add(
        head,
        "nose",
        nose,
        nose * 0.65,
        0.5,
        0,
        1.5 + h / 2 - 0.3,
        2.2 + len,
      );
      add(
        head,
        "mouth",
        w * 0.7,
        0.25,
        0.3,
        0,
        1.5 - h / 2 + 0.3,
        2.2 + len - 0.05,
      );
    }
    if (d.tail) {
      const js = [joints.tail1, joints.tail2, joints.tail3];
      d.tail.forEach((sg, i) => {
        const jt = js[i];
        const base = i === 0
          ? [0, 0.8 + sg.lift, -1.8]
          : [0, sg.lift, -d.tail![i - 1].len];
        jt.userData.base = base;
        jt.position.set(base[0], base[1], base[2]);
        const band = sg.len / sg.roles.length;
        sg.roles.forEach((r, k) =>
          add(jt, r, sg.w, sg.h, band, 0, 0, -band * (k + 0.5))
        );
      });
    }
    for (const x of d.extras ?? []) {
      if (x === "antlers") {
        for (const s of [-1, 1]) {
          add(head, "bone", 0.6, 3.4, 0.6, s * 1.5, 6.3, -0.2);
          add(head, "bone", 0.6, 0.6, 1.8, s * 1.5, 7, 0.6);
          add(head, "bone", 1.6, 0.6, 0.6, s * 2.2, 7.9, -0.2);
          add(head, "bone", 0.6, 1.8, 0.6, s * 2.9, 8.5, -0.2);
        }
      } else if (x === "mask") {
        add(head, "hair", 5, 1.3, 0.2, 0, 2.6, 2.42);
      } else if (x === "stripe") {
        add(head, "muzzle", 1.2, 4.8, 0.2, 0, 2.3, 2.42);
        add(head, "muzzle", 1.2, 0.25, 5.4, 0, 5.35, -0.2);
      } else if (x === "shell") {
        const c = joints.chest;
        add(c, "shell", 6.6, 5.6, 2.6, 0, 1, -3.4);
        add(c, "shellD", 6.9, 0.6, 2.9, 0, -1.6, -3.4);
        for (
          const [sx, sy] of [[-2, 2.3], [2, 2.3], [0, 0.6], [-2, -0.9], [
            2,
            -0.9,
          ]]
        ) {
          add(c, "shellD", 2, 1.4, 0.3, sx, sy, -4.8);
        }
      }
    }
    (d.outfit ?? []).forEach(outfit);
    return EXTRA_JOINTS;
  }

  const E = new THREE.Euler();
  const dq = new THREE.Quaternion();
  const q = new THREE.Quaternion();

  /** Add a looping tail / ear sway on top of any 4-frame preset. */
  function decorate(frames: Pose[]): Pose[] {
    frames.forEach((f, i) => {
      const ph = (i / 4) * Math.PI * 2;
      const add2 = (n: string, x: number, y: number, z: number) => {
        if (!f[n]) return;
        q.fromArray(f[n].q);
        q.multiply(dq.setFromEuler(E.set(x, y, z)));
        f[n].q = q.toArray() as Quat;
      };
      add2("tail1", 0, Math.sin(ph) * 0.3, 0);
      add2("tail2", 0, Math.sin(ph - 0.9) * 0.38, 0);
      add2("tail3", 0, Math.sin(ph - 1.8) * 0.45, 0);
      add2("earL", 0, 0, Math.sin(ph + 1) * 0.1);
      add2("earR", 0, 0, -Math.sin(ph + 1.4) * 0.1);
    });
    return frames;
  }

  return {
    apply,
    decorate,
    /** Moves what moves by itself (the cape); call it each frame, after the animation. */
    tick: (dt: number) => ticker?.(dt),
    names: Object.keys(SPECIES),
    kindOf: (n: string) =>
      SPECIES[n]?.kind ?? (n === "Human" ? "human" : "animal"),
  };
}
