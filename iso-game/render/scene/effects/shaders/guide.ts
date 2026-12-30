import { DEEP, SIDE } from "../landTexture.ts";
import { DEEPEST, land } from "./common.ts";

/**
 * r: on water, how far the bank is (0: no water, .1 at the bank, 1 a tile away). On the side of a step, SIDES (6 to 9)
 * over 255: + 1 when it looks right, + 2 of water; then g, b: levels under its top over DEEPEST, and what a byte leaves of it; a: levels over its foot. g: shade. b: light, .5 is none.
 * a: grass (1; less with a path on it: WAYS), or on water how open it is.
 */
export const GUIDE = (levelPx: number): string => `${land(levelPx)}
uniform sampler2D wide;
/** The px it spans, and those before the first one of the scene (pass.ts: Grid). */
uniform vec2 size, lead;
uniform vec2 range;
uniform float middle;
in vec2 uv;
out vec4 color;
vec4 smoothTile(vec2 p) { return texture(wide, p / ${SIDE}.); }
void main() {
  vec2 a = across(uv * size - lead);
  vec2 c;
  float l;
  bool side = !lands(a, range.y, c, l);
  if (side) {
    float under = min(face.x, ${DEEPEST - 0.1}) / ${DEEPEST}. * 255.;
    color = vec4((6. + right + 2. * step(.5, tile(c).g)) / 255., floor(under) / 255., fract(under), face.y / ${DEEPEST}.);
    return;
  }
  float sum = a.y - l * LEVEL / SY;
  vec2 f = clamp(vec2(sum + a.x, sum - a.x) * .5 - c, 0., .999), p = c + f;
  vec4 t = tile(p);
  float ne = level(p + vec2(1., 0.)) - l, nw = level(p + vec2(0., 1.)) - l;
  float sw = l - level(p - vec2(1., 0.)), se = l - level(p - vec2(0., 1.));
  // the foot of the steps behind
  float shade = .55 * smoothstep(.5, 0., 1. - f.x) * step(.5, ne) * (.4 + .15 * min(ne, 4.))
    + .75 * smoothstep(.6, 0., 1. - f.y) * step(.5, nw) * (.4 + .15 * min(nw, 4.));
  // the sun is in front, on the right: what stands there throws its shade over the tile
  for (float k = 1.; k <= 3.; k++) {
    float up = level(p - vec2(0., k)) - l, far = f.y + k - 1.;
    shade = max(shade, .5 * smoothstep(.0, .35, up * .8 - far));
  }
  // hollows and heights, over a few tiles
  float around = 0.;
  for (int i = 0; i < 8; i++) {
    float an = float(i) * .7854;
    around += smoothTile(p + vec2(cos(an), sin(an)) * (i % 2 == 0 ? 1.6 : 3.2)).r;
  }
  float hollow = around / 8. * 255. - ${DEEP}. - l;
  shade += clamp(hollow * .12, 0., .3);
  float light = clamp(-hollow * .05, 0., .08) + clamp((l - middle) * .01, -.08, .07);
  // the edge the sun catches
  light += .2 * step(.5, se) * smoothstep(.13, .05, f.y) + .1 * step(.5, sw) * smoothstep(.11, .04, f.x);
  float water = 0., open = step(2.5, t.b * 255.) * step(t.b * 255., 3.5) * (1. - t.a * 255. * .04);
  if (t.g > .5) {
    float d = 1.;
    // a higher water falls here: its foot foams as a bank
    #define DRY(o) (tile(p + o).g < .5 || level(p + o) > l + 1.5)
    if (DRY(vec2(-1., 0.))) d = min(d, f.x);
    if (DRY(vec2(1., 0.))) d = min(d, 1. - f.x);
    if (DRY(vec2(0., -1.))) d = min(d, f.y);
    if (DRY(vec2(0., 1.))) d = min(d, 1. - f.y);
    if (DRY(vec2(-1., -1.))) d = min(d, length(f));
    if (DRY(vec2(1., 1.))) d = min(d, length(1. - f));
    if (DRY(vec2(-1., 1.))) d = min(d, length(vec2(f.x, 1. - f.y)));
    if (DRY(vec2(1., -1.))) d = min(d, length(vec2(1. - f.x, f.y)));
    water = .1 + .9 * d;
    open = 0.;
    for (int i = 0; i < 15; i++) {
      float an = float(i) * 2.4 + .4;
      open += smoothTile(p + vec2(cos(an), sin(an)) * (1.5 + 2.6 * float(i % 3))).g;
    }
    open /= 15.;
    shade *= .5;
    light = 0.;
  }
  color = vec4(water, clamp(shade, 0., 1.), clamp(.5 + light, 0., 1.), open);
}`;
