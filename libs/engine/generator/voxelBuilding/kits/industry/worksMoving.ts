/** The moving parts of ages 6 to 9 and of the vehicles (see MOVING in hameau.ts for the frame and the meaning). */
import { FORGED_MACHINE_MOVING } from "../forged/forgedMoving.ts";
import type { Moving, Mover } from "../village/hameau.ts";

/** The tag of the drawn puffs of chimney smoke: the page draws living smoke there instead. */
export const SMOKE_PART = 90;

/** A wheel or blade facing south: it turns about the axis that points south. */
const spin = (part: number, x: number, y: number, z: number, speed: number): Mover => ({ part, pivot: [x, y, z], axis: [0, 1, 0], speed });

export const WORKS_MOVING: Record<string, Moving> = {
  ...FORGED_MACHINE_MOVING,
  grande_forge: { parts: [spin(1, 0, 0.24, 1.62, 1.2)] },
};
