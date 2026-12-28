/**
 * Work that takes game time, told step by step: each `yield` is a number of game seconds to let go by. Who runs it
 * decides how: the robot of the tests plays the seconds at once, the page lets its own clock bring them.
 */
export type Steps<T = void> = Generator<number, T, void>;

/** Something already done, for those who expect steps. */
// deno-lint-ignore require-yield
export function* done<T>(value: T): Steps<T> {
  return value;
}
