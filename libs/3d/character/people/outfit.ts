/**
 * What one look wears: the pieces of the pack and their colours, what is tied over, the hat and what is held. The age
 * changes the clothes (pieces, colours), the trade adds one patch of colour and its tool, the variant is the person.
 */
import type { Trade } from "@iso-engine/game/trades.ts";
import type { Sex } from "./format.ts";
import type { Tile } from "./atlas.ts";
import type { Tool } from "./tools.ts";

export interface Look {
  sex: Sex;
  trade: Trade;
  age: number;
  /** Which person: skin, hair, beard (0..3). */
  v: number;
  /** Instead of the trade's own tool (the player at work). */
  tool?: Tool;
  /** The stranded astronaut (the player): suit and accent colours, and his choice of body. */
  hero?: { style: "astronaut" | "worker" | "mage"; suit: number; accent: number };
}

export const lookKey = (l: Look): string =>
  l.hero ? `${l.hero.style} ${l.hero.suit} ${l.hero.accent} ${l.tool ?? "-"}` : `${l.sex} ${l.trade} ${clothes(l.age)} ${l.v} ${l.tool ?? "-"}`;

/** 1: hides (ages 1-2), 2: linen (3-4), 3: wool (5-6), 4: workshop (7-8), 5: overalls (9), 6: light suits (10). */
export const clothes = (age: number): number => [1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6][Math.max(0, Math.min(10, age))];

export type Hat = "cap" | "flat" | "helmet" | "scarf";

export interface Outfit {
  /** [piece of people.bin, tile of the atlas, colour that multiplies it]. */
  worn: [string, Tile, number][];
  ties: { belt?: boolean; strap?: boolean; lace?: boolean; cords?: boolean };
  /** Colour of the beard; none: shaven. */
  beard?: number;
  hat?: [Hat, number];
  /** On the back: a basket (carriers), a bag (the astronaut). */
  back?: ["basket" | "bag", number];
  tool?: Tool;
}

const SKIN = [0xffd0b4, 0xe0ab8c, 0xffe2cc, 0xb88266];
const HAIR = [0x6a5038, 0x2e241c, 0xa8713c, 0x9a948c];
/** The patch of colour that says the trade. */
export const PATCH: Record<Trade, number> = {
  miner: 0x6f7480, carrier: 0xc9a23a, builder: 0xd97a22, farmer: 0x6f9a3c, cook: 0xf2ecdc, smith: 0x8a2f24, scholar: 0x3f62a8, none: 0,
};
export const TOOLS: Partial<Record<Trade, Tool>> = { miner: "pick", farmer: "axe", builder: "hammer", smith: "hammer", scholar: "book" };

/** Wool, workshop, overall, suit: tunic, trousers (one a variant when four are given). */
const CLOTH: Record<number, [number[], number]> = {
  2: [[0xc4ae84, 0xab9670, 0xb8a58c, 0x9c8a66], 0x6e5a42],
  3: [[0x8a5a48, 0x6a6e50, 0x7c6a58, 0x586478], 0x4e4238],
  4: [[0x54504c, 0x4c4038, 0x46464a, 0x5a4a40], 0x34302c],
  5: [[0x3d5e94, 0x46689c, 0x35547f, 0x4a6a92], 0x33507c],
  6: [[0xe6e2d8, 0xd8dcd8, 0xece6da, 0xd4d8e0], 0xc4c2bc],
};

function person(l: Look): Outfit {
  const female = l.sex === "female", group = clothes(l.age), patch = PATCH[l.trade], skin = SKIN[l.v], hair = HAIR[l.v];
  const skinTile: Tile = female ? "skin_female" : "skin";
  const worn: Outfit["worn"] = [
    ["head", skinTile, skin], ["arms", skinTile, skin], ["eyes", "eyes", 0xc8b8ac],
    [female ? ["hair_long", "hair_buns", "hair_parted", "hair_buns"][l.v] : ["hair_long", "hair_parted", "hair_long", "hair_parted"][l.v], "hair", hair],
    ["brows", "hair", 0x8a6a50], ["ranger_boots", "ranger", group >= 4 ? 0x9a8a7c : 0xfff0dc],
  ];
  const out: Outfit = { worn, ties: {}, tool: TOOLS[l.trade] };
  if (!female && l.v !== 2 && group < 6) out.beard = hair;
  if (group === 1) {
    worn.push(["tunic", "tunic", [0xffffff, 0xd8c4ac, 0xf4e2cc, 0xc4b4a4][l.v]], ["trousers", "trousers", 0xffffff], ["bracers", "straps", 0xffffff]);
    if (female) worn.push(["dress", "tunic", 0xece0d0]);
    else worn.push(["skirt", "tunic", 0xece4da], ["wraps", "wrap", 0x8c6c4c], ["fur", "fur", 0xb89a78]);
    out.ties = { belt: true, strap: !female, lace: true, cords: !female };
  } else {
    const [tops, legs] = CLOTH[group], top = tops[l.v];
    worn.push(["tunic", "cloth", top], ["trousers", "cloth", legs]);
    if (female) worn.push(["dress", "cloth", group === 2 ? top : legs]);
    else if (group === 2) worn.push(["skirt", "cloth", top]);
    if (group >= 3) worn.push(["sleeves", "cloth", top]);
    out.ties = { belt: group <= 4, lace: group === 2 };
  }
  if (group === 3) out.hat = female ? ["scarf", 0x8a6a54] : ["cap", 0x6a4c36];
  if (group === 4) out.hat = female ? ["scarf", 0x4a4440] : ["flat", 0x3c3834];
  if (group === 5) out.hat = ["helmet", 0xe0b030];
  // the trade: one patch of colour, and its tool or load
  if (l.trade === "miner" || l.trade === "builder" || l.trade === "cook" || l.trade === "smith") worn.push(["apron", "cloth", patch]);
  // seen from above, the head says the trade first
  if (l.trade === "miner" || l.trade === "builder" || l.trade === "smith") out.hat = [group === 5 ? "helmet" : "cap", patch];
  if (l.trade === "cook") out.hat = [female ? "scarf" : "cap", patch];
  if (l.trade === "farmer") out.hat = [female ? "scarf" : "flat", patch];
  if (l.trade === "carrier") {
    out.back = ["basket", patch];
    out.hat = [female ? "scarf" : "cap", patch];
  }
  if (l.trade === "scholar") {
    out.hat = ["scarf", patch];
    worn.push(["dress", "cloth", patch]);
  }
  return out;
}

/** The player: a worn off-white suit with bands of his colour and a bag; the two other choices keep their own shape. */
function hero(l: Look): Outfit {
  const { style, suit, accent } = l.hero!;
  const top = style === "astronaut" ? 0xe4dfd2 : suit, legs = style === "astronaut" ? 0xd2ccbe : suit;
  const worn: Outfit["worn"] = [
    ["head", "skin", SKIN[0]], ["arms", "skin", SKIN[0]], ["eyes", "eyes", 0x9a8a80], ["hair_parted", "hair", HAIR[0]], ["brows", "hair", 0x8a6a50],
    ["ranger_boots", "ranger", 0xd8c8b4], ["tunic", "cloth", top], ["trousers", "cloth", legs], ["sleeves", "cloth", style === "astronaut" ? suit : top],
    ["bracers", "cloth", accent], ["wraps", "cloth", style === "astronaut" ? suit : legs],
  ];
  if (style === "mage") return { worn: [...worn, ["dress", "cloth", suit]], ties: { belt: true }, beard: 0xd8d0c4, hat: ["scarf", accent], tool: l.tool };
  if (style === "worker") return { worn: [...worn, ["apron", "cloth", accent]], ties: { belt: true }, beard: HAIR[0], hat: ["helmet", accent], tool: l.tool };
  return { worn, ties: { belt: true, strap: true }, back: ["bag", accent], tool: l.tool };
}

export function outfit(look: Look): Outfit {
  if (look.hero) return hero(look);
  const own = person(look);
  return look.tool ? { ...own, tool: look.tool } : own;
}
