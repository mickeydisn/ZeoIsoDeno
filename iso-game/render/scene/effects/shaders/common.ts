/** The GLSL the programs share: the land under a px, and the numbers of chance. */
import { DEEP, SIDE } from "../landTexture.ts";

/** Levels of a side the card tells apart. */
export const DEEPEST = 16;
/** Fires that make the air tremble, at most. */
export const HEATS = 12;

/** The soft grain comes again after so many of its cells. */
export const GRAINS = 256;
export const NOISE = `
uniform sampler2D grains;
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  // the numbers of hash() held in a picture: one look, the card mixes the four itself
  return texture(grains, (i + f * f * (3. - 2. * f) + .5) / GRAINS.).r;
}`.replace("GRAINS", String(GRAINS));

/** hash() of the shaders for each whole x, y under GRAINS. */
export function grains(): Float32Array<ArrayBuffer> {
  const part = (v: number) => v - Math.floor(v), out = new Float32Array(GRAINS * GRAINS);
  for (let j = 0, k = 0; j < GRAINS; j++) {
    for (let i = 0; i < GRAINS; i++, k++) {
      const x = part(i * .1031), y = part(j * .1030), d = x * (y + 33.33) + y * (x + 33.33);
      out[k] = part((x + d + y + d) * (x + d));
    }
  }
  return out;
}

/** From px to the land: `view` is (origin x, origin y, zoom, width of the texture over the canvas). */
const LAND = `
uniform sampler2D land;
uniform vec4 view;
const float SX = 32., SY = 16., LEVEL = float(LEVEL_PX);
vec2 across(vec2 px) { return vec2((px.x - view.x) / (SX * view.z), (view.y - px.y) / (SY * view.z)); }
vec4 tile(vec2 p) { return texelFetch(land, ivec2(floor(p)) & ${SIDE - 1}, 0); }
float level(vec2 p) { return floor(tile(p).r * 255. + .5) - ${DEEP}.; }
/** Of the side met by lands(): how far under its top and over its foot (levels), and which way it looks (1: right). */
vec2 face;
float right;
/** The eye goes down along the picture's line, from tile to tile behind it, until it meets a top (true: tile c, level l) or a side. */
bool lands(vec2 a, float high, out vec2 c, out float l) {
  float sum = a.y - high * LEVEL / SY;
  c = floor(vec2(sum + a.x, sum - a.x) * .5);
  vec2 way = vec2(0.);
  for (int i = 0; i < 120; i++) {
    vec2 ends = 2. * (c + 1.) + vec2(-a.x, a.x);
    float end = min(ends.x, ends.y);
    l = level(c);
    if (l > (a.y - sum) * SY / LEVEL + .02) {
      face.x = l - (a.y - sum) * SY / LEVEL;
      face.y = max(0., l - level(c - way) - face.x);
      right = way.y;
      return false;
    }
    if (l >= (a.y - end) * SY / LEVEL) break;
    sum = end;
    way = ends.x < ends.y ? vec2(1., 0.) : vec2(0., 1.);
    c += way;
  }
  return true;
}
`;
export const land = (levelPx: number): string => LAND.replace("LEVEL_PX", String(levelPx));
