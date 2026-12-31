/**
 * The halls of the wind cape as cut shapes: white metal workshops under barrel roofs and glass houses, their ends rounded
 * (outpostsCutShell.ts). Fronts to -y. Pure.
 */
import { box, cyl, rod, turned, Q, type Vec3 } from "../../homes/homesTools.ts";
import type { CutBuilding, CutJoined, CutParts } from "../../drawing/cutKit.ts";
import { dish, lattice, pipe } from "../outpostsLate.ts";
import { rotor } from "../styles/outpostsStyleCape.ts";
import { dome, dot, F, face, H, type Look, type P, range, ribs, ring, shellOf, type Style } from "./outpostsCutShell.ts";

const ribbon = (mid: number, w: number): P => [
  box("cpSteel", w, 0.035, 0.34, mid, F - 0.006, 0.38), box("cpLamp", w - 0.08, 0.03, 0.24, mid, F - 0.022, 0.43), ...[-1, 1].flatMap((k) => [rod([mid + k * w / 2, F + 0.02, 0.55], [mid + k * w / 2, F - 0.024, 0.55], 0.17, 0.17, "cpSteel", 12), rod([mid + k * w / 2, F - 0.024, 0.55], [mid + k * w / 2, F - 0.04, 0.55], 0.12, 0.12, "cpLamp", 12)]),
  ...[-0.2, 0.2].map((k) => box("cpSteel", 0.025, 0.02, 0.26, mid + k * w, F - 0.042, 0.42)),
];
const dress = (look: Exclude<Look, "stub">, mid: number, len: number, h: number): P => {
  const w = Math.max(0.2, Math.min(0.56, len - 0.4));
  if (look === "door") return [box("cpSteel", 0.56, 0.06, 0.56, mid, F, 0), rod([mid, F + 0.03, 0.56], [mid, F - 0.03, 0.56], 0.28, 0.28, "cpSteel", 16), box("cpDark", 0.42, 0.04, 0.56, mid, F - 0.035, 0), rod([mid, F, 0.56], [mid, F - 0.055, 0.56], 0.21, 0.21, "cpDark", 16), dot("cpLamp", mid, F - 0.08, h - 0.08, 0.06), box("cpConc", 0.66, 0.24, 0.05, mid, F - 0.12, 0)];
  if (look === "win") return ribbon(mid, w);
  if (look === "tech") return [box("cpShade", 0.46, 0.08, 0.46, mid, F - 0.02, 0.24), ...range(4).map((i) => box("cpDark", 0.36, 0.02, 0.035, mid, F - 0.07, 0.32 + i * 0.09)), dot("cpGreen", mid + 0.18, F - 0.07, 0.76, 0.035), ...pipe([[mid - 0.34, F - 0.06, 0], [mid - 0.34, F - 0.06, h - 0.14]], 0.035, "cpSteel")];
  return [-0.22, 0.22].flatMap((k) => [rod([mid + k, F + 0.02, 0.55], [mid + k, F - 0.025, 0.55], 0.15, 0.15, "cpSteel", 12), rod([mid + k, F - 0.025, 0.55], [mid + k, F - 0.04, 0.55], 0.1, 0.1, "cpGlassB", 12)]);
};
const base = { base: "cpConc", post: "cpSteel", profile: "vault", strakes: true, dress, corner: (x: number, y: number, h: number): P => [cyl("cpWhite", 0.15, h + 0.04, x, y, 0, 10), ring("cpSteel", 0.17, x, y, h - 0.04, 0.09, 10), cyl("cpConc", 0.19, 0.18, x, y, 0, 10)] } as const;
const WORKS: Style = {
  ...base, h: 0.95, wall: "cpWhite", seam: "cpShade", roof: ["cpWhite", "cpWhite", "cpWhiteB"], ridge: "cpSteel", rise: 0.66,
  skin: (mid, len, h) => [box("cpShade", len, 0.02, 0.035, mid, F - 0.002, 0.24), box("cpRed", len, 0.02, 0.06, mid, F - 0.002, h - 0.17)],
  eye: (h) => [rod([0, -H - 0.03, h + 0.24], [0, -H - 0.1, h + 0.24], 0.2, 0.2, "cpSteel", 16), rod([0, -H - 0.1, h + 0.24], [0, -H - 0.12, h + 0.24], 0.14, 0.14, "cpLamp", 16)],
};
const GLASS: Style = {
  ...base, h: 0.82, wall: "cpGlass", seam: "cpWhite", roof: ["cpGlass", "cpGlassB", "cpGlass"], ridge: "cpWhite", rise: 0.74,
  skin: (mid, len, h) => range(Math.max(1, Math.round(len / 0.25))).map((i, _, all) => box("cpWhite", 0.035, 0.022, h - 0.16, mid - len / 2 + (i + 0.5) * len / all.length, F, 0.14)),
  eye: (h) => [rod([0, -H - 0.07, h - 0.02], [0, -H - 0.07, h + 0.6], 0.022, 0.022, "cpWhite", 4), ...[-1, 1].map((k) => rod([0, -H - 0.07, h], [k * 0.55, -H - 0.07, h + 0.4], 0.022, 0.022, "cpWhite", 4))],
};
const works = shellOf(WORKS), glass = shellOf(GLASS);

/** A rounded bay against the end at -y, under its own half dome; `side` turns it. */
function apse(st: Style, side = 0): P {
  const at = (i: number, z: number, k = 1): Vec3 => { const a = Math.PI + i / 8 * Math.PI; return [Math.cos(a) * 1.08 * k, -H + Math.sin(a) * 0.36 * k, z]; };
  const h = st.h, out: P = [];
  for (let i = 0; i < 8; i++) {
    out.push(...face(st.wall, [at(i, 0), at(i + 1, 0), at(i + 1, h), at(i, h)], 0.05), ...face("cpConc", [at(i, 0, 1.03), at(i + 1, 0, 1.03), at(i + 1, 0.17, 1.03), at(i, 0.17, 1.03)], 0.04),
      ...face("cpLamp", [at(i, 0.42, 1.02), at(i + 1, 0.42, 1.02), at(i + 1, 0.68, 1.02), at(i, 0.68, 1.02)], 0.03), rod(at(i, 0.17, 1.04), at(i, h, 1.04), 0.022, 0.022, "cpSteel", 4),
      ...face(st.roof[i % 2 ? 2 : 0], [at(i, h, 1.08), at(i + 1, h, 1.08), at(i + 1, h + 0.25, 0.75), at(i, h + 0.25, 0.75)], 0.04), ...face(st.roof[0], [at(i, h + 0.25, 0.75), at(i + 1, h + 0.25, 0.75), [0, -H, h + 0.46]], 0.04),
      rod(at(i, h, 1.08), at(i + 1, h, 1.08), 0.035, 0.035, "cpSteel", 4));
  }
  return turned(out, side * Q);
}
const cowl = (x: number, y: number, z: number): P => [cyl("cpSteel", 0.13, 0.28, x, y, z, 10), dome("cpWhite", x, y, z + 0.28, 0.21, 0.16, 12)];
const roofLight = (z: number): P => [box("cpSteel", 0.5, 0.96, 0.08, 0, 0, z), box("cpLamp", 0.4, 0.86, 0.09, 0, 0, z + 0.06), box("cpSteel", 0.035, 0.9, 0.04, 0, 0, z + 0.15)];
const roofPanels = (z: number): P => [-0.42, 0.42].flatMap((y) => [-1, 1].flatMap((k) => [...face("cpPanel", [[k * 0.22, y - 0.34, z - 0.02], [k * 0.86, y - 0.34, z - 0.3], [k * 0.86, y + 0.34, z - 0.3], [k * 0.22, y + 0.34, z - 0.02]], 0.04), rod([k * 0.54, y - 0.34, z - 0.14], [k * 0.54, y + 0.34, z - 0.14], 0.012, 0.012, "cpWhite", 4)]));

const rows = [["win", "plain"], ["door", "win"], ["tech", "win"]] as const;
const own = (st: Style, shell: typeof works, onTop: ((z: number) => P)[]): CutParts => shell.parts({
  rows,
  row: (at) => onTop[at](shell.top + 0.03),
  lone: () => [...apse(st), ...apse(st, 2), ...cowl(0, 0, shell.top - 0.05)],
  end: () => apse(st, 2),
  knot: () => [cyl("cpSteel", 0.34, 0.12, 0, 0, shell.top - 0.02, 12), dome("cpGlass", 0, 0, shell.top + 0.1, 0.3, 0.26, 12)],
});

/** The control house at the end of a wing: a drum of glass under a white dome. */
const control = (): P => {
  const z = WORKS.h + 0.3;
  return [...works.wing(), cyl("cpWhite", 0.92, 0.45, 0, -0.35, z, 16), cyl("cpLamp", 0.86, 0.36, 0, -0.35, z + 0.45, 16), ...range(10).map((i) => { const a = i / 10 * Math.PI * 2; return rod([Math.cos(a) * 0.88, -0.35 + Math.sin(a) * 0.88, z + 0.4], [Math.cos(a) * 0.88, -0.35 + Math.sin(a) * 0.88, z + 0.85], 0.03, 0.03, "cpSteel", 4); }),
    ring("cpSteel", 0.98, 0, -0.35, z + 0.8, 0.08, 16), dome("cpWhite", 0, -0.35, z + 0.86, 0.95, 0.55), rod([0, -0.35, z + 1.4], [0, -0.35, z + 2.0], 0.022, 0.012, "cpSteel", 5), dot("cpRed", 0, -0.35, z + 2.02, 0.05)];
};
/** The bend with the wind mast: cups and vanes high on a lattice. */
const mast = (): P => {
  const z = WORKS.h;
  return [...works.bend(), box("cpWhite", 0.72, 0.72, 0.8, 0, 0, z), box("cpLamp", 0.5, 0.74, 0.16, 0, 0, z + 0.48), box("cpSteel", 0.84, 0.84, 0.08, 0, 0, z + 0.8), ...lattice(0, 0, z + 0.85, z + 2.55, 0.26, 0.07, "cpWhiteB", 5, 0.035),
    ...[1.6, 2.55].flatMap((v) => [rod([-0.55, 0, z + v], [0.55, 0, z + v], 0.022, 0.022, "cpSteel", 4), ...[-0.55, 0.55].map((x) => dot(v > 2 ? "cpRed" : "cpWhite", x, 0, z + v + 0.07, 0.09))]), ...face("cpRed", [[0, 0, z + 2.85], [0.45, 0, z + 2.95], [0.45, 0, z + 2.75]], 0.03), rod([0, 0, z + 2.55], [0, 0, z + 2.85], 0.02, 0.02, "cpSteel", 4),
    ...dish([-0.25, -0.3, z + 1.2], 0.26, -0.5, -1)];
};
/** The T of the blade shop: a hub on its cradle, a new rotor being fitted. */
const fitting = (): P => {
  const z = WORKS.h;
  return [...works.fork(), box("cpYellow", 0.72, 0.72, 0.52, 0, 0, z + 0.4), box("cpSteel", 0.84, 0.84, 0.1, 0, 0, z + 0.92), box("cpWhiteB", 0.34, 0.62, 0.36, 0, 0.02, z + 1.02), ...rotor(0, -0.36, z + 1.2, 1.3, Math.PI / 2)];
};
/** The end of the glass house: a tall round palm house. */
const palm = (): P => {
  const z = GLASS.h;
  return [...glass.wing(), cyl("cpWhite", 1.0, 0.18, 0, -0.35, z + 0.1, 16), cyl("cpGlassB", 0.92, 0.55, 0, -0.35, z + 0.28, 16), ...range(12).map((i) => { const a = i / 12 * Math.PI * 2; return rod([Math.cos(a) * 0.94, -0.35 + Math.sin(a) * 0.94, z + 0.25], [Math.cos(a) * 0.94, -0.35 + Math.sin(a) * 0.94, z + 0.85], 0.028, 0.028, "cpWhite", 4); }),
    ring("cpWhite", 0.98, 0, -0.35, z + 0.82, 0.07, 16), dome("cpGlass", 0, -0.35, z + 0.89, 0.92, 0.85), ...ribs("cpWhite", 0, -0.35, z + 0.89, 0.92, 0.85, 10, 0.028), cyl("cpWhite", 0.16, 0.2, 0, -0.35, z + 1.72, 10), dot("cpLamp", 0, -0.35, z + 2.0, 0.09)];
};
/** The bend with the seed tower: a white drum banded with glass and leaves. */
const seeds = (): P => {
  const z = GLASS.h;
  return [...glass.bend(), ...range(3).flatMap((i) => { const v = z + 0.15 + i * 0.52; return [cyl("cpWhite", 0.52 - i * 0.05, 0.12, 0, 0, v, 14), cyl("cpGlass", 0.4 - i * 0.05, 0.4, 0, 0, v + 0.12, 14), ...range(9).map((j) => { const a = j * 0.7 + i; return dot(j % 2 ? "cpLeaf" : "cpLeafB", Math.cos(a) * (0.47 - i * 0.05), Math.sin(a) * (0.47 - i * 0.05), v + 0.17, 0.09, 0.07); })]; }),
    cyl("cpWhite", 0.42, 0.1, 0, 0, z + 1.71, 14), dome("cpGlassB", 0, 0, z + 1.81, 0.36, 0.3, 14), rod([0, 0, z + 2.08], [0, 0, z + 2.4], 0.02, 0.012, "cpSteel", 4)];
};
/** The T of the rain store: a great round tank and its dish. */
const rain = (): P => {
  const z = GLASS.h;
  return [...glass.fork(), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => rod([a * 0.38, b * 0.38, z], [a * 0.38, b * 0.38, z + 0.8], 0.05, 0.05, "cpSteel", 6)), dome("cpSteel", 0, 0, z + 0.75, 0.5, 0.01), cyl("cpWhite", 0.6, 0.62, 0, 0, z + 0.8, 16), ring("cpSea", 0.62, 0, 0, z + 1.0, 0.14, 16), dome("cpWhiteB", 0, 0, z + 1.42, 0.6, 0.3),
    ...dish([0, -0.05, z + 2.0], 0.36, -0.4, -1), rod([0, 0, z + 1.65], [0, -0.05, z + 2.0], 0.035, 0.035, "cpSteel", 5), ...pipe([[0.6, 0, z + 1.1], [1.3, 0, z + 0.45], [1.3, 0, 0.2]], 0.05, "cpSteel")];
};

export const CAPE_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    cpworks: { kind: "cphall", head: "cpcontrol", bend: "cpmast", fork: "cpfitting", name: "L'atelier blanc", looks: ["au lanterneau", "aux panneaux", "aux aérateurs"] },
    cphouses: { kind: "cpgreen", head: "cppalm", bend: "cpseeds", fork: "cprain", name: "La grande serre", looks: ["au faîtage ouvert", "aux évents", "au feu"] },
  },
  names: {
    cphall: "Atelier blanc", cpcontrol: "Salle de conduite", cpmast: "Mât des vents", cpfitting: "Atelier des pales",
    cpgreen: "Serre", cppalm: "Rotonde de verre", cpseeds: "Tour des semis", cprain: "Citerne de pluie",
  },
  own: {
    cphall: own(WORKS, works, [roofLight, roofPanels, (z) => [...cowl(0, -0.55, z - 0.08), ...cowl(0, 0.55, z - 0.08)]]),
    cpgreen: own(GLASS, glass, [
      (z) => [-0.7, 0.3].flatMap((y) => face("cpGlass", [[0, y, z], [0.62, y, z + 0.06], [0.62, y + 0.6, z + 0.06], [0, y + 0.6, z]], 0.04)),
      (z) => [...cowl(0, -0.5, z - 0.08), ...cowl(0, 0.5, z - 0.08)],
      (z) => [box("cpWhite", 0.24, 0.24, 0.18, 0, 0, z - 0.04), dot("cpLamp", 0, 0, z + 0.26, 0.13)],
    ]),
  },
  joined: {
    cpcontrol: { Head: control }, cpmast: { Turn: mast }, cpfitting: { Fork: fitting },
    cppalm: { Head: palm }, cpseeds: { Turn: seeds }, cprain: { Fork: rain },
  },
};
