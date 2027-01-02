/** FINAL: the flowers, the roads, the sides of the high steps. */
export const THINGS_ON_GROUND = `
/** Of the flowers, the part still seen at full night; the others go out one by one between these two nights. */
const float AWAKE = .2, FIRST_OUT = .15, LAST_OUT = .85;
/** A flower of the meadow at w (px at zoom 1), a: is there one. They stand in patches and nod with the wind. */
vec4 flower(vec2 w, vec2 on, float t, float dusk) {
  float patch_ = noise(on * .55 + 21.) * .7 + noise(on * 1.9 + 3.) * .3;
  const vec2 CASE = vec2(13., 9.);
  vec2 cell = floor(w / CASE);
  float h = hash(cell + 71.), h2 = fract(h * 91.3), h3 = fract(h * 37.7);
  // thick in the patches, a few everywhere else
  if (h > flowers * (.045 + .6 * smoothstep(.5, .68, patch_))) return vec4(0.);
  float own = fract(h * 57.7), seen = 1.;
  if (own >= AWAKE) {
    float at_ = mix(FIRST_OUT, LAST_OUT, (own - AWAKE) / (1. - AWAKE));
    seen = pixel > .5 ? step(dusk, at_) : 1. - smoothstep(at_ - .08, at_ + .08, dusk);
    if (seen <= 0.) return vec4(0.);
  }
  vec2 d = w - (cell + vec2(.3 + .4 * h2, .35 + .3 * h3)) * CASE;
  d.x -= wind * (gustAt(on, t) * 1.6 + .5 * sin(t * 1.4 + h2 * 9.));
  // one colour is at home in each part of the meadow, with a few strangers
  float kind = fract(noise(on * .23 + 50.) * 2.2 + step(.8, h2) * .37);
  vec3 petal = kind < .3 ? vec3(1., .98, .93) : kind < .55 ? vec3(1., .85, .3) : kind < .78 ? vec3(.95, .55, .74) : vec3(.68, .6, .97);
  d.y *= 1.35;
  float r = length(d), size = 2.1 + .7 * h3;
  if (pixel > .5) return vec4(petal, step(r, size * .85) * seen);
  float an = atan(d.y, d.x), edge = size * (.74 + .26 * cos(an * 5. + h2 * 6.));
  vec3 c = mix(petal * (.86 + .14 * r / size), vec3(.93, .62, .13), smoothstep(.95, .6, r));
  return vec4(c, smoothstep(edge + .45, edge - .25, r) * seen);
}
/** What road lies on this tile of lawn, as land.ts says it: 0 none, 1 beaten earth, 2 laid by hand. */
float way(vec4 g) { return g.a > .98 || g.a < .9 ? 0. : g.a > .94 ? 1. : 2.; }
bool leafy(vec3 d) { return d.g > max(d.r, d.b) * 1.04; }
/** Pixel art: two tiles of a road leave a thread of lawn between them; it takes the colour beside it. c: what is drawn there. */
vec3 joined(vec2 at, vec3 c, vec2 size) {
  if (!leafy(c)) return c;
  for (float k = 0.; k < 4.; k++) {
    vec2 to = (k < 2. ? vec2(2., 3.) : vec2(3., 5.)) * vec2(mod(k, 2.) * 2. - 1., 1.) / size;
    vec3 one = texture(scene, at + to).rgb, two = texture(scene, at - to).rgb;
    if (!leafy(one) && !leafy(two)) return one;
  }
  return c;
}
/** The ground of a path, not of a lawn nor of a pavement. */
bool earthy(vec3 d) { return d.r > d.g * 1.1 && d.g > d.b * 1.15 && d.r > .3; }
/** Rounded stones close to one another. x: how far the joint is, y: a number of the stone's own, z: how high in it. */
vec3 stones(vec2 q) {
  vec2 i = floor(q), f = q - i;
  float a1 = 9., a2 = 9., own = 0., up = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y);
    float h = hash(i + o + 31.);
    vec2 d = o + vec2(.2 + .6 * h, .2 + .6 * fract(h * 57.3)) - f;
    float r = dot(d, d);
    if (r < a1) a2 = a1, a1 = r, own = fract(h * 113.7), up = d.y;
    else if (r < a2) a2 = r;
  }
  return vec3(sqrt(a2) - sqrt(a1), own, up);
}
/** The bare side of a high step, w: px at zoom 1 along it and under its top; under: levels under the lawn that hangs; deep: levels under its top. */
vec3 cliff(vec2 w, float under, float deep) {
  // the earth lies over the rock; its line goes up and down
  float line = 1.9 + 1.5 * noise(vec2(w.x * .035, 8.)) + .3 * noise(vec2(w.x * .2, 2.));
  bool low = deep > line;
  vec3 s = stones(low ? w / vec2(30., 19.) + .35 * (noise(w * .07) - .5) : w / vec2(15., 11.));
  float joint = pixel > .5 ? step(.1, s.x) : smoothstep(.03, .14, s.x);
  if (low) {
    if (pixel > .5) return s.x < .06 ? vec3(.376, .365, .349) : s.y < .5 ? vec3(.451, .435, .408) : vec3(.533, .514, .471);
    // large blocks near to one another in tone, lit from above, their joints soft
    vec3 rock = mix(vec3(.52, .49, .45), vec3(.59, .56, .50), s.y);
    rock *= 1. + .16 * smoothstep(.0, .5, s.z) - .12 * smoothstep(0., -.5, s.z);
    rock *= 1. + .12 * (noise(w * vec2(.05, .22)) - .5);
    return rock * mix(.72, 1., smoothstep(.0, .16, s.x)) * (1. - .22 * smoothstep(.4, 0., deep - line)) * mix(1.04, .84, smoothstep(2., 9., deep));
  }
  // beds of earth, a few stones held in it, a few roots under the lawn
  float bed = noise(vec2(w.x * .03, w.y * .16)) * .7 + noise(w * vec2(.12, .3)) * .3;
  vec3 earth = pixel > .5 ? (bed > .52 ? vec3(.576, .416, .267) : vec3(.498, .373, .251)) : mix(vec3(.47, .33, .21), vec3(.62, .45, .29), smoothstep(.36, .62, bed));
  if (s.y > .8 && s.x > .22) earth = pixel > .5 ? vec3(.62, .55, .42) : mix(earth * .7, vec3(.66, .59, .49) * (1. + .2 * s.z), smoothstep(.22, .32, s.x));
  float lane = w.x / 11., n = floor(lane), h = hash(vec2(n, 77.)), long_ = .3 + 1. * fract(h * 31.);
  float off = abs(fract(lane) - .5 - .2 * sin(under * 5. + h * 20.)) * 11., thin = 1.1 * (1. - under / long_);
  if (h < .42 && under < long_) earth = mix(earth, vec3(.33, .23, .15), pixel > .5 ? step(off, max(.6, thin)) : smoothstep(thin + .5, thin - .3, off));
  return earth;
}
/** One px of four by four, lit in turn: a soft thing in few tones. */
float bayer(ivec2 p) {
  ivec2 q = p & 3, h = q & 1, o = q >> 1;
  return (float(((h.x ^ h.y) << 3) | (h.y << 2) | ((o.x ^ o.y) << 1) | o.y) + .5) / 16.;
}`;
