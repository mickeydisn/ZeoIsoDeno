/// <reference lib="dom" />
/**
 * The games apart (« La Fonderie », « Jusqu’à l’aube », « Dernier métro »): each lives in a folder of its own, draws in a canvas of its own and keeps nothing in the
 * progress of the five games. Here is all that the page and such a game know of each other.
 */
import type { ArenaSave } from "../decks/types.ts";
import type { Definition } from "@iso-game/page/definition.ts";
import type { Track } from "../meta/progress.ts";
import type { Event } from "../noise.ts";
import type { Sector, Stars } from "../linked/core.ts";

export type SideId = "horde" | "metro" | "foundry" | "bigmap" | "rempart" | "foyers";
/** What the menus say of it. Pure data. */
export interface SideAbout {
  id: SideId;
  name: string;
  says: string;
  /** Its glyph (styles/glyphs.css). */
  sign: string;
  /** How to play: a glyph, a line, a colour. */
  how: [sign: string, says: string, color?: string][];
  /** Whether its card is shown. */
  ready: boolean;
}
/** What the page lends to a game while it is played. */
export interface SideHost {
  /** An empty element over the whole window; all of the game goes in it, and it is taken away at the end. */
  root: HTMLElement;
  /** « 3d »: the rules of normal, seen from behind the hero. */
  track: Track;
  /** Seen from behind the hero, at the level of `track` (the old track « 3d » says it too). */
  third?: true;
  /** The arena that is played, if one was chosen. */
  arena?: ArenaSave;
  /** The sector of « La Grande Carte » that is played; none: the game is played apart (linked/core.ts). */
  sector?: Sector;
  /** The sector was played well, with so many stars. */
  done?(stars: Stars): void;
  /** How fine the picture is (`ratio`, `palette`: pixel art), smoke and shaking, soft edges and shadows, sounds. */
  definition: Definition;
  effects: boolean;
  fine: boolean;
  sound: boolean;
  /** The best score on this track; 0: none. */
  best: number;
  /** A game is over: true if its score is the new best. `says`: a few words on it, shown beside the score on the page of the game. */
  keep(score: number, says?: string): boolean;
  /** The night in the arena given was won. */
  won?(): void;
  /** A short sound of the page (noise.ts). */
  tell(e: Event): void;
  /** Its thread (`<id>/<id>Worker.ts`): only main.ts may name it, for the bundle. */
  worker(): Worker;
  /** A file of the server, as `api/kits.json` or `img/x.png`, wherever the page is. */
  url(path: string): string;
  /** Back to the menus: the page calls `close`. */
  leave(): void;
}
/** A game that runs. It listens to its own keys, Escape too. */
export interface SideRun {
  /** The page is put away, or comes back: no picture and no sound while it is away. It comes back held, not running. */
  seen(on: boolean): void;
  /** All is stopped and given back: thread, picture loop, graphics card, sound, listeners. */
  close(): void;
}
export type Mount = (host: SideHost) => SideRun;
