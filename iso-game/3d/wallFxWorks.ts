/**
 * The patterns of the materials of the machine ages and after (ages 6 to 9), in the same
 * shader as the older ones (wallFx.ts): the same soft grain, worn places and dirty foot.
 */
export const WORKS_PATTERNS = /* glsl */ `
    else if (kind == M_BRICKWORK) {
      // fired bricks 0.1 x 0.045 in bond, pale mortar, each brick its own red, soot and a dirty foot
      float row = floor(uv.y / 0.045);
      float u = uv.x / 0.1 + mod(row, 2.0) * 0.5;
      vec2 id = vec2(floor(u), row), f = vec2(fract(u), fract(uv.y / 0.045));
      float edge = min(min(f.x, 1.0 - f.x) * 2.2, min(f.y, 1.0 - f.y));
      vec3 brick = c * (0.74 + 0.48 * wHash(id)) * (0.9 + 0.2 * wFbm(uv * 30.0));
      vec3 mortar = mix(c, vec3(0.74, 0.68, 0.58), 0.55);
      c = mix(c, mix(mortar, brick, smoothstep(0.04, 0.16, edge)), mid);
      c *= 1.0 - 0.3 * smoothstep(0.52, 0.75, wFbm(uv * 3.0 + 4.0));
      c = mix(c, c * vec3(0.66, 0.6, 0.52), foot * 0.6);
      wH = 0.012 * smoothstep(0.0, 0.2, edge) * mid;
    } else if (kind == M_SLATE) {
      // thin slates in rows, blue grey tones, a shadow under each row, some lichen
      float row = floor(uv.y / 0.07);
      float u = uv.x / 0.09 + mod(row, 2.0) * 0.5, f = fract(uv.y / 0.07);
      vec2 id = vec2(floor(u), row);
      vec3 slate = c * (0.72 + 0.56 * wHash(id)) * (0.55 + 0.55 * smoothstep(0.0, 0.4, f));
      slate *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.08, min(fract(u), 1.0 - fract(u))));
      slate = mix(slate, vec3(0.44, 0.47, 0.32), smoothstep(0.62, 0.76, wFbm(uv * 4.0 + 8.0)) * 0.5);
      c = mix(c * 0.85, slate, mid);
      wH = 0.016 * (1.0 - f) * mid;
    } else if (kind == M_METAL) {
      // painted iron: broad plates of uneven lay, a few big rivets at their corners, rust running down from the joints
      vec2 q = uv + roll * 3.0;
      vec2 g = uv / vec2(0.46, 0.36);
      g.x += wHash(vec2(floor(g.y), 3.0)) * 0.6;
      vec2 id = floor(g), f = fract(g);
      float seam = 1.0 - smoothstep(0.004, 0.014, min(min(f.x, 1.0 - f.x) * 0.46, min(f.y, 1.0 - f.y) * 0.36));
      float rivet = 1.0 - smoothstep(0.009, 0.018, length(min(f, 1.0 - f) * vec2(0.46, 0.36) - 0.035));
      c *= 0.86 + 0.28 * wFbm(q * 5.0);
      c *= 0.92 + 0.16 * wHash(id + 11.0);
      c *= 1.0 - 0.22 * seam * mid;
      c = mix(c, c * 1.35 + 0.05, rivet * fine * 0.8);
      float run = smoothstep(0.5, 0.85, wNoise(vec2(q.x * 38.0, q.y * 2.0))) * smoothstep(0.35, 1.0, f.y) * step(0.45, wHash(id + 5.0));
      float rust = max(run, smoothstep(0.62, 0.8, wFbm(vec2(q.x * 7.0, q.y * 4.0))));
      c = mix(c, vec3(0.42, 0.23, 0.11), rust * (flatTop ? 0.2 : 0.55));
      c = mix(c, c * vec3(0.7, 0.64, 0.55), foot * 0.5);
      wShine = 0.02;
      wH = (0.007 * rivet - 0.004 * seam) * mid;
    } else if (kind == M_ZINC) {
      // sheets with standing seams, dull patches, rain stains
      vec2 q = flatTop ? p.xz : uv;
      float fx = fract(q.x / 0.16), seam = 1.0 - smoothstep(0.02, 0.09, min(fx, 1.0 - fx));
      c *= 0.84 + 0.3 * wFbm(q * 4.0 + roll * 7.0);
      c *= 0.94 + 0.12 * wHash(vec2(floor(q.x / 0.16), floor(q.y / 0.5)));
      c = mix(c, c * 1.22, seam * mid);
      c *= 1.0 - 0.2 * (1.0 - smoothstep(0.09, 0.16, fx)) * smoothstep(0.02, 0.09, fx) * mid;
      c = mix(c, c * vec3(0.72, 0.7, 0.62), smoothstep(0.56, 0.76, wFbm(vec2(q.x * 9.0, q.y * 2.0))) * 0.6);
      wShine = 0.02;
      wH = 0.01 * seam * mid;
    } else if (kind == M_CONCRETE) {
      // worn slabs: joints every 0.5, stains, cracks, fine grain
      vec2 q = flatTop ? p.xz : uv;
      vec2 f = fract(q / 0.5);
      float joint = 1.0 - smoothstep(0.008, 0.028, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
      c *= 0.84 + 0.3 * wFbm(q * 3.5) + 0.05 * wHash(floor(q / 0.5));
      c *= 1.0 + (wHash(floor(q / 0.012)) - 0.5) * 0.14 * fine;
      c = mix(c, c * vec3(0.72, 0.66, 0.54), smoothstep(0.55, 0.74, wFbm(q * 6.0 + 13.0)) * 0.6);
      c *= 1.0 - 0.3 * wCrack(q * 3.5 + 5.0, 0.01) * mid;
      c *= 1.0 - 0.35 * joint * mid;
      c = mix(c, c * vec3(0.72, 0.66, 0.56), foot * 0.45 * (flatTop ? 0.0 : 1.0));
      wH = (0.006 * wFbm(q * 25.0) - 0.008 * joint) * mid;
    } else if (kind == M_ASPHALT) {
      vec2 q = p.xz;
      c *= 0.82 + 0.34 * wFbm(q * 4.0);
      c *= 1.0 + (wHash(floor(q / 0.011)) - 0.5) * 0.4 * fine;
      c *= 1.0 - 0.3 * wCrack(q * 3.0 + 9.0, 0.008) * mid;
    } else if (kind == M_PAVING) {
      // small worn setts in rows, earth in the joints, moss here and there
      vec2 q = p.xz;
      float row = floor(q.y / 0.11);
      float u = q.x / 0.14 + mod(row, 2.0) * 0.5;
      vec2 id = vec2(floor(u), row), f = vec2(fract(u), fract(q.y / 0.11)) + (vec2(wNoise(q * 30.0), wNoise(q * 30.0 + 5.0)) - 0.5) * 0.22;
      float edge = min(min(f.x, 1.0 - f.x) * 1.3, min(f.y, 1.0 - f.y));
      vec3 sett = c * (0.76 + 0.45 * wHash(id)) * mix(vec3(1.0), vec3(1.12, 1.0, 0.86), wHash(id + 4.0));
      vec3 gap = c * vec3(0.6, 0.52, 0.4);
      gap = mix(gap, vec3(0.3, 0.38, 0.15), smoothstep(0.56, 0.72, wFbm(q * 3.0 + 2.0)));
      c = mix(c * 0.92, mix(gap, sett, smoothstep(0.04, 0.17, edge)), mid);
      wH = 0.014 * smoothstep(0.0, 0.25, edge) * mid;
    } else if (kind == M_BALLAST) {
      // crushed stones of all sizes, rusty dust between them
      vec2 q = p.xz * 17.0 + vec2(wNoise(p.xz * 30.0), wNoise(p.xz * 30.0 + 7.0));
      vec2 id = floor(q), f = fract(q) - 0.5;
      float stone = 1.0 - smoothstep(0.3, 0.52, length(f + (vec2(wHash(id), wHash(id + 2.0)) - 0.5) * 0.3));
      vec3 lit = c * (0.93 + 0.18 * wHash(id + 5.0));
      c = mix(c, mix(c * vec3(0.89, 0.84, 0.77), lit, stone), mid);
      c *= 0.86 + 0.28 * wFbm(p.xz * 3.0);
      wH = 0.01 * stone * mid;
    }
`;
