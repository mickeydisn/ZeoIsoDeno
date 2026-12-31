/**
 * What the menus (menus.ts) need from the page: the drawing of the world and the game that runs in it.
 * Nothing here is 3D: each page gives its own scene.
 */
import type { Rules } from "@iso-engine/game/types.ts";
import type { GameSession } from "../games/session.ts";
import type { NewGameChoice } from "../start/newGameScreen.ts";
import type { SavedGame } from "../games/games.ts";
import type { LandPicture, LandWanted } from "../start/landPicker.ts";
import type { Settings } from "../games/settings.ts";
import type { TutorialView } from "../messages/tutorialView.ts";

/** "free": nobody plays yet. "player": in the game. "satellite": high above, from the game. */
export type StageMode = "free" | "player" | "satellite";

/** The drawing of the world. */
export interface GameStage {
  readonly mode: StageMode;
  /** The world is drawn in 2D: the options that only change the 3D drawing are not shown. */
  readonly flat?: boolean;
  /** Settings of this drawing alone, that it keeps itself: rows of "Image", and its own keys ([key, what it does]). */
  readonly own?: { rows(): HTMLElement[]; reset(): void; keys: [string, string][] };
  /** A change of view is going on. */
  readonly busy: boolean;
  /** The view turns slowly (title screen). */
  spin: boolean;
  /** The time stops; the view stays drawn. */
  paused: boolean;
  /** The name of the graphics card, to choose the first quality ("" when it is not known). */
  gpuName(): string;
  /** How far the world is made: `done` when the player can walk in. */
  loading(): { ready: number; total: number; done: boolean };
  /** Walks into the world, and out of it. */
  play(): void;
  leave(): void;
  /** Lets go of the keys held down. */
  release(): void;
  /** The zoom of the game view, in pixels per tile. */
  zoom(px: number): void;
  /** Puts the player's settings into the drawing. */
  apply(settings: Settings): void;
}

/** The lands of the games: one game on each, "Continuer" goes back to the current one. */
export interface GameLands {
  draw(wanted: LandWanted): Promise<LandPicture>;
  taken(code: string): boolean;
  /** Draws this land under the game and keeps it as the current one (`free`: of the free game). */
  open(code: string, free?: boolean): void;
  /** The land drawn under the game now. */
  shown(): string;
  freeCurrent(): string;
  list(): SavedGame[];
  current(): string;
  erase(code: string): void;
}

/** The game that runs in the world. */
export interface GameHost {
  readonly rules: Rules | null;
  /** Resolves once the rules are read: a fast click may come before. */
  readonly ready?: Promise<unknown>;
  readonly session: GameSession | null;
  readonly tutorial: TutorialView | null;
  /** The "Tout débloqué" mode. */
  readonly free: boolean;
  /** A tool (build, path) is in hand. */
  readonly hasTool: boolean;
  worldId(): string;
  readonly lands?: GameLands;
  /** The bodies the player can choose, and what was chosen for the next new game. */
  readonly bodies: { id: string; name: string }[];
  prepare(choice: NewGameChoice): void;
  portrait(look: NewGameChoice["look"]): string | null;
  setFree(free: boolean): void;
  /** Puts the game away without losing it. */
  forget(): void;
  /** Takes a build in hand, as the build menu does. */
  build?(id: string): void;
  /** Closes the windows of the game; false when none was open. */
  closeTop(): boolean;
}
