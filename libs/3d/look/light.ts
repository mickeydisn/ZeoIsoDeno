/// <reference lib="dom" />
/**
 * Realistic light for the whole scene. The colours of the models, the maps and
 * the kits are screen colours (sRGB); three r128 lights them as they are, which
 * burns the lights and blackens the shadows. Here every lit material turns its
 * colour to linear light first, the result goes through a film curve (ACES) and
 * back to the screen. Done once in three's shared shader chunks, so every
 * material follows, and the picture is the same on the screen and in a render
 * target (the colour grading's).
 * Call `useFilmLight` before the first render.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

let done = false;

export function useFilmLight(renderer: THREE.WebGLRenderer): void {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LIGHT.exposure;
  if (done) return;
  done = true;
  const chunk = THREE.ShaderChunk as unknown as Record<string, string>;
  // after the colour is known, before it is lit (every material that uses a colour includes this chunk)
  chunk.alphamap_fragment += "\n  diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(2.2));\n";
  // the end of every material: linear light -> screen
  chunk.encodings_fragment = "  gl_FragColor.rgb = pow(max(gl_FragColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));\n" + GRADE;
}

/** The grade of every picture, in screen colours: less saturated, a little colder and darker. */
export const GRADE = "  gl_FragColor.rgb = mix(vec3(dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114))), gl_FragColor.rgb, 0.8) * vec3(0.95, 0.96, 0.98);\n";

/** The sun and the sky of a dull late afternoon (with the sun's shadows, and without). */
export const LIGHT = {
  exposure: 0.43,
  sun: 0xf8ddba,
  sky: 0x97aac4,
  ground: 0x4a3f30,
  sunOn: 2.9,
  skyOn: 0.68,
  sunOff: 1.7,
  skyOff: 1.2,
};

/**
 * GLSL: moves the normal by the height of a pattern (`h`, in world units),
 * from its slope on the screen: relief lit by the sun, with no texture.
 */
export const BUMP_GLSL = /* glsl */ `
vec3 bumpNormal(vec3 viewPos, vec3 n, float h) {
  vec3 sx = dFdx(viewPos), sy = dFdy(viewPos);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  // no slope over ~50 degrees: a jump of the pattern does not turn a pixel black
  float lx = length(sx) * 1.2, ly = length(sy) * 1.2;
  vec3 g = sign(det) * (clamp(dFdx(h), -lx, lx) * r1 + clamp(dFdy(h), -ly, ly) * r2);
  return normalize(abs(det) * n - g);
}
`;
