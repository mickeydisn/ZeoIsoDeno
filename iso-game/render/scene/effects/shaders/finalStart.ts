import { DEEPEST } from "./common.ts";

/** FINAL: main() begins: what stands, the wind, the paths, the sides of the steps. */
export const START = `
void main() {
  vec2 size = vec2(textureSize(scene, 0));
  // grain: the same px, counted on the land, so that it does not slide on it
  vec2 uv = halfGrid.x > 0. ? clamp((uv * halfGrid.xy - halfGrid.zw) / size, vec2(0.), vec2(1.)) : uv;
  ivec2 at = min(ivec2(uv * size), ivec2(size) - 1), grain = at - ivec2(floor(view.xy + .5));
  vec2 a = across(uv * size), p = vec2(a.y + a.x, a.y - a.x) * .5, from = uv;
  // in pixel art things move by whole px, a few times a second
  float beat = pixel > .5 ? floor(time * 8.) / 8. : time;
  vec4 stand = texture(things, uv);
  vec4 s = texture(soft, onGrid(uv, softGrid));
  // open ground, far from any crown, is left alone
  if (wind * view.z > .15 && stand.a + s.a > .01) {
    vec2 off = swayed(p, vec2(a.x * SX, -a.y * SY), beat) * view.z;
    if (pixel > .5) off = floor(off + .5);
    // the crown goes over what is beside it; where it was, the ground beside comes. A trunk stays
    if (off != vec2(0.)) {
      vec2 to = uv - off / size;
      vec4 other = texture(things, to);
      if (other.a < .5 ? crown(stand, uv, size) : crown(other, to, size)) from = to, stand = other;
    }
  }
  if (heats > 0.) {
    vec2 off = shimmer(uv * size, beat) * min(3., view.z * 2.2);
    if (pixel > .5) off = floor(off + .5);
    if (abs(off.x) + abs(off.y) > .01) from += off / size, stand = texture(things, from);
  }
  float instead = from == uv ? 0. : 1.;
  vec3 plain = texelFetch(scene, at, 0).rgb, c = from == uv ? plain : texture(scene, from).rgb;
  vec4 g = guided(uv);
  // the light that falls here: the night, or a lamp
  vec3 here = lit > 0. ? clamp(texture(lamps, (uv + lampLead) * lampScale).rgb, vec3(.2), vec3(1.)) : ambient;
  // ---- the edge of a path: the lawn bites it here and there
  bool lawn = g.r < .02 && g.a > .9 && stand.a < .05, trod = false;
  // most of the land has no path near: four looks around say so
  float own_ = way(g), roads = lawn ? own_ : 0.;
  if (lawn && own_ < .5) for (float k = 0.; k < 4.; k++) {
    vec2 to = uv + vec2(k < 2. ? 8. : -8., mod(k, 2.) < .5 ? 8. : -8.) * view.z / size;
    vec4 g2 = guided(to);
    if (g2.r < .02) roads = max(roads, step(.5, way(g2)) * step(way(g2), 1.5));
  }
  if (pixel > .5 && own_ > .5 && lawn) c = joined(uv, c, size);
  // only beaten earth is soft: what was laid by hand keeps its lines
  if (roads > .5 && roads < 1.5 && relief > .01 && view.z > (pixel > .5 ? .2 : .45)) {
    vec2 w = vec2(a.x * SX, -a.y * SY);
    vec2 off = (vec2(noise(w * .11), noise(w * .11 + 40.)) - .5) * vec2(13., 8.) + vec2(0., (noise(vec2(w.x * .62, floor(w.y / 9.))) - .5) * 6.);
    off *= view.z;
    if (pixel > .5) off = floor(off + .5);
    vec2 to = uv + off / size;
    vec4 g2 = guided(to);
    if (g2.r < .02 && g2.a > .9 && way(g2) < 1.5 && texture(things, to).a < .02) {
      vec3 other = texture(scene, to).rgb;
      if (pixel > .5 && way(g2) > .5) other = joined(to, other, size);
      if (earthy(c / here) || earthy(other / here)) c = other, instead = 1.;
    }
    vec3 d = c / here;
    trod = earthy(d);
    if (trod) {
      instead = 1.;
      // beaten earth: its drawn lines nearly go, it is paler where feet went; pebbles
      c = mix(c, (pixel > .5 ? vec3(.78, .612, .447) : vec3(.82, .635, .41)) * here, pixel > .5 ? 1. : .82);
      if (grass > .01 && pixel < .5) c *= 1. + .13 * smoothstep(0., 1., stepped(p, .5).x);
      vec2 q = w / vec2(15., 10.), cell = floor(q);
      float h = hash(cell + 5.), r = length((q - cell - vec2(.3 + .4 * fract(h * 17.), .35 + .3 * fract(h * 41.))) * vec2(15., 14.)), wide = 1.3 + 1.3 * fract(h * 97.);
      if (pixel < .5) c *= 1. + .2 * (noise(p * 1.4) - .5) + .1 * (noise(w * vec2(.12, .3)) - .5);
      else if (noise(w * vec2(.09, .16)) > .8) c = vec3(.714, .588, .4) * here;
      if (h < .2) c = mix(mix(c, c * .72, smoothstep(wide + 1.3, wide + .3, r)), vec3(.80, .74, .64) * (.86 + .28 * fract(h * 211.)) * here, pixel > .5 ? step(r, wide) : smoothstep(wide + .3, wide - .3, r));
    }
  }
  // the side of a step: how far under its top and over its foot; then it is as the ground for the rest
  float wall = step(.02, g.r) * step(g.r, .045), falls = wall * step(7.5, g.r * 255.), looks = mod(floor(g.r * 255. + .5), 2.);
  vec2 at_ = vec2(g.g + g.b / 255., g.a) * ${DEEPEST}.;
  // a step is of whole levels
  float high = floor(at_.x + at_.y + .5);
  at_.y = max(0., high - at_.x);
  if (wall > .5) g = vec4(.03, .06, .5, 0.);
  float thing = stand.a, ground = 1. - thing;

  // seen from far, the small things would only be noise
  float fine = clamp((view.z - .15) / .75, .2, 1.);`;
