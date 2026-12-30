/**
 * The bridges by age (BRIDGES.md) beside the wood, stone and viaduct ones: logs, covered wood, humped stone, iron
 * lattice, steel arch, concrete and rope. One tile each, facing +x along the deck, `n` levels of 26 sheet px over
 * the water. From 3 levels up a boat passes under: the deck keeps to itself, its `foot` stands at the two ends. Pure.
 */
import { bar, box, type Poly } from "../solid.ts";
import { GAUGE } from "./track.ts";
import { overEdge } from "./waysUp.ts";

export type BridgeLook = "log" | "covered" | "hump" | "lattice" | "steel" | "concrete" | "rope";
export type BridgePart = "mid" | "end" | "deck" | "side" | "rail";

const WOOD = 0xb57a42, WOOD_DARK = 0x6b4a30, WOOD_LIGHT = 0xc98d50, ROOF = 0xc0523b, ROOF_B = 0xa84531;
const STONE = 0xc3b9a6, STONE_B = 0xb3a893, DARK_STONE = 0x8f8575, CAP = 0xdcd4c2;
const IRON = 0x9c5848, STEEL_BLUE = 0x6f93ad, RAIL = 0xdfe4ec, CONCRETE = 0xcfd2d6, CONCRETE_B = 0xb6bac1, ROPE = 0xd9c18a;

const END = 45.5, LEVEL = 26, DECK = 7, FOOT = -18;
const both = (f: (side: number) => Poly[]): Poly[] => [...f(1), ...f(-1)];
const lift = (faces: Poly[], z: number): Poly[] => faces.map((f) => ({ ...f, pts: f.pts.map((p): [number, number, number] => [p[0], p[1], p[2] + z]) }));

/** The rails of a track, their top at z + 8 over the sleepers. */
const track = (): Poly[] => [
  ...[-33, -11, 11, 33].flatMap((x) => box([x, 0, 2], [9, 72, 2], WOOD_DARK)),
  ...both((s) => box([0, s * GAUGE * 90.5, 4.5], [2 * END, 5, 3], RAIL)),
];

/** What one walks on, its top at z = 0, from the near edge to the far one. */
function floor(look: BridgeLook, half: number): Poly[] {
  const planks = (colors: [number, number], gap: number, thick: number, sag = 0) =>
    Array.from({ length: 8 }, (_, i) => {
      const x = -END + (2 * END * (i + 0.5)) / 8;
      return box([x, 0, -thick / 2 - sag * (1 - (x / END) ** 2)], [(2 * END) / 8 - gap, 2 * half, thick], colors[i & 1]);
    }).flat();
  if (look === "log") return [-3, -2, -1, 0, 1, 2, 3].flatMap((i) => bar([-END, (i * half) / 3.4, -4.6], [END, (i * half) / 3.4, -4.6], 5.6, 5.6, i & 1 ? WOOD : WOOD_DARK, 6));
  if (look === "covered") return planks([WOOD, WOOD_LIGHT], 0.6, 6);
  if (look === "rope") return planks([WOOD, WOOD_LIGHT], 2.6, 3.5, 4);
  if (look === "hump") return planks([STONE, CAP], 0.2, 7);
  if (look === "concrete") return box([0, 0, -5], [2 * END, 2 * half, 10], CONCRETE);
  return planks(look === "steel" ? [CONCRETE, CONCRETE_B] : [WOOD_DARK, WOOD], 0.6, 5);
}

/** What holds the floor under its two edges: never across the tile, so that a mast goes through. */
function under(look: BridgeLook, y: number, far: boolean): Poly[] {
  const curve = (x: number) => -30 * (x / END) ** 2 - 8;
  const ribs = (color: number, r: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = -END + (i * END) / 4, b = a + END / 4;
      return [...bar([a, y, curve(a)], [b, y, curve(b)], r, r, color, 4), ...bar([a, y, curve(a)], [a, y, -5], r * 0.6, r * 0.6, color, 4)];
    }).flat();
  if (look === "steel") return ribs(STEEL_BLUE, 4.2);
  if (look === "hump") {
    return Array.from({ length: 10 }, (_, i) => {
      const x = -END + (2 * END * (i + 0.5)) / 10, low = -32 * (x / END) ** 2 - 11;
      return box([x, y, (low - 3) / 2], [(2 * END) / 10, 7, -3 - low], i & 1 ? STONE : STONE_B);
    }).flat();
  }
  if (look === "concrete") return box([0, y, -13], [2 * END, 6, 7], CONCRETE_B);
  if (look === "lattice") return box([0, y, -8], [2 * END, 4, 7], IRON);
  if (look === "covered") return box([0, y, -9], [2 * END, 6, 7], WOOD_DARK);
  if (look === "rope") return [];
  return far ? [] : box([0, y, -7], [2 * END, 4, 4], WOOD_DARK);
}

/** The guard on the side `s` (1 far, -1 near): low on the near side, so that the walker is seen. */
function guard(look: BridgeLook, y: number, far: boolean): Poly[] {
  const posts = (color: number, h: number, r: number) => [-END + 4, 0, END - 4].flatMap((x) => bar([x, y, -4], [x, y, h], r, r, color, 4));
  const rail = (color: number, h: number, r: number) => bar([-END, y, h], [END, y, h], r, r, color, 4);
  if (look === "log") return [...posts(WOOD_DARK, 14, 3), ...rail(WOOD, 13, 3.4)];
  if (look === "rope") {
    // hung from a post at each end of the tile: the hand rope and the deck line sag between them
    const high = (x: number) => 14 + 12 * (x / END) ** 2, low = (x: number) => -4 * (1 - (x / END) ** 2);
    const hung = Array.from({ length: 6 }, (_, i) => {
      const a = -END + (i * END) / 3, b = a + END / 3;
      return [...bar([a, y, high(a)], [b, y, high(b)], 1.6, 1.6, ROPE, 4), ...bar([a, y, low(a)], [b, y, low(b)], 1.6, 1.6, ROPE, 4), ...i ? bar([a, y, low(a)], [a, y, high(a)], 0.9, 0.9, ROPE, 4) : []];
    }).flat();
    return [...[-END + 2, END - 2].flatMap((x) => bar([x, y, -4], [x, y, 26], 2.6, 2.6, WOOD_DARK, 4)), ...hung];
  }
  if (look === "hump") return [...box([0, y, 7], [2 * END, 7, 14], STONE), ...[-22, 0, 22].flatMap((x) => box([x, y, 15.5 + (x ? 0 : 3)], [24, 10, x ? 4 : 8], CAP))];
  if (look === "concrete") return [...box([0, y, 5], [2 * END, 5, 10], CONCRETE), ...posts(0x8f9aab, 20, 1.8), ...rail(0x8f9aab, 20, 2)];
  if (look === "steel") return [...posts(STEEL_BLUE, 20, 2.4), ...rail(STEEL_BLUE, 20, 2.4), ...rail(STEEL_BLUE, 10, 1.4)];
  if (look === "lattice") {
    // a truss: tall on the far side, low on the near one
    const h = far ? 42 : 22, step = END / 2;
    return [
      ...rail(IRON, h, 3.2),
      ...[0, 1, 2, 3].flatMap((i) => {
        const a = -END + i * step, up = i & 1;
        return [...bar([a, y, up ? h : 0], [a + step, y, up ? 0 : h], 1.8, 1.8, IRON, 4), ...bar([a, y, -4], [a, y, h], 2.2, 2.2, IRON, 4)];
      }),
      ...bar([END, y, -4], [END, y, h], 2.6, 2.6, IRON, 4),
    ];
  }
  // covered: its far side carries a roof, its near side a low rail
  if (!far) return [...posts(WOOD_DARK, 20, 3), ...rail(WOOD, 20, 3)];
  return [
    ...box([0, y, 18], [2 * END, 4, 36], WOOD), ...posts(WOOD_DARK, 86, 3.6),
    ...Array.from({ length: 7 }, (_, i) => box([-END + 6.5 + 13 * i, y - 3, 18], [2, 2, 34], WOOD_DARK)).flat(),
  ];
}

/** The lean-to roof of the covered bridge, over its far half: nobody on the deck is drawn under it. */
function roof(far: number): Poly[] {
  return Array.from({ length: 5 }, (_, i) => {
    const y = far * (END + 5 - i * 9), z = 82 + i * 5;
    return bar([-END, y, z], [END, y, z + 0.01], 6.5, 6.5, i & 1 ? ROOF : ROOF_B, 4, 0.45);
  }).flat();
}

/**
 * One piece: `far` is the side (+1 or -1 in y) that is away from the eye once the piece is turned. `deck` has no
 * guard, `side` one on +y, `mid` and `rail` both, `end` comes down to the land at +x.
 */
export function bridge(look: BridgeLook, part: BridgePart, n: number, far: number): Poly[] {
  const half = part === "deck" ? END : part === "side" ? 42 : 40, top = part === "rail" ? -6.5 : DECK;
  const sides = part === "deck" ? [] : part === "side" ? [1] : [1, -1];
  const edge = part === "side" ? 43 : 39;
  const span = [
    ...floor(look, half),
    ...sides.flatMap((s) => [...under(look, s * (edge - 3), s === far), ...guard(look, s * edge, s === far)]),
    ...look === "covered" && sides.includes(far) ? roof(far) : [],
  ];
  // the end of a low bridge slopes down to the bank
  const slope = part === "end" && n === 0 ? span.map((f) => ({ ...f, pts: f.pts.map((p): [number, number, number] => [p[0], p[1], p[2] - (6 * (p[0] + END)) / (2 * END)]) })) : span;
  const laid = lift(slope, LEVEL * n + top);
  // a low bridge has its arches under the water; flush with the banks, the rail one keeps its floor (works.ts)
  const under13 = part === "rail" && !n ? DECK + 6.5 : 0;
  return [...n < 2 ? lift(overEdge(lift(laid, under13)), -under13) : laid, ...part === "rail" ? lift(track(), LEVEL * n - 6.5) : []];
}

/** What stands in the water behind the deck of level `n`, at the two ends of its tile. A rope bridge hangs: nothing. */
export function foot(look: BridgeLook, n: number): Poly[] {
  if (look === "rope") return [];
  const top = LEVEL * n - 4, mid = (FOOT + top) / 2, high = top - FOOT;
  const column = (x: number, y: number): Poly[] => {
    if (look === "hump") return [...box([x, y, mid], [12, 18, high], DARK_STONE), ...box([x, y, FOOT + 4], [15, 23, 8], STONE_B)];
    if (look === "concrete") return [...bar([x, y, FOOT], [x, y, top], 8, 7, CONCRETE_B, 8), ...box([x, y, top - 2], [13, 20, 5], CONCRETE)];
    const color = look === "steel" ? STEEL_BLUE : look === "lattice" ? IRON : look === "log" ? WOOD : WOOD_DARK;
    return bar([x, y, FOOT], [x, y, top], look === "log" ? 6 : 4.4, look === "log" ? 5.2 : 3.6, color, 6);
  };
  const xs = [-END + 6, END - 6], ys = [-31, 31];
  const braces = look === "lattice" || look === "covered"
    ? xs.flatMap((x) => [...bar([x, -31, FOOT + 4], [x, 31, top - 4], 1.8, 1.8, look === "lattice" ? IRON : WOOD_DARK, 4), ...bar([x, 31, FOOT + 4], [x, -31, top - 4], 1.8, 1.8, look === "lattice" ? IRON : WOOD_DARK, 4)])
    : [];
  return [...xs.flatMap((x) => ys.flatMap((y) => column(x, y))), ...braces];
}

/** The looks a track is laid on, and those a road takes. */
export const BRIDGE_PARTS: Record<BridgeLook, BridgePart[]> = {
  log: ["mid", "end", "deck", "side"], covered: ["mid", "end", "deck", "side"], hump: ["mid", "end", "deck", "side"], rope: ["mid", "end"],
  lattice: ["mid", "end", "deck", "side", "rail"], steel: ["mid", "end", "deck", "side", "rail"], concrete: ["mid", "end", "deck", "side", "rail"],
};
