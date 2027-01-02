/**
 * The cargo of the carts: `load_<car>_<family>_<level 1..3>`, laid over
 * the car's own sprite (same cell, anchor and directions): only what the load
 * changes is kept.
 */
import { ball, bar, box, type Poly } from "@iso-engine/asset/isoLife/solid.ts";
import type { Job } from "./job.ts";
import { CART } from "@iso-engine/asset/isoLife/scale.ts";
import { cart, fitCell } from "./vehicles.ts";

const HEAP = [2, 4, 7];
/** Places on a deck: along, across, up (in steps of a piece). */
const SPOTS: [number, number, number][] = [[0, -1, 0], [0, 1, 0], [-1, 0, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 1], [1, 0, 1]];

function heap(family: string, level: number, x: number, z: number, step: number): Poly[] {
  return SPOTS.slice(0, HEAP[level]).flatMap(([i, j, k], n) => {
    const cx = x + i * step * 1.5, cy = j * step * 0.8, cz = z + step * 0.6 + k * step;
    if (family === "wood") return [...bar([x - step * 2.2, cy + i * 9, cz], [x + step * 2.2, cy + i * 9, cz], 6.5, 6.5, n & 1 ? 0xa86a38 : 0x8e5630, 6), ...bar([x + step * 2.2, cy + i * 9, cz], [x + step * 2.3, cy + i * 9, cz], 5, 5, 0xf0c98a, 6)];
    if (family === "stone") return ball([cx, cy, cz], [step * 0.9, step * 0.8, step * 0.7], n & 1 ? 0xb4b7bf : 0x9a9da8, 0);
    if (family === "ore") return [...ball([cx, cy, cz], [step * 0.9, step * 0.8, step * 0.7], 0x55525e, 0), ...ball([cx + 3, cy - 3, cz + step * 0.5], 3, 0xe07a3a, 0)];
    return [...box([cx, cy, cz], [step * 1.4, step * 1.4, step * 1.1], n & 1 ? 0xc88a45 : 0xd9a05c), ...box([cx, cy, cz], [step * 1.45, 3, step * 1.15], 0x8a5a2c)];
  });
}


/** The families of goods a cart shows. */
const FAMILIES = ["wood", "stone", "ore", "crate"];

export function loadJobs(): Job[] {
  const base = cart(0), turns = Array.from({ length: 8 }, (_, r) => 45 - 45 * r);
  const images = FAMILIES.flatMap((family) =>
    [0, 1, 2].map((level) => ({ label: `load_charrette_${family}_${level + 1}`, faces: [...base, ...heap(family, level, -35 * CART, 44 * CART, 12 * CART)] }))
  );
  return [{
    group: "life_load_charrette",
    // the cell of the cart itself, so that both lie exactly on each other
    cell: fitCell(Array.from({ length: 6 }, (_, f) => cart(f)).flat(), turns),
    anims: () => images.map(({ label, faces }) => ({ label, frames: 1, draw: () => faces, under: () => base })),
  }];
}
