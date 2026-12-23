/**
 * What goes on a rail ramp: every car and its load leaning up or down
 * (`veh_<name>_up`, `load_<car>_<family>_<level>_down`) and the poles of the
 * electric line, taller by the height of the rail. Columns NE NW SW SE: where
 * the car heads; for a pole, the way up. All cars and loads share one cell, so
 * a load lies exactly on its car.
 */
import { move, pitch, type Poly } from "@iso-engine/asset/isoLife/solid.ts";
import { onlyNew, renderCell } from "@iso-engine/asset/isoLife/sheet.ts";
import { RAMP_DEG, LEVEL, RAMP_TILES } from "@iso-engine/asset/isoLife/relief.ts";
import { WORKS } from "@iso-engine/asset/isoLife/works.ts";
import { CARS } from "./loads.ts";
import { fitCell } from "./vehicles.ts";
import { TRAINS } from "@iso-engine/generator/voxelBuilding/placeable/trainFigures.ts";
import type { Row } from "./rows.ts";

const HEADINGS = [0, 90, 180, 270];
const PITCHES: [string, number][] = [["up", -RAMP_DEG], ["down", RAMP_DEG]];

const lean = (faces: Poly[], deg: number): Poly[] => move(faces, (p) => pitch(p, deg));

/** The cars and the loads of the trains, one cell for them all. */
export function rampCars() {
  const cars = Object.entries(TRAINS).map(([name, draw]) => ({ name: `veh_${name}`, faces: draw(0) }));
  const loads = CARS.filter((c) => c.car !== "charrette").flatMap(({ car, families, body, load }) =>
    families.flatMap((family) => [0, 1, 2].map((level) => ({ name: `load_${car}_${family}_${level + 1}`, base: body(), extra: load(family, level) })))
  );
  const every = [...cars.flatMap((c) => c.faces), ...loads.flatMap((l) => [...l.base, ...l.extra])];
  const cell = fitCell([...lean(every, -RAMP_DEG), ...lean(every, RAMP_DEG)], HEADINGS);
  const bodies = (): Row[] =>
    cars.flatMap(({ name, faces }) =>
      PITCHES.map(([way, deg]) => ({ label: `${name}_${way}`, cells: HEADINGS.map((h) => renderCell(lean(faces, deg), h, cell)) }))
    );
  const cargo = (): Row[] =>
    loads.flatMap(({ name, base, extra }) =>
      PITCHES.map(([way, deg]) => {
        const under = lean(base, deg), over = lean([...base, ...extra], deg);
        return { label: `${name}_${way}`, cells: HEADINGS.map((h) => onlyNew(renderCell(under, h, cell), renderCell(over, h, cell))) };
      })
    );
  return { cell, anchor: [cell.w / 2, cell.cy! + 32] as [number, number], bodies, cargo };
}

/** The electric pole beside each half of a ramp: its foot on the ground, its arm as high above the rail. */
export const rampPoles = (): Record<string, () => Poly[]> =>
  Object.fromEntries(["low", "high"].map((name, half) => {
    const rail = (half + 0.5) * (LEVEL / RAMP_TILES);
    return [`pole_electric_ramp_${name}`, () => move(WORKS.pole_electric(), (p) => [p[0], p[1], p[2] > 40 ? p[2] + rail : p[2]])];
  }));
