/** The statue of the academy of age 4 (research4.ts): a scholar seated on a plinth, a book open before him. Pure. */
import { beam, box, type Primitive, rock, rod, type Rng } from "./researchTools.ts";

/** A thinker of dark bronze seated with an open book on a marble plinth. */
export const scholar4 = (rng: Rng): Primitive[] => {
  const b = "thiK4", c = "thiK4B";
  return [box("marbleC", 0.6, 0.6, 0.08, 0, 0, 0), box("marbleB", 0.48, 0.48, 0.34, 0, 0, 0.08), box("marble", 0.55, 0.55, 0.05, 0, 0, 0.42), box("gold", 0.26, 0.02, 0.1, 0, -0.245, 0.22),
    box(c, 0.3, 0.26, 0.2, 0, 0.07, 0.47), box(c, 0.32, 0.05, 0.42, 0, 0.19, 0.47), ...[-0.075, 0.075].flatMap((x) => [beam(b, [x, 0.06, 0.71], [x, -0.13, 0.7], 0.105), beam(b, [x, -0.13, 0.72], [x, -0.14, 0.48], 0.09)]), rod([0, 0.09, 0.66], [0, 0.07, 1.0], 0.14, 0.105, b, 9), rock(b, 0, 0.05, 1.12, 0.085, 0.09, 0.105, rng, 0.03, 1),
    ...[-1, 1].map((s) => beam(b, [s * 0.13, 0.07, 0.95], [s * 0.1, -0.1, 0.8], 0.065)), box("ivory", 0.13, 0.17, 0.02, -0.065, -0.14, 0.79, 0, 0.25, 0.15), box("ivory", 0.13, 0.17, 0.02, 0.065, -0.14, 0.79, 0, 0.25, -0.15)];
};
