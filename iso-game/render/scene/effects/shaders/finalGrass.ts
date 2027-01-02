/** FINAL: the grass and the flowers. */
export const GRASS_ON_LAND = `
  // ---- the grass
  float green = max(g.a, wall * (1. - falls)) * step(.5, ground) * step(g.r, .035) * smoothstep(.0, .06, (day.g - max(day.r, day.b)) / max(.05, day.g));
  if (green > .01 && (grass > .01 || wall > .5)) {
    vec2 w = vec2(a.x * SX, -a.y * SY);
    vec3 tone = wall > .5 || grass < .01 ? vec3(1.) : pixel > .5 ? carpet((floor(w * view.z) + .5) * GRAIN, GRAIN * view.z, floor(time * 6.) / 6., 0.) : carpet(w * FINER, FINER, time, 1.1 * FINER / view.z);
    c *= 1. + (tone - 1.) * green * grass;
    if (wall > .5) {
      // the lawn hangs over the edge in clear tufts, with their shade under them; the side itself stays plain
      float lane = a.x * 5.2, n = floor(lane), mid = abs(fract(lane) - .5) * 2., most = min(1., high * .55);
      float hang = most * (.42 + .5 * hash(vec2(n, 3.))) * (1. - (.45 + .5 * hash(vec2(n, 7.))) * mid * mid), soft_ = pixel > .5 ? .01 : .06;
      float over = smoothstep(hang + soft_, hang - soft_, at_.x), under = smoothstep(hang + .3 * most, hang, at_.x) * (1. - over);
      if (pixel > .5) under = step(.35, under);
      // the two ways it looks near to one another
      c *= mix(1., looks > .5 ? .98 : 1.05, green);
      c *= 1. + green * (over * (pixel > .5 ? .1 : .2 - .1 * at_.x / max(.2, hang)) - .17 * under);
      // a high side is bare under it: earth, then rock, and the lawn below climbs a little
      if (high > 1.5) {
        vec2 q = vec2(a.x * SX, at_.x * LEVEL);
        vec3 bare = cliff(q, at_.x - hang, at_.x) * here * dusk_ * (looks > .5 ? .86 : 1.);
        bare *= 1. - .3 * under;
        float blades = .16 + .34 * abs(fract(a.x * 7.3 + hash(vec2(floor(a.x * 7.3), 5.)) * .3) - .5) * 2. * hash(vec2(floor(a.x * 7.3), 8.));
        float naked = (1. - over) * (pixel > .5 ? step(blades, at_.y) : smoothstep(blades - .05, blades + .05, at_.y));
        c = mix(c, bare, naked * green * min(1., relief * 1.6));
        instead = max(instead, step(.5, naked * green));
      }
      // on it a few tufts hold, each apart
      vec2 q = vec2(a.x * 1.5 + 40., at_.x / 1.7), cell = floor(q);
      float h = hash(cell + looks * 17.);
      if (high > 1.8 && h < .22 && at_.x > 1.1 && at_.y > .7) {
        vec2 d = (q - cell - vec2(.3 + .4 * fract(h * 71.), .35 + .3 * fract(h * 133.))) * vec2(21.3, 22.1);
        float blade = 0.;
        for (float i = -1.; i <= 1.; i++) {
          float long_ = i == 0. ? 7. : 4.6, up = clamp(-d.y / long_, 0., 1.);
          blade = max(blade, smoothstep(1.5, pixel > .5 ? 1.4 : .7, length(vec2(d.x - i * (2.6 + 1.6 * up), d.y + up * long_)) + up * .5));
        }
        c = mix(c, vec3(.36, .55, .22) * here * dusk_, blade * green);
      }
    } else if (flowers > .01) {
      // a flower a lamp falls on stays as by day (fine picture: the card knows the light)
      vec3 lamped = here - max(ambient, vec3(.2));
      float dusk = nightfall * (1. - smoothstep(.04, .22, max(lamped.r, max(lamped.g, lamped.b))));
      vec4 f = flower(vec2(a.x * SX, -a.y * SY), p, time, dusk);
      c = mix(c, mix(f.rgb * here, c, .55 * dusk), f.a * step(.35, g.a) * min(1., grass * 1.4));
    }
  }`;
