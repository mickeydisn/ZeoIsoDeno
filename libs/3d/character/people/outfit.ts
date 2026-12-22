/**
 * Puts a person together from parts (iso-config/3d-people/parts.json): the body, clothes by slot, a face, what is
 * held or carried. The lumberjack the author validated is one entry of that file: he must not change.
 */
import type { Trade } from "@iso-engine/game/trades.ts";
import type { Sex } from "./format.ts";
import type { Tile } from "./atlas.ts";
import type { Tool } from "./tools.ts";

export type Tie = "belt" | "strap" | "lace" | "soles" | "cords";

/** A garment: a piece of people.bin, or something tied around the body. */
export interface Garment {
  slot: string;
  piece?: string;
  tile?: Tile;
  colour?: string;
  tie?: Tie;
}

export interface Face {
  skin: string;
  arms: string;
  eyes: string;
  hair: string;
  hairColour: string;
  browColour: string;
  /** How heavy the brows are. */
  brow: number;
  beard?: string;
}

export interface Person {
  sex: Sex;
  face: string;
  clothes: string[];
  /** Colour of a garment for this person, instead of its own. */
  colours?: Record<string, string>;
  tool?: Tool;
  basket?: "stones" | "plants";
  /** Who he is in the game: the people of a trade and a sex are taken in turn. */
  trade: Look["trade"];
  /** Hats, shoulders, loads (gear.ts). */
  gear?: string[];
}

/** What makes two people of the same entry differ: another face, another build [width, height]. */
export interface Variant {
  face?: string;
  build?: [number, number];
}

export interface Parts {
  variants: Record<Sex, Variant[]>;
  body: string[];
  clothes: Record<string, Garment>;
  faces: Record<string, Face>;
  people: Record<string, Person>;
}

export interface Look {
  sex: Sex;
  trade: Trade | "survivor";
  age: number;
  /** Which person: the entry of the trade, then its face and build. */
  v: number;
  /** Instead of the person's own tool (the player at work, the trade). */
  tool?: Tool;
}

export const lookKey = (l: Look): string => `${l.sex} ${l.trade} ${l.v} ${l.tool ?? "-"}`;

/** What the geometry is made of. */
export interface Outfit {
  /** [piece of people.bin, tile of the atlas, colour that multiplies it]. */
  worn: [string, Tile, number][];
  ties: Tie[];
  brow: number;
  beard?: number;
  basket?: "stones" | "plants";
  tool?: Tool;
  gear: string[];
  build: [number, number];
}

const colour = (hex: string): number => parseInt(hex.slice(1), 16);

/** The entry `name` of the file, assembled. */
export function assemble(parts: Parts, name: string, variant: Variant = {}): Outfit {
  const person = parts.people[name], face = parts.faces[variant.face ?? person.face];
  const skin: Tile = person.sex === "female" ? "skin_female" : "skin";
  const own: Record<string, [Tile, string]> = { head: [skin, face.skin], arms: [skin, face.arms], eyes: ["eyes", face.eyes] };
  const clothes = person.clothes.map((id) => ({ id, ...parts.clothes[id] }));
  const worn: Outfit["worn"] = clothes.filter((g) => g.piece).map((g) => [g.piece!, g.tile!, colour(person.colours?.[g.id] ?? g.colour!)]);
  for (const piece of parts.body) worn.push([piece, own[piece][0], colour(own[piece][1])]);
  worn.push([face.hair, "hair", colour(face.hairColour)], ["brows", "hair", colour(face.browColour)]);
  return {
    worn,
    ties: clothes.flatMap((g) => g.tie ? [g.tie] : []),
    brow: face.brow,
    beard: face.beard ? colour(face.beard) : undefined,
    basket: person.basket,
    tool: person.tool,
    gear: person.gear ?? [],
    build: variant.build ?? [1, 1],
  };
}

/** The trades that work with a swing of their tool. */
export const TOOLS: Partial<Record<Trade, Tool>> = { miner: "pick", farmer: "stick", builder: "hammer", smith: "hammer" };

export function outfit(parts: Parts, look: Look): Outfit {
  const names = Object.keys(parts.people).filter((n) => parts.people[n].trade === look.trade && parts.people[n].sex === look.sex);
  if (!names.length) return outfit(parts, { ...look, sex: "male" });
  const variants = parts.variants[look.sex];
  const made = assemble(parts, names[look.v % names.length], variants[Math.floor(look.v / names.length) % variants.length]);
  return { ...made, tool: look.tool ?? made.tool };
}
