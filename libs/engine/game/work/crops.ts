/** The year of a field, told in half days: a pure function of the time of the game, nothing is saved. */
export const CROP_STAGES = ["bare", "sprout", "green", "ripe", "stubble"] as const;
export type CropStage = typeof CROP_STAGES[number];

/** `seed` shifts one field from another; a day of the game holds two stages. */
export function cropStage(time: number, dayMinutes: number, seed: number): CropStage {
  const half = Math.max(1, dayMinutes * 30);
  const n = Math.floor(time / half) + seed + 3; // a new game starts near the harvest
  return CROP_STAGES[((n % CROP_STAGES.length) + CROP_STAGES.length) % CROP_STAGES.length];
}

/** The stage of one field or garden: a garden stays green; each field has its own seed, from its place. */
export function fieldStage(field: { x: number; y: number; garden?: boolean }, time: number, dayMinutes: number): CropStage {
  return field.garden ? "green" : cropStage(time, dayMinutes, Math.abs(field.x + field.y * 3));
}
