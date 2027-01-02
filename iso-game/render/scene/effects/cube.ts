/** The colour cube as the card reads it: one square picture, the 64 tiles of a blue 8 across. */
import { LEVELS as N } from "@iso-engine/asset/pixelPalette.ts";

export const CUBE_SIDE = 512;
/** Where colour `i` of the cube lies in the square, px. */
export function cubeAt(i: number): number {
  const r = i % N, g = ((i / N) | 0) % N, b = (i / (N * N)) | 0;
  return (g + (b >> 3) * N) * CUBE_SIDE + r + (b & 7) * N;
}
