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
}

export interface Parts {
  body: string[];
  clothes: Record<string, Garment>;
  faces: Record<string, Face>;
  people: Record<string, Person>;
}

export interface Look {
  sex: Sex;
  trade: Trade;
  age: number;
  /** Which person: reserved for the faces to come. */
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
}

const colour = (hex: string): number => parseInt(hex.slice(1), 16);

/** The entry `name` of the file, assembled. */
export function assemble(parts: Parts, name: string): Outfit {
  const person = parts.people[name], face = parts.faces[person.face];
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
  };
}

/** The tool of a trade, for the trades not made yet (the author says yes first): the lumberjack holds it. */
export const TOOLS: Partial<Record<Trade, Tool>> = { miner: "pick", farmer: "stick", builder: "hammer", smith: "hammer" };

export function outfit(parts: Parts, look: Look): Outfit {
  const name = look.sex === "female" ? "gatherer" : look.trade === "miner" ? "miner" : "lumberjack";
  const made = assemble(parts, name);
  return { ...made, tool: look.tool ?? (name === "lumberjack" ? TOOLS[look.trade] ?? made.tool : made.tool) };
}
