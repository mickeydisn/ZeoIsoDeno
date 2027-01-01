/** The line of the day: the same seed for all. Pure. */
export const DAY_SEED = (d: Date): number => ((d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate()) * 7919 + 13) % 1_000_003;
