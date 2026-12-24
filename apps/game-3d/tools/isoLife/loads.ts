/**
 * The cargo of wagons and carts: `load_<car>_<family>_<level 1..3>`, laid over
 * the car's own sprite (same cell, anchor and directions): only what the load
 * changes is kept.
 */
import { ball, bar, box, type Poly } from "@iso-engine/asset/isoLife/solid.ts";
import { HALF_TURN } from "@iso-engine/asset/isoLife/sheet.ts";
import type { Job } from "./job.ts";
import { cargo, grown, TRAINS } from "@iso-engine/generator/voxelBuilding/placeable/trainFigures.ts";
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


const WAGON_ITEM: Record<string, string> = { wood: "wood", stone: "stone", ore: "iron_ore" };

export const CARS: { car: string; families: string[]; body: () => Poly[]; load: (family: string, level: number) => Poly[] }[] = [
  { car: "charrette", families: ["wood", "stone", "ore", "crate"], body: () => cart(0), load: (f, l) => heap(f, l, -35 * CART, 44 * CART, 12 * CART) },
  { car: "wagon", families: ["stone", "ore", "crate"], body: () => TRAINS.wagon(), load: (f, l) => f === "crate" ? grown("wagon", heap(f, l, 0, 32, 20)) : cargo("wagon", WAGON_ITEM[f], [1, 2, 4][l]) },
  { car: "wagon_log", families: ["wood"], body: () => TRAINS.wagon_log(), load: (_f, l) => cargo("wagon_log", "wood", [1, 2, 4][l]) },
];

export function loadJobs(): Job[] {
  return CARS.map(({ car, families, body, load }) => {
    const base = body(), train = car !== "charrette";
    const images = families.flatMap((family) => [0, 1, 2].map((level) => ({ label: `load_${car}_${family}_${level + 1}`, faces: [...base, ...load(family, level)] })));
    // the cell of the car itself, so that both lie exactly on each other
    const turns = Array.from({ length: train ? 16 : 8 }, (_, r) => (train && r >= 8 ? 45 - 45 * (r - 8) + HALF_TURN : 45 - 45 * r));
    const own = car === "charrette" ? Array.from({ length: 6 }, (_, f) => cart(f)).flat() : base;
    return {
      group: `life_load_${car}`,
      cell: fitCell(own, turns),
      anims: () =>
        images.flatMap(({ label, faces }) =>
          (train ? ["", "_half"] : [""]).map((half) => ({ label: label + half, frames: 1, draw: () => faces, under: () => base }))
        ),
      turn: (l) => (l.endsWith("_half") ? HALF_TURN : 0),
    };
  });
}
