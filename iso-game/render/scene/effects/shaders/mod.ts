/**
 * The programs of the effects (GLSL ES 3.00; the head and `precision` come from glKit.ts).
 *
 * GUIDE finds the tile under each pixel and writes what the land says there. BLUR softens a small picture. FINAL makes
 * the picture. All count in px of the canvas from its top left corner, and in tiles as render/scene/camera/screen.ts does.
 * Never write a backtick in a GLSL comment: it would end the text.
 */
export { GRAINS, grains, HEATS } from "./common.ts";
export { GUIDE } from "./guide.ts";
export { ADD, BLUR, SHINE } from "./soft.ts";
export { SUN } from "./sun.ts";
export { MIST } from "./mist.ts";
export { FINAL } from "./final.ts";
