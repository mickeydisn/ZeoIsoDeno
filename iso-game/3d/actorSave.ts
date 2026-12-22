/**
 * Where the inhabitants of the 3D world were: saved with the game, read back at
 * the next load, so they are where they were left. Pure.
 */
export interface ActorPlace {
  /** World tile. */
  x: number;
  z: number;
}

export const writeActors = (places: ActorPlace[]): string => JSON.stringify(places.map((p) => [Math.round(p.x), Math.round(p.z)]));

/** A bad or missing text gives an empty list. */
export function readActors(text: string | null | undefined): ActorPlace[] {
  try {
    const list = JSON.parse(text ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => ({ x: p[0], z: p[1] }));
  } catch {
    return [];
  }
}
