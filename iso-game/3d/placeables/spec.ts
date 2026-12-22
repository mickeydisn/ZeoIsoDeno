/** One building of the later ages: its footprint and names. `placeableData.ts` makes its config, look and kit. */
export interface LaterSpec {
  id: string;
  /** French name the player reads. */
  label: string;
  /** Footprint side in cells (0: a small moving thing or prop, no footprint). */
  size: number;
  /** The kit archetype that draws it (piece = id). */
  kit: string;
  /** English name and description of the configs. */
  name: string;
  desc: string;
}

/** A list of specs sharing one kit: [id, French label, size, English name, description]. */
export const specs = (kit: string, rows: [string, string, number, string, string][]): LaterSpec[] =>
  rows.map(([id, label, size, name, desc]) => ({ id, label, size, kit, name, desc }));
