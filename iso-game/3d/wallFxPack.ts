/**
 * The pictures of the texture pack over the drawn patterns: projected on the three planes of the
 * part, tinted by the palette, with their relief and occlusion. WebGL2 only.
 */
import { MATERIALS } from "@iso-engine/generator/voxelBuilding/model/materials.ts";

export const PACK_COMMON = /* glsl */ `
#if __VERSION__ >= 300
precision highp sampler2DArray;
uniform float uPackOn;
uniform sampler2DArray uPackAlbedo;
uniform sampler2DArray uPackRelief;
uniform vec2 uPackKinds[${MATERIALS.length}];
#endif
`;

/** Runs after the drawn pattern: `wTint` is the colour before it. */
export const PACK_FRAGMENT = /* glsl */ `
vec3 wBump = vec3(0.0);
#if __VERSION__ >= 300
{
  vec2 kind = uPackKinds[int(clamp(vWallFx.x + 0.5, 0.0, ${MATERIALS.length - 1}.0))];
  if (uPackOn > 0.5 && kind.x >= 0.0) {
    vec3 n = normalize(vWallNormal), w = pow(abs(n), vec3(4.0));
    w /= w.x + w.y + w.z;
    // each part takes its own piece of the picture, sometimes mirrored (courses stay level); the
    // faces of one part share both, so the picture runs on from one to the next
    vec3 p = vWallWorld * kind.y + vWallFx.y * vec3(7.0, 3.0, 5.0);
    if (fract(vWallFx.y * 13.0) > 0.5) p.xz = -p.xz;
    vec3 ux = vec3(p.z, p.y, kind.x), uy = vec3(p.x, p.z, kind.x), uz = vec3(p.x, p.y, kind.x);
    // the grain of wood follows the log or the board
    float grain = vWallFx.x - floor(vWallFx.x + 0.5);
    if (grain > 0.1) { uy.xy = uy.yx; uz.xy = uz.yx; }
    else if (grain < -0.1) ux.xy = ux.yx;
    vec3 albedo = texture(uPackAlbedo, ux).rgb * w.x + texture(uPackAlbedo, uy).rgb * w.y + texture(uPackAlbedo, uz).rgb * w.z;
    vec3 rx = texture(uPackRelief, ux).rgb, ry = texture(uPackRelief, uy).rgb, rz = texture(uPackRelief, uz).rgb;
    float occlusion = rx.b * w.x + ry.b * w.y + rz.b * w.z;
    wBump = vec3(0.0, rx.g - 0.5, rx.r - 0.5) * w.x + vec3(ry.r - 0.5, 0.0, ry.g - 0.5) * w.y + vec3(rz.r - 0.5, rz.g - 0.5, 0.0) * w.z;
    diffuseColor.rgb = wTint * albedo * 2.0 * mix(1.0, occlusion, 0.8);
    wH = 0.0;
  }
  // earth splashed on whatever stands on the ground
  float foot = smoothstep(0.02, 0.3, vWallUp + 0.08 * (wNoise(vWallWorld.xz * 14.0) - 0.5));
  if (vWallFx.x > 0.5) diffuseColor.rgb *= mix(vec3(0.74, 0.66, 0.54), vec3(1.0), foot);
}
#endif
`;
