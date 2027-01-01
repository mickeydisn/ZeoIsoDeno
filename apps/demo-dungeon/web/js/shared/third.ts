/**
 * The 3D games (the camera behind the player, behind.ts): what they all share. One scale for every 3D game: the hero and
 * the beasts are drawn this much smaller, and their speeds, collision radius and reach are multiplied by it too, so the
 * game feels the same. Only what the action button does changes from one game to the next.
 */
export const THIRD_SCALE = 0.9;

/** What a 3D game says about its action button. The camera, the zoom and the drag stay the same in every game. */
export interface ThirdAction {
  /** The glyph (icons.ts) and the French label of the button. */
  icon: string;
  label: string;
  /** Can the action be done right now (something in reach, something to take there)? The button looks off when not. */
  can(): boolean;
  /** Does it, if it can; false when it could not. A drag never calls it. */
  act(): boolean;
  /** Only for what goes on as long as the button is held (water): then a press held starts it, `false` ends it. */
  hold?(on: boolean): void;
}

/** The action of the 3D game being played now, or null: the button reads it. */
export const third: { action: ThirdAction | null } = { action: null };
