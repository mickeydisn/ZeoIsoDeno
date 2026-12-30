/**
 * Research, age 3: the towers that are a joint of a hall (houseTower.ts), drawn with the halls of ages 2 to 5. `alchemy`:
 * in a bend, a tower with a belly under a floor of oak, its bulb of copper, its flue that twists. `loft`: over a
 * crossing, the scrolls in their holes all round, the louvres that air them, a roof like a bell. Pure.
 */
import { ELECTRIC_PALETTE } from "../quarters/electricTools.ts";
import { FAMILIES } from "../../../building/grow/quarters/quarters.ts";
import { hostsOf, round, stones, type Tower, towerModels } from "../houses/houseTower.ts";
import { RESEARCH2 } from "./research2.ts";
import { RESEARCH3 } from "./research3.ts";
import { RESEARCH4 } from "./research4.ts";
import { RESEARCH5 } from "./age56/research5.ts";
import { archN, beam, box, cyl, type Model, PALETTE, type Primitive, rock, rod, turned, vial } from "./researchTools.ts";

/** What a tower takes from its hall: its walls (stone, dark, light), its timber, the tiles of its roof and their line. */
interface Dress {
  wall: [string, string, string];
  timber: string;
  tiles: [string, string];
  line: string;
}
const Q = Math.PI / 2, TAU = Math.PI * 2;

/** A roof over a round, a line down each edge. */
function capOf(n: number, profile: [number, number][], [a, b]: [string, string], line: string): Primitive[] {
  const out = round(n).ring(profile, (i, k) => (i + k) % 2 ? a : b), at = (r: number, z: number, i: number) => { const t = Q + Math.PI / n + (i * TAU) / n; return [Math.cos(t) * r, Math.sin(t) * r, z + 0.01] as [number, number, number]; };
  for (let i = 0; i < n; i++) profile.slice(1).forEach(([r, z], k) => out.push(rod(at(...profile[k], i), at(r, z, i), 0.022, 0.022, line, 5)));
  return out;
}

const alchemy: Tower<Dress> = {
  base: ({ ridge, at: z }, { wall: [stone, dark, light] }) => {
    const n = 14, { ring, face, apothem } = round(n);
    // the belly
    const swell: [number, number][] = [[1.0, 0.2], [1.13, z * 0.22], [1.18, z * 0.42], [1.1, z * 0.66], [0.92, z * 0.88], [0.88, z]];
    const at = (h: number) => { const k = Math.max(1, swell.findIndex(([, b]) => b >= h)), [r0, z0] = swell[k - 1], [r1, z1] = swell[k]; return r0 + ((r1 - r0) * (h - z0)) / (z1 - z0); };
    const out: Primitive[] = [
      ...ring([[1.16, 0], [1.12, 0.18], [1.0, 0.24]], (i) => i % 2 ? dark : stone), ...ring(swell, () => stone), ...stones(n, at, 0.34, z - 0.2, [light, dark, light]),
      ...[0.42, 0.86].flatMap((k) => ring([[at(z * k) + 0.015, z * k - 0.05], [at(z * k) + 0.045, z * k], [at(z * k) + 0.015, z * k + 0.05]], () => "copper")),
    ];
    // round windows, the light of what boils behind each
    for (const [i, k, c] of [[-1, 0.53, "sap"], [-2, 0.24, "glow"], [-3, 0.55, "metal"], [1, 0.64, "glow"], [2, 0.28, "sap"], [3, 0.55, "metal"], [0, 0.64, "metal"]] as [number, number, string][]) {
      const y = -apothem(at(z * k));
      out.push(...face(i, [rod([0, y + 0.05, z * k], [0, y - 0.05, z * k], 0.19, 0.19, "copperB", 12), rod([0, y, z * k], [0, y - 0.065, z * k], 0.14, 0.14, c, 12), box("copperB", 0.28, 0.02, 0.025, 0, y - 0.07, z * k - 0.012), box("copperB", 0.025, 0.02, 0.28, 0, y - 0.07, z * k - 0.14)]));
    }
    // the foot of the flue, out of the roof; the door
    const y = -apothem(1.04) - 0.06, foot = Math.max(0.5, ridge - 1.3);
    return [...out, rod([FLUE[0], FLUE[1], foot], [FLUE[0], FLUE[1], z], 0.11, 0.11, stone, 8), ...archN(0, y, 0.46, 0, 0.9, light, "oakB", false, 0.06), box("copperB", 0.44, 0.03, 0.04, 0, y - 0.04, 0.3), box("copperB", 0.44, 0.03, 0.04, 0, y - 0.04, 0.6), box(light, 0.7, 0.26, 0.07, 0, y - 0.1, 0)];
  },
  top: (rng, { timber }) => {
    const n = 14, z = 0.4, top = z + 0.84, U = 1.16, { ring, each, apothem, side } = round(n), w = side(U), a = apothem(U);
    const out: Primitive[] = [
      // the floor of oak on its struts, vials in its windows
      ...ring([[0.88, 0], [0.86, z]], () => "limeB"), ...each(() => [beam(timber, [0, -apothem(0.88), 0.04], [0, -a + 0.02, z + 0.02], 0.08)]), ...ring([[0.86, z - 0.03], [U + 0.05, z], [U + 0.05, z + 0.09]], () => timber), ...ring([[U, z + 0.06], [U, top]], () => "plaster"),
      ...each((i) => [box(timber, 0.08, 0.06, top - z, -w / 2, -a - 0.01, z), box(timber, w, 0.05, 0.07, 0, -a - 0.012, top - 0.07), box(timber, w, 0.05, 0.05, 0, -a - 0.012, z + 0.24),
        ...(i % 2 ? [beam(timber, [-w / 2, -a - 0.012, z + 0.3], [w / 2, -a - 0.012, top - 0.08], 0.045)] : [box("lit", w - 0.14, 0.03, 0.4, 0, -a - 0.008, z + 0.31), ...vial(["sap", "metal", "rose"][(i / 2) % 3], 0, -a - 0.06, z + 0.3, 1.7)])]),
      // the bulb of copper with its neck, like a still turned over
      ...ring([[U + 0.2, top - 0.05], [U + 0.2, top + 0.02]], () => "copperB"),
      ...capOf(n, [[U + 0.2, top + 0.01], [0.98, top + 0.12], [0.88, top + 0.28], [1.0, top + 0.56], [1.0, top + 0.82], [0.8, top + 1.12], [0.46, top + 1.38], [0.2, top + 1.62], [0.12, top + 1.95], [0.1, top + 2.2]], ["copper", "metal"], "copperB"),
      rock("gold", 0, 0, top + 2.28, 0.15, 0.15, 0.15, rng, 0, 1), rod([0, 0, top + 2.38], [0, 0, top + 2.72], 0.03, 0.012, "gold", 6),
    ];
    // the flue, twisted, that climbs beside the bulb; its smoke
    const flue = Array.from({ length: 13 }, (_, i): [number, number, number] => [FLUE[0] + 0.07 * Math.sin(i * 1.1), FLUE[1] - 0.05 * Math.sin(i * 1.3), (i / 12) * (top + 1.55)]);
    flue.slice(1).forEach((p, i) => out.push(rod(flue[i], p, 0.1, 0.1, i % 2 ? "limeD" : "limeB", 8)));
    const [fx, fy, fz] = flue[12];
    return [...out, cyl("copperB", 0.16, 0.08, fx, fy, fz, 9), cyl("dark", 0.09, 0.02, fx, fy, fz + 0.08, 8), ...[0, 1, 2].map((i) => rock("ivory", fx + 0.05 * i, fy - 0.04 * i, fz + 0.24 + i * 0.2, 0.1 + i * 0.03, 0.1 + i * 0.03, 0.09 + i * 0.02, rng, 0.1, 1))];
  },
};
/** Where the alchemist's flue stands. */
const FLUE = [0.94, -1.04] as const;

const loft: Tower<Dress> = {
  base: ({ ridge, at }, { tiles, timber }) => {
    const n = 8, R = 1.0, { ring } = round(n), z = Math.min(at - 0.1, ridge + 0.06);
    return [...ring([[R, ridge - 0.9], [R, at]], () => tiles[1]), ...ring([[1.28, ridge - 0.34], [1.08, ridge - 0.04], [R, z]], (i, k) => tiles[(i + k) % 2]), ...ring([[R + 0.05, at - 0.08], [R + 0.05, at]], () => timber)];
  },
  top: (rng, { timber, tiles, line }) => {
    const n = 8, R = 1.0, z = 0.04, mid = z + 0.8, top = mid + 0.86, { ring, each, apothem, side } = round(n), a = apothem(R), w = side(R), ends = ["ivory", "hideC", "ivory", "bone"];
    return [
      ...ring([[R, 0], [R, mid]], () => "dark"), ...ring([[R + 0.08, 0], [R + 0.08, z + 0.1]], () => timber),
      // the scrolls lie in their holes, their ends to the light, some tied with a ribbon
      ...each((i) => [
        box(timber, 0.11, 0.1, top - z, -w / 2, -a - 0.02, z), box(timber, w, 0.09, 0.05, 0, -a - 0.03, z + 0.42),
        ...[-0.24, 0, 0.24].flatMap((x, c) => [0, 1].flatMap((r) => { const h = z + 0.27 + r * 0.32; return (i + c * 2 + r) % 7 === 6 ? [] : [rod([x, -a + 0.1, h], [x, -a - 0.1, h], 0.105, 0.105, ends[(i + c + r) % 4], 10), rod([x, -a - 0.09, h], [x, -a - 0.108, h], 0.04, 0.04, (i + c + r) % 3 ? "hideD" : "ochre", 7)]; })),
      ]),
      ...ring([[R, mid - 0.03], [R + 0.14, mid], [R + 0.14, mid + 0.08], [R - 0.06, mid + 0.1]], () => timber),
      // the louvres, lamplight behind them
      ...ring([[R - 0.12, mid], [R - 0.12, top]], () => "lit"), ...each(() => [0, 1, 2, 3, 4].map((k) => box(timber, w - 0.1, 0.17, 0.03, 0, -a + 0.03, mid + 0.14 + k * 0.145, 0, 0.6))),
      ...ring([[R + 0.02, top - 0.07], [R + 0.22, top - 0.02], [R + 0.22, top + 0.04]], () => timber),
      ...capOf(n, [[R + 0.26, top + 0.02], [1.0, top + 0.2], [0.82, top + 0.46], [0.74, top + 0.8], [0.62, top + 1.1], [0.38, top + 1.34], [0.03, top + 1.48]], tiles, line),
      // a great scroll with ends of gold for its vane
      rod([0, 0, top + 1.4], [0, 0, top + 1.95], 0.035, 0.03, "gold", 6), ...turned([rod([-0.27, 0, top + 2.02], [0.27, 0, top + 2.02], 0.09, 0.09, "ivory", 10), ...[-0.3, 0.3].map((x) => rock("gold", x, 0, top + 2.02, 0.09, 0.1, 0.1, rng, 0, 1)), box("ochre", 0.09, 0.2, 0.2, 0, 0, top + 1.92)], Q / 2),
    ];
  },
};

const DRESS: Dress = { wall: ["limeB", "limeC", "lime"], timber: "oak", tiles: ["slate", "slateC"], line: "slateD" };
const HOSTS: Record<string, [Model, Dress]> = {
  script: [RESEARCH3.script, DRESS], long: [RESEARCH2.long, { ...DRESS, wall: ["stone1C", "stone1B", "bone"], tiles: ["shake", "shakeC"] }],
  wing: [RESEARCH4.wing, { ...DRESS, wall: ["marbleB", "marbleC", "marble"], tiles: ["lead", "leadB"] }], study5: [RESEARCH5.study5, { ...DRESS, wall: ["cem", "cemB", "lime"], tiles: ["ind6", "slateC"] }],
};
export const RESEARCH_TOWERS: Record<string, Model> = { ...towerModels("alchemy", hostsOf(FAMILIES.research1.own.alchemy.tower!, HOSTS), { Turn: alchemy }, [DRESS]), ...towerModels("loft", hostsOf(FAMILIES.research1.own.loft.tower!, HOSTS), { Fork: loft }, [DRESS]) };
/** The colours of the halls of age 5 beside those of research. */
export const TOWERS_PALETTE: Record<string, string> = { ...ELECTRIC_PALETTE, ...PALETTE };
