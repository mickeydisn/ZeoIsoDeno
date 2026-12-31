/**
 * Les pages du livre, dans le Journal : ce qui est trouvé, par monde. Un petit carré tant que la chose
 * n'est pas trouvée. Pour la remplir depuis le monde, appeler `markFound(store, worldId, id)` (ou, dans la page,
 * `menus.livre.trouver(id)`) quand le joueur découvre la chose : la page s'allume, le reste est fait.
 */
import { TROUVAILLES } from "./livreDonnees.ts";

export interface LivreStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** What the page has found in the game now played (set by the menus). */
export let foundNow: () => string[] = () => [];
export const useFound = (read: () => string[]): void => void (foundNow = read);

export const livreKey = (worldId: string) => `zeoiso-livre-${worldId}`;

/** Les ids trouvés pour ce monde. Un texte abîmé, ou un id qui n'existe plus, est laissé de côté. */
export function foundIds(store: LivreStore, worldId: string): string[] {
  let raw: unknown;
  try {
    raw = JSON.parse(store.getItem(livreKey(worldId)) ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const known = new Set(TROUVAILLES.map((t) => t.id));
  return [...new Set(raw.filter((x): x is string => typeof x === "string" && known.has(x)))];
}

/** Marque une trouvaille. Vrai si elle était nouvelle ; faux si elle était déjà là ou si l'id est inconnu. */
export function markFound(store: LivreStore, worldId: string, id: string): boolean {
  if (!TROUVAILLES.some((t) => t.id === id)) return false;
  const found = foundIds(store, worldId);
  if (found.includes(id)) return false;
  try {
    store.setItem(livreKey(worldId), JSON.stringify([...found, id]));
  } catch (e) {
    console.warn("Livre : écriture impossible", e);
    return false;
  }
  return true;
}
