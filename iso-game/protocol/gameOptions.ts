/**
 * What a page asks the game to do, given once with `initWorker`. Iso game 2 sends `GAME2_OPTIONS`, which the
 * worker also has until then.
 */
export interface GameOptions {
  /** Buildings and citizens stop the player. */
  collision: boolean;
  /** The player slides back to the middle of a tile on the axis no key pushes. */
  settle: boolean;
  /** Citizens settle around the start, have a home and a daily routine. Off: they all start at (0, 0) and stroll. */
  citizenLife: boolean;
  /** The clock of the days runs, and the page is told (`newDay`). */
  dayClock: boolean;
  /** A tap with no tool tells what is on the tile (`inspected`). */
  inspect: boolean;
  /** The page hears `playerAt` and `gameError`. */
  pageNews: boolean;
}

export const GAME2_OPTIONS: Readonly<GameOptions> = {
  collision: true,
  settle: true,
  citizenLife: true,
  dayClock: true,
  inspect: true,
  pageNews: true,
};
