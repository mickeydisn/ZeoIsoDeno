/**
 * Les petits outils de dessin des bâtiments de l'âge 2 (kit « hameau ») : poteaux, planches,
 * toits à deux pans, tas de pierres, tonneaux... Chaque fonction rend une liste de primitives
 * (comme celles de camp.ts) dans le repère de l'emprise : x vers l'est, y vers le sud, z vers le haut,
 * origine au centre de l'emprise.
 */
import { SIZE } from "./scaleTable.ts";
import { alignZ } from "../../../../asset/voxelEnv/primitives.ts";
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { ground, rock, rod } from "../camp/camp.ts";

export { ground };
import { earthHull } from "./dessinOutils.ts";

export type Rng = () => number;

/** Une planche ou une caisse : taille (sx, sy, sz), son centre en (x, y), sa base à z, tournée de rz autour de la verticale. */
export const box = (role: string, sx: number, sy: number, sz: number, x: number, y: number, z: number, rz = 0, rx = 0, ry = 0): Primitive => ({
  shape: "box", size: [sx, sy, sz], role, pos: [x, y, z], rot: [rx, ry, rz],
});

/** Un cylindre (ou un cône tronqué si r1 est donné) debout, base en z. */
export const cyl = (role: string, r: number, h: number, x: number, y: number, z: number, sides = 10, r1 = r): Primitive => ({
  shape: "frustum", r0: r, r1, h, sides, role, pos: [x, y, z],
});

/** Un poteau debout. */
export const post = (x: number, y: number, h: number, r = 0.05, role = "pole", sides = 6): Primitive =>
  ({ shape: "frustum", r0: r * 1.1, r1: r, h, sides, role, pos: [x, y, 0] });

/** Un tronc couché de a à b, bouts clairs : économe (6 côtés). */
export function trunk(a: Vec3, b: Vec3, r: number, body: string, cut: string, sides = 6, ends = 2): Primitive[] {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), u = d.map((v) => v / l) as Vec3, rot = alignZ(d);
  const out: Primitive[] = [{ shape: "frustum", r0: r, r1: r * 0.97, h: l, sides, role: body, pos: a, rot }];
  // the cut end: a very flat cone (14 triangles at 8 sides, instead of 28 for a thin disc)
  const cap = (p: Vec3): Primitive => ({ shape: "lathe", profile: [[r * 0.8, 0], [0, 0.012]], sides, role: cut, pos: p, rot });
  out.push(cap([b[0] - u[0] * 0.009, b[1] - u[1] * 0.009, b[2] - u[2] * 0.009]));
  if (ends > 1) out.push(cap([a[0] - u[0] * 0.003, a[1] - u[1] * 0.003, a[2] - u[2] * 0.003]));
  return out;
}

/** Tourne des primitives d'un angle `a` autour de la verticale de l'origine (le Z de la rotation d'Euler vient en dernier). */
export function turned(prims: Primitive[], a: number): Primitive[] {
  const c = Math.cos(a), s = Math.sin(a);
  return prims.map((p) => {
    const pos = p.pos ?? [0, 0, 0], rot = p.rot ?? [0, 0, 0];
    return { ...p, pos: [pos[0] * c - pos[1] * s, pos[0] * s + pos[1] * c, pos[2]] as Vec3, rot: [rot[0], rot[1], rot[2] + a] as Vec3 };
  });
}

/** Un disque posé au sol (terre battue), ovale si sx != sy. */
export const pad = (role: string, r: number, sx = 1, sy = 1, h = 0.012, z = 0, sides = 20): Primitive =>
  // beaten earth under a building is never a disc: an uneven patch (puddles, spoil and clay stay round-ish)
  role.startsWith("earth") ? earthHull(role, r * sx, r * sy, h, z, sides) : { shape: "frustum", r0: r, r1: r, h, sides, role, pos: [0, 0, z], scale: [sx, sy, 1] };

/** Un toit à deux pans (planches ou chaume), le faîtage le long de x, centré en (cx, cy), l'égout à z0.
 *  Rangées de planches qui se chevauchent : on voit les rangs depuis le dessus. `len` le long de x, `wid` en y, `H` la montée. */
export function gable(roleA: string, roleB: string, core: string, cx: number, cy: number, z0: number, len: number, wid: number, H: number, rows = 5, thick = 0.05, piece = 0.85): Primitive[] {
  const out: Primitive[] = [], hw = wid / 2 - 0.045, alpha = Math.atan2(H, hw), slope = Math.hypot(H, hw), seg = slope / rows;
  // le noyau plein sous les rangées (pignons compris)
  const k = 0.96;
  out.push({
    shape: "hull", role: core, pos: [cx, cy, z0],
    planes: [[1, 0, 0, len / 2 * k], [-1, 0, 0, len / 2 * k], [0, 0, -1, 0], [0, H / hw, 1, H * k], [0, -H / hw, 1, H * k]],
  });
  // chaque rangée est coupée en morceaux de longueurs inégales, décalés d'une rangée à l'autre, de teintes mêlées
  const rnd = (i: number) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  for (const s of [-1, 1]) {
    for (let j = 0; j < rows; j++) {
      const t = (j + 0.5) / rows; // 0 à l'égout, 1 au faîtage
      let x = -len / 2 - (j % 2 ? 0 : piece * 0.45 * rnd(j + s * 9)), n = 0;
      while (x < len / 2 - 0.01) {
        const l = piece * (0.65 + 0.7 * rnd(j * 31 + n * 7 + s * 101)), x0 = Math.max(x, -len / 2), x1 = Math.min(x + l, len / 2);
        if (x1 - x0 > 0.05) {
          out.push({
            shape: "box", size: [x1 - x0 - 0.012, seg * 1.22, thick], role: rnd(j * 17 + n * 3 + s * 5) < 0.5 ? roleA : roleB,
            pos: [cx + (x0 + x1) / 2, cy + s * hw * (1 - t), z0 + H * t + 0.004 * j - 0.01 + 0.006 * rnd(n + j * 5)], rot: [-s * alpha, 0, 0],
          });
        }
        x += l; n++;
      }
    }
  }
  // des perches de maintien posées en travers de chaque pan, de l'égout au faîtage
  const nb = Math.max(2, Math.round(len / 0.75));
  for (let i = 0; i < nb; i++) {
    const x = cx - len / 2 + (len * (i + 0.5)) / nb;
    for (const s of [-1, 1]) out.push(...trunk([x, cy + s * hw, z0 + thick + 0.02], [x, cy + s * 0.05, z0 + H * (1 - 0.05 / hw) + thick + 0.02], 0.026, "logB", "logCut", 5, 1));
  }
  // le faîtage : un rondin sur la crête, et deux perches croisées à chaque pignon
  out.push(...trunk([cx - len / 2, cy, z0 + H + 0.015], [cx + len / 2, cy, z0 + H + 0.015], 0.05, "log", "logCut", 6, 1));
  for (const e of [-1, 1]) for (const s of [-1, 1]) out.push(rod([cx + e * (len / 2 - 0.02), cy + s * hw * 0.1, z0 + H * 0.9], [cx + e * (len / 2 + 0.05), cy + s * hw * 0.5, z0 + H * 0.35 + 0.0], 0.018, 0.016, "polePale", 4));
  return out;
}

/** Un auvent ouvert : quatre poteaux et un toit incliné (haut au nord, y petit), sur [x0, x1] × [y0, y1]. */
export function shed(x0: number, x1: number, y0: number, y1: number, zLow: number, zHigh: number, roleA: string, roleB: string, rows = 4): Primitive[] {
  const out: Primitive[] = [];
  for (const [x, y, h] of [[x0 + 0.06, y0 + 0.06, zHigh], [x1 - 0.06, y0 + 0.06, zHigh], [x0 + 0.06, y1 - 0.06, zLow], [x1 - 0.06, y1 - 0.06, zLow]]) out.push(post(x, y, h, 0.045, "pole"));
  const L = y1 - y0, a = Math.atan2(zHigh - zLow, L), slope = Math.hypot(L, zHigh - zLow), seg = slope / rows;
  for (let j = 0; j < rows; j++) {
    const t = (j + 0.5) / rows; // 0 au nord (haut), 1 au sud (bas)
    out.push({
      shape: "box", size: [x1 - x0 + 0.1, seg * 1.2, 0.045], role: j % 2 ? roleB : roleA,
      pos: [(x0 + x1) / 2, y0 + L * t, zHigh + (zLow - zHigh) * t + 0.03 + 0.003 * j], rot: [-a, 0, 0],
    });
  }
  return out;
}

/** Un tas de pierres ou de morceaux : `n` blocs en ovale (rx, ry), plus hauts au milieu. `roles` se répartissent au hasard ; `max` = nombre de blocs dessinés. */
export function heap(roles: string[], cx: number, cy: number, rx: number, ry: number, n: number, size: number, top: number, rng: Rng, max = n, jitter = 0.22, detail = 0): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const rad = Math.sqrt((i + 0.5) / n), t = i * 2.399 + rng() * 0.6, k = size * (0.8 + 0.5 * rng());
    const x = cx + rx * rad * Math.cos(t), y = cy + ry * rad * Math.sin(t), z = top * (1 - rad * rad) * 0.85 + k * 0.25;
    const role = roles[Math.floor(rng() * roles.length)];
    if (i < max) out.push(rock(role, x, y, z, k * 1.1, k, k * 0.8, rng, jitter, detail));
  }
  return out;
}

/** Un tonneau : douelles, deux cercles. */
export function barrel(x: number, y: number, h = 0.36, r = 0.15, wood = "wood", hoop = "woodDark"): Primitive[] {
  return [
    { shape: "lathe", sides: 10, role: wood, pos: [x, y, 0], profile: [[r * 0.8, 0], [r, h * 0.35], [r * 1.04, h * 0.55], [r, h * 0.75], [r * 0.82, h]] },
    cyl(hoop, r * 1.06, 0.03, x, y, h * 0.22, 10), cyl(hoop, r * 1.07, 0.03, x, y, h * 0.7, 10),
  ];
}

/** Un sac ou une botte molle : un blob aplati. */
export const sack = (role: string, x: number, y: number, z: number, s: number, rng: Rng): Primitive =>
  rock(role, x, y, z + s * 0.45, s * 0.8, s * 0.62, s * 0.5, rng, 0.14, 0);

/** Un tréteau : deux jambes en A qui portent une traverse (le tronc posé dessus va le long de x). Hauteur h, jambes écartées de l. */
export function trestle(x: number, y: number, h: number, l: number): Primitive[] {
  return [
    rod([x, y - l / 2, 0], [x, y - 0.03, h], 0.045, 0.04, "pole", 6),
    rod([x, y + l / 2, 0], [x, y + 0.03, h], 0.045, 0.04, "pole", 6),
    rod([x, y - l * 0.38, h - 0.02], [x, y + l * 0.38, h - 0.02], 0.04, 0.04, "pole", 6),
  ];
}

/** Une planche posée à plat (long selon x avant rotation). */
export const board = (role: string, x: number, y: number, z: number, len: number, wid: number, rz = 0, thick = 0.035): Primitive =>
  box(role, len, wid, thick, x, y, z, rz);

/** Fumée : quelques boules grises qui montent et s'écartent. */
export function smoke(x: number, y: number, z0: number, n: number, rng: Rng, r = 0.13): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const k = r * (1 + i * 0.28), dz = i * r * 1.25;
    out.push(rock(i % 2 ? "smoke" : "smokeB", x + 0.05 * i + (rng() - 0.5) * 0.04, y + (rng() - 0.5) * 0.05, z0 + dz, k, k, k * 0.8, rng, 0.2, 0));
  }
  return out;
}

/** Une échelle de rondins appuyée : de a (au sol) à b (en haut). */
export function ladder(a: Vec3, b: Vec3, wid: number, rungs = 5): Primitive[] {
  const out: Primitive[] = [];
  for (const s of [-1, 1]) out.push(rod([a[0] + s * wid / 2, a[1], a[2]], [b[0] + s * wid / 2, b[1], b[2]], 0.025, 0.025, "polePale", 5));
  for (let i = 1; i <= rungs; i++) {
    const t = i / (rungs + 1), x = a[0], y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
    out.push(rod([x - wid / 2, y, z], [x + wid / 2, y, z], 0.018, 0.018, "polePale", 5));
  }
  return out;
}

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Déplace des primitives de (dx, dy, dz). */
export function moved(prims: Primitive[], dx: number, dy: number, dz = 0): Primitive[] {
  return prims.map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0) + dx, (p.pos?.[1] ?? 0) + dy, (p.pos?.[2] ?? 0) + dz] as Vec3 }));
}

/** Une brouette (dessinée au centre, l'avant vers l'est) : caisse, roue, deux bras, deux pieds. `load` : rôles de la charge (vide si aucun). */
export function barrow(rng: Rng, loads: string[] = [], n = 5): Primitive[] {
  const out: Primitive[] = [
    box("plank", 0.5, 0.34, 0.05, 0.02, 0, 0.2), box("plankB", 0.5, 0.04, 0.12, 0.02, -0.17, 0.2), box("plankB", 0.5, 0.04, 0.12, 0.02, 0.17, 0.2),
    box("plankB", 0.04, 0.34, 0.12, 0.27, 0, 0.2), box("plankB", 0.04, 0.34, 0.12, -0.23, 0, 0.2),
    { shape: "frustum", r0: 0.15, r1: 0.15, h: 0.05, sides: 10, role: "wheel", pos: [0.34, 0.025, 0.15], rot: [Math.PI / 2, 0, 0] },
    rod([-0.22, -0.13, 0.24], [-0.62, -0.17, 0.34], 0.022, 0.02, "polePale", 5),
    rod([-0.22, 0.13, 0.24], [-0.62, 0.17, 0.34], 0.022, 0.02, "polePale", 5),
    rod([-0.35, -0.16, 0], [-0.33, -0.15, 0.28], 0.02, 0.02, "pole", 5),
    rod([-0.35, 0.16, 0], [-0.33, 0.15, 0.28], 0.02, 0.02, "pole", 5),
  ];
  for (let i = 0; i < n && loads.length; i++) {
    const k = 0.075 + 0.04 * rng();
    out.push(rock(loads[i % loads.length], -0.14 + 0.3 * rng() - 0.0, (rng() - 0.5) * 0.2, 0.26 + 0.05 * (i % 3), k * 1.1, k, k * 0.8, rng, 0.2, 0));
  }
  // drawn large above, then brought to the scale table (handles to wheel: 1.11 tiles as drawn)
  return grown(out, SIZE.barrow / 1.11);
}

/** Le miroir d'une scène : x devient -x (`axis` "x") ou y devient -y ("y"). Les formes des primitives sont symétriques : seuls la place et l'angle changent. */
export function mirrored(prims: Primitive[], axis: "x" | "y"): Primitive[] {
  return prims.map((q) => {
    // a hull's own planes are mirrored too: its shape is not always symmetric
    const k = axis === "x" ? 0 : 1;
    const p = q.shape === "hull" ? { ...q, planes: q.planes.map((n) => n.map((v, i) => i === k ? -v : v) as [number, number, number, number]) } : q;
    const pos = p.pos ?? [0, 0, 0], rot = p.rot ?? [0, 0, 0];
    return axis === "x"
      ? { ...p, pos: [-pos[0], pos[1], pos[2]] as Vec3, rot: [rot[0], -rot[1], -rot[2]] as Vec3 }
      : { ...p, pos: [pos[0], -pos[1], pos[2]] as Vec3, rot: [-rot[0], rot[1], -rot[2]] as Vec3 };
  });
}


/** Agrandit (ou réduit) des primitives de k autour de l'origine : positions, tailles, rayons, hauteurs. Les angles ne changent pas. */
export function grown(prims: Primitive[], k: number): Primitive[] {
  return prims.map((p) => {
    const pos = p.pos ?? [0, 0, 0], at = { pos: [pos[0] * k, pos[1] * k, pos[2] * k] as Vec3 };
    const sc = p.scale ? { scale: [p.scale[0] * k, p.scale[1] * k, p.scale[2] * k] as Vec3 } : {};
    switch (p.shape) {
      case "box": return { ...p, ...at, size: [p.size[0] * k, p.size[1] * k, p.size[2] * k] as Vec3 };
      case "frustum": return { ...p, ...at, r0: p.r0 * k, r1: p.r1 * k, h: p.h * k, ...(p.scale ? { scale: p.scale } : {}) };
      case "lathe": return { ...p, ...at, profile: p.profile.map(([r, z]) => [r * k, z * k] as [number, number]) };
      case "hull": return { ...p, ...at, planes: p.planes.map(([a, b, c, d]) => [a, b, c, d * k] as [number, number, number, number]) };
      default: return { ...p, ...at, ...sc };
    }
  });
}

/** Une poutre carrée de a à b (section w) : elle suit la direction a -> b sans se vriller. */
export const beam = (role: string, a: Vec3, b: Vec3, w = 0.06): Primitive => {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  return { shape: "box", size: [w, w, Math.hypot(...d)], role, pos: a, rot: alignZ(d) };
};

/** Des marches qui descendent vers le sud : `n` marches de profondeur `run`, la plus proche du bâtiment (en y0) est la plus haute (n × rise). */
export function stairs(role: string, roleTop: string, cx: number, y0: number, wid: number, n: number, rise: number, run: number): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const h = rise * (n - i), y = y0 + run * (i + 0.5);
    out.push(box(role, wid, run, h, cx, y, 0), box(roleTop, wid - 0.06, run - 0.05, 0.012, cx, y, h));
  }
  return out;
}

/** A small seeded random, for a drawing that must come back the same. */
export const rngOf = (seed: number): Rng => {
  let s = seed | 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
};
