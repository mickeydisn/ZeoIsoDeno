/**
 * The habits of the mayor: the numbers it decides with, tried and kept by the town council (apps/game-rules/tools/council.ts).
 */
export const HABITS = {
  /** People left without work when a raw thing lacks: for the sites and the new posts. */
  free: 2,
  /** Growing quarters served in one round, everything loaded before leaving. */
  round: 3,
  /** Carriers wanted for each workshop or post to begin with (the mayor changes it each morning, between the two bounds), and at most this share of the people. */
  porters: 0.8,
  portersLeast: 0.4,
  portersMost: 1.2,
  porterShare: 1 / 3,
  /** Tiles from a workshop to its carriers beyond which a new relay is put up near it, and how many places of relays at most. */
  relayReach: 45,
  relayPlaces: 4,
  /** Days of food the mayor wants ahead, from the reserves and the posts; the share of its nominal rate a food post brings. */
  foodDays: 1.5,
  foodYield: 0.4,
  /** Seconds an empty or ordered food post still counts, while somebody is free to take it. */
  foodFill: 300,
  /** A wish whose price takes this many seconds to gather is worth half. */
  patience: 300,
  /** With this many empty places of carriers, one more relay would stay empty too. */
  emptyPlaces: 3,
  /** Nurseries for each place that cuts what they plant, when it lacks. */
  nurseries: 0.5,
  /** The same when those who cut wait for it to grow again. */
  replant: 1.5,
  /** Reviews without a step before a street is idle, and the least tiles of a stretch worth taking away. */
  quiet: 3,
  stretch: 12,
  /** A walk counted gets longer by this share at most when a street goes. */
  longer: 0.04,
  /** Reviews in a row a quarter serves nothing before it goes, and the seconds of work at a review that count as none. */
  stillReviews: 3,
  stillWork: 30,
  /** A quarter is moved when it saves this share of the time of all, and pays for itself in so many seconds. */
  moveGain: 0.02,
  payback: 3 * 3600,
};
