/** What is carried over the reload that follows a load: the player goes straight into the game. */
const KEY = "iso2.loaded";

export interface LoadedNote {
  free: boolean;
  message: string;
}

export function leaveNote(note: LoadedNote, store: Storage = sessionStorage): void {
  try {
    store.setItem(KEY, JSON.stringify(note));
  } catch (e) {
    console.warn("Saves: the message of the load could not be noted", e);
  }
}

/** Read once: a later reload shows the title again. */
export function takeNote(store: Storage = sessionStorage): LoadedNote | null {
  try {
    const text = store.getItem(KEY);
    store.removeItem(KEY);
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}
