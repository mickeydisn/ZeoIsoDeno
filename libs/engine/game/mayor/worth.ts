/**
 * How much each wish of the mayor is worth, all in the same measure as the needs of its people (daily.ts): a share of
 * the time of all. The wishes are done from the most to the least worth, so what weighs on the town today comes first,
 * beside the goal of the age.
 */
export interface Pressures {
  /** Seconds the quest in hand has lasted. */
  told: number;
  /** Beds that lack, of those wanted. */
  beds: number;
  /** Seconds since the age began. */
  aged: number;
  /** Carriers that lack, of those wanted. */
  carriers: number;
}

const HALF_HOUR = 1800;
const upTo = (n: number, most: number) => Math.min(1, Math.max(0, n / most));

export const WORTH = {
  fire: () => 1,
  quest: (x: Pressures) => 0.08 + 0.08 * upTo(x.told, HALF_HOUR),
  beds: (x: Pressures) => 0.05 + 0.3 * x.beds,
  /** The beds a stage of a great work asks for: before comfort and new workshops. */
  stage: () => 0.4,
  carriers: (x: Pressures) => 0.03 + 0.06 * x.carriers,
  power: () => 0.045,
  trade: () => 0.04,
  /** The quests after the one in hand. */
  next: () => 0.03,
  work: (x: Pressures) => 0.02 + 0.08 * upTo(x.aged, 2 * HALF_HOUR),
  comfort: () => 0.028,
  studies: () => 0.02,
  more: () => 0.016,
  transport: () => 0.026,
  feast: () => 0.015,
  hands: () => 0.012,
  light: () => 0.01,
  /** A street or a quarter that serves nothing: it frees ground and gives back its pieces. */
  tidy: () => 0.012,
  /** `lack`: how empty the reserves are of what the nursery makes grow. */
  trees: (lack: number) => 0.005 + 0.045 * lack,
};
