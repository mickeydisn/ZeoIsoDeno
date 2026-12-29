/**
 * The annexes of age 5 that are a part of their house. Towers at a joint (houseTower.ts): `lift5`, the lift in its cage
 * of iron and glass over a crossing; `tape6`, the rotunda of the great reels, and `vault6`, the armoured drum, in a bend.
 * Ends of a wing (`Head`), round, that leave from the side of a hall: `wire6` under its mast, `cellar5` under grass,
 * `jar5` and its giant jar. Pure.
 */
import { HOME5_KINDS } from "../../building/grow/families/homes5Kinds.ts";
import { RESEARCH5_KINDS, STORE5_KINDS } from "../../building/grow/families/quarters6Kinds.ts";
import { ball, barrel, jar, post } from "./store5Old.ts";
import { beam, box, cable, curve, cyl, disc, drawn, insulator, type Model, moved, portal, type Primitive, Q, rock, rod, round as rounded, slab, spun, TAU, turned, type Vec3 } from "./electricTools.ts";
import { gableY, hallRows, head } from "./headTools.ts";
import { HOMES4 } from "./homes4.ts";
import { HOMES5 } from "./homes5.ts";
import { hostsOf, round, type Tower, towerModels } from "./houseTower.ts";
import { RESEARCH3 } from "./research3.ts";
import { RESEARCH4 } from "./research4.ts";
import { RESEARCH5 } from "./research5.ts";
import { archN, sheet } from "./researchTools.ts";
import { roller } from "./store5.ts";
import { brickEnd } from "./store5Heads.ts";
import { DOCK5 } from "./store5Halls.ts";

/** A line down each edge of a roof over a round. */
const ribs = (n: number, profile: [number, number][], role: string, every = 1, r = 0.025): Primitive[] => Array.from({ length: n }, (_, i) => i % every ? [] : profile.slice(1).map(([r1, z1], k) => {
  const [r0, z0] = profile[k], a = Q + Math.PI / n + (i * TAU) / n, at = (r: number, z: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, z + 0.01];
  return rod(at(r0, z0), at(r1, z1), r, r, role, 5);
})).flat();
/** What stands at `y` toward -y, about the middle of a wing end. */
const about = (p: Primitive[], y: number): Primitive[] => moved(p, 0, y);

// ---------- lift5: over a crossing, the cabin between two floors of its glass cage, the wheel over it ----------
/** Its dress: the tiles of the house, which its skirt wears. */
const lift: Tower<string> = {
  base: ({ ridge, at }, tile) => {
    const n = 8, R = 0.86, from = ridge - 0.9, { ring, each, apothem } = round(n), foot = Math.min(at - 0.12, ridge + 0.06);
    return [...ring([[R, from], [R, at]], () => "pale5"), ...each(() => [box("trim5", 0.09, 0.06, at - from, -0.33, -apothem(R) - 0.005, from)]), ...ring([[1.18, ridge - 0.4], [1.0, ridge - 0.12], [R, foot]], (i) => i % 2 ? tile : `${tile}B`), ...ring([[R + 0.05, at - 0.1], [R + 0.05, at]], () => "trim5")];
  },
  top: () => {
    const n = 8, R = 0.74, H = 3.05, { ring, each, apothem, side } = round(n), a = apothem(R), w = side(R), wheel = H + 1.08;
    const cage = [0, 0.76, 1.52, 2.28, 3.05], roof: [number, number][] = [[1.2, H + 0.12], [0.92, H + 0.26], [0.62, H + 0.52], [0.5, H + 0.62]];
    const spoke = (i: number, k: number): Vec3 => [Math.cos((i / 16) * TAU) * k, 0, wheel + Math.sin((i / 16) * TAU) * k];
    return [
      // the deck it stands on, the glass behind the irons
      ...ring([[0.86, 0], [1.04, 0.06], [1.04, 0.14], [0.6, 0.16]], () => "trim5"), ...ring([[R - 0.07, 0.1], [R - 0.07, H]], (i) => i % 2 ? "sky5" : "sky5B"),
      ...each((i) => [
        box("iron5", 0.09, 0.09, H, -w / 2, -a, 0.08), ...cage.map((z) => box("iron5", w, 0.06, 0.07, 0, -a, Math.max(0.12, z - 0.03))),
        ...cage.slice(1).flatMap((z, k) => k === 1 ? [] : [beam("iron5B", [-w / 2, -a - 0.01, cage[k]], [w / 2, -a - 0.01, z], 0.03), beam("iron5B", [w / 2, -a - 0.01, cage[k]], [-w / 2, -a - 0.01, z], 0.03)]),
        // the cabin of wood, its windows lit
        box("wood5", w - 0.02, 0.1, 0.72, 0, -a + 0.01, 0.8), box("lit5", w - 0.18, 0.06, 0.4, 0, -a - 0.03, 0.98), box("wood5D", 0.03, 0.08, 0.4, 0, -a - 0.035, 0.98), box("brass5", w, 0.12, 0.04, 0, -a, 0.9),
        // the balcony at the top
        box("trim5", 0.46, 0.05, 0.05, 0, -apothem(1.06), 2.62), ...[-0.18, -0.06, 0.06, 0.18].map((x) => box("iron5", 0.025, 0.025, 0.24, x, -apothem(1.06), 2.4)), ...(i % 2 ? [] : [rock("lit5", 0, -apothem(1.08), 2.76, 0.07, 0.07, 0.09, () => 0.5, 0, 1)]),
      ]),
      ...ring([[0.78, 2.2], [1.1, 2.32], [1.1, 2.4], [0.7, 2.41]], () => "trim5"),
      ...ring(roof, (i, k) => (i + k) % 2 ? "green5" : "green5B"), ...ribs(n, roof, "brass5"), ...ring([[1.18, H + 0.04], [1.21, H + 0.12]], () => "iron5"), ...ring([[0.5, H + 0.6], [0.5, H + 0.68], [0.02, H + 0.69]], () => "iron5"),
      // the wheel of the hoist, its cables going down
      ...Array.from({ length: 16 }, (_, i) => rod(spoke(i, 0.44), spoke(i + 1, 0.44), 0.06, 0.06, "brass5", 6)), ...[0, 2, 4, 6].map((i) => rod(spoke(i, 0.42), spoke(i + 8, 0.42), 0.03, 0.03, "iron5B", 5)), rod([0, -0.24, wheel], [0, 0.24, wheel], 0.07, 0.07, "iron5", 8),
      ...[-0.22, 0.22].flatMap((y) => [beam("iron5", [-0.3, y, H + 0.66], [0, y, wheel + 0.04], 0.07), beam("iron5", [0.3, y, H + 0.66], [0, y, wheel + 0.04], 0.07)]), ...[-0.44, 0.44].map((x) => rod([x, 0, H + 0.4], [x, 0, wheel], 0.018, 0.018, "iron5", 4)),
    ];
  },
};
const LIFT_HOSTS: Record<string, [Model, string]> = { town4: [HOMES4.town4, "roofT"], step4: [HOMES4.step4, "slate"], tall4: [HOMES4.tall4, "slate"], brick5: [HOMES5.brick5, "lagoon5"], block5: [HOMES5.block5, "mans5"] };
export const HOMES5_ANNEXES: Record<string, Model> = towerModels("lift5", hostsOf(HOME5_KINDS.lift5.tower!, LIFT_HOSTS), { Fork: lift }, ["slate"]);

// ---------- tape6: in a bend, a rotunda of ivory and glass, the great reels turning all round its head ----------
/** A great reel seen along N, its back at y: flange, three windows on the tape, rim of brass, hub. */
function reel(z: number, r: number, y: number, turn: number): Primitive[] {
  const at = (k: number, a: number, o: number): Vec3 => [Math.cos(a) * k * r, y - o, z + Math.sin(a) * k * r];
  const out: Primitive[] = [rod([0, y + 0.1, z], at(0, 0, 0.05), r, r, "shell6C", 24), rod(at(0, 0, 0.05), at(0, 0, 0.09), r * 0.84, r * 0.84, "chr6", 24)];
  for (let i = 0; i < 3; i++) { const a = turn + (i / 3) * TAU, s = sheet("nav6", [at(0.3, a - 0.5, 0.11), at(0.72, a - 0.4, 0.11), at(0.72, a + 0.4, 0.11), at(0.3, a + 0.5, 0.11)], 0.02); if (s) out.push(s); }
  return [...out, ...Array.from({ length: 24 }, (_, i) => beam("brass5", at(0.97, (i / 24) * TAU, 0.08), at(0.97, ((i + 1) / 24) * TAU, 0.08), 0.05)), rod(at(0, 0, 0.08), at(0, 0, 0.16), r * 0.24, r * 0.24, "brass5", 12), rod(at(0, 0, 0.16), at(0, 0, 0.19), r * 0.1, r * 0.1, "ind6", 8)];
}
export const tape: Tower<null> = {
  base: ({ at }) => {
    const n = 16, R = 1.17, { ring, each, apothem, side } = round(n), a = apothem(R), w = side(R), floors = Math.round(at / 1.1), F = (at - 0.2) / floors;
    const out: Primitive[] = [...ring([[R + 0.09, 0], [R + 0.09, 0.14], [R, 0.18]], () => "slab6D"), ...ring([[R, 0.15], [R, at]], () => "shell6")];
    for (let f = 0; f < floors; f++) {
      const z = 0.2 + f * F;
      out.push(...each((i) => [box((i * 5 + f * 3) % 4 ? "glass6B" : "lit6", w - 0.08, 0.03, F - 0.46, 0, -a - 0.005, z + 0.2), box("chr6", w - 0.08, 0.04, 0.025, 0, -a - 0.012, z + 0.2 + (F - 0.46) * 0.6)]));
      out.push(...ring([[R + 0.02, z + F - 0.2], [R + 0.05, z + F - 0.18], [R + 0.05, z + F - 0.04], [R, z + F - 0.02]], () => "ind6"), ...ring([[R + 0.06, z + F - 0.13], [R + 0.06, z + F - 0.09]], () => "brass5"));
    }
    return [...out, box("shell6C", 0.8, 0.1, 1.04, 0, -a - 0.01, 0), ...about(portal(0, -0.06, 0.46, 0.8, "brass5"), -a)];
  },
  top: (rng) => {
    const n = 16, R = 1.17, D = 1.2, z = 0.12, top = z + 1.32, { ring } = round(n), roof: [number, number][] = [[D + 0.2, top], [1.1, top + 0.24], [0.78, top + 0.44], [0.4, top + 0.56], [0.02, top + 0.6]], mic = top + 1.36;
    return [
      ...ring([[R, 0], [D + 0.12, z - 0.02], [D + 0.12, z + 0.06], [D, z + 0.07]], () => "brass5"), ...ring([[D, z], [D, top]], () => "ind6"),
      // the tape runs from reel to reel, dark on ivory
      ...ring([[D + 0.03, z + 0.12], [D + 0.03, z + 0.2]], () => "och6"), ...ring([[D + 0.03, top - 0.2], [D + 0.03, top - 0.12]], () => "och6"),
      ...[0, 1, 2, 3, 4, 5].flatMap((i) => turned([...reel(z + 0.66, 0.54, -D - 0.02, i * 0.7), box(i % 2 ? "amb6" : "glow6", 0.09, 0.06, 0.09, 0.61, -1.05, z + 0.28), box(i % 2 ? "glow6" : "cor6", 0.09, 0.06, 0.09, 0.61, -1.05, z + 0.95)], ((i - 0.75) / 6) * TAU)),
      // a flat dome of ivory, its ribs, the microphone
      ...ring([[D, top - 0.06], [D + 0.2, top - 0.03], [D + 0.2, top + 0.01]], () => "brass5"), ...ring(roof, (i, k) => (i + k) % 2 ? "shell6" : "shell6C"), ...ribs(n, roof, "ind6", 2, 0.035),
      cyl("ind6", 0.24, 0.12, 0, 0, top + 0.54, 12), rod([0, 0, top + 0.6], [0, 0, mic - 0.2], 0.05, 0.04, "brass5", 8), rock("chr6", 0, 0, mic, 0.27, 0.27, 0.34, rng, 0, 2), cyl("ind6", 0.29, 0.08, 0, 0, mic - 0.06, 14), ...[0.13, -0.2].map((d) => cyl("chr6B", 0.245, 0.025, 0, 0, mic + d, 14)),
    ];
  },
};
const TAPE_HOSTS: Record<string, [Model, null]> = { study5: [RESEARCH5.study5, null], wing: [RESEARCH4.wing, null], script: [RESEARCH3.script, null] };

// ---------- vault6: in a bend, a drum of armour plates, the round door of the safe, crystals that glow in a crown of ribs ----------
const vault: Tower<null> = {
  base: ({ at }) => {
    const n = 16, R = 1.17, { ring, each, apothem, face } = round(n), a = apothem(R), out: Primitive[] = [...ring([[R + 0.1, 0], [R + 0.1, 0.2], [R, 0.28]], () => "nav6B"), ...ring([[R, 0.2], [R, at]], (i) => i % 2 ? "chr6" : "chr6B")];
    // the plates, bolted; two hoops of ochre
    for (const z of [0.86, 1.62, 2.38]) out.push(...ring([[R + 0.02, z - 0.07], [R + 0.05, z - 0.05], [R + 0.05, z + 0.05], [R + 0.02, z + 0.07]], () => z > 1.5 && z < 2 ? "och6" : "nav6B"), ...each(() => [rock("shell6C", 0, -a - 0.055, z, 0.04, 0.03, 0.04, () => 0.5, 0, 0)]));
    for (const i of [1, 2, 3, 4, 5, -5, -4]) out.push(...face(i, [box("nav6", 0.2, 0.03, 0.36, 0, -a - 0.005, 1.86), box("glow6", 0.12, 0.04, 0.28, 0, -a - 0.01, 1.9)]));
    // the door of the safe, on the corner: its frame, its ring of bolts, its wheel
    const y = -a - 0.02, plate = (r: number, o: number, role: string, z = 1.0, sides = 24) => rod([0, y + 0.2, z], [0, y - o, z], r, r, role, sides), at8 = (k: number, r: number, o: number): Vec3 => [Math.cos((k / 8) * TAU + 0.2) * r, y - o, 1.0 + Math.sin((k / 8) * TAU + 0.2) * r];
    out.push(...turned([
      box("slab6C", 1.0, 0.3, 0.12, 0, y - 0.08, 0), plate(0.8, 0.05, "nav6B"), plate(0.75, 0.09, "och6"), plate(0.67, 0.12, "glow6"), plate(0.63, 0.17, "shell6C"), plate(0.45, 0.2, "chr6"),
      ...Array.from({ length: 8 }, (_, k) => rod(at8(k, 0.54, 0.15), at8(k, 0.54, 0.22), 0.055, 0.055, "nav6B", 8)), ...[0, 1, 2, 3].map((k) => rod(at8(k, 0.32, 0.26), at8(k + 4, 0.32, 0.26), 0.035, 0.035, "och6", 6)), ...Array.from({ length: 8 }, (_, k) => rod(at8(k, 0.32, 0.26), at8(k + 1, 0.32, 0.26), 0.04, 0.04, "och6", 6)), plate(0.1, 0.3, "nav6", 1.0, 10),
    ], -Q / 2));
    // a small door for the people, on N
    return [...out, ...roller(0.12, y + 0.02, 0.4, 0.62, 0.12)];
  },
  top: () => {
    const n = 16, R = 1.17, { ring, each, apothem } = round(n), crown: [number, number][] = [[1.1, 0.4], [1.06, 0.8], [0.9, 1.22], [0.62, 1.56], [0.28, 1.74]];
    const crystal = (x: number, y: number, r: number, h: number, role: string) => spun([[r * 0.75, 0.34], [r, 0.34 + h * 0.68], [0, 0.34 + h]], 6, () => role, x, y);
    return [
      ...ring([[R, 0], [R + 0.14, 0.08], [R + 0.14, 0.3], [R - 0.02, 0.4], [R - 0.1, 0.32]], (_, k) => k === 1 ? "och6" : "nav6B"), ...each(() => [rock("shell6C", 0, -apothem(R + 0.14) - 0.01, 0.19, 0.045, 0.03, 0.045, () => 0.5, 0, 0)]), slab("glow6", disc(R - 0.08), 0.28, 0.34),
      // the crystals, cells of battery about them
      ...crystal(0, 0, 0.27, 1.32, "glow6"), ...crystal(-0.42, -0.26, 0.2, 0.92, "azu6"), ...crystal(0.4, -0.36, 0.18, 0.78, "vio5"), ...crystal(0.38, 0.38, 0.21, 0.96, "teal5C"), ...crystal(-0.34, 0.46, 0.17, 0.72, "vio5"), ...crystal(0.02, -0.62, 0.15, 0.56, "teal5C"), ...crystal(-0.68, 0.12, 0.14, 0.5, "glow6"), ...crystal(0.7, 0.02, 0.14, 0.52, "azu6"),
      ...ribs(n, crown, "chr6", 2, 0.05), ...ring([[1.06, 0.78], [1.09, 0.8], [1.09, 0.86], [1.05, 0.88]], () => "chr6B"),
      cyl("gre6", 0.36, 0.14, 0, 0, 1.7, 14), cyl("och6", 0.38, 0.05, 0, 0, 1.68, 14), cyl("chr6", 0.2, 0.14, 0, 0, 1.84, 12, 0.08), ball("glow6", 0, 0, 2.06, 0.1),
    ];
  },
};

// ---------- the round ends of a wing ----------
/** Paving under a round end, up to the hall. */
export const yard = (role: string, edge: string): Primitive[] => [slab(edge, rounded([-1.46, 1.46, -1.48, 0.5], [0.6, 0, 0, 0.6]), 0, 0.014), slab(role, rounded([-1.46, 1.46, -1.48, 0.5], [0.6, 0, 0, 0.6], -0.07), 0, 0.026)];
/** The middle of a round end along y. */
const C = -0.1;

/** The telegraph office: its frieze is the paper tape of dots and dashes, its mast carries the wires away. */
export function telegraph(): Primitive[] {
  const n = 16, R = 1.17, top = 2.02, { ring, each, apothem, side } = round(n), a = apothem(R), w = side(R), roof: [number, number][] = [[R + 0.2, top], [1.0, top + 0.26], [0.66, top + 0.5], [0.34, top + 0.62], [0.3, top + 0.66]];
  const drum: Primitive[] = [
    ...ring([[R + 0.06, 0], [R + 0.06, 0.14], [R, 0.16]], () => "base5"), ...ring([[R, 0.12], [R, top]], () => "red5"), ...ring([[R + 0.03, 0.42], [R + 0.05, 0.45], [R + 0.03, 0.5]], () => "cem"),
    ...each((i) => [box("cem", w - 0.05, 0.04, 0.9, 0, -a - 0.005, 0.5), box(i % 3 ? "sky5" : "lit4", w - 0.13, 0.04, 0.8, 0, -a - 0.014, 0.55), box("ind6", 0.025, 0.05, 0.8, 0, -a - 0.02, 0.55), box("ind6", w - 0.13, 0.05, 0.025, 0, -a - 0.02, 1.08)]),
    // the tape
    ...ring([[R + 0.02, 1.5], [R + 0.05, 1.52], [R + 0.05, 1.88], [R + 0.02, 1.9]], () => "shell6C"), ...each((i) => (["-.", "..", "-.", ".-", "--", ".-", "..", "-."][i % 8]).split("").map((c, k) => box("nav6", c === "-" ? 0.19 : 0.08, 0.03, 0.09, (k - 0.5) * 0.23, -apothem(R + 0.05) - 0.005, 1.655))),
    ...ring([[R, top - 0.12], [R + 0.18, top - 0.03], [R + 0.18, top]], () => "brass5"), ...ring(roof, (i, k) => (i + k) % 2 ? "ind6" : "ind6B"), ...ribs(n, roof, "brass5", 2), cyl("brass5", 0.36, 0.08, 0, 0, top + 0.6, 14),
  ];
  // the mast, red and white, its three arms
  const foot = top + 0.62, tip = 5.7, k = (z: number) => 0.27 - (0.2 * (z - foot)) / (tip - foot), legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]], bays = 6, zs = Array.from({ length: bays + 1 }, (_, i) => foot + ((tip - foot) * i) / bays);
  zs.slice(1).forEach((z1, b) => {
    const z0 = zs[b], role = b % 2 ? "shell6C" : "red6", p = ([x, y]: number[], z: number): Vec3 => [x * k(z), y * k(z), z];
    legs.forEach((l, i) => { const m = legs[(i + 1) % 4]; drum.push(rod(p(l, z0), p(l, z1), 0.035, 0.035, role, 5), rod(p(l, z0), p(m, z1), 0.02, 0.02, role, 4), rod(p(l, z1), p(m, z1), 0.022, 0.022, role, 4)); });
  });
  for (const [z, l] of [[3.75, 0.72], [4.4, 0.6], [5.05, 0.48]]) drum.push(beam("brass5", [-l, 0, z], [l, 0, z], 0.07), beam("brass5", [0, -l, z], [0, l, z], 0.07), ...[-l, l].flatMap((d) => [...insulator(d, 0, z + 0.03, 0.8), ...insulator(0, d, z + 0.03, 0.8)]));
  drum.push(ball("cor6", 0, 0, tip + 0.08, 0.11));
  // its wires to the cornice and to the ridge of the hall
  for (const [x, y] of [[-0.72, 0], [0.72, 0], [0, -0.72]]) drum.push(...cable([x, y, 3.93], [x * 1.62, y * 1.62, top + 0.12], 0.12, "cop6D", 0.018));
  drum.push(...cable([0, 0.6, 4.58], [0, 1.5, 3.36], 0.12, "cop6D", 0.018));
  return [...about(drum, C), ...about(portal(0, -0.05, 0.44, 0.8, "brass5"), C - a)];
}
const wire = (): Primitive[] => [...yard("slab6", "brass5"), ...hallRows(RESEARCH5.study5, [1], 0.5), gableY("red5", 1.2, 0.46, 0.58, 1.9, 3.25), ...[-1, 1].map((s) => beam("cem", [s * 1.28, 0.48, 1.86], [0, 0.48, 3.31], 0.09)), ...telegraph()];

/** The cool cellar: a mound of grass, its mouth of stone and its round door, the turret that airs it, the cheeses. */
function cellar(rng: Parameters<Model["parts"][string]>[0]): Primitive[] {
  const mound: [number, number][] = [[1.38, 0], [1.36, 0.42], [1.2, 0.86], [0.9, 1.24], [0.5, 1.48], [0.02, 1.56]], out: Primitive[] = [...yard("cemB", "och6"), ...hallRows(DOCK5, [1], 0.5), ...brickEnd(0.46)];
  out.push(...about(round(18).ring(mound, (i, k) => ["leafB", "leaf", "leafB"][(i + k) % 3]), 0.02), ...about(round(18).ring([[1.45, 0], [1.44, 0.2], [1.36, 0.24]], (i) => i % 2 ? "cem" : "cemB"), 0.02));
  for (let i = 0; i < 46; i++) { const t = rng() * TAU, k = 1 + Math.floor(rng() * 4), [r, z] = mound[k], x = Math.cos(t) * r, y = Math.sin(t) * r; if (y < 0.4 && (y > -0.7 || Math.abs(x) > 0.85)) out.push(rock(["leaf", "leafC", "leafB"][i % 3], x, y, z, 0.13, 0.13, 0.08, rng, 0.25, 0)), i % 5 === 0 && out.push(ball(["yel5", "cem", "rose"][i % 3], x, y, z + 0.09, 0.045)); }
  // the mouth: a ring of dressed stones, the round door of green wood
  const F = -1.26, o = curve(0.86, 0, 1.42, 14), m = curve(0.68, 0, 1.22, 14), D = 0.6;
  out.push(drawn("base5", curve(0.84, 0, 1.4, 14), "y", F + 0.05, -0.5));
  for (let i = 0; i < 14; i++) out.push(drawn(i % 2 ? "cem" : "cemB", [o[i], o[i + 1], m[i + 1], m[i]], "y", F - 0.04, F + 0.14));
  const door = (r: number, t: number, role: string) => rod([0, F + 0.1, D], [0, F - t, D], r, r, role, 20);
  out.push(door(0.56, 0.0, "och6"), door(0.5, 0.03, "gre6"), ...[-0.3, -0.1, 0.1, 0.3].map((x) => box("gre6B", 0.022, 0.02, 2 * Math.sqrt(0.24 - x * x), x, F - 0.035, D - Math.sqrt(0.24 - x * x))), ...[0.38, 0.8].map((z) => box("steel5", 0.86, 0.025, 0.05, 0, F - 0.045, z)), rod([0.24, F, D], [0.24, F - 0.09, D], 0.07, 0.07, "brass5", 8), ball("lit4", 0, F - 0.06, 1.3, 0.08));
  // great wheels of cheese in stacks, a barrel
  for (const [x, y, k] of [[-1.12, -1.06, 4], [1.12, -1.02, 3]]) for (let i = 0; i < k; i++) out.push(cyl(i % 2 ? "yel5" : "och6", 0.21, 0.15, x, y, 0.03 + i * 0.165, 14), cyl("lit6", 0.215, 0.03, x, y, 0.09 + i * 0.165, 14));
  out.push(...barrel(-1.24, -0.62, 0.02, 0.15, 0.36), ...post(1.36, -0.56, 0.8));
  // the turret of the vents: eight sides of brick, louvres, a pointed roof of green, its cheese for a vane
  const { ring, each, apothem, side } = round(8), R = 0.5, z = 2.1, top = 2.72, cap: [number, number][] = [[0.68, top], [0.44, top + 0.24], [0.2, top + 0.7], [0.03, top + 1.0]];
  out.push(...about([
    ...ring([[R, 0.9], [R, z]], (i) => i % 2 ? "red5" : "red5B"), ...ring([[R + 0.07, z - 0.06], [R + 0.07, z + 0.03], [R - 0.06, z + 0.04]], () => "cem"), ...ring([[R - 0.08, z], [R - 0.08, top]], () => "lit4"),
    ...each(() => [box("cem", 0.08, 0.08, top - z, -side(R) / 2, -apothem(R), z), ...[0, 1, 2, 3].map((k) => box("gre6B", side(R) - 0.06, 0.12, 0.025, 0, -apothem(R) + 0.03, z + 0.11 + k * 0.13, 0, 0.6))]),
    ...ring([[R, top - 0.05], [0.67, top - 0.02], [0.68, top + 0.02]], () => "och6"), ...ring(cap, (i, k) => (i + k) % 2 ? "gre6" : "gre6B"), ...ribs(8, cap, "och6"), rod([0, 0, top + 0.96], [0, 0, top + 1.3], 0.025, 0.025, "steel5", 5), rod([0, -0.05, top + 1.4], [0, 0.05, top + 1.4], 0.17, 0.17, "yel5", 3),
  ], 0.12));
  return out;
}

/** The store of stoneware: jars under its ring of arches, a giant jar for its tower. */
function jars(): Primitive[] {
  const n = 12, R = 1.16, top = 1.42, { ring, each, face, apothem } = round(n), a = apothem(R), J = 1.62, skirt: [number, number][] = [[R + 0.2, top + 0.04], [0.98, top + 0.18], [0.74, top + 0.3]];
  const belly: [number, number][] = [[0.52, J], [0.8, J + 0.34], [0.92, J + 0.72], [0.86, J + 1.12], [0.62, J + 1.42], [0.38, J + 1.56], [0.36, J + 1.74], [0.46, J + 1.8]];
  const drum: Primitive[] = [
    ...ring([[R + 0.08, 0], [R + 0.08, 0.14], [R, 0.16]], () => "base5"), ...ring([[R, 0.12], [R, top]], (i) => i % 2 ? "red5" : "red5C"), ...ring([[R, top - 0.16], [R + 0.18, top - 0.02], [R + 0.18, top + 0.05]], () => "cem"),
    ...[-4, -3, -2, -1, 1, 2, 3, 4].flatMap((i) => face(i, [...archN(0, -a - 0.01, 0.42, 0.16, 0.98, "cem", i % 2 ? "nav6" : "lit4", false, 0.05), ...jar(0, -a - 0.08, 0.16, 0.17, ["crate5", "och6B", "cem", "red5D"][(i + 4) % 4], i % 2 ? "gre6" : "och6"), box("cem", 0.5, 0.2, 0.05, 0, -a - 0.06, 0.12)])), ...each(() => [box("cem", 0.1, 0.07, top - 0.2, -0.3, -a - 0.005, 0.12)]),
    ...ring(skirt, (i, k) => (i + k) % 2 ? "zinc5C" : "zinc5"), ...ribs(n, skirt, "zinc5D"), ...ring([[0.74, top + 0.26], [0.62, J], [0.4, J + 0.02]], () => "cem"),
    // the giant jar: brown belly, ivory shoulder, its bands, its ears, its lid
    ...spun(belly, 16, (i, k) => k >= 3 && k < 6 ? (i % 2 ? "cem" : "cemB") : i % 2 ? "red5D" : "crate5D"), ...round(16).ring([[0.9, J + 0.62], [0.95, J + 0.66], [0.95, J + 0.8], [0.9, J + 0.84]], () => "och6"), ...round(16).ring([[0.84, J + 1.14], [0.87, J + 1.17], [0.83, J + 1.22]], () => "gre6"),
    ...[0, 1, 2, 3].flatMap((q) => turned([[0.62, 1.46], [0.98, 1.42], [1.04, 1.12], [0.86, 0.94]].slice(1).map(([x, z], i): Primitive => { const [x0, z0] = [[0.62, 1.46], [0.98, 1.42], [1.04, 1.12]][i]; return rod([x0, 0, J + z0], [x, 0, J + z], 0.075, 0.075, "red5B", 7); }), q * Q)),
    cyl("crate5", 0.5, 0.1, 0, 0, J + 1.78, 16), cyl("och6", 0.42, 0.12, 0, 0, J + 1.88, 16, 0.2), ball("crate5D", 0, 0, J + 2.06, 0.12),
  ];
  return [...yard("cemB", "och6"), ...hallRows(DOCK5, [1], 0.5), ...brickEnd(0.46), ...about(drum, C), ...roller(0, C - a - 0.02, 0.42, 0.72, 0.12), ...jar(-1.2, -1.2, 0.02, 0.2, "red5"), ...jar(1.2, -1.2, 0.02, 0.22, "crate5"), ...jar(0.92, -1.32, 0.02, 0.12, "cem")];
}

export const RESEARCH5_TOWERS: Record<string, Model> = towerModels("tape6", hostsOf(RESEARCH5_KINDS.tape6.tower!, TAPE_HOSTS), { Turn: tape }, [null]);
export const RESEARCH5_ANNEXES: Record<string, Model> = { wire6: head(3, wire) };
export const STORE5_ANNEXES: Record<string, Model> = { ...towerModels("vault6", hostsOf(STORE5_KINDS.vault6.tower!, { dock5: [DOCK5, null] as [Model, null] }), { Turn: vault }, [null]), cellar5: head(3, cellar), jar5: head(3, jars) };
