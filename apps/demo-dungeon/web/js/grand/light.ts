/** The light of all the games of an arena in one map: the lamps, point by point, then the fires, the workshops and the feast, tile by tile. Pure. */

/** `lamps` and `out`: `fine` points a tile each way; `over`: one byte a tile. The strongest light wins. */
export function mergeLight(out: Uint8Array, lamps: Uint8Array | null, over: readonly Uint8Array[], w: number, h: number, fine: number): void {
  if (lamps) out.set(lamps);
  else out.fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    let v = 0;
    for (const map of over) if (map[i] > v) v = map[i];
    if (!v) continue;
    for (let dy = 0; dy < fine; dy++) for (let dx = 0, at = (y * fine + dy) * w * fine + x * fine; dx < fine; dx++) if (out[at + dx] < v) out[at + dx] = v;
  }
}
