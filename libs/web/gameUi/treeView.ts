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

export const ZOOM_MAX = 2;

/** The zoom that shows the whole tree. */
export const fitZoom = (tree: Size, port: Size): number => Math.min(1, port.w / tree.w, port.h / tree.h);

/** Keeps the tree in sight: centred where it is smaller than the viewport, else never an empty side. */
export function clampView(v: View, tree: Size, port: Size): View {
  const axis = (at: number, size: number, room: number) => size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, at));
  return { x: axis(v.x, tree.w * v.z, port.w), y: axis(v.y, tree.h * v.z, port.h), z: v.z };
}

/** Zooms by `factor` round the point (px, py) of the viewport, which stays on the same place of the tree. */
export function zoomAt(v: View, factor: number, px: number, py: number, tree: Size, port: Size): View {
  const z = Math.min(ZOOM_MAX, Math.max(Math.min(0.5, fitZoom(tree, port)), v.z * factor)), k = z / v.z;
  return clampView({ x: px - (px - v.x) * k, y: py - (py - v.y) * k, z }, tree, port);
}

/** The view with a point of the tree in the middle. */
export const lookAt = (x: number, y: number, z: number, tree: Size, port: Size): View =>
  clampView({ x: port.w / 2 - x * z, y: port.h / 2 - y * z, z }, tree, port);
