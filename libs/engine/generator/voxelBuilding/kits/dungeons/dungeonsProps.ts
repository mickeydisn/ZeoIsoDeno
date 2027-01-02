/**
 * Small pieces that stand alone in a dungeon, on one tile, about its middle (dungeonDressing.ts): for each dungeon a
 * light, something tall and something low. Their colours are those of DUNGEON_PALETTE. Pure.
 */
import type { DungeonId } from "../../../building/grow/dungeons/dungeonGraph.ts";
import { box, cyl, type Primitive, rock, rod, type Rng } from "../homes/homesTools.ts";

type Draw = (rng: Rng) => Primitive[];
export interface DungeonProps {
  light: Draw;
  tall: Draw;
  low: Draw;
}

const jig = (rng: Rng, a: number) => (rng() - 0.5) * 2 * a;
const some = (n: number, draw: (i: number) => Primitive[]): Primitive[] => Array.from({ length: n }, (_, i) => draw(i)).flat();
/** Two tongues of fire, one in the other. */
const fire = (z: number, r: number, outer: string, inner: string): Primitive[] => [cyl(outer, r, r * 2.4, 0, 0, z, 6, 0.02), cyl(inner, r * 0.55, r * 1.7, 0, -r * 0.5, z + 0.01, 5, 0.01)];
const head = (x: number, y: number, z: number, rng: Rng): Primitive[] => [rock("bone", x, y, z + 0.1, 0.13, 0.13, 0.12, rng, 0.08, 1), box("boneB", 0.12, 0.08, 0.07, x, y - 0.09, z), box("void", 0.04, 0.03, 0.045, x - 0.05, y - 0.13, z + 0.09), box("void", 0.04, 0.03, 0.045, x + 0.05, y - 0.13, z + 0.09)];

export const DUNGEON_PROPS: Record<DungeonId, DungeonProps> = {
  barrows: {
    // a stone with a fire in its bowl
    light: (rng) => [rock("lichenB", 0, 0, 0.16, 0.27, 0.24, 0.22, rng, 0.2, 0), cyl("granite", 0.17, 0.12, 0, 0, 0.32, 7, 0.22), ...fire(0.42, 0.14, "ember", "emberB")],
    // two leaning stones, one marked with ochre
    tall: (rng) => [rod([-0.16, 0.05, 0], [-0.22, 0.02, 1.15], 0.2, 0.11, "lichen", 5), rod([0.2, -0.05, 0], [0.26, 0, 0.7], 0.16, 0.1, "lichenB", 5), box("ochre", 0.05, 0.03, 0.3, -0.2, -0.17, 0.45), rock("turf", 0, 0.08, 0.04, 0.42, 0.34, 0.1, rng, 0.25, 0)],
    low: (rng) => [rock("peat", 0, 0, 0.03, 0.42, 0.38, 0.08, rng, 0.2, 0), ...head(-0.15, -0.08, 0.05, rng), ...head(0.16, 0, 0.05, rng), ...head(0, -0.03, 0.24, rng), rod([-0.36, 0.2, 0.05], [0.3, 0.28, 0.1], 0.04, 0.03, "boneB", 5)],
  },
  camp: {
    // a brazier on three legs
    light: () => [...some(3, (i) => { const a = i * 2.094; return [rod([Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0], [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0.5], 0.025, 0.025, "iron", 4)]; }), cyl("iron", 0.12, 0.14, 0, 0, 0.42, 8, 0.24), ...fire(0.54, 0.15, "ember", "emberB")],
    // a torn banner
    tall: (rng) => [rod([0, 0, 0], [jig(rng, 0.05), 0, 1.5], 0.045, 0.03, "stake", 5), rod([-0.05, 0, 1.4], [0.5, 0, 1.36], 0.025, 0.02, "stakeB", 4), box(rng() < 0.5 ? "red" : "indigo", 0.4, 0.03, 0.5, 0.24, 0, 0.86), box("redF", 0.16, 0.03, 0.22, 0.14, 0, 0.66), rock("duneC", 0, 0, 0.02, 0.3, 0.26, 0.1, rng, 0.2, 1)],
    low: (rng) => [box("stake", 0.42, 0.42, 0.36, -0.16, 0.12, 0, 0.2), box("stakeC", 0.44, 0.06, 0.05, -0.16, 0.12, 0.17, 0.2), box("stakeB", 0.28, 0.28, 0.24, -0.18, 0.12, 0.36, 0.7), cyl("clay", 0.12, 0.28, 0.22, -0.18, 0, 8, 0.07), cyl("clay", 0.07, 0.07, 0.22, -0.18, 0.28, 8, 0.1), rock("cream", 0.24, 0.22, 0.1, 0.17, 0.14, 0.13, rng, 0.15, 1)],
  },
  necropolis: {
    light: () => [box("limeD", 0.5, 0.5, 0.1, 0, 0, 0), cyl("limeC", 0.16, 0.5, 0, 0, 0.1, 8, 0.13), box("lapis", 0.32, 0.32, 0.06, 0, 0, 0.6), cyl("gold", 0.12, 0.1, 0, 0, 0.66, 8, 0.2), ...fire(0.74, 0.12, "ember", "emberB")],
    // a broken column, its drum beside it
    tall: (rng) => [box("limeB", 0.56, 0.56, 0.1, -0.1, 0.08, 0), cyl("lime", 0.2, 0.9 + rng() * 0.4, -0.1, 0.08, 0.1, 9, 0.18), cyl("gold", 0.21, 0.05, -0.1, 0.08, 0.3, 9), cyl("lapisB", 0.205, 0.05, -0.1, 0.08, 0.38, 9), rod([0.16, -0.3, 0.13], [0.42, -0.16, 0.13], 0.14, 0.14, "limeC", 8)],
    low: (rng) => some(3, (i) => { const x = [-0.24, 0.2, 0.02][i], y = [0.1, 0.16, -0.22][i], k = 0.8 + rng() * 0.4, role = ["lapisB", "limeC", "clay"][i]; return [cyl(role, 0.09 * k, 0.16 * k, x, y, 0, 8, 0.17 * k), cyl(role, 0.17 * k, 0.18 * k, x, y, 0.16 * k, 8, 0.07 * k), cyl("gold", 0.1 * k, 0.05, x, y, 0.34 * k, 8)]; }),
  },
  cathedral: {
    // a stand of candles
    light: () => [cyl("black", 0.22, 0.06, 0, 0, 0, 8), rod([0, 0, 0.05], [0, 0, 0.7], 0.035, 0.03, "black", 6), box("black", 0.62, 0.05, 0.05, 0, 0, 0.68), ...some(3, (i) => { const x = (i - 1) * 0.27, h = i === 1 ? 0.26 : 0.17; return [cyl("pale", 0.05, h, x, 0, 0.73, 6), cyl("glow", 0.045, 0.13, x, 0, 0.73 + h, 5, 0.005)]; })],
    // a pinnacle fallen from the roof, upright again
    tall: (rng) => [box("slD", 0.5, 0.5, 0.18, 0, 0, 0), box("sl", 0.34, 0.34, 0.5, 0, 0, 0.18, jig(rng, 0.1)), box("glassB", 0.14, 0.36, 0.28, 0, 0, 0.28), cyl("slB", 0.27, 0.75, 0, 0, 0.68, 4, 0.02), ...some(4, (i) => [cyl("slD", 0.06, 0.24, Math.cos(i * 1.571 + 0.785) * 0.22, Math.sin(i * 1.571 + 0.785) * 0.22, 0.66, 4, 0.01)])],
    low: (rng) => [box("dead", 0.8, 0.26, 0.07, 0, -0.06, 0.24), box("dead", 0.8, 0.06, 0.36, 0, 0.1, 0.24, 0, 0, 0), ...[-0.34, 0.34].map((x) => box("yew", 0.07, 0.3, 0.26, x, 0, 0)), cyl("pale", 0.05, 0.12, jig(rng, 0.25), -0.08, 0.31, 6), cyl("glow", 0.035, 0.09, 0.3, -0.08, 0.31, 5, 0.005)],
  },
  foundry: {
    // a crucible still full
    light: () => [...some(4, (i) => [box("steelB", 0.07, 0.07, 0.26, Math.cos(i * 1.571 + 0.785) * 0.26, Math.sin(i * 1.571 + 0.785) * 0.26, 0)]), cyl("soot", 0.2, 0.34, 0, 0, 0.18, 10, 0.3), cyl("moltenB", 0.25, 0.03, 0, 0, 0.51, 10), cyl("molten", 0.12, 0.06, 0.05, 0, 0.53, 6, 0.04)],
    tall: (rng) => [box("sootB", 0.5, 0.5, 0.14, 0, 0, 0), cyl("oxB", 0.17, 0.95, 0, 0, 0.14, 9, 0.15), cyl("hazard", 0.18, 0.09, 0, 0, 0.42, 9), cyl("hazard", 0.175, 0.09, 0, 0, 0.66, 9), cyl("steel", 0.22, 0.1, 0, 0, 1.08, 9), rod([0.1, 0, 0.8], [0.4, jig(rng, 0.1), 0.72], 0.07, 0.07, "ox", 7), rod([0.4, 0, 0.75], [0.4, 0, 0.1], 0.07, 0.07, "ox", 7)],
    low: () => [box("sootB", 0.74, 0.56, 0.08, 0, 0, 0), ...some(3, (i) => [box("steel", 0.18, 0.46, 0.12, (i - 1) * 0.22, 0, 0.08)]), ...some(2, (i) => [box("steelB", 0.46, 0.17, 0.12, 0, (i - 0.5) * 0.24, 0.2)]), box("moltenB", 0.16, 0.4, 0.11, 0.02, 0, 0.32, 0.3)],
  },
  junction: {
    light: () => [box("cementD", 0.36, 0.36, 0.12, 0, 0, 0), rod([0, 0, 0.1], [0, 0, 1.15], 0.045, 0.035, "alloyB", 6), rod([0, 0, 1.13], [0.24, 0, 1.2], 0.03, 0.03, "alloyB", 5), box("alloyC", 0.26, 0.16, 0.06, 0.24, 0, 1.18), box("amber", 0.2, 0.12, 0.05, 0.24, 0, 1.13)],
    // crystals out of the paving
    tall: (rng) => [rock("cementD", 0, 0, 0.05, 0.4, 0.36, 0.12, rng, 0.25, 0), ...some(5, (i) => { const a = i * 1.257, d = i ? 0.18 : 0, h = i ? 0.4 + rng() * 0.35 : 1.05; return [rod([Math.cos(a) * d, Math.sin(a) * d, 0], [Math.cos(a) * d * 2.1, Math.sin(a) * d * 2.1, h], 0.12, 0.01, i % 2 ? "violet" : "violetB", 5)]; })],
    low: (rng) => some(3, (i) => { const x = [-0.22, 0.2, 0][i], y = [0.12, 0.16, -0.2][i], h = 0.4 + jig(rng, 0.04); return [cyl(i === 1 ? "copper" : "hazard", 0.17, h, x, y, 0, 9), cyl("alloyD", 0.176, 0.05, x, y, h * 0.3, 9), cyl("alloyD", 0.176, 0.05, x, y, h * 0.65, 9), cyl("aether", 0.09, 0.02, x, y, h, 7)]; }),
  },
  launchsite: {
    light: () => [cyl("padB", 0.27, 0.08, 0, 0, 0, 8), cyl("white", 0.11, 0.62, 0, 0, 0.08, 8, 0.09), cyl("orange7", 0.115, 0.08, 0, 0, 0.3, 8), cyl("cyan", 0.12, 0.2, 0, 0, 0.7, 8), cyl("whiteD", 0.14, 0.05, 0, 0, 0.9, 8)],
    // an antenna and its dish
    tall: () => [box("pad", 0.46, 0.46, 0.1, 0, 0, 0), rod([0, 0, 0.1], [0, 0, 0.8], 0.06, 0.05, "whiteD", 6), rod([0, 0.02, 0.86], [0, -0.16, 1.02], 0.1, 0.38, "white", 10), rod([0, -0.16, 1.02], [0, -0.36, 1.2], 0.02, 0.015, "navy", 4), rock("orange7", 0, -0.37, 1.21, 0.05, 0.05, 0.05, () => 0.5, 0, 0)],
    low: (rng) => [box("white", 0.44, 0.4, 0.34, -0.17, 0.1, 0), box("orange7", 0.45, 0.41, 0.06, -0.17, 0.1, 0.14), box("navy", 0.3, 0.3, 0.26, 0.24, -0.12, 0, jig(rng, 0.4)), box("cyan", 0.12, 0.31, 0.05, 0.24, -0.12, 0.12), box("whiteB", 0.28, 0.26, 0.2, -0.15, 0.1, 0.34, 0.4)],
  },
};
