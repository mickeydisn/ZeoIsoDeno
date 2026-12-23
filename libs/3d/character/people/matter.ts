/**
 * What each tile of the atlas is made of, in the one shader of the people: skin, leather, cloth, fur, hair, metal,
 * wood. Grain, wear and relief come from noise stuck to the body at rest (no new texture); the light adds a cool fill
 * from the sky, a warm bounce from the ground, mud at the bottom of the legs and the wet of the rain.
 */
import { BUMP_GLSL } from "../../look/light.ts";

/** How wet the people are (0 dry, 1 pouring): the game copies its weather here. */
export const PEOPLE_WEATHER = { uWet: { value: 0 } };

export const MATTER_PARS = `
uniform float uWet;
varying vec3 vRest;
${BUMP_GLSL}
float hash3(vec3 p) { return fract(sin(dot(p, vec3(12.989, 78.233, 37.719))) * 43758.545); }
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
bool isCell(float cell, float n) { return abs(cell - n) < 0.5; }
`;

/** Colour of the matter (screen colours, before the light). Needs `cell`; sets `bumpH` (metres) and `near`. */
export const MATTER_COLOUR = `
  bool skin = isCell(cell, 13.0) || isCell(cell, 17.0), hair = isCell(cell, 14.0), fur = isCell(cell, 5.0);
  bool leather = isCell(cell, 0.0) || isCell(cell, 4.0) || isCell(cell, 6.0) || isCell(cell, 12.0);
  bool cloth = isCell(cell, 1.0) || isCell(cell, 2.0) || isCell(cell, 3.0) || isCell(cell, 7.0) || isCell(cell, 11.0) || cell > 20.5;
  bool wood = isCell(cell, 8.0) || isCell(cell, 9.0) || isCell(cell, 10.0) || isCell(cell, 18.0);
  bool metal = cell > 18.5 && cell < 20.5;
  // fine detail only where the screen can show it
  float texel3 = length(fwidth(vRest)), near = 1.0 - smoothstep(0.004, 0.016, texel3), bumpH = 0.0;
  float big = noise3(vRest * 11.0), small = noise3(vRest * 46.0);
  if (leather) {
    float crease = noise3(vRest * vec3(55.0, 18.0, 55.0) + big * 3.0);
    diffuseColor.rgb *= 0.76 + 0.5 * big + 0.14 * (small - 0.5) * near;
    diffuseColor.rgb += vec3(0.07, 0.05, 0.03) * smoothstep(0.62, 0.85, noise3(vRest * 17.0 + 7.0));
    bumpH = (crease * 0.0028 + small * 0.001) * near;
  } else if (cloth) {
    float weave = sin(vRest.x * 520.0 + vRest.z * 310.0) * sin(vRest.y * 520.0);
    float fine = 1.0 - smoothstep(0.002, 0.006, texel3);
    diffuseColor.rgb *= 0.86 + 0.18 * big + 0.1 * noise3(vRest * 27.0) + 0.1 * weave * fine * (isCell(cell, 11.0) ? 0.0 : 1.0);
    bumpH = (noise3(vRest * vec3(30.0, 12.0, 30.0)) * 0.003 + weave * 0.0008 * fine * (isCell(cell, 11.0) ? 0.0 : 1.0)) * near;
  } else if (fur || hair) {
    float strand = noise3(vRest * vec3(120.0, 16.0, 120.0) + big * 2.0);
    diffuseColor.rgb *= 0.74 + 0.56 * strand;
    bumpH = strand * 0.0022 * near;
  } else if (skin) {
    diffuseColor.rgb *= vec3(1.0) + vec3(0.09, -0.015, -0.035) * smoothstep(0.45, 0.8, noise3(vRest * 21.0));
    diffuseColor.rgb *= 0.95 + 0.1 * small;
    bumpH = small * 0.0012 * near;
  } else if (metal) {
    diffuseColor.rgb *= 0.8 + 0.3 * big;
    diffuseColor.rgb += vec3(0.28) * step(0.86, noise3(vRest * vec3(90.0, 14.0, 90.0))) * near;
  } else if (wood) {
    diffuseColor.rgb *= 0.86 + 0.28 * noise3(vRest * vec3(40.0, 6.0, 40.0));
  }
  // dust and mud up the bottom of the legs (not on what is held)
  float mud = vLift * smoothstep(0.5, 0.04, vRest.y) * (0.35 + 0.65 * noise3(vRest * 24.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.27, 0.18), mud * 0.6);
  diffuseColor.rgb *= 1.0 - 0.28 * uWet * (skin ? 0.3 : 1.0);
`;

export const MATTER_RELIEF = `
  float viewScale = length(fwidth(vViewPosition)) / max(texel3, 1e-5);
  normal = bumpNormal(-vViewPosition, normal, bumpH * viewScale);
`;

/** How each matter shines. */
export const MATTER_SHINE = `
  // wool, straw, felt and fur stay matt, even under the rain: only skin, leather and metal catch it
  float shine = 0.004, sharp = 8.0, wet = 0.0;
  if (skin) { shine = 0.03; sharp = 12.0; wet = 0.06; }
  else if (leather) { shine = 0.025; sharp = 18.0; wet = 0.06; }
  else if (hair) { shine = 0.015; sharp = 26.0; wet = 0.02; }
  else if (metal) { shine = cell > 19.5 ? 0.75 : 0.45; sharp = 90.0; wet = 0.15; }
  else if (isCell(cell, 15.0)) { shine = 0.9; sharp = 90.0; }
  material.specularColor = vec3(shine + wet * uWet);
  material.specularShininess = sharp;
`;

/** The extra light on a person, added to the lit colour (linear). */
export const MATTER_LIGHT = `
  // head and shoulders lighter, feet darker: the eye finds the person from above
  outgoingLight *= mix(1.0, mix(0.7, 1.2, smoothstep(0.15, 1.65, vRest.y)), vLift);
  vec3 up = inverseTransformDirection(normal, viewMatrix);
  outgoingLight += diffuseColor.rgb * vLift * (vec3(0.12, 0.13, 0.17) * max(up.y, 0.0) + vec3(0.26, 0.15, 0.07) * max(-up.y, 0.0));
  float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  outgoingLight += vLift * edge * (hair || fur ? 0.15 : 0.7) * vec3(0.1, 0.085, 0.07);
  // a soft fill all round, so a face in the shade can still be read
  outgoingLight += diffuseColor.rgb * vLift * 0.16;
  // the face lighter and warmer than the rest
  if (skin) outgoingLight += diffuseColor.rgb * (vRest.y > 1.3 ? vec3(0.62, 0.36, 0.22) : vec3(0.3, 0.13, 0.06));
  if (isCell(cell, 15.0)) outgoingLight += diffuseColor.rgb * 0.35;
`;
