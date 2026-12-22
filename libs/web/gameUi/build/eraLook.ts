/** The look that follows the age: a wall is drawn (and shown under the mouse) in the style of the current age. */

/** The last age that has its own wall model (mur_age1 to mur_age5). */
const LAST_WALL = 5;

/** The model to draw for `model` in the age `age`. */
export function eraModel(model: string, age: number): string {
  if (!/^mur_age\d$/.test(model)) return model;
  return `mur_age${Math.max(1, Math.min(LAST_WALL, Math.floor(age) || 1))}`;
}
