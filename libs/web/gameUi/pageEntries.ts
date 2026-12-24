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
  /** Opens the "Sauvegardes" window of the menus (autosaves, export, import). */
  openSaves(): void;
}

export interface PageEntry {
  label: string;
  where: ("title" | "pause")[];
  /** The title of the window. */
  title: string;
  open(window: PageWindow): void;
}

export interface PageMenus {
  entries?: PageEntry[];
}
