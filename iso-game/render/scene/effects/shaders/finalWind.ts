/** FINAL: the crowns in the wind and the hot air. */
export const WIND = `
/** Where the player is: x, y, half as wide, half as high (px of the canvas). His tunic is green, but duller than a tree: the wind would twist it. */
uniform vec4 body;
float dull = 9.;
/** Is it a leaf? A house is not green, or not that green. */
bool leaf(vec4 t) { return t.a > .5 && t.g > t.r * 1.06 && t.g > t.b * 1.12 && min(t.r, t.b) < t.g * dull; }
/** Is it of a crown: a leaf, or the dark line around the leaves? One px is 1 / size. */
bool crown(vec4 t, vec2 at, vec2 size) {
  vec2 off = abs(at * size - body.xy);
  dull = off.x < body.z && off.y < body.w ? .5 : 9.;
  if (leaf(t)) return true;
  // the edge of the line is half seen
  if (t.a < .03 || max(t.r, max(t.g, t.b)) > .34) return false;
  vec2 d = max(1., 1.8 * view.z) / size;
  return leaf(texture(things, at + vec2(d.x, 0.))) || leaf(texture(things, at - vec2(d.x, 0.))) || leaf(texture(things, at + vec2(0., d.y))) || leaf(texture(things, at - vec2(0., d.y)));
}
/** Px the crowns are pushed by here. */
vec2 swayed(vec2 on, vec2 w, float t) {
  float gust = gustAt(on, t);
  // px as large as the leaves: a crown leans as a whole, slowly; its shiver would only sparkle
  if (coarse > .5) return vec2(wind * (.7 * sin(t * .8 + on.x * .5 + on.y * .3) + gust * 1.6), 0.);
  float shiver = noise(w * .13 + vec2(t * 1.9, -t * 1.3)) - .5;
  return wind * vec2(.8 * sin(t * 1.15 + on.x * .8 + on.y * .5) + gust * (2.3 + sin(t * 3.1 + on.x * 2.)) + shiver * (1. + 3. * gust), shiver * (.6 + 1.6 * gust));
}
/** Px the hot air moves the picture by; px: of the canvas. */
vec2 shimmer(vec2 px, float t) {
  vec2 o = vec2(0.);
  for (int i = 0; i < int(heats); i++) {
    vec4 h = heat[i];
    float up = (h.y - px.y) / h.z, wide = abs(px.x - h.x) / (h.z * (.55 + .12 * up));
    if (up < -.1 || up > 5. || wide > 1.) continue;
    float force = h.w * smoothstep(-.1, .5, up) * (1. - smoothstep(2., 5., up)) * (1. - wide * wide), v = px.y / view.z;
    o += force * vec2(sin(v * .42 + t * 7.) + .6 * sin(v * .23 + t * 4.3 + 2.), .5 * sin(v * .31 + t * 5.6));
  }
  return o;
}`;
