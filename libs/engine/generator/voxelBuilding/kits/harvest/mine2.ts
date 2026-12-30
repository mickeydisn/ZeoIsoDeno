/**
 * The mining camp of age 2 (grow/quarters/mine2.json): what is not a mine of the game already (placed.ts). The pit head where
 * the ore is sorted, the miners' shelter, lanterns and wagons. The front is -y. Pure.
 */
import { colours } from "../town/placed.ts";
import { barrel, barrow, beam, board, box, cyl, ground, heap, post, trestle, type Rng } from "../drawing/hameauOutils.ts";
import { oreBlock, thatchRoof } from "../drawing/rustique.ts";
import type { Model, Primitive } from "../research/researchTools.ts";

/** The colours of the mines of the age. */
const named = colours("mine_fer");
const basket = (x: number, y: number, ore: string, rng: Rng): Primitive[] => [cyl("wicker", 0.13, 0.17, x, y, 0, 10, 0.17), ...heap([ore], x, y, 0.11, 0.11, 6, 0.07, 0.22, rng)];
const lantern = (x: number, y: number, h = 0.95): Primitive[] => [post(x, y, h, 0.045), box("woodDark", 0.3, 0.06, 0.05, x + 0.11, y, h - 0.06), box("flame", 0.11, 0.11, 0.14, x + 0.22, y, h - 0.24), box("dark", 0.15, 0.15, 0.04, x + 0.22, y, h - 0.1)];
const pick = (x: number, y: number, lean: number): Primitive[] => [beam("woodCut", [x, y, 0], [x + lean, y + 0.1, 0.6], 0.035), beam("steel", [x + lean - 0.14, y + 0.1, 0.55], [x + lean + 0.14, y + 0.1, 0.62], 0.045)];
/** A wagon of planks full of ore on its two rails, along x. */
const wagon = (x: number, y: number, len: number, ore: string, rng: Rng): Primitive[] => [
  ...[-0.17, 0.17].map((d) => box("steel", len, 0.035, 0.04, x, y + d, 0.012)),
  ...Array.from({ length: Math.round(len * 4) }, (_, i) => box("woodDark", 0.08, 0.5, 0.025, x - len / 2 + 0.12 + i * 0.25, y, 0)),
  box("plank", 0.46, 0.34, 0.24, x, y, 0.17), box("woodDark", 0.5, 0.38, 0.04, x, y, 0.4),
  ...[-0.15, 0.15].flatMap((dx) => [-0.2, 0.2].map((dy) => beam("dark", [x + dx, y + dy, 0.11], [x + dx, y + dy * 1.2, 0.11], 0.15))),
  ...heap([ore], x, y, 0.18, 0.12, 9, 0.09, 0.52, rng),
];

/** The pit head: trodden earth, the heaps of three ores sorted apart, the sorting table, a wagon that brings more. */
function pithead(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground("spoil", 0.93, 1, 1, 41), ...ground("earth", 0.62, 1, 1, 43).map((p) => ({ ...p, pos: [p.pos?.[0] ?? 0, p.pos?.[1] ?? 0, (p.pos?.[2] ?? 0) + 0.008] }) as Primitive)];
  out.push(...heap(["oreIron", "oreIronHi", "oreIronDark"], -0.5, 0.45, 0.34, 0.3, 20, 0.14, 0.42, rng), ...heap(["coal", "coalHi"], 0.42, 0.52, 0.32, 0.28, 18, 0.13, 0.38, rng), ...heap(["clay", "clayPale"], 0.6, -0.05, 0.22, 0.22, 10, 0.12, 0.25, rng));
  out.push(...trestle(-0.55, -0.3, 0.3, 0.4), ...trestle(0.05, -0.3, 0.3, 0.4), board("plankPale", -0.25, -0.3, 0.3, 0.86, 0.42, 0, 0.05));
  for (const [x, r] of [["-0.48", 0.08], ["-0.24", 0.1], ["0.02", 0.075]] as const) out.push(oreBlock("oreIron", +x, -0.3, 0.38, r, r, r * 1.3, 7));
  return [...out, ...basket(0.34, -0.55, "oreIronHi", rng), ...basket(0.66, -0.48, "coal", rng), ...wagon(-0.3, -0.74, 1.1, "oreIron", rng), ...lantern(-0.8, 0.05)];
}

/** The miners' shelter: a straw roof on posts, open to the front, a long table and its benches, the pot on the fire. */
function miners(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground("earth", 0.95, 1, 1, 61)];
  for (const x of [-0.72, 0.72]) out.push(post(x, 0.78, 0.82, 0.07, "log", 8), post(x, 0.12, 0.98, 0.07, "log", 8));
  out.push(beam("woodDark", [-0.8, 0.12, 0.98], [0.8, 0.12, 0.98], 0.09), box("wall", 1.5, 0.07, 0.62, 0, 0.8, 0), ...thatchRoof(0, 0.5, 0.92, 1.75, 0.9, 0.5, 3));
  out.push(box("plankPale", 1.0, 0.36, 0.05, -0.12, -0.3, 0.3), ...[-0.52, 0.28].map((x) => box("woodDark", 0.08, 0.28, 0.3, x, -0.3, 0)));
  for (const y of [-0.66, 0.06]) out.push(box("plank", 1.0, 0.16, 0.05, -0.12, y, 0.16), ...[-0.52, 0.28].map((x) => box("logB", 0.09, 0.12, 0.16, x, y, 0)));
  for (const x of [-0.42, -0.1, 0.22]) out.push(cyl("clayPale", 0.07, 0.045, x, -0.3, 0.35, 10, 0.09));
  out.push(cyl("stoneDark", 0.19, 0.05, 0.62, -0.55, 0, 10), cyl("ember", 0.13, 0.05, 0.62, -0.55, 0.04, 8), cyl("flame", 0.09, 0.16, 0.62, -0.55, 0.08, 6, 0.01));
  for (const s of [-1, 1]) out.push(beam("woodDark", [0.62 + s * 0.22, -0.55, 0], [0.62, -0.55, 0.56], 0.035));
  out.push(cyl("dark", 0.1, 0.14, 0.62, -0.55, 0.24, 10, 0.13));
  return [...out, ...barrel(-0.74, -0.2, 0.34, 0.13), ...pick(0.82, 0.45, -0.12), ...basket(-0.66, -0.68, "oreIron", rng), ...lantern(0.5, 0.05, 0.75)];
}

const looks = (draw: ((rng: Rng) => Primitive[])[]): Model => ({ w: 1, d: 1, parts: Object.fromEntries(draw.map((d, i) => ["abc"[i], (rng: Rng) => named(d(rng))])) });
const whole = (side: number, draw: (rng: Rng) => Primitive[]): Model => ({ w: side, d: side, parts: { a: (rng) => named(draw(rng)) } });

export const MINE2_MODELS: Record<string, Model> = {
  pithead: whole(2, pithead),
  miners: whole(2, miners),
  wagons: looks([
    (rng) => [...lantern(-0.12, 0, 1.0), box("plankB", 0.24, 0.24, 0.22, 0.22, 0.2, 0, 0.3), ...heap(["oreIron"], 0.22, 0.2, 0.08, 0.08, 4, 0.07, 0.3, rng)],
    (rng) => wagon(0, 0, 0.8, "coal", rng),
    (rng) => [...barrow(rng, ["oreIron", "oreIronHi"], 8), ...pick(0.25, 0.22, 0.1)],
  ]),
};
