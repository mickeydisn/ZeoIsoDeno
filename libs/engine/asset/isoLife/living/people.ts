/**
 * The astronaut and the 9 trades x woman / man: their clothes (after the
 * drawings the player accepted) and their gestures, frame by frame. Pure.
 */
import { type Arm, type Leg, type Look, person, type Pose } from "./figure.ts";
import type { ToolKind } from "./tools.ts";
import type { Anim, Cell } from "../sheet.ts";
import { PEOPLE } from "../scale.ts";
import { move, type Poly, scale } from "../solid.ts";

/** The trades of game/people/trades.ts, which this module may not import (a test compares them). */
export const TRADES = ["miner", "carrier", "builder", "farmer", "cook", "smith", "scholar", "fisher", "none"] as const;
export type Trade = typeof TRADES[number];

export const PERSON_CELL: Cell = { w: 144, h: 176 };

export const ASTRONAUT: Look = {
  female: false, skin: 0xf0c29a, hair: 0x5a3a24, top: 0xf4f6fa, sleeve: 0xdbe2ec, trousers: 0xe4e9f2, cuff: 0xf08a24, boots: 0x5d6678,
  belt: 0xf08a24, gloves: 0x7d8799, hat: "helmetSpace", hatColor: 0xf7f9fc, back: "suit",
};

type Clothes = Omit<Look, "female" | "skin" | "hair">;
const BOOT = 0x5a3a28, BELT = 0x4a3020;
const wear = (c: Partial<Clothes> & Pick<Clothes, "top" | "trousers" | "hat">): Clothes => ({
  sleeve: 0xf0e2c2, boots: BOOT, belt: BELT, hatColor: 0x8a5a2c, ...c,
});

function clothes(trade: Trade, f: boolean): Clothes {
  switch (trade) {
    case "miner": return wear({ top: 0x9c5a32, trousers: 0x55463c, sleeve: 0xd9c9a4, gloves: 0x6b4428, hat: "iron", hatColor: 0xa9b4c6 });
    case "carrier": return wear({ top: 0x4f8a55, trousers: 0x6b5238, hat: "cap", hatColor: 0xc8452f, back: "basket" });
    case "builder": return wear({ top: 0xf0e2c2, trousers: 0x4d5668, apron: 0xd9822b, gloves: 0x6b4428, bare: true, hat: f ? "scarf" : "cap", hatColor: 0xf2c230 });
    case "farmer": return wear({ top: 0xf0e2c2, trousers: 0x6e7d3a, bare: true, hat: f ? "scarf" : "straw", hatColor: f ? 0xf6efd8 : 0xf0c94e, apron: f ? 0xd8b36a : undefined, skirt: f ? 0x7f9444 : undefined, vest: f ? undefined : 0x6e8f3c });
    case "cook": return wear({ top: 0xe9d8b4, trousers: 0x6b5238, apron: 0xfbf7ec, hat: "toque", hatColor: 0xffffff, skirt: f ? 0xb4553a : undefined });
    case "smith": return wear({ top: 0xd8c7a0, trousers: 0x3f3a42, apron: 0x7a2f22, gloves: 0x3f2b22, bare: true, hat: f ? "scarf" : "none", hatColor: 0x7a2f22 });
    case "scholar": return wear({ top: 0x2f6f86, sleeve: 0x2f6f86, trousers: 0x55463c, skirt: 0x2a6178, belt: 0xd8a33c, hat: "none", back: "rolls" });
    case "fisher": return wear({ top: 0x4a78b0, sleeve: 0x4a78b0, trousers: 0x3e4a5c, apron: 0xd9c48a, boots: 0x3d3128, hat: "bucket", hatColor: 0x6f8a4a, back: "net" });
    default: return wear({ top: f ? 0xc0604a : 0x6c7fb8, sleeve: f ? 0xf0e2c2 : 0x6c7fb8, trousers: 0x6b5238, hat: "none", skirt: f ? 0xa84a3c : undefined, vest: f ? undefined : 0x8a6238 });
  }
}

/** Skin and hair by trade, so two neighbours are not the same person. */
const SKINS = [0xf2c39a, 0xd99a6c, 0xf6cda8, 0x9a6440];
const HAIRS = [0x5a3420, 0x2e2226, 0xa8642a, 0x6e5a4a];

export function lookOf(trade: Trade, female: boolean): Look {
  const i = TRADES.indexOf(trade) * 2 + (female ? 1 : 0);
  return {
    ...clothes(trade, female),
    female,
    skin: SKINS[(i * 3 + (i >> 2)) % 4],
    hair: HAIRS[(i + (i >> 2)) % 4],
    beard: !female && (trade === "cook" || trade === "fisher" || trade === "smith" || trade === "scholar"),
  };
}

// ---------- gestures ----------

const REST: Arm = [4, 12, 9];
const still: Pose = { legL: [0, 0], legR: [0, 0], armL: REST, armR: REST };

/** How each trade holds its tool when it walks or waits. */
const HOLD: Record<Trade, Partial<Pose> & { tool?: ToolKind }> = {
  miner: { tool: "pick", toolAt: 215, armR: [30, 100, 10], off: "lantern" },
  carrier: { tool: "staff", armR: [28, 55, 10] },
  builder: { tool: "sledge", toolAt: 215, armR: [30, 100, 10] },
  farmer: { tool: "hoe", toolAt: 165, armR: [20, 60, 12] },
  cook: { tool: "ladle", toolAt: 55, armR: [15, 55, 10] },
  smith: { tool: "sledge", toolAt: 215, armR: [30, 100, 10] },
  scholar: { tool: "scroll", armR: [15, 60, 8] },
  fisher: { tool: "hook", toolAt: 160, armR: [20, 60, 12] },
  none: {},
};

const WALK = 6;
function stride(f: number): { legL: Leg; legR: Leg; armL: Arm; armR: Arm; lift: number } {
  const t = ((f + 0.5) / WALK) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t);
  return {
    legL: [32 * s, 6 + 46 * Math.max(0, c)],
    legR: [-32 * s, 6 + 46 * Math.max(0, -c)],
    armL: [-34 * s, 18, 9],
    armR: [34 * s, 18, 9],
    lift: 2 * Math.abs(c),
  };
}

/** The player's own way of going: he covers four tiles a second, so he trots, long legs, heels up, arms pumping;
 *  one turn of it is about a tile and a half, which the page plays at the speed of the ground. */
function jog(f: number): Pose {
  const t = ((f + 0.5) / WALK) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t);
  return {
    legL: [50 * s, 14 + 78 * Math.max(0, c)], legR: [-50 * s, 14 + 78 * Math.max(0, -c)],
    armL: [-52 * s, 62, 9], armR: [52 * s, 62, 9], lean: 11, lift: 8 * Math.abs(s),
  };
}

/** Frame `k` of 4 of a blow: rise, top, fall, hit. `two`: both hands on the handle. */
function blow(k: number, tool: ToolKind, two: boolean, high = 1, deep = 1): Pose {
  const swing = [75, 75 + 80 * high, 75 + 35 * high, 50][k], elbow = [45, 45, 25, 8][k];
  const arm: Arm = [swing, elbow, two ? -12 : 6];
  return {
    legL: [18, 14 + 10 * deep * (k === 3 ? 1 : 0)], legR: [-16, 8], lean: [8, -8 * high, 12, 30 * deep][k],
    armR: arm, armL: two ? [swing - 4, elbow + 6, -24] : [10, 30, 12],
    tool, toolAt: [130, 130 + 95 * high, 150, 68][k],
  };
}

/** The axe swung back over the shoulder, then level into the trunk. */
const chop = (k: number): Pose => {
  const swing = [70, 100, 55, 70][k], elbow = [40, 55, 25, 12][k];
  return {
    legL: [24, 20], legR: [-20, 10], lean: [4, -10, 10, 18][k],
    armR: [swing, elbow, [8, 22, -6, -14][k]], armL: [swing - 6, elbow + 4, [-26, -32, -20, -14][k]],
    tool: "axe", toolAt: [185, 235, 120, 92][k],
  };
};

const crouch = (k: number): Pose => ({
  legL: [62, 112], legR: [22, 98], lean: 34 + [0, 8, 4, -6][k],
  armL: [[42, 20, -4], [58, 6, -8], [50, 18, -8], [36, 60, -4]][k] as Arm,
  armR: [[52, 12, -4], [40, 30, -6], [62, 4, -8], [46, 45, -4]][k] as Arm,
});

/** Down on the ground, legs out, the hands on the knees. */
const sit: Pose = { legL: [86, 92], legR: [78, 84], lean: 6, armL: [44, 34, 0], armR: [44, 34, 0] };

/** A person as the game draws them: at P (scale.ts), feet on the ground. Whoever wants the same person calls this. */
export const inhabitant = (look: Look, pose: Pose): Poly[] => move(person(look, pose), (p) => scale(p, PEOPLE));

const loop = (label: string, frames: number, look: Look, pose: (f: number) => Pose): Anim => ({ label, frames, draw: (f) => inhabitant(look, pose(f)) });

export function astronautAnims(): Anim[] {
  const L = ASTRONAUT, p = "man_astronaut_";
  return [
    loop(p + "stand", 1, L, () => still),
    loop(p + "walk", WALK, L, jog),
    loop(p + "gather", 4, L, crouch),
    loop(p + "chop", 4, L, chop),
    loop(p + "mine", 4, L, (k) => blow(k, "pick", true, 1.1, 1)),
    loop(p + "build", 4, L, (k) => ({ ...blow(k, "hammer", false, 0.6, 0.6), legL: [46, 72], legR: [0, 50] })),
  ];
}

/** What a trade does at its post. */
function work(trade: Trade, k: number): Pose {
  switch (trade) {
    case "miner": return blow(k, "pick", true, 1, 1);
    case "builder": return blow(k, "hammer", false, 0.8, 0.6);
    case "smith": return blow(k, "hammer", false, 0.9, 0.5);
    case "farmer": return blow(k, "hoe", true, 0.35, 0.9);
    case "cook": return { ...still, lean: 10, armR: [[58, 30, -6], [66, 24, -18], [50, 38, -16], [46, 44, -2]][k] as Arm, armL: [40, 55, 4], tool: "ladle", toolAt: [20, 30, 15, 5][k] };
    case "carrier": return { ...crouch(k), legL: [50, 90], legR: [10, 70], lean: [34, 22, 8, 22][k], armL: [55, 30, 0], armR: [55, 30, 0], crate: true };
    case "scholar": return { ...still, lean: [6, 10, 8, 4][k], armR: [42, [62, 70, 66, 74][k], -8], armL: [38, [70, 62, 72, 60][k], -8], tool: "scroll" };
    case "fisher": return { legL: [14, 8], legR: [-12, 6], lean: [4, -10, 0, 16][k], armR: [[70, 40, -4], [110, 50, -4], [90, 30, -4], [60, 20, -4]][k] as Arm, armL: [[55, 45, -20], [80, 60, -20], [70, 40, -20], [45, 30, -20]][k] as Arm, tool: "hook", toolAt: [110, 165, 120, 75][k] };
    default: return crouch(k);
  }
}

export function tradeAnims(trade: Trade, female: boolean): Anim[] {
  const L = lookOf(trade, female), p = `man_${trade}_${female ? "f" : "m"}_`, hold = HOLD[trade];
  const held = (base: Pose): Pose => ({ ...base, ...hold, armR: hold.armR ?? base.armR });
  return [
    loop(p + "stand", 1, L, () => held(still)),
    loop(p + "walk", WALK, L, (f) => held(stride(f))),
    loop(p + "carry", WALK, L, (f) => ({ ...stride(f), armL: [48, 42, -4], armR: [48, 42, -4], lean: -3, crate: true })),
    loop(p + "work", 4, L, (k) => work(trade, k)),
    loop(p + "sit", 1, L, () => sit),
  ];
}
