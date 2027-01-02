import { HEATS, NOISE } from "./common.ts";

/** FINAL: its uniforms, and the small helpers. */
export const HEAD = `
uniform sampler2D scene;
uniform sampler2D guide;
uniform sampler2D things;
uniform sampler2D soft;
uniform sampler2D keep;
uniform sampler2D thrown;
uniform sampler2D haze;
uniform sampler2D lamps;
/** Of the shadows, and of the soft pictures: the px they span, and those before the first one. */
uniform vec4 castGrid, softGrid, guideGrid;
vec2 onGrid(vec2 uv, vec4 grid) { return (uv * vec2(textureSize(scene, 0)) + grid.zw) / grid.xy; }
/** What the land says at this place of the picture. */
vec4 guided(vec2 uv) {
  ivec2 cards = textureSize(guide, 0);
  return texelFetch(guide, clamp(ivec2(onGrid(uv, guideGrid) * vec2(cards)), ivec2(0), cards - 1), 0);
}
/** lit: the lamps shine; moon: its light on what the lamps leave dark. */
uniform vec2 lampScale, lampLead;
uniform float lit, moon;
/** Half as large: the px it spans and those before the first one, as castGrid; else 0. */
uniform vec4 halfGrid;
uniform float sun, time, colour, contrast, vignette, relief, water, glow, clouds, rays, pixel;
/** The wind in the trees; the mist; how wet the ground is, how hard it rains, 1: the pools show what stands. */
uniform float wind, mist, wetness, rain, mirror, flowers;
/** How far the night has come, 0..1. */
uniform float nightfall;
/** 1: a small picture, enlarged on the page. */
uniform float coarse;
/** The fires: x, y, how wide (px of the canvas), how hot; and how many. */
uniform vec4 heat[${HEATS}];
uniform float heats;
uniform vec3 dark, light, shade, sky, ray, ambient;
in vec2 uv;
out vec4 color;

float luma(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
${NOISE}
/** Short dashes of light that come and go, one at most in a cell. */
float glints(vec2 q, float speed, float few) {
  vec2 i = floor(q), f = fract(q) - .5;
  float h = hash(i), on = smoothstep(few, 1., sin(time * speed + h * 40.));
  f.x += (fract(h * 17.) - .5) * .4;
  f.y += (fract(h * 31.) - .5) * .5;
  return step(abs(f.x), .34 * on) * step(abs(f.y), .09 * on);
}
/** The gust of wind on the land, 0 to 1: a wide front that crosses it, the same for the grass and the trees. */
float gustAt(vec2 on, float t) { return smoothstep(.45, .8, noise(vec2(on.x * .32 - t * .42, on.y * .2 + 7.))); }`;
