/** A flat drawing brought down to 256 colours at most (so it is stored as a palette PNG). In place, pure. */
import type { Raster } from "../../raster/raster.ts";

export function quantize(image: Raster): Raster {
  const d = image.data;
  for (let step = 6; ; step += 3) {
    const seen = new Set<number>();
    for (let i = 0; i < d.length; i += 4) {
      const a = Math.round(d[i + 3] / 85) * 85;
      d[i + 3] = a;
      for (let k = 0; k < 3; k++) d[i + k] = a ? Math.min(255, Math.round(d[i + k] / step) * step) : 0;
      seen.add(d[i] * 0x1000000 + d[i + 1] * 0x10000 + d[i + 2] * 0x100 + a);
      if (seen.size > 256) break;
    }
    if (seen.size <= 256) return image;
  }
}
