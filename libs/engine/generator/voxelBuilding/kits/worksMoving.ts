/** The moving parts of ages 6 to 9 and of the vehicles (see MOVING in hameau.ts for the frame and the meaning). */
import { FORGED_MACHINE_MOVING } from "./forgedMoving.ts";
import type { Moving, Mover } from "./hameau.ts";

/** The tag of the drawn puffs of chimney smoke: the page draws living smoke there instead. */
export const SMOKE_PART = 90;

/** A wheel or blade facing south: it turns about the axis that points south. */
const spin = (part: number, x: number, y: number, z: number, speed: number): Mover => ({ part, pivot: [x, y, z], axis: [0, 1, 0], speed });

export const WORKS_MOVING: Record<string, Moving> = {
  atelier_machines: { parts: [spin(1, 0.55, 0.3, 0.62, 2)] },
  ...FORGED_MACHINE_MOVING,
  grande_forge: { parts: [spin(1, 0, 0.24, 1.62, 1.2)] },
  locomotive: { parts: [spin(1, -0.26, 0, 0.11, 5), spin(2, 0.02, 0, 0.11, 5), spin(3, 0.3, 0, 0.08, 7)] },
  wagon: { parts: [spin(1, -0.25, 0, 0.1, 5), spin(2, 0.25, 0, 0.1, 5)] },
};
