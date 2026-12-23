/** The programs of the effects (GLSL ES 3.00; the head and `precision` come from glKit.ts). */

export const FINAL = `
uniform sampler2D scene;
in vec2 uv;
out vec4 color;
void main() {
  color = vec4(texelFetch(scene, ivec2(uv * vec2(textureSize(scene, 0))), 0).rgb, 1.);
}`;
