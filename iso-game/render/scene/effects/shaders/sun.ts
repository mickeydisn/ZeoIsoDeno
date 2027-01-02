import { land } from "./common.ts";

/** The shadows of the sun on the ground, r: how dark. `tops`: what stands, seen from above (lightFaces.ts). */
export const SUN = (levelPx: number): string => `${land(levelPx)}
uniform highp sampler2D tops, feet;
/** lead: px of the coarse grid before the picture's first one (pass.ts: grid). */
uniform vec2 size, range, sunTo, heights, lead;
uniform vec3 map;
in vec2 uv;
out vec4 color;
void main() {
  vec2 a = across(uv * size - lead);
  vec2 c;
  float l;
  bool side = !lands(a, range.y, c, l);
  color = vec4(0.);
  if (side) return;
  float sum = a.y - l * LEVEL / SY;
  vec2 p = c + clamp(vec2(sum + a.x, sum - a.x) * .5 - c, 0., .999);
  float per = length(sunTo), end = min(9., (max(heights.y, range.y) - l) * per), most = 0.;
  vec2 way = sunTo / per;
  for (int i = 0; i < 64; i++) {
    float t = .12 + float(i) * .15;
    if (t >= end || most >= 1.) break;
    vec2 q = p + way * t, on = (q - map.xy) / map.z;
    float ray = l + t / per;
    // a hill, then a thing
    most = max(most, smoothstep(.5, 1.1, level(q) - ray));
    if (on.x < 0. || on.y < 0. || on.x > 1. || on.y > 1.) continue;
    vec2 seen = texture(tops, on).rg;
    if (seen.g < .02) continue;
    most = max(most, smoothstep(0., .6, seen.r / seen.g + heights.x - ray) * smoothstep(-.5, .1, ray - texture(feet, on).r / seen.g - heights.x) * smoothstep(.25, .6, seen.g));
  }
  color = vec4(most, 0., 0., 1.);
}`;
