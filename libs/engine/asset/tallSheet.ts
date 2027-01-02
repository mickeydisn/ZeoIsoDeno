/**
 * Tall sheets: a PNG over 16 384 px a side does not open on many phones, so it is read in strips of rows.
 * Pure (no DOM): the scene and the pictures of the growing buildings share these rules.
 */

/** The longest side a phone opens as one picture. */
export const MAX_SIDE = 16384;

/** Rows of a strip, a multiple of the outline square (8 px). */
export const STRIP_ROWS = 4096;

/** A phone or a tablet: an iPad says "Macintosh" and has several touch points. */
export const isPhone = (agent: string, touches = 0): boolean =>
  /Android|iPhone|iPad|iPod|Mobile/.test(agent) || (/Macintosh/.test(agent) && touches > 1);

/** A phone and a sheet with one side above MAX_SIDE: it is read in strips. */
export const needsStrips = (size: { width: number; height: number } | null, phone: boolean): boolean =>
  phone && !!size && Math.max(size.width, size.height) > MAX_SIDE;

/** The rows a rectangle (`y`, `h`) of a sheet has in common with a strip (`top`, `height`): [from, to) in sheet rows, or null. */
export const rowsOver = (strip: { top: number; height: number }, y: number, h: number): [number, number] | null => {
  const from = Math.max(y, strip.top), to = Math.min(y + h, strip.top + strip.height);
  return to > from ? [from, to] : null;
};
