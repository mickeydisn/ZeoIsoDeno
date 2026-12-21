/**
 * La barre rapide : 9 cases (touches 1 à 9). Chaque case garde l'id d'un bâtiment, ou "path" (le sentier),
 * ou rien. Une barre par monde, gardée dans le navigateur. Ne connaît ni la page ni la 3D : elle est testée seule.
 */

export const SLOTS = 9;
export const PATH = "path";

/** La clé du navigateur d'un monde. */
export const hotbarKey = (worldId: string) => `zeoiso-barre-${worldId}`;

/** Ce qu'il faut du navigateur (les tests donnent le leur). */
export interface HotStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export class Hotbar {
  slots: (string | null)[] = Array(SLOTS).fill(null);

  constructor(private store: HotStore, readonly worldId: string) {
    try {
      const list = JSON.parse(store.getItem(hotbarKey(worldId)) ?? "[]");
      if (Array.isArray(list)) this.slots = this.slots.map((_, i) => (typeof list[i] === "string" ? list[i] : null));
    } catch {
      // une sauvegarde abîmée : on repart d'une barre vide
    }
  }

  private save(): void {
    try {
      this.store.setItem(hotbarKey(this.worldId), JSON.stringify(this.slots));
    } catch {
      // navigateur plein ou fermé : la barre reste en mémoire
    }
  }

  indexOf(value: string): number {
    return this.slots.indexOf(value);
  }

  /** Met `value` dans la case `i` ; s'il était déjà dans une autre case, il y est retiré. */
  set(i: number, value: string): void {
    if (i < 0 || i >= SLOTS) return;
    const old = this.indexOf(value);
    if (old >= 0) this.slots[old] = null;
    this.slots[i] = value;
    this.save();
  }

  /** Vide la case `i` (clic droit). */
  clear(i: number): void {
    if (i < 0 || i >= SLOTS || this.slots[i] === null) return;
    this.slots[i] = null;
    this.save();
  }

  /** Range `value` dans la première case libre s'il n'y est pas déjà. Rend la case, ou -1 si la barre est pleine. */
  put(value: string): number {
    const have = this.indexOf(value);
    if (have >= 0) return have;
    const free = this.slots.indexOf(null);
    if (free >= 0) this.set(free, value);
    return free;
  }
}
