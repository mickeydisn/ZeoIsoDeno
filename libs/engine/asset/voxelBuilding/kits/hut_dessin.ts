/**
 * Le kit « hut_dessin » : la hutte de peaux de l'âge 1 redessinée d'après la peinture de Gaïlen.
 * Un dôme (ou un cône pour `kind: "tipi"`) fait de grandes peaux cousues aux bords déchirés : chaque
 * peau est un morceau de cellule de Voronoï sur la calotte, séparé de ses voisines par une couture
 * sombre. Par-dessus : des perches liées qui montent vers la gerbe du sommet, une bande de peinture
 * rouge usée, une entrée ouverte avec deux pans rouges et un linteau d'os. L'entrée regarde vers +y
 * (le jeu tourne le bâtiment par quarts de tour).
 * Mêmes paramètres que le kit « hut » : kind, radius, height, doorW, doorH, poles, tusks.
 * Tout reste dans l'emprise (rayon <= 0,98 pour 2 × 2). Repère : x est, y sud, z haut, origine au centre.
 */
import { alignZ } from "../../voxelEnv/primitives.ts";
import { pick, pickInt, subRng } from "../../voxelEnv/params.ts";
import type { Primitive, Vec3 } from "../../voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { bentStick } from "./hut.ts";
import { boulder, earthPatch, tuft, type Rng } from "./dessin_outils.ts";

export const HUT_DESSIN_DEFAULTS: ParamTree = {
  kind: "dome",
  radius: 0.84,
  height: 1.1,
  doorW: 0.44,
  doorH: 0.62,
  poles: 7,
  tusks: 0,
  /** Peinture : 1 = bande rouge usée sur le bas du dôme. */
  paint: 1,
  shade: { faceJitter: 0.05, heightAO: 0.16 },
};

type Plane = [number, number, number, number];

/** Un point de la sphère unité : th depuis le haut (0 = sommet), ph autour (π/2 = devant, vers +y). */
const sph = (th: number, ph: number): Vec3 => [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A straight stick of radius r0 to r1 from a to b. */
const stickAB = (a: Vec3, b: Vec3, r0: number, r1: number, role: string): Primitive => ({
  shape: "frustum", r0, r1, h: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), sides: 6, role, pos: a, rot: alignZ([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
});
const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));

/** Une graine de peau : où elle se pose sur la calotte, et sur quel rang (0 haut, 1 milieu, 2 bas). */
interface Seed { th: number; ph: number; ring: number; v: Vec3 }

export const hutDessin: BuildingArchetype = {
  id: "hut_dessin",
  label: "Hut, painted look: a dome or a cone of sewn skins, lashed poles, a red band, an open door with red flaps",
  defaults: HUT_DESSIN_DEFAULTS,
  palette: {
    hide: "#bfa77c", hideB: "#a98f66", hideC: "#cdb88d", hideD: "#b49a6e", hideSoot: "#6f5a42", under: "#54402b",
    dark: "#2c2016", bone: "#e0d6bc", pole: "#6a4c32", paint: "#98402c", cloth: "#9a4a36", rope: "#a98f63", thread: "#3c2c1d",
    earth: "#6e5233", grass: "#8e8a4c", stone: "#75756f",
  },
  materials: {
    hide: "skin", hideB: "skin", hideC: "skin", hideD: "skin", hideSoot: "skin", under: "skin", dark: "plain", bone: "bone", pole: "stripped", paint: "paint", cloth: "skin",
    rope: "plain", thread: "plain", earth: "soil", grass: "leaf", stone: "dryrock",
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const out: Primitive[] = [];
    const rng: Rng = subRng(ctx.seed, "hut_dessin");
    const kind = String(params.kind ?? "dome"), tipi = kind === "tipi", mammoth = kind === "mammoth";
    const R = Math.max(0.3, pick(params.radius, rng, 0.84)), H = Math.max(0.3, pick(params.height, rng, 1.1));
    const doorW = pick(params.doorW, rng, 0.5), doorH = Math.min(pick(params.doorH, rng, 0.7), H * 0.7);
    const half = Math.asin(Math.min(0.9, doorW / 2 / R)), PH = Math.PI / 2;
    // the shell is a "super ellipsoid" of revolution: rho^a + z^a = 1 in unit coordinates (a = 2: a ball;
    // a = 2.4: walls that stay steep before they round over; a = 1.25: nearly a cone)
    const A = tipi ? 1.25 : 2.4;
    /** The smoke hole: the shell is cut flat at this height (unit coordinates). */
    const holeZ = tipi ? 0.94 : 0.985;
    /** The point of the shell (unit coordinates) on the ray of direction d. */
    const hit = (d: Vec3): Vec3 => {
      const rho = Math.hypot(d[0], d[1]), s = 1 / Math.pow(Math.pow(rho, A) + Math.pow(Math.abs(d[2]), A), 1 / A);
      return [d[0] * s, d[1] * s, d[2] * s];
    };
    /** The plane tangent to the shell where the ray d meets it, pushed out by the factor k. */
    const tangent = (d: Vec3, k: number): Plane => {
      const P = hit(d), rho = Math.hypot(P[0], P[1]) + 1e-9, nr = Math.pow(rho, A - 1) / rho, nz = Math.pow(Math.abs(P[2]), A - 1);
      const n: Vec3 = [nr * P[0], nr * P[1], nz];
      return [n[0], n[1], n[2], (n[0] * P[0] + n[1] * P[1] + n[2] * P[2]) * k];
    };
    /** A point on the shell in the direction (th, ph), `off` outside it, in world units. */
    const dome = (th: number, ph: number, off = 0): Vec3 => {
      const P = hit(sph(th, ph)), rho = Math.hypot(P[0], P[1]) + 1e-9;
      return [R * P[0] + off * P[0] / rho, R * P[1] + off * P[1] / rho, H * P[2] + off * Math.min(1, P[2] * 1.4)];
    };
    /** Radius of the shell at the world height z, in world units. */
    const radiusAt = (z: number): number => R * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, z / H), A)), 1 / A);

    // la terre battue, irrégulière, qui déborde un peu autour de l'entrée
    out.push(...earthPatch("earth", Math.min(0.99, R + 0.14), 1, 1, ctx.seed % 97, 0.97));

    // le dessous du dôme : sombre, on le voit dans les coutures et par l'entrée
    const under: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const z = (i / 12) * holeZ;
      under.push([R * 0.975 * Math.pow(Math.max(0, 1 - Math.pow(z, A)), 1 / A), H * 0.975 * z]);
    }
    out.push({ shape: "lathe", profile: under, sides: 18, role: "under", pos: [0, 0, 0], phase: 0.1 });

    // ---------- les peaux ----------
    const seeds: Seed[] = [];
    const rings = tipi ? [{ th: 0.3, n: 4 }, { th: 0.78, n: 6 }, { th: 1.3, n: 8 }] : [{ th: 0.3, n: 5 }, { th: 0.8, n: 7 }, { th: 1.3, n: 9 }];
    rings.forEach((r, ring) => {
      const span = Math.PI * 2 - (ring === 2 ? 2 * half : 0), start = ring === 2 ? PH + half : rng() * 6.28;
      for (let i = 0; i < r.n; i++) {
        const ph = start + (span * (i + 0.5 + (rng() - 0.5) * 0.5)) / r.n, th = Math.min(1.5, r.th + (rng() - 0.5) * 0.18);
        seeds.push({ th, ph, ring, v: sph(th, ph) });
      }
    });
    const roles = ["hide", "hideB", "hideC", "hideD"];
    const gap = 0.012, holeTh = Math.acos(holeZ);
    const zDoor = doorH / H;

    /** Les plans d'une peau de la cellule `s` : dessus faceté, bords de Voronoï, entrée, bas déchiré. */
    const cell = (s: Seed, k: number, extra: Plane[] = []): Plane[] => {
      const planes: Plane[] = [];
      // la basis (u, v) autour de s, pour poser les plans tangents du dessus
      const up: Vec3 = Math.abs(s.v[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
      const u0: Vec3 = [s.v[1] * up[2] - s.v[2] * up[1], s.v[2] * up[0] - s.v[0] * up[2], s.v[0] * up[1] - s.v[1] * up[0]];
      const ul = Math.hypot(...u0), u: Vec3 = [u0[0] / ul, u0[1] / ul, u0[2] / ul];
      const w: Vec3 = [s.v[1] * u[2] - s.v[2] * u[1], s.v[2] * u[0] - s.v[0] * u[2], s.v[0] * u[1] - s.v[1] * u[0]];
      planes.push(tangent(s.v, k));
      for (let t = 0; t < 8; t++) {
        const a = (t / 8) * Math.PI * 2, c = Math.cos(0.42), sn = Math.sin(0.42);
        const d: Vec3 = [0, 1, 2].map((i) => c * s.v[i] + sn * (Math.cos(a) * u[i] + Math.sin(a) * w[i])) as Vec3;
        planes.push(tangent(d, k));
      }
      for (const o of seeds) {
        if (o === s || angle(s.v, o.v) > 1.3) continue;
        planes.push([o.v[0] - s.v[0], o.v[1] - s.v[1], o.v[2] - s.v[2], gap * (0.7 + 0.8 * rng())]);
      }
      planes.push(...extra);
      return planes;
    };

    for (const s of seeds) {
      const k = 1.0 + 0.012 + 0.03 * rng();
      const extra: Plane[] = [[0, 0, 1, holeZ]];
      if (s.ring === 2) {
        // le bas : une lisière de travers, à des hauteurs un peu différentes
        const a = rng() * 6.28, tilt = 0.03 + 0.05 * rng();
        extra.push([Math.cos(a) * tilt, Math.sin(a) * tilt, -1, -(0.01 + 0.05 * rng())]);
        extra.push([Math.cos(a + 2.2) * tilt * 1.6, Math.sin(a + 2.2) * tilt * 1.6, -1, -(0.012 + 0.05 * rng())]);
        // les bords de l'entrée : la première et la dernière peau du rang bas s'arrêtent aux montants
        const first = seeds.filter((o) => o.ring === 2)[0] === s, last = seeds.filter((o) => o.ring === 2).slice(-1)[0] === s;
        if (first) extra.push([Math.sin(PH + half), -Math.cos(PH + half), 0, 0]);
        if (last) extra.push([-Math.sin(PH - half), Math.cos(PH - half), 0, 0]);
      } else {
        extra.push([0, 0, -1, -(0.003 + 0.02 * rng())]);
        // au-dessus de l'entrée : la peau s'arrête au linteau
        if (s.ring === 1 && Math.abs(Math.atan2(Math.sin(s.ph - PH), Math.cos(s.ph - PH))) < half + 0.5) extra.push([0, 0, -1, -(zDoor + 0.07)]);
      }
      const role = s.ring === 0 ? "hideSoot" : roles[Math.min(roles.length - 1, Math.floor(rng() * 4))];
      out.push({ shape: "hull", role, planes: cell(s, k, extra), pos: [0, 0, 0], scale: [R, R, H] });
      // la bande de peinture rouge usée, sur le rang bas, bords irréguliers
      if (s.ring === 2 && pick(params.paint, rng, 1) > 0) {
        const b0 = 0.06 + 0.05 * rng(), b1 = 0.38 + 0.06 * rng(), a = rng() * 6.28;
        out.push({
          shape: "hull", role: "paint", pos: [0, 0, 0], scale: [R, R, H],
          planes: cell(s, k + 0.012, [...extra, [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 1, b1], [Math.cos(a + 1) * 0.06, Math.sin(a + 1) * 0.06, -1, -b0]]),
        });
      }
    }

    // ---------- les perches liées, par-dessus les peaux ----------
    const poles = pickInt(params.poles, rng, 7), spread = Math.PI * 2 - 2 * half - 0.5;
    for (let i = 0; i < poles; i++) {
      const ph0 = PH + half + 0.25 + (spread * (i + 0.5)) / poles + (rng() - 0.5) * 0.18, drift = (rng() - 0.5) * 0.5;
      const ths = [1.5, 1.3, 1.1, 0.9, 0.7, 0.5, tipi ? 0.14 : 0.3];
      const pts = ths.map((th, j) => dome(th, ph0 + drift * (j / (ths.length - 1)), 0.028));
      for (let j = 0; j + 1 < pts.length; j++) {
        const r0 = 0.03 - 0.004 * (j / ths.length), r1 = 0.03 - 0.004 * ((j + 1) / ths.length);
        out.push({ shape: "frustum", r0, r1, h: Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1], pts[j + 1][2] - pts[j][2]) * 1.02, sides: 5, role: "pole", pos: pts[j], rot: alignZ([pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1], pts[j + 1][2] - pts[j][2]]) });
      }
      // les ligatures de corde, et le bout d'os au sol
      for (const j of [1, 2, 4]) out.push({ shape: "frustum", r0: 0.043, r1: 0.043, h: 0.04, sides: 6, role: "rope", pos: [pts[j][0], pts[j][1], pts[j][2] - 0.02], rot: alignZ([pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1], pts[j + 1][2] - pts[j][2]]) });
      out.push({ shape: "blob", detail: 0, role: "bone", jitter: 0.12, seed: i + 3, pos: [pts[0][0] * 1.03, pts[0][1] * 1.03, 0.04], scale: [0.045, 0.045, 0.07], rot: [0, 0, rng() * 6] });
      // le haut de la perche dépasse du dôme : la gerbe du sommet
      const top = pts[pts.length - 1], ang = ph0 + drift + Math.PI;
      const lift = tipi ? 0.55 : 0.4;
      const end: Vec3 = [top[0] * 0.2 + 0.06 * Math.cos(ang), top[1] * 0.2 + 0.06 * Math.sin(ang), top[2] + lift * (0.8 + 0.4 * rng())];
      out.push({ shape: "frustum", r0: 0.024, r1: 0.014, h: Math.hypot(end[0] - top[0], end[1] - top[1], end[2] - top[2]), sides: 5, role: "pole", pos: top, rot: alignZ([end[0] - top[0], end[1] - top[1], end[2] - top[2]]) });
    }
    // le lien qui serre la gerbe, et le trou à fumée sombre dessous
    const zt = H * holeZ + (tipi ? 0.1 : 0.08);
    out.push({ shape: "frustum", r0: 0.078, r1: 0.064, h: 0.07, sides: 7, role: "rope", pos: [0, 0, zt + (tipi ? 0.2 : 0.12)] });
    out.push({ shape: "frustum", r0: radiusAt(H * holeZ) * 0.95, r1: radiusAt(H * holeZ) * 0.95, h: 0.02, sides: 10, role: "dark", pos: [0, 0, H * holeZ - 0.012] });

    // ---------- l'entrée : montants penchés avec le mur, linteau d'os, deux pans rouges, le noir dedans ----------
    const hw = doorW / 2 + 0.03;
    const yAt = (z: number) => Math.sqrt(Math.max(0.01, radiusAt(z) ** 2 - hw * hw)) + 0.02;
    const y0 = yAt(0), yTop = yAt(doorH + 0.06), lean = Math.atan2(y0 - yTop, doorH + 0.06);
    // le sol de l'entrée, noir
    out.push({ shape: "box", size: [doorW, 0.5, 0.012], role: "dark", pos: [0, y0 - 0.2, 0.002] });
    for (const s of [-1, 1]) {
      out.push(stickAB([s * hw, y0, 0], [s * hw, yTop, doorH + 0.12], 0.034, 0.03, "pole"));
      // pan rouge : trois plis tirés de côté, collés au mur penché
      const x0 = s * (hw - 0.01), dx = s * 0.045;
      out.push({ shape: "box", size: [0.13, 0.02, doorH * 0.98], role: "cloth", pos: [x0 - dx * 0.6, y0 - 0.005, 0.0], rot: [lean, 0, s * -0.1] });
      out.push({ shape: "box", size: [0.11, 0.02, doorH * 0.92], role: "paint", pos: [x0 - dx * 2.3, y0 - 0.03, 0.02], rot: [lean, 0, s * 0.12] });
      out.push({ shape: "box", size: [0.08, 0.018, doorH * 0.84], role: "cloth", pos: [x0 - dx * 3.5, y0 - 0.045, 0.04], rot: [lean, 0, s * -0.07] });
    }
    // le linteau : un gros os, ses deux bouts renflés
    const lz = doorH + 0.07;
    out.push({ shape: "frustum", r0: 0.042, r1: 0.042, h: doorW + 0.36, sides: 7, role: "bone", pos: [-(doorW + 0.36) / 2, yTop + 0.01, lz], rot: [0, Math.PI / 2, 0] });
    for (const s of [-1, 1]) {
      out.push({ shape: "blob", detail: 1, role: "bone", jitter: 0.12, seed: 31 + s, pos: [s * (doorW / 2 + 0.2), yTop + 0.01, lz], scale: [0.068, 0.062, 0.062] });
      out.push({ shape: "frustum", r0: 0.05, r1: 0.05, h: 0.05, sides: 7, role: "rope", pos: [s * (hw - 0.01), yTop + 0.01, lz - 0.025], rot: [0, Math.PI / 2, 0] });
    }

    // des piquets de bois qui retiennent le bord des peaux, liés d'une corde
    for (let i = 0; i < 7; i++) {
      const a = PH + half + 0.4 + ((Math.PI * 2 - 2 * half - 0.8) * (i + rng() * 0.4)) / 7, r = R + 0.06;
      out.push(stickAB([r * Math.cos(a), r * Math.sin(a), 0], [(r - 0.03) * Math.cos(a), (r - 0.03) * Math.sin(a), 0.12], 0.02, 0.014, "pole"));
    }
    // la couronne de pierres qui lestent le bas des peaux (sauf à l'entrée)
    const nSt = 18;
    for (let i = 0; i < nSt; i++) {
      const a = PH + half + 0.22 + ((Math.PI * 2 - 2 * half - 0.44) * (i + rng() * 0.5)) / nSt, k = 0.045 + 0.03 * rng();
      out.push(boulder("stone", (R + 0.015) * Math.cos(a), (R + 0.015) * Math.sin(a), 0, k * 1.4, k * 1.0, k * 0.75, rng, 8));
    }
    // variante os de mammouth : un arceau de deux défenses qui se croisent au-dessus de l'entrée, des crânes au pied
    if (mammoth) {
      for (const s of [-1, 1]) {
        out.push(...bentStick([s * (hw + 0.16), y0 + 0.08, 0], [s * (hw + 0.2), y0 + 0.06, doorH + 0.5], [-s * 0.08, y0 - 0.02, doorH + 0.78], 0.06, 0.012, "bone", 6));
      }
      for (let i = 0; i < 5; i++) {
        const a = PH + half + 0.5 + ((Math.PI * 2 - 2 * half - 1.0) * i) / 4;
        out.push({ shape: "blob", detail: 1, role: "bone", jitter: 0.15, seed: 50 + i, pos: [(R + 0.02) * Math.cos(a), (R + 0.02) * Math.sin(a), 0.07], scale: [0.1, 0.09, 0.08], rot: [0, 0, a] });
      }
    }

    // ---------- les défenses (huttes du clan du mammouth) ----------
    const tusks = pickInt(params.tusks, rng, 0);
    for (let i = 0; i < tusks; i++) {
      const ph = PH + half + 0.2 + ((Math.PI * 2 - 2 * half - 0.4) * (i + 0.5)) / tusks, top = 0.5 + 0.3 * rng();
      out.push(...bentStick(dome(1.52, ph, 0.04), dome(1.2, ph + 0.15, 0.2), dome(top, ph + 0.4, 0.04), 0.04, 0.01, "bone", 4));
    }

    // un peu d'herbe sèche et de cailloux autour du pied
    for (let i = 0; i < 5; i++) {
      const a = rng() * 6.28, d = R + 0.04 + 0.1 * rng();
      if (Math.abs(Math.atan2(Math.sin(a - PH), Math.cos(a - PH))) < half + 0.3) continue;
      out.push(...tuft(Math.min(0.97, d) * Math.cos(a), Math.min(0.97, d) * Math.sin(a), rng, 6, 0.13));
    }
    return out;
  },
};
