/** What a vehicle carries: the shape and colour of the load tell the item. Pure. */

export type CargoShape = "crates" | "logs" | "sacks" | "lumps" | "casks";

export const CARGO_SHAPES: CargoShape[] = ["crates", "logs", "sacks", "lumps", "casks"];

/** Items by the look of their load (ids of iso-config/game-rules); the others travel in crates. */
const BY_SHAPE: [RegExp, CargoShape, number][] = [
  [/wood|log|plank|beam|rail_bar|pole/, "logs", 0x8c6640],
  [/grain|wheat|flour|salt|sand|cement|seed|wool|cloth|fiber|hemp/, "sacks", 0xa98552],
  [/coal|charcoal/, "lumps", 0x3b3835],
  [/copper/, "lumps", 0xab6a3a],
  [/iron|steel|ore|tin/, "lumps", 0x6b6e73],
  [/stone|clay|brick|gravel|flint/, "lumps", 0x7d766a],
  [/oil|fuel|water|beer|wine|milk|salted|fish/, "casks", 0x85603c],
];

/** The shape and colour of the load made of `item`. */
export function cargoOf(item: string): { shape: CargoShape; colour: number } {
  const found = BY_SHAPE.find(([re]) => re.test(item));
  return found ? { shape: found[1], colour: found[2] } : { shape: "crates", colour: 0xa98a58 };
}
