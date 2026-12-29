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
  /** A wish whose price takes this many seconds to gather is worth half. */
  patience: 300,
  /** With this many empty places of carriers, one more relay would stay empty too. */
  emptyPlaces: 3,
  /** Nurseries for each place that cuts what they plant, when it lacks. */
  nurseries: 0.5,
};
