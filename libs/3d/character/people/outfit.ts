/**
 * Puts a person together from parts (iso-config/3d-people/parts.json): the body, clothes by slot, a face, what is
 * held or carried. The lumberjack the author validated is one entry of that file: he must not change.
 */
import { PEOPLE_STYLE, wearsFacets } from "./facet/style.ts";
import type { Trade } from "@iso-engine/game/trades.ts";
import type { Sex } from "./format.ts";
import type { Tile } from "./atlas.ts";
import type { Tool } from "./tools.ts";
import type { Shape } from "./body.ts";
import type { Garment as Sewn } from "./garments.ts";

export type Tie = "belt" | "strap" | "lace" | "soles" | "cords" | "leather_belt" | "braces" | "boot_cuffs";

/** A garment: a piece of people.bin, or something tied around the body. */
export interface Garment {
  slot: string;
  piece?: string;
  tile?: Tile;
  colour?: string;
  tie?: Tie;
  /** A lofted garment (garments.ts), in `colour`. */
  sewn?: Sewn;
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
  basket?: "stones" | "plants" | "bread";
  /** Who he is in the game: the people of a trade and a sex are taken in turn. */
  trade: Look["trade"];
  /** Hats, shoulders, loads (gear.ts). */
  gear?: string[];
  /** Body shape and way of standing (parts.json); none: the validated build, arms low. */
  shape?: string;
  stance?: string;
}

/** Where the hands are (from each shoulder) and where the tool points, at rest and walking. */
export interface Stance {
  r?: number[];
  l?: number[];
  tool?: number[];
  /** Metres between the two hands on the haft (the left one follows the tool). */
  grip?: number;
  /** Both hands are busy: the tool is put away while standing and walking. */
  stow?: boolean;
  /** Back and head as in the bind pose, straight legs at rest (the faceted people). */
  upright?: boolean;
  /** Chin up and arms close to the body. */
  ease?: boolean;
  /** The hands are held only standing: they swing with the walk. */
  still?: boolean;
  /** The player's own person: chin up, wide gestures, a stronger line from far. */
  hero?: boolean;
  /** Proportions of his own: the skeleton only gives the gestures (sheet/retarget.ts). */
  own?: boolean;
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
  shapes: Record<string, Shape>;
  /** What a woman of a named shape adds to it (factors multiplied). */
  womanShape: Shape;
  stances: Record<string, Stance>;
}

export interface Look {
  sex: Sex;
  trade: Trade | "survivor";
  age: number;
  /** Which person: the entry of the trade, then its face and build. */
  v: number;
  /** Instead of the person's own tool (the player at work, the trade). */
  tool?: Tool;
  /** Faceted or not, whatever the switch says (facet/style.ts). */
  facet?: boolean;
  /** Painted from the sheets or not, whatever the switch says. */
  sheet?: boolean;
  /** The survivor's helmet taken off and hung at his pack (worn otherwise). */
  hung?: boolean;
}

export const lookKey = (l: Look): string => `${l.sex} ${l.trade} ${l.v} ${l.tool ?? "-"} ${l.hung ? "hung" : "-"} ${l.facet ?? "-"} ${l.sheet ?? "-"}`;

/** What the geometry is made of. */
export interface Outfit {
  /** [piece of people.bin, tile of the atlas, colour that multiplies it]. */
  worn: [string, Tile, number][];
  ties: Tie[];
  sewn: [Sewn, number][];
  brow: number;
  beard?: number;
  basket?: "stones" | "plants" | "bread";
  tool?: Tool;
  gear: string[];
  build: [number, number];
  /** Name of the baked poses: sex, shape and stance. */
  posed: string;
  /** Painted from the sheets: one mesh and one texture of his own. */
  sheet?: boolean;
  shape: Shape;
  stance: Stance;
}

/** The shape `name` of a person of that sex. */
export function shapeOf(parts: Parts, sex: Sex, name?: string): Shape {
  if (!name) return {};
  const shape: Record<string, number> = { ...parts.shapes[name] } as Record<string, number>;
  if (sex === "female") {
    for (const [key, value] of Object.entries(parts.womanShape)) {
      shape[key] = key === "belly" || key === "stoop" ? (shape[key] ?? 0) + value : (shape[key] ?? 1) * value;
    }
  }
  return shape;
}

const colour = (hex: string): number => parseInt(hex.slice(1), 16);

/** The painted man, when this look is his: the man without a trade and the woodcutter (his axe in his fist). */
function sheetOutfit(parts: Parts, look: Look): Outfit | undefined {
  if (look.sex !== "male" || !(look.sheet ?? (PEOPLE_STYLE.sheet && look.facet === undefined))) return;
  const names = Object.keys(parts.people).filter((n) => parts.people[n].trade === look.trade && parts.people[n].sex === look.sex);
  const woodcutter = look.trade === "farmer" && names[look.v % names.length] === "lumberjack";
  if (!look.sheet && look.trade !== "none" && !woodcutter) return;
  return {
    worn: [], sewn: [], ties: [], brow: 0, gear: [], build: [1, 1], sheet: true,
    tool: look.tool ?? (woodcutter ? "axe" : undefined),
    posed: "male - sheet", shape: {}, stance: { upright: true, own: true },
  };
}

/** The entry `name` of the file, assembled. */
export function assemble(parts: Parts, name: string, variant: Variant = {}): Outfit {
  const person = parts.people[name], face = parts.faces[variant.face ?? person.face];
  const skin: Tile = person.sex === "female" ? "skin_female" : "skin";
  const own: Record<string, [Tile, string]> = { head: [skin, face.skin], arms: [skin, face.arms], eyes: ["eyes", face.eyes] };
  const ids = [...person.clothes];
  // no hole under the clothes: skin below what leaves a gap (bare feet, under a skirt, in the armholes of a vest)
  const has = (...some: string[]) => some.some((id) => ids.includes(id));
  if (!has("legs") && (!has("boots") || has("kilt", "long_skirt", "robe"))) ids.push("legs");
  if (!has("torso") && has("vest")) ids.push("torso");
  // nobody is shown undressed: bare skin always comes with its underwear
  if (ids.includes("legs")) ids.push("shorts");
  if (ids.includes("torso") && person.sex === "female") ids.push("bandeau");
  const clothes = ids.map((id) => ({ id, ...parts.clothes[id] }));
  const worn: Outfit["worn"] = clothes.filter((g) => g.piece).map((g) =>
    g.tile === "skin" ? [g.piece!, skin, colour(face.arms)] : [g.piece!, g.tile!, colour(person.colours?.[g.id] ?? g.colour!)]
  );
  for (const piece of parts.body) worn.push([piece, own[piece][0], colour(own[piece][1])]);
  worn.push([face.hair, "hair", colour(face.hairColour)], ["brows", "hair", colour(face.browColour)]);
  return {
    worn,
    sewn: clothes.flatMap((g): [Sewn, number][] => g.sewn ? [[g.sewn, colour(person.colours?.[g.id] ?? g.colour!)]] : []),
    ties: clothes.flatMap((g) => g.tie ? [g.tie] : []),
    brow: face.brow,
    beard: face.beard ? colour(face.beard) : undefined,
    basket: person.basket,
    tool: person.tool,
    gear: person.gear ?? [],
    build: variant.build ?? [1, 1],
    posed: `${person.sex} ${person.shape ?? "-"} ${person.stance ?? "-"}`,
    shape: shapeOf(parts, person.sex, person.shape),
    stance: parts.stances[person.stance ?? ""] ?? {},
  };
}

/** The trades that work with a swing of their tool. */
export const TOOLS: Partial<Record<Trade, Tool>> = { miner: "pick", farmer: "stick", builder: "hammer", smith: "hammer" };

export function outfit(parts: Parts, look: Look): Outfit {
  const painted = sheetOutfit(parts, look);
  if (painted) return painted;
  if (wearsFacets(look)) return { ...assemble(parts, "facet_man", { build: [1, 1] } as never), tool: look.tool };
  const names = Object.keys(parts.people).filter((n) => parts.people[n].trade === look.trade && parts.people[n].sex === look.sex);
  if (!names.length) return outfit(parts, { ...look, sex: "male" });
  const variants = parts.variants[look.sex];
  const made = assemble(parts, names[look.v % names.length], variants[Math.floor(look.v / names.length) % variants.length]);
  return { ...made, tool: look.tool ?? made.tool };
}
