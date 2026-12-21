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
import { ALLURE_TINTS, boulder, earthPatch, lashedPole, stake, tuft, type Rng } from "./dessin_outils.ts";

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
    hide: "#a78e69", hideB: "#8f7554", hideC: "#b49c76", hideD: "#9a8160", hideSoot: "#5a4733", under: "#2b2016", shadow: "#4a3a28", poleDark: "#58402a", ropeDark: "#6e5a3f", clothDark: "#5f2c22",
    dark: "#1c140d", bone: "#cfc4a8", pole: ALLURE_TINTS.pole, paint: "#7d3a2b", cloth: "#7f3b2d", rope: ALLURE_TINTS.rope, thread: "#3c2c1d",
    earth: "#6e5233", grass: "#8e8a4c", stone: "#75756f",
  },
  materials: {
    hide: "skin", hideB: "skin", hideC: "skin", hideD: "skin", hideSoot: "skin", under: "skin", shadow: "skin", poleDark: "stripped", ropeDark: "plain", clothDark: "skin", dark: "plain", bone: "bone", pole: "stripped", paint: "paint", cloth: "skin",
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
    const A = tipi ? 1.0 : 1.12;
    /** The smoke hole: the shell is cut flat at this height (unit coordinates). */
    const holeZ = 0.94;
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

    // ---------- les peaux : trois rangs de panneaux qui se chevauchent, bord bas déchiré en pointes ----------
    // Each tier sits a little further out than the one below, so its torn lower edge hangs over the next one and throws a shadow.
    interface Tier { th: number; n: number; zb: number; zt: number; k: number }
    const tiers: Tier[] = [
      { th: 0.3, n: 8, zb: 0.55, zt: holeZ, k: 1.13 },
      { th: 0.8, n: 11, zb: 0.28, zt: 0.64, k: 1.07 },
      { th: 1.3, n: 13, zb: 0.0, zt: 0.37, k: 1.012 },
    ];
    const seeds: Seed[] = [];
    tiers.forEach((r, ring) => {
      const span = Math.PI * 2 - (ring === 2 ? 2 * half : 0), start = ring === 2 ? PH + half : rng() * 6.28;
      for (let i = 0; i < r.n; i++) {
        const ph = start + (span * (i + 0.5 + (rng() - 0.5) * 0.5)) / r.n, th = Math.min(1.5, r.th + (rng() - 0.5) * 0.12);
        seeds.push({ th, ph, ring, v: sph(th, ph) });
      }
    });
    const roles = ["hide", "hideB", "hideC", "hideD"];
    const gap = 0.014;
    const zDoor = doorH / H;

    /** The planes of the skin panel of seed `s`: a faceted top, the seams to its neighbours of the same tier, a torn lower edge. */
    const cell = (s: Seed, k: number, extra: Plane[] = []): Plane[] => {
      const planes: Plane[] = [];
      const up: Vec3 = Math.abs(s.v[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
      const u0: Vec3 = [s.v[1] * up[2] - s.v[2] * up[1], s.v[2] * up[0] - s.v[0] * up[2], s.v[0] * up[1] - s.v[1] * up[0]];
      const ul = Math.hypot(...u0), u: Vec3 = [u0[0] / ul, u0[1] / ul, u0[2] / ul];
      const w: Vec3 = [s.v[1] * u[2] - s.v[2] * u[1], s.v[2] * u[0] - s.v[0] * u[2], s.v[0] * u[1] - s.v[1] * u[0]];
      planes.push(tangent(s.v, k));
      for (let t = 0; t < 6; t++) {
        const a = (t / 6) * Math.PI * 2, c = Math.cos(0.9), sn = Math.sin(0.9);
        const d: Vec3 = [0, 1, 2].map((i) => c * s.v[i] + sn * (Math.cos(a) * u[i] + Math.sin(a) * w[i])) as Vec3;
        if (d[2] > 0.12) planes.push(tangent(d, k)); // never below the horizon: the shell is mirrored there
      }
      for (const o of seeds) {
        if (o === s || o.ring !== s.ring || angle(s.v, o.v) > 1.3) continue;
        planes.push([o.v[0] - s.v[0], o.v[1] - s.v[1], o.v[2] - s.v[2], gap * (0.7 + 0.8 * rng())]);
      }
      planes.push(...extra);
      return planes;
    };
    /** The torn lower edge: three tilted planes cut points of different length. */
    const torn = (zb: number, s: Seed): Plane[] => {
      const out2: Plane[] = [[0, 0, -1, -(zb - 0.04)]], P = hit(s.v); // the flat floor first: tilted planes alone leave the wedge open towards the axis
      for (let q = 0; q < 3; q++) {
        const a = rng() * 6.28, t = 0.5 + 0.7 * rng(), nx = Math.cos(a) * t, ny = Math.sin(a) * t;
        // the edge is at about zb at the panel's own centre and slopes across it
        out2.push([nx, ny, -1, -(zb + 0.03 + 0.06 * rng()) + nx * P[0] + ny * P[1]]);
      }
      return out2;
    };
    const ringSeeds2 = seeds.filter((o) => o.ring === 2);

    for (const s of seeds) {
      const T = tiers[s.ring];
      const k = T.k + 0.012 * rng();
      const extra: Plane[] = [[0, 0, 1, T.zt], ...torn(T.zb, s)];
      if (s.ring === 2) {
        // the first and last panel of the low tier stop at the door posts
        if (ringSeeds2[0] === s) extra.push([Math.sin(PH + half), -Math.cos(PH + half), 0, 0]);
        if (ringSeeds2[ringSeeds2.length - 1] === s) extra.push([-Math.sin(PH - half), Math.cos(PH - half), 0, 0]);
      } else if (s.ring === 1 && Math.abs(Math.atan2(Math.sin(s.ph - PH), Math.cos(s.ph - PH))) < half + 0.5) {
        extra.push([0, 0, -1, -(zDoor + 0.09)]); // above the door the skin stops at the lintel
      }
      const idx = seeds.indexOf(s), role = s.ring === 0 && idx % 2 === 0 ? "hideSoot" : roles[(idx * 3 + s.ring) % 4]; // neighbours differ in tint
      out.push({ shape: "hull", role, planes: cell(s, k, extra), pos: [0, 0, 0], scale: [R, R, H] });
      // under the overhang of the tier above: a dark band on this panel (the shadow of the edge)
      if (s.ring >= 1) {
        const lower = tiers[s.ring].zb;
        void lower;
      }
      if (s.ring <= 1) {
        // this panel's own lower edge throws a shadow on the tier below: drawn on the below panels, see next loop
      }
      // worn red paint at mid height, with gaps where it is gone
      if (s.ring >= 1 && pick(params.paint, rng, 1) > 0) {
        const cut: Plane[] = [];
        const P = hit(s.v);
        for (let q = 0; q < (rng() < 0.5 ? 2 : 1); q++) {
          const a = rng() * 6.28, nx = Math.cos(a), ny = Math.sin(a);
          cut.push([nx, ny, 0, nx * P[0] + ny * P[1] + (rng() - 0.5) * 0.5]);
        }
        out.push({
          shape: "hull", role: "paint", pos: [0, 0, 0], scale: [R, R, H],
          planes: cell(s, k + 0.01, [...extra, [0, 0, 1, 0.5 + 0.05 * rng()], [0, 0, -1, -(0.17 + 0.05 * rng())], ...cut]),
        });
      }
    }
    // the shadow under each upper tier's torn edge: a dark band on the panel below
    for (const s of seeds) {
      if (s.ring === 0) continue;
      const T = tiers[s.ring], U = tiers[s.ring - 1];
      void T;
      const up = seeds.filter((o) => o.ring === s.ring - 1);
      void up;
      const extra: Plane[] = [[0, 0, 1, U.zb + 0.05], [0, 0, -1, -(U.zb - 0.05)]];
      if (s.ring === 2 && (ringSeeds2[0] === s || ringSeeds2[ringSeeds2.length - 1] === s)) continue;
      out.push({ shape: "hull", role: "shadow", planes: cell(s, T.k + 0.004, extra), pos: [0, 0, 0], scale: [R, R, H] });
    }

    // ---------- the poles: straight, thick, clear of the skin, crossing in a sheaf above the top ----------
    const nPoles = Math.max(8, pickInt(params.poles, rng, 10)), arc = Math.PI * 2 - 2 * half - 0.5;
    const top0 = H * 0.9;
    for (let i = 0; i < nPoles; i++) {
      const a = PH + half + 0.25 + (arc * (i + 0.5)) / nPoles + (rng() - 0.5) * 0.06;
      const foot: Vec3 = [(R + 0.14) * Math.cos(a), (R + 0.14) * Math.sin(a), -0.02];
      const b = a + 0.5 + 0.3 * rng(), d = 0.1 + 0.03 * rng(); // the top keeps clear of the skin: the poles cross above it
      const top: Vec3 = [d * Math.cos(b), d * Math.sin(b), top0 + 0.04 * rng()];
      const dir: Vec3 = [top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]], L = Math.hypot(...dir);
      const ext = (tipi ? 0.5 : 0.42) * (0.85 + 0.3 * rng());
      const end: Vec3 = [top[0] + (dir[0] / L) * ext, top[1] + (dir[1] / L) * ext, top[2] + (dir[2] / L) * ext];
      const rr = (tipi ? 0.04 : 0.046) * (0.9 + 0.2 * rng());
      out.push({ shape: "frustum", r0: rr * 1.15, r1: rr * 0.7, h: Math.hypot(end[0] - foot[0], end[1] - foot[1], end[2] - foot[2]), sides: 6, role: i % 3 === 0 ? "poleDark" : "pole", pos: foot, rot: alignZ([end[0] - foot[0], end[1] - foot[1], end[2] - foot[2]]) });
      // a big rope turn at the tiers' joints
      for (const t of [0.3, 0.62]) {
        const c: Vec3 = [foot[0] + dir[0] * t, foot[1] + dir[1] * t, foot[2] + dir[2] * t];
        out.push({ shape: "frustum", r0: rr * 1.5, r1: rr * 1.5, h: 0.085, sides: 7, role: "rope", pos: [c[0] - (dir[0] / L) * 0.04, c[1] - (dir[1] / L) * 0.04, c[2] - (dir[2] / L) * 0.04], rot: alignZ(dir) });
      }
      // a stake driven in at the foot of every pole, with a pale bone cap
      const sd = R + (R > 1 ? 0.1 : 0.15); // stake distance: stays inside the footprint
      out.push(...stake(sd * Math.cos(a), sd * Math.sin(a), 0.11 + 0.05 * rng(), rng));
    }
    // the big lashing that binds the sheaf, and the black smoke hole under it
    out.push({ shape: "frustum", r0: 0.115, r1: 0.1, h: 0.13, sides: 8, role: "rope", pos: [0, 0, top0 + 0.1] });
    out.push({ shape: "frustum", r0: 0.11, r1: 0.095, h: 0.05, sides: 8, role: "ropeDark", pos: [0, 0, top0 + 0.0] });
    out.push({ shape: "frustum", r0: radiusAt(H * holeZ) * 0.95, r1: radiusAt(H * holeZ) * 0.95, h: 0.02, sides: 10, role: "dark", pos: [0, 0, H * holeZ - 0.012] });

    // ---------- the door: a deep black recess, two red flaps drawn aside and folded, a bone lintel tied to the posts ----------
    const hw = doorW / 2 + 0.03;
    const yAt = (z: number) => Math.sqrt(Math.max(0.01, radiusAt(z) ** 2 - hw * hw)) + 0.03;
    const y0 = yAt(0), yTop = yAt(doorH + 0.06), lean = Math.atan2(y0 - yTop, doorH + 0.06);
    // the recess: a black box set well back, so the skin edges show their thickness
    out.push({ shape: "box", size: [doorW - 0.02, 0.5, doorH], role: "dark", pos: [0, y0 - 0.62, 0.0] });
    out.push({ shape: "box", size: [doorW + 0.1, 0.5, 0.02], role: "dark", pos: [0, y0 - 0.5, 0.0] });
    for (const s of [-1, 1]) {
      // door post: thick, leaning with the wall, with a rope turn at the top
      out.push(stickAB([s * hw, y0 + 0.02, -0.02], [s * hw, yTop + 0.02, doorH + 0.16], 0.05, 0.042, "pole"));
      out.push({ shape: "frustum", r0: 0.078, r1: 0.078, h: 0.07, sides: 7, role: "rope", pos: [s * hw, yTop + 0.02, doorH + 0.04], rot: alignZ([0, yTop - y0, doorH]) });
      // a flap drawn aside: two panels folded against the post, bunching outwards
      const x0 = s * (hw - 0.02);
      out.push({ shape: "box", size: [0.13, 0.03, doorH * 0.96], role: "cloth", pos: [x0 - s * 0.01, y0 + 0.0, 0.0], rot: [lean, 0, s * -0.22] });
      out.push({ shape: "box", size: [0.1, 0.03, doorH * 0.9], role: "clothDark", pos: [x0 - s * 0.1, y0 - 0.05, 0.02], rot: [lean, 0, s * 0.2] });
      out.push({ shape: "box", size: [0.08, 0.025, doorH * 0.8], role: "cloth", pos: [x0 - s * 0.16, y0 - 0.08, 0.05], rot: [lean, 0, s * -0.12] });
    }
    // the lintel: a big bone, its swollen ends tied to the posts
    const lz = doorH + 0.1;
    out.push({ shape: "frustum", r0: 0.05, r1: 0.05, h: doorW + 0.28, sides: 7, role: "bone", pos: [-(doorW + 0.28) / 2, yTop + 0.04, lz], rot: [0, Math.PI / 2, 0] });
    for (const s of [-1, 1]) {
      out.push({ shape: "blob", detail: 1, role: "bone", jitter: 0.12, seed: 31 + s, pos: [s * (doorW / 2 + 0.16), yTop + 0.04, lz], scale: [0.075, 0.07, 0.07] });
      out.push({ shape: "frustum", r0: 0.068, r1: 0.068, h: 0.06, sides: 7, role: "rope", pos: [s * (hw - 0.03), yTop + 0.04, lz - 0.03], rot: [0, Math.PI / 2, 0] });
    }

    // la couronne de pierres qui lestent le bas des peaux (sauf à l'entrée)
    const nSt = 14;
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
