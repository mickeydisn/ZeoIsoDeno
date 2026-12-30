/**
 * The edges of a canal and what lives on the water (BRIDGES.md), one tile each, sheet px, the water at z = 0. Pure.
 * A water tile takes `canal_<bank>_edge` on each side that is land (DIR that side), `_out` where two of its edges
 * meet and `_in` where only the diagonal is land (DIR the corner N W S E), which makes every join (straight, bend,
 * tee, cross, end, a natural river met) at any width.
 */
import type { Vec3 } from "../../voxelEnv/types.ts";
import { ball, bar, box, flat, move, type Poly, yaw } from "../solid.ts";
import type { Anim } from "../sheet.ts";

const END = 45.5, WIDE = 13;
const STONE = 0xc3b9a6, STONE_B = 0xb3a893, DARK_STONE = 0x8f8575, CAP = 0xdcd4c2;
const WOOD = 0xb57a42, WOOD_DARK = 0x6b4a30, WOOD_LIGHT = 0xc98d50;
const GRASS = 0x76b947, GRASS_DARK = 0x5f9c39, EARTH = 0xa9743f, FOAM = 0xf2fbff, RIPPLE = 0x9fd8f0;

export type Bank = "stone" | "wood" | "earth";

/** The bank along +y from x = `a` to `b`. */
function edge(kind: Bank, a = -END, b = END): Poly[] {
  const long = b - a, mid = (a + b) / 2, at = (i: number, n: number) => a + (long * (i + 0.5)) / n;
  if (kind === "stone") {
    const n = Math.max(1, Math.round(long / 22));
    return [
      ...box([mid, END - WIDE / 2 + 1, 2], [long, WIDE - 2, 6], DARK_STONE),
      ...Array.from({ length: n }, (_, i) => box([at(i, n), END - WIDE / 2, 6.5], [long / n - 1.2, WIDE, 5], i & 1 ? STONE : CAP)).flat(),
    ];
  }
  if (kind === "wood") {
    const n = Math.max(1, Math.round(long / 30));
    return [
      ...box([mid, END - WIDE / 2 + 2, 2], [long, WIDE - 4, 5], EARTH),
      ...box([mid, END - WIDE + 3, 4], [long, 3, 8], WOOD),
      ...box([mid, END - 2, 6], [long, 4, 2.5], GRASS),
      ...Array.from({ length: n }, (_, i) => bar([at(i, n), END - WIDE + 1, -2], [at(i, n), END - WIDE + 1, 11], 3.4, 3, WOOD_DARK, 6)).flat(),
    ];
  }
  const n = Math.max(1, Math.round(long / 18));
  return [
    // a lip of grass going down to the water, ragged along it
    { pts: [[a, END - WIDE, 0.5], [b, END - WIDE, 0.5], [b, END, 8], [a, END, 8]] as Vec3[], color: GRASS },
    ...Array.from({ length: n }, (_, i) => [
      ...ball([at(i, n), END - WIDE + (i % 3), 1], [long / n / 2 + 1, 3.5 + (i % 2) * 1.5, 3], i % 3 ? EARTH : GRASS_DARK, 0),
      ...i % 3 === 1 ? ball([at(i, n) + 4, END - 5, 6], [3.5, 3, 2.5], GRASS_DARK, 0) : [],
    ]).flat(),
  ];
}

/** The corner of land in the (+x, +y) angle between two open sides. */
const inner = (kind: Bank): Poly[] => [...edge(kind, END - WIDE, END)];

/** What marks the angle where two edges meet: a squat pillar of stone, a tall pile, a tuft on a mound. */
function outer(kind: Bank): Poly[] {
  const at = END - 7;
  if (kind === "stone") return [...box([at, at, 6], [15, 15, 14], STONE_B), ...box([at, at, 14.5], [17, 17, 4], CAP)];
  if (kind === "wood") return [...bar([at, at, -2], [at, at, 16], 5, 4.4, WOOD_DARK, 7), ...ball([at, at, 16], [4.6, 4.6, 2.4], WOOD_LIGHT, 0)];
  return [...ball([at, at, 4], [9, 9, 6], GRASS, 0), ...ball([at - 3, at + 2, 8], [4, 4, 4], GRASS_DARK, 0)];
}

/** A clump of reeds with their brown heads, by the side +y. */
function reeds(seed: number): Poly[] {
  return Array.from({ length: 9 }, (_, i) => {
    const x = ((i * 37 + seed * 11) % 29) - 14, y = END - 16 + ((i * 17 + seed * 5) % 11) - 5, h = 14 + ((i * 7 + seed) % 14), lean = ((i + seed) % 3) - 1;
    return [
      ...bar([x, y, -1], [x + lean * 3, y, h], 1.3, 0.7, i & 1 ? GRASS : GRASS_DARK, 4),
      ...i % 3 === 0 ? bar([x + lean * 3, y, h - 1], [x + lean * 3.5, y, h + 6], 2, 2, EARTH, 5) : [],
    ];
  }).flat();
}

const post = (): Poly[] => [
  ...bar([0, END - 9, -3], [0, END - 9, 18], 4.5, 4, WOOD_DARK, 7),
  ...bar([0, END - 9, 12], [0, END - 9, 15], 5.6, 5.6, 0xe8d8b0, 7),
  ...ball([0, END - 9, 19], [4.6, 4.6, 2.4], WOOD_LIGHT, 0),
];

/** A small stone quay along +y, its steps going down to the water at the +x end. */
const quay = (): Poly[] => [
  ...box([-12, END - 11, 5], [67, 22, 12], STONE_B),
  ...box([-12, END - 11, 12], [69, 23, 3], CAP),
  ...[0, 1, 2].flatMap((i) => box([25 + i * 8, END - 11, 4 - i * 2], [8, 22, 10 - i * 4], i & 1 ? STONE : DARK_STONE)),
  ...bar([-34, END - 14, 13], [-34, END - 14, 24], 3.6, 3, WOOD_DARK, 6),
  ...ball([-4, END - 8, 17], [5, 5, 4], 0xc88a45, 0),
];

/** A lock gate across a canal along x, as an ornament: two leaves meeting in a shallow point, their beams on the banks. */
const lock = (): Poly[] =>
  [1, -1].flatMap((s) => [
    ...bar([0, s * END, 11], [8, s * 1.5, 11], 12, 12, WOOD_DARK, 4, 0.3),
    ...bar([0, s * END, 19], [8, s * 1.5, 19], 2.6, 2.6, WOOD_LIGHT, 4),
    ...bar([-2, s * (END + 12), 27], [5, s * 14, 27], 4, 4, WOOD, 4),
    ...box([0, s * (END + 2), 12], [13, 8, 28], DARK_STONE),
    ...box([0, s * (END + 2), 28], [15, 10, 4], CAP),
  ]);

/** Short light strokes drifting along +x: the water of a canal flows slowly. */
const flow = (frame: number): Poly[] =>
  [[-30, -18, 16], [6, 4, 11], [-12, 22, 9], [28, -6, 13]].flatMap(([x, y, long]) => {
    const to = ((x + END + (frame * 2 * END) / 4) % (2 * END)) - END;
    return flat(box([Math.min(to, END - long / 2), y, 0.4], [long, 2.4, 0.6], RIPPLE));
  });

/** Foam round the foot of a pillar at the middle of the tile. */
const foam = (frame: number): Poly[] =>
  Array.from({ length: 11 }, (_, i) => {
    const a = ((i + frame / 4) / 11) * Math.PI * 2, r = 17 + ((i + frame) % 3) * 3;
    return flat(ball([Math.cos(a) * r, Math.sin(a) * r * 1.3, 0.5], [3 + ((i + frame) % 2) * 1.6, 3, 1.4], FOAM, 0));
  }).flat();

const BANKS: Bank[] = ["stone", "wood", "earth"];

/** What was built along +y, laid along +x: the side DIR points at. */
const toDir = (faces: Poly[]): Poly[] => move(faces, (p) => yaw(p, -90));
const turns = (faces: () => Poly[], angles = [0, 90, 180, 270]): (() => Poly[])[] => angles.map((a) => () => move(faces(), (p) => yaw(p, a)));

/** The frames of each label: NE NW SW SE; for a corner, those then N W S E (the same four angles). */
export const CANAL: Record<string, (() => Poly[])[]> = Object.fromEntries([
  ...BANKS.flatMap((k) => [
    [`canal_${k}_edge`, turns(() => toDir(edge(k)))],
    [`canal_${k}_in`, [...turns(() => inner(k)), ...turns(() => inner(k))]],
    [`canal_${k}_out`, [...turns(() => outer(k)), ...turns(() => outer(k))]],
  ]),
  ["canal_reeds", turns(() => toDir(reeds(1)))], ["canal_post", turns(() => toDir(post()))],
  ["canal_quay", turns(() => toDir(quay()))], ["canal_lock", turns(lock)],
] as [string, (() => Poly[])[]][]);

/** The shade of a deck on the water, DIR along the deck: drawn see-through by the bake. */
export const shade = (): Poly[] => flat(box([0, 0, 0.3], [2 * END, 76, 0.4], 0x10304a));

/** `water_flow` (4 frames, DIR of the flow) and `water_foam`, laid on water. */
export const waterAnims = (): Anim[] => [
  { label: "water_flow", frames: 4, draw: flow, bare: true },
  { label: "water_foam", frames: 4, draw: foam, bare: true },
];
