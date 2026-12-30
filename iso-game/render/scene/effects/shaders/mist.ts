import { DEEP, SIDE } from "../landTexture.ts";
import { land, NOISE } from "./common.ts";

/** The mist of the morning, r: how thick. It lies on the water and in the hollows, and drifts. Drawn small: it is soft. */
export const MIST = (levelPx: number): string => `${land(levelPx)}
uniform sampler2D wide;
uniform vec2 size, range, lead;
uniform float middle, time;
in vec2 uv;
out vec4 color;
${NOISE}
void main() {
  vec2 a = across(uv * size - lead), c;
  float l;
  lands(a, range.y, c, l);
  float sum = a.y - l * LEVEL / SY;
  vec2 p = vec2(sum + a.x, sum - a.x) * .5;
  float around = 0., wet = 0.;
  for (int i = 0; i < 10; i++) {
    float an = float(i) * 2.4;
    vec4 t = texture(wide, (p + vec2(cos(an), sin(an)) * (1. + float(i) * .7)) / ${SIDE}.);
    around += t.r, wet += t.g;
  }
  float hollow = around * 25.5 - ${DEEP}. - l;
  float thick = .3 + clamp(hollow * .3, -.2, .5) + wet * .07 - clamp((l - middle) * .05, -.25, .3);
  float drift = noise(p * .22 + time * vec2(.05, -.03)) * .6 + noise(p * .6 - time * vec2(.03, .06)) * .4;
  color = vec4(clamp(thick * smoothstep(.22, .72, drift) * 1.7, 0., 1.), 0., 0., 1.);
}`;
