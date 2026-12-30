/**
 * How often the page steps and the worker draws. Nothing moves faster than the eye asks for: 60 a second only while the
 * camera or the hand moves, 30 for the people and the beasts, never more than the player's limit, less when nobody touches
 * the game, next to nothing in a pause. The time of the game comes from the clock: it never slows down. Pure.
 */

/** What goes on, as the page sees it. */
export interface Doing {
  /** The menu stopped the time. */
  paused: boolean;
  /** The title: the land goes by slowly behind it. */
  title: boolean;
  /** The window has the keyboard. */
  focused: boolean;
  /** The camera moves, or something in hand follows the mouse. */
  swift: boolean;
  /** The player touched the game a moment ago, or a short picture is played step by step by the page. */
  lively: boolean;
}
/** Times a second; 0: as many as the screen shows. */
export interface Pace {
  page: number;
  scene: number;
  /** What moves by itself stands still. */
  rest: boolean;
}

/** The camera and the hand; the title; nobody touches anything (the worker plays the walks alone); no keyboard; a pause. */
const SWIFT = 60, PEOPLE = 30, TITLE = 24, CALM = 15, AWAY = 10, STOPPED = 4;

const least = (limit: number, n: number): number => limit ? Math.min(limit, n) : n;

export function paceOf(d: Doing, limit: number): Pace {
  // no limit: all the pictures of the screen, for the people too
  const swift = limit && Math.min(limit, SWIFT), people = limit && Math.min(limit, PEOPLE);
  if (d.swift) return { page: swift, scene: swift, rest: d.paused };
  if (d.paused) return { page: STOPPED, scene: least(limit, 30), rest: true };
  if (d.title) return { page: least(limit, TITLE), scene: least(limit, TITLE), rest: false };
  if (!d.focused && !d.lively) return { page: AWAY, scene: least(limit, CALM), rest: false };
  return { page: d.lively ? people : least(limit, CALM), scene: people, rest: false };
}

/** Milliseconds a touch, and a move of the camera, are still felt (a turn of the view lasts 300). */
export const TOUCH_MS = 1000, MOVE_MS = 400;
