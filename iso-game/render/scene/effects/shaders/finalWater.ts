/** FINAL: the water, and the sides of the steps. */
export const WATER = `
  // ---- the water: only where its own blue is seen, not on a bridge nor a boat
  vec3 day = c / here, white_ = mix(vec3(.92, .98, 1.) * luma(here), vec3(.60, .74, .98), moon * .5 * (1. - pixel));
  float wet = step(.05, g.r) * ground * smoothstep(.12, .24, (day.b - day.r) / max(.05, max(day.b, day.g)));
  if (wet * water > .01) {
    float bank = (g.r - .1) / .9, lum = luma(ambient);
    // clear at the bank, where its sand is seen, then deeper and deeper. The marks of the drawing stay on it
    float depth = bank * .3 + smoothstep(.4, .97, g.a) * .7 + (noise(p * .7) - .5) * .16 * smoothstep(0., .4, bank);
    const vec3 MIDDLE = vec3(.247, .576, .776);
    vec3 tint;
    if (pixel > .5) {
      float d = depth + (moon > .001 ? 0. : (bayer(grain) - .5) * .07);
      // the night of pixel art comes after: blues that it makes deep, not bright
      if (moon > .5) tint = d < .3 ? MIDDLE : vec3(.2, .502, .706);
      else tint = d < .13 ? vec3(.455, .718, .761) : d < .34 ? vec3(.31, .612, .686) : d < .86 ? MIDDLE : vec3(.2, .502, .706);
    } else {
      tint = mix(vec3(.33, .77, .80), MIDDLE, smoothstep(.12, .52, depth));
      tint = mix(tint, vec3(.80, .82, .62), .5 * smoothstep(.26, .0, depth));
      tint = mix(tint, vec3(.13, .40, .66), smoothstep(.6, 1., depth) * .85);
    }
    c = mix(c, tint * day / MIDDLE * here, wet * min(1., water));
    float swell = noise(vec2(a.x * .55 + time * .1, a.y * 1.3 - time * .16)) + .5 * noise(vec2(a.x * 1.3 - time * .17, a.y * 2.9));
    c += sky * lum * wet * water * (.025 + .06 * smoothstep(.72, .8, swell) * fine);
    c *= 1. - wet * water * fine * .07 * smoothstep(.62, .54, swell);
    // the foam lies at the bank and breathes; a thin line comes to it
    float breath = .5 + .5 * sin(time * .9 + noise(p * .8) * 9.);
    float lip = noise(p * 5.) * .06, foam = step(bank, .05 + .06 * breath + lip);
    float line = fract(.1 * time + noise(p * .35) * 2.), way = mix(.5, .12, line);
    foam = max(foam, .55 * step(abs(bank - way - lip), .016) * sin(line * 3.1416));
    c = mix(c, white_, wet * min(1., water) * foam * .72);
    float spark = glints(vec2(a.x * 1.5, a.y * 3.4), 1.1, .86) + glints(vec2(a.x * 2.3 + 7.3, a.y * 4.6 + 2.1), .8, .92) * .7;
    c += wet * water * fine * spark * step(.2, bank) * mix(sky, vec3(1.), .5) * lum * lum * .5;
  }

  // ---- the sides of the steps: few clean shapes, the same from one tile to the next
  float dusk_ = 1.;
  float fall = falls * ground * smoothstep(.1, .22, (day.b - day.r) / max(.05, max(day.b, day.g)));
  if (fall * water > .01) {
    float lum = luma(ambient), t = pixel > .5 ? beat : time, deep = at_.x / max(1., high), few = smoothstep(.8, 3., high);
    // a smooth curtain, lighter at its top; the two ways it looks near to one another
    vec3 sheet = mix(vec3(.3, .63, .88), vec3(.17, .47, .74), deep) * (looks > .5 ? 1.03 : .92);
    // two blues of the water itself: another one would turn mauve in so few colours
    if (pixel > .5) sheet = looks > .5 && deep < .5 ? vec3(.247, .576, .776) : vec3(.2, .502, .706);
    // wide folds that stand still
    float fold = noise(vec2(a.x * 2.6, 4.));
    sheet *= 1. + (1. - pixel) * .16 * (fold - .5);
    // here and there a long drop slides down, with round ends
    float lane = a.x * 7., n = floor(lane), h = hash(vec2(n, 9.)), way = (at_.x * .3 - t * (.55 + .3 * h)) + h * 7., cut_ = fract(way);
    float drop_ = step(h, .5) * step(.35, hash(vec2(n, floor(way)))) * smoothstep(.0, .12, cut_) * smoothstep(.62, .4, cut_);
    drop_ *= pixel > .5 ? step(abs(fract(lane) - .5), .3) : smoothstep(.36, .16, abs(fract(lane) - .5) / max(.3, drop_));
    drop_ = pixel > .5 ? step(.5, drop_) : drop_;
    // a thin bright lip, and round foam at the foot that swells
    float lip = smoothstep(.2, pixel > .5 ? .19 : .1, at_.x), swell = .5 + .5 * sin(a.x * 9. + t * 1.7) * sin(a.x * 4.3 - t * 1.1);
    float froth = mix(.1 + .1 * swell, .22 + .4 * swell, few), boil = smoothstep(froth + (pixel > .5 ? .01 : .07), froth, at_.y);
    vec3 done = mix(sheet * here, white_, max(boil * mix(.6, .92, few), max(lip * mix(.35, .75, few), drop_ * .42 * few)));
    c = mix(c, done, fall * min(1., water));
  } else if (wall > .5 && ground > .5 && relief > .01) {
    // earth, sand, stone and grass: the light fades to the foot
    float down = smoothstep(0., 1., at_.x / max(1., high)), foot_ = smoothstep(min(1.2, high * .5), 0., at_.y);
    if (pixel > .5) down = floor(down * 2.99) / 2., foot_ = step(.55, foot_);
    dusk_ = mix(1.04, looks > .5 ? .9 : .94, down) * (1. - .14 * foot_);
    c *= dusk_;
  }`;
