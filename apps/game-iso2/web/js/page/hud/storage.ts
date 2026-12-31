/** What the page remembers between visits (localStorage; a broken or closed storage is not an error). */
const PREFIX = "iso2.";

export function load<T>(key: string, fallback: T): T {
  try {
    const text = localStorage.getItem(PREFIX + key);
    return text === null ? fallback : JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch { /* full or closed storage: not remembered */ }
}

let player = "player";
/** The creation world "iso2" keeps the historical key. */
export const setPlayerKey = (world: string) => void (player = world === "iso2" ? "player" : `player.${world}`);
export const playerKey = () => player;
