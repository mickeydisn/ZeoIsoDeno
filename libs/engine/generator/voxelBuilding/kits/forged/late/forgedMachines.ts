/**
 * The worked machine shops of age 6 (3 x 3): the gear works and the machine shop,
 * where parts are put together. Brick and iron, one painted accent each.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { brickHall } from "../forgedHalls.ts";
import { bay, beam, block, boiler, foot, fumes, gauge, heap, lampPost, pipe, rivets, stack, stain, tagged, wheel } from "../forgedParts.ts";
import { GEAR_A, GEAR_B, HOIST, ROCK, TABLE, TURN } from "../forgedMoving.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

/** The gear works: two great brass gears meshing upright, steel blanks in, gears out. */
export function gearWorks(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 117, 0.08), ...stain("wOil", 0.4, 0.1, 0.2, 0.1, 5), ...brickHall(-0.46, -0.96, 1.62, 0.68, 0.62, 41, "wOchre")];
  out.push(...stack(1.12, -1.1, 0.08, 1.45, 0.13, "wBrickB", 43, "smokeB"));
  const [ax, ay, az] = GEAR_A, [bx, , bz] = GEAR_B;
  // the two frames that carry them
  for (const [x, z] of [[ax, az], [bx, bz]]) out.push(...block("wStoneB", 0.5, 0.42, 0.14, x, ay - 0.2, 0.06, "wStoneHi"), ...[-1, 1].map((s) => beam([x + s * 0.24, ay - 0.2, 0.18], [x, ay - 0.16, z], 0.07, "wIron")).flat(), rod([x, ay - 0.2, z], [x, ay, z], 0.08, 0.08, "wIronHi", 8));
  out.push(...tagged(TURN, wheel(ax, ay, az, 0.56, "wBrassHi", "wBrass", { thick: 0.1, spokes: 6, teeth: 12 })));
  out.push(...tagged(ROCK, wheel(bx, ay, bz, 0.34, "wBrassHi", "wOchre", { thick: 0.09, spokes: 4, teeth: 8 })));
  // the little engine that drives them, the steel blanks waiting
  out.push(...boiler(0.95, -0.42, 0.4, 0.6, 0.24, "wPlate"), ...gauge(0.95, -0.15, 0.44, 0.07), ...fumes(1.2, -0.42, 0.85, 2, 0.08, "smokeB", rng));
  out.push(...heap(["wPlateHi", "wPlate", "wIronHi"], 8, -1.05, 0.62, 0.25, 0.1, rng));
  out.push(...bay(0.2, 1.22, 1.8));
  for (let i = 0; i < Math.max(2, Math.ceil(fill * 10)); i++) {
    const x = -0.5 + (i % 5) * 0.35, z = 0.13 + Math.floor(i / 5) * 0.09;
    out.push(cyl(i % 2 ? "wBrass" : "wOchre", 0.12, 0.08, x, 1.18, z, 8), cyl("wPit", 0.04, 0.085, x, 1.18, z, 6));
    for (let k = 0; k < 6; k++) out.push(box(i % 2 ? "wBrass" : "wOchre", 0.07, 0.06, 0.08, x + Math.cos(k * 1.047) * 0.13, 1.18 + Math.sin(k * 1.047) * 0.13, z, k * 1.047));
  }
  out.push(...lampPost(-1.24, 1.14, 1.1), ...lampPost(1.26, 0.55, 1.1));
  return out;
}

/** The machine shop: a hoist swinging an iron part over a turntable where a blue engine is being built. */
export function toolRoom(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 119, 0.08), ...stain("wOil", 0.45, -0.1, 0.25, 0.1, 7), ...brickHall(0.45, -0.96, 1.65, 0.68, 0.6, 47, "wBlue")];
  out.push(...stack(-1.12, -1.1, 0.08, 1.5, 0.13, "wBrickB", 53, "smokeB"));
  // the gantry: two yellow trestles and the rail across
  const [hx, hy, hz] = HOIST;
  for (const x of [-1.12, 0.92]) out.push(...[-1, 1].map((s) => beam([x, hy + s * 0.36, 0.08], [x, hy, hz + 0.05], 0.065, "wOchre")).flat(), ...block("wIron", 0.2, 0.9, 0.05, x, hy, 0.07));
  out.push(...block("wOchre", 2.3, 0.18, 0.16, -0.1, hy, hz, "wBrassHi", 0.03), ...rivets([-0.9, hy + 0.1, hz + 0.09], [0.7, hy + 0.1, hz + 0.09], 7), box("wIron", 0.26, 0.24, 0.12, hx, hy, hz - 0.1));
  out.push(...tagged(ROCK, [
    rod([hx, hy, hz - 0.08], [hx, hy, 1.08], 0.018, 0.018, "wIronHi", 4), box("wIron", 0.14, 0.1, 0.1, hx, hy, 0.98),
    ...wheel(hx, hy, 0.82, 0.16, "wPlateHi", "wPlate", { thick: 0.045, spokes: 4, teeth: 8 }),
  ]));
  // the turntable with the engine on it
  const [tx, ty] = TABLE;
  out.push(cyl("wStoneB", 0.6, 0.08, tx, ty, 0.06, 14));
  out.push(...tagged(TURN, [
    cyl("wIron", 0.52, 0.08, tx, ty, 0.14, 12), ...block("wBlue", 0.62, 0.36, 0.26, tx, ty, 0.22, "wIronHi", 0.04),
    rod([tx - 0.34, ty, 0.6], [tx + 0.14, ty, 0.6], 0.17, 0.17, "wBlue", 10), rod([tx + 0.14, ty, 0.6], [tx + 0.19, ty, 0.6], 0.2, 0.2, "wBrass", 10),
    rod([tx + 0.3, ty - 0.02, 0.48], [tx + 0.3, ty + 0.06, 0.48], 0.17, 0.17, "wRed", 10), cyl("wBrassHi", 0.05, 0.2, tx - 0.18, ty, 0.72, 7),
  ]));
  // gears and pipes come in on the west and east, finished parts leave
  out.push(...heap(["wBrass", "wPlate", "wOchre"], 7, -1.08, 0.72, 0.22, 0.09, rng));
  for (const [y, z] of [[0.35, 0.16], [0.55, 0.16], [0.45, 0.3]]) out.push(...pipe([[0.78, y, z], [1.32, y, z]], 0.065, "wCopper"));
  out.push(...bay(0.1, 1.22, 1.8));
  for (let i = 0; i < Math.max(2, Math.ceil(fill * 10)); i++) {
    const x = -0.56 + (i % 5) * 0.33, z = 0.13 + Math.floor(i / 5) * 0.18;
    out.push(...block("wBlue", 0.22, 0.2, 0.12, x, 1.18, z, "wIronHi", 0.03), cyl("wBrass", 0.06, 0.06, x, 1.18, z + 0.12, 7));
  }
  out.push(...lampPost(-1.24, 1.14, 1.1), ...lampPost(1.26, 0.9, 1.1));
  return out;
}
