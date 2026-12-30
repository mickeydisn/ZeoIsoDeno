/** The programs of the soft pictures, and the one that lays a half-size change on the scene. */
/** What shines more than the night around it, and the things that stand. `ambient`: the colour of the night. */
export const SHINE = `
uniform sampler2D scene;
uniform sampler2D things;
uniform sampler2D lamps;
uniform vec3 ambient;
uniform vec2 lampScale, lampLead, span, lead;
uniform float lit;
in vec2 uv;
out vec4 color;
void main() {
  // the coarse grid is wider than the picture (pass.ts: grid)
  vec2 at = (uv * span - lead) / vec2(textureSize(scene, 0));
  vec3 c = vec3(0.);
  if (lit > 0.) {
    vec3 l = max(texture(lamps, (at + lampLead) * lampScale).rgb - ambient, 0.);
    float more = max(l.r, max(l.g, l.b)) / max(.05, 1. - min(ambient.r, min(ambient.g, ambient.b)));
    vec3 s = texture(scene, at).rgb;
    // the windows and the flames, not the grass they light
    float y = dot(s, vec3(.5, .42, .08));
    // the colour of the lamp itself: close to it the blue of the night is gone (lampLight.ts)
    vec3 hue = l + ambient * min(1., more * more * more);
    hue *= hue;
    hue /= max(.001, max(hue.r, max(hue.g, hue.b)));
    c = hue * y * smoothstep(.62, .95, y) * smoothstep(.3, .9, more) + .16 * hue * hue * smoothstep(.1, .8, more);
  }
  color = vec4(c, texture(things, at).a);
}`;

/** A small picture softened along `way` (px of it): the halo in rgb, the things that stand in a. */
export const BLUR = `
uniform sampler2D from;
uniform vec2 way;
in vec2 uv;
out vec4 color;
void main() {
  vec2 s = way / vec2(textureSize(from, 0));
  color = texture(from, uv) * .204;
  color += (texture(from, uv + s) + texture(from, uv - s)) * .18;
  color += (texture(from, uv + s * 2.) + texture(from, uv - s * 2.)) * .123;
  color += (texture(from, uv + s * 3.) + texture(from, uv - s * 3.)) * .066;
  color += (texture(from, uv + s * 4.) + texture(from, uv - s * 4.)) * .029;
}`;

/** What FINAL changed, made half as large, laid on the scene: its own px stay sharp. */
export const ADD = `
uniform sampler2D scene;
uniform sampler2D change;
uniform vec4 halfGrid;
in vec2 uv;
out vec4 color;
void main() {
  vec2 at = uv * vec2(textureSize(scene, 0));
  vec4 to = texture(change, (at + halfGrid.zw) / halfGrid.xy);
  color = vec4(texelFetch(scene, ivec2(at), 0).rgb * (1. - to.a) + (to.rgb - .5) * 2., 1.);
}`;
