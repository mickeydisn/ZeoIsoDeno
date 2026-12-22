/**
 * The pieces a building is made of. A tile of a graph, whatever its name, is one of a few pieces, read from
 * what its 4 sides are: a corner, a wall, a door... A kit draws pieces, so any kit fits any graph.
 * Pure.
 */
import { tileShape } from "../../../asset/voxelBuilding/edges.ts";
import type { SideKind } from "../../../asset/voxelBuilding/types.ts";
import { rotateOff } from "../place.ts";
import type { Face, TileAsset } from "../types.ts";
import type { KitRole } from "./types.ts";

type Sides = [SideKind, SideKind, SideKind, SideKind];

export interface PieceInfo {
  id: string;
  label: string;
  /** What it is, for the help. */
  what: string;
  /** Its sides [N, E, S, W], unturned. */
  sides: Sides;
  /** The kits that may draw it. */
  roles: KitRole[];
}

/** Every piece, in the order the editors show them. */
export const PIECES: readonly PieceInfo[] = [
  { id: "wall", label: "Wall", what: "A straight side", roles: ["house", "fence", "yard"], sides: ["along", "open", "along", "out"] },
  { id: "door", label: "Door", what: "A straight side with the way in", roles: ["house", "fence"], sides: ["along", "door", "along", "open"] },
  { id: "corner", label: "Corner", what: "Two outside sides", roles: ["house", "hut", "fence", "yard"], sides: ["along", "along", "out", "out"] },
  { id: "inner-corner", label: "Inner corner", what: "A notch of the outline", roles: ["house", "fence", "yard"], sides: ["along", "along", "open", "open"] },
  { id: "inside", label: "Inside", what: "No outside side", roles: ["house", "corridor", "yard"], sides: ["open", "open", "open", "open"] },
  { id: "single", label: "Single", what: "Alone: four outside sides", roles: ["house", "hut", "corridor", "yard"], sides: ["out", "out", "out", "out"] },
  { id: "single-door", label: "Single, door", what: "Alone, with the way in", roles: ["hut"], sides: ["door", "out", "out", "out"] },
  { id: "corner-door", label: "Corner, door", what: "A corner with the way in", roles: ["hut"], sides: ["along", "along", "door", "out"] },
  { id: "path", label: "Path", what: "A passage, straight", roles: ["corridor"], sides: ["open", "out", "open", "out"] },
  { id: "turn", label: "Turn", what: "A passage that turns", roles: ["corridor"], sides: ["open", "open", "out", "out"] },
  { id: "junction", label: "Junction", what: "A passage in three directions", roles: ["corridor"], sides: ["open", "open", "open", "out"] },
  { id: "entrance", label: "Entrance", what: "The end of a passage", roles: ["corridor"], sides: ["door", "out", "open", "out"] },
];

const BY_ID = new Map(PIECES.map((p) => [p.id, p]));
export const pieceInfo = (id: string): PieceInfo | undefined => BY_ID.get(id);

/** The quarter turns that show a piece from its outside, in a small picture. */
export const showTurn = (id: string): number => id === "door" ? 2 : 0;

/** `sides` turned `r` quarter turns, as the generator turns a tile (N -> E). */
const turned = (sides: readonly SideKind[], r: number): SideKind[] => [0, 1, 2, 3].map((s) => sides[(s - r + 4) % 4]);

const LOOKUP = new Map<string, { id: string; turn: number }>();
for (const p of PIECES) {
  for (let turn = 3; turn >= 0; turn--) LOOKUP.set(turned(p.sides, turn).join(), { id: p.id, turn });
}

/** The piece a tile is, and its quarter turns; null: nothing to draw (open ground, or a shape no kit knows). */
export function pieceOf(face: Face): { id: string; turn: number } | null {
  return LOOKUP.get(tileShape(face).sides.join()) ?? null;
}

/** Edges a graph would give a piece. */
export function pieceFace(id: string): Face {
  const labels: Record<SideKind, string | null> = { out: "K_out", door: "K_outD", along: "K_l", open: "K_in", none: null };
  const p = BY_ID.get(id);
  if (!p) throw new Error(`unknown piece "${id}"`);
  return p.sides.map((s) => labels[s]) as Face;
}

/** An asset drawn on a piece turned `turn` quarter turns (negative: back to the piece's own direction). */
export function turnAsset(a: TileAsset, turn: number): TileAsset {
  const q = ((turn % 4) + 4) % 4;
  const out: TileAsset = { key: a.key, keyR: ((a.keyR ?? 0) + q) % 4, h: a.h ?? 0 };
  if (a.sufix) out.sufix = a.sufix;
  if (a.off && (a.off.x || a.off.y)) out.off = rotateOff(a.off, q);
  return out;
}
