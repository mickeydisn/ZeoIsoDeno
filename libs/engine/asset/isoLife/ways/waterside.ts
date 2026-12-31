/** What lives on the water (BRIDGES.md): reeds, a post, foam, the shade of a deck. One tile each, sheet px, the water at z = 0. Pure. */
import { ball, bar, box, flat, move, type Poly, yaw } from "../solid.ts";
import type { Anim } from "../sheet.ts";

const END = 45.5;
const WOOD_DARK = 0x6b4a30, WOOD_LIGHT = 0xc98d50;
const GRASS = 0x76b947, GRASS_DARK = 0x5f9c39, EARTH = 0xa9743f, FOAM = 0xf2fbff;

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

/** Foam round the foot of a pillar at the middle of the tile. */
const foam = (frame: number): Poly[] =>
  Array.from({ length: 11 }, (_, i) => {
    const a = ((i + frame / 4) / 11) * Math.PI * 2, r = 17 + ((i + frame) % 3) * 3;
    return flat(ball([Math.cos(a) * r, Math.sin(a) * r * 1.3, 0.5], [3 + ((i + frame) % 2) * 1.6, 3, 1.4], FOAM, 0));
  }).flat();

/** What was built along +y, laid along +x: the side DIR points at. */
const toDir = (faces: Poly[]): Poly[] => move(faces, (p) => yaw(p, -90));
const turns = (faces: () => Poly[]): (() => Poly[])[] => [0, 90, 180, 270].map((a) => () => move(faces(), (p) => yaw(p, a)));

/** The frames of each label: NE NW SW SE. */
export const WATERSIDE: Record<string, (() => Poly[])[]> = {
  water_reeds: turns(() => toDir(reeds(1))),
  water_post: turns(() => toDir(post())),
};

/** The shade of a deck on the water, DIR along the deck: drawn see-through by the bake. */
export const shade = (): Poly[] => flat(box([0, 0, 0.3], [2 * END, 76, 0.4], 0x10304a));

/** `water_foam` (4 frames), laid on water. */
export const waterAnims = (): Anim[] => [
  { label: "water_foam", frames: 4, draw: foam, bare: true },
];
