/**
 * How the research tree is looked at: moved and zoomed as one drawn thing (nothing is laid out again). Pure: the
 * window applies it as a CSS transform.
 */
export interface View {
  /** Where the tree's top left corner is, in pixels of the viewport. */
  x: number;
  y: number;
  /** Zoom: 1 is the size it was drawn at. */
  z: number;
}

export interface Size {
  w: number;
  h: number;
}

/** The zoom steps of an age, for a text at 100 %. */
export const LEVELS = [0.85, 1, 1.2, 1.45];
const MARGIN = 8;

/** The step before or after this zoom; undefined past the last one. */
export function nextLevel(z: number, dir: 1 | -1, scale = 1): number | undefined {
  const levels = LEVELS.map((l) => l * scale);
  return dir > 0 ? levels.find((l) => l > z + 0.001) : levels.reverse().find((l) => l < z - 0.001);
}

/** Keeps the tree in sight: centred where it is smaller than the viewport, else never an empty side. */
export function clampView(v: View, tree: Size, port: Size): View {
  const axis = (at: number, size: number, room: number) => size <= room - 2 * MARGIN ? (room - size) / 2 : Math.min(MARGIN, Math.max(room - MARGIN - size, at));
  return { x: axis(v.x, tree.w * v.z, port.w), y: axis(v.y, tree.h * v.z, port.h), z: v.z };
}

/** Zoom to `z` round the point (px, py) of the viewport, which stays on the same place of the tree. */
export function zoomAt(v: View, z: number, px: number, py: number): View {
  const k = z / v.z;
  return { x: px - (px - v.x) * k, y: py - (py - v.y) * k, z };
}

/**
 * The view an age opens on, the same every time: its card (`band`, in a tree of size `tree`) fills the viewport, never
 * too small to read. Too wide for it, it is centred on `focus` when given, else shown from its left.
 */
export function frameAge(band: { x: number; y?: number; w: number; h: number }, tree: Size, port: Size, scale = 1, focus?: { x: number; w: number }): View {
  const room = { w: port.w - 2 * MARGIN, h: port.h - 2 * MARGIN };
  const z = Math.max(LEVELS[0] * scale, Math.min(1.2 * scale, room.w / band.w, room.h / band.h));
  let x = band.w * z <= room.w ? port.w / 2 - (band.x + band.w / 2) * z : MARGIN - band.x * z;
  if (band.w * z > room.w && focus) {
    x = port.w / 2 - (focus.x + focus.w / 2) * z;
    x = Math.min(MARGIN - band.x * z, Math.max(port.w - MARGIN - (band.x + band.w) * z, x));
  }
  return clampView({ x, y: MARGIN - (band.y ?? 0) * z + Math.max(0, (room.h - band.h * z) / 2), z }, tree, port);
}
