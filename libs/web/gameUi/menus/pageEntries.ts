/**
 * What a page may add to the menus (menus.ts): buttons of the title and pause screens, and the windows they
 * open. The 3D game gives nothing: its menus are unchanged.
 */

/** One window of the page, in the frame of the menus (title, "Fermer", Escape). */
export interface PageWindow {
  /** Puts this under the title. False: the window was closed meanwhile, nothing was shown. */
  fill(...body: (Node | null | false)[]): boolean;
  alive(): boolean;
  /** Nothing closes it, nor reaches the screen behind, while something that cannot be left is going on. */
  lock(on: boolean): void;
  /** The buttons "Exporter" and "Importer", as the menus do them. */
  files(): HTMLElement;
  /** Goes into the game of this land of this browser, as the list of the games does; the game now played: back to it. */
  playGame(code: string, free: boolean): void;
  /**
   * Erases a game by `run`. `running`: it is the one under the screens, put away before; from the pause menu
   * the title follows. False: the window is closed.
   */
  erase(running: boolean, run: () => Promise<void>): Promise<boolean>;
  /** Takes up an autosave of the game now played, as the autosaves of the menus do. `back`: the player said no. */
  loadAuto(slot: number, back: () => void): void;
}

export type PageEntry =
  & { label: string; where: ("title" | "pause")[]; /** A short line under the button. */ note?: string; /** Below every button of the screen. */ last?: boolean }
  & (
    /** Opens a window of the menus, under `title`. */
    | { title: string; open(window: PageWindow): void; go?: undefined }
    /** Does it at once (leaves for another page). */
    | { go(): void }
  );

export interface PageMenus {
  entries?: PageEntry[];
  /** The page has its own "Parties" among its entries: the one of the menus is not shown. */
  ownGames?: boolean;
  /** The name of the game "Continuer" takes up (its world), said on the title screen. */
  gameName?(worldId: string): Promise<string | undefined>;
}
