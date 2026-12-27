/**
 * Homes, age 4: "La cité de pierre". Townhouses of honey stone and pale brick, two to four floors, under dark slate and
 * old tiles: stepped gables, a bay window, iron balconies, shops with striped awnings, a passage through the row, a roof
 * terrace, a stair turret, a square with its fountain. Pure.
 */
import { gallery, gateModel, rowRoof, throughWall } from "./homes3.ts";
import { archN, awning, box, bush, chimney, cyl, dormer, flat, flecks, gableWall, type HallStyle, joinedHall, type Model, moved, pane, polar, type Primitive, Q, quoins, type Rng, rock, rod, type Roof, spun, steps, TAU, turned } from "./homesTools.ts";

const H = 1.12, F = 0.86, BAYS = [-0.74, 0, 0.74];
const roof4 = (floors: number, rise: number, k: "slate" | "roofT"): Roof => ({ half: H, z: floors * F + 0.1, rise, eave: 0.1, tiles: [k, `${k}B`, `${k}C`, `${k}B`], line: `${k}D`, ridge: k === "slate" ? "slateC" : `${k}D`, board: "creamB", courses: 7, thick: 0.05 });
const block = (role: string, h: number) => (x0: number, x1: number, y0: number, y1: number): Primitive[] => [box(role, x1 - x0, y1 - y0, h, (x0 + x1) / 2, (y0 + y1) / 2, 0)];
const mid = (a: number, b: number) => (a + b) / 2;

/** The plinth, the band of stone at each floor, the cornice. */
const bands = (x0: number, x1: number, floors: number, plinth: string, band: string): Primitive[] => [box(plinth, x1 - x0 + 0.06, 0.1, 0.16, mid(x0, x1), -H, 0), ...Array.from({ length: floors - 1 }, (_, i) => box(band, x1 - x0 + 0.08, 0.1, 0.06, mid(x0, x1), -H, (i + 1) * F)), box(band, x1 - x0 + 0.1, 0.14, 0.1, mid(x0, x1), -H, floors * F)];

/** A shop at street level: a painted front with its window, what it sells, a striped awning. */
function shop(x: number, paint: string, stripes: [string, string], goods: string[]): Primitive[] {
  const y = -H;
  return [
    box(paint, 0.66, 0.07, 0.76, x, y - 0.015, 0.02), box("lit", 0.52, 0.07, 0.38, x, y - 0.025, 0.26), box(paint, 0.025, 0.08, 0.38, x, y - 0.03, 0.26), box("cream", 0.6, 0.08, 0.1, x, y - 0.03, 0.68), ...awning(x, y - 0.04, 0.72, 0.7, stripes),
    box("wood", 0.58, 0.2, 0.05, x, y - 0.16, 0.2), ...[-0.22, 0.22].map((d) => box("woodD", 0.05, 0.16, 0.2, x + d, y - 0.16, 0)), ...goods.map((g, i) => rock(g, x - 0.22 + (i * 0.44) / (goods.length - 1), y - 0.17, 0.29, 0.065, 0.065, 0.055, () => 0.5, 0.1, 0)),
  ];
}
const door4 = (paint: string, ring = "cream"): Primitive[] => [...archN(0, -H - 0.02, 0.42, 0, 0.8, ring, paint, false, 0.05), box(ring, 0.03, 0.06, 0.56, 0, -H - 0.055, 0.04), rock("gold", 0.07, -H - 0.09, 0.36, 0.022, 0.022, 0.022, () => 0.5, 0, 0), box("creamB", 0.7, 0.34, 0.07, 0, -H - 0.17, 0), box("creamB", 0.56, 0.18, 0.06, 0, -H - 0.1, 0.07)];
/** A balcony of iron with its plants. */
const balcony = (x: number, z: number, w: number, y = -H): Primitive[] => [box("creamB", w, 0.3, 0.06, x, y - 0.14, z - 0.06), ...[-w / 2 + 0.1, w / 2 - 0.1].map((d) => box("creamB", 0.07, 0.2, 0.12, x + d, y - 0.08, z - 0.17)), box("iron", w, 0.025, 0.03, x, y - 0.28, z + 0.26), ...[-1, 1].map((s) => box("iron", 0.025, 0.28, 0.03, x + s * (w / 2 - 0.01), y - 0.14, z + 0.26)), ...Array.from({ length: Math.round(w / 0.09) + 1 }, (_, i) => box("iron", 0.014, 0.018, 0.27, x - w / 2 + 0.01 + (i * (w - 0.02)) / Math.round(w / 0.09), y - 0.28, z)), ...[-w / 3, w / 3].map((d) => rock(d < 0 ? "leafC" : "rose", x + d, y - 0.24, z + 0.1, 0.07, 0.06, 0.09, () => 0.5, 0.2, 0))];

// ---------- two floors, honey stone and old tiles ----------
const LOW = roof4(2, 1.05, "roofT");
const low: HallStyle = {
  roof: LOW, body: block("honey", 2 * F + 0.08),
  wall: (x0, x1, door, gable) => [
    ...bands(x0, x1, 2, "honeyD", "cream"), ...flecks(["honeyB", "honeyC", "cream"], x0, x1, -H - 0.004, 0.24, 1.6, 12), ...(x0 > -1.2 ? quoins(-H + 0.03, -H + 0.03, 0.16, 1.5, "cream", "creamB") : []),
    ...(door ? [...door4("green"), ...shop(-0.74, "green", ["cream", "greenB"], ["red", "mustard", "leafC", "ochre"]), ...pane(0.74, -H, 0.34, { w: 0.3, h: 0.4, frame: "cream", shutter: "green", flowers: true })] : BAYS.flatMap((x) => pane(x, -H, 0.34, { w: 0.28, h: 0.4, frame: "cream", shutter: "green" }))),
    ...BAYS.flatMap((x) => pane(x, -H, F + 0.2, { w: 0.28, h: 0.42, frame: "cream", shutter: "green", flowers: !x || gable, lit: x > 0.5 })),
    ...(gable ? [gableWall("honey", H, LOW.z, LOW.rise, -H, 0.12), ...pane(0, -H, LOW.z + 0.2, { w: 0.26, h: 0.36, frame: "cream", arch: true, lit: true })] : [-0.8, 0.8].flatMap((x) => dormer(x, LOW, "honey", "cream", 0.4, 0.34))),
  ],
  crown: (part) => part !== "Fork" ? chimney(0.16, 0.85, 2.55, 0.7) : [],
};

// ---------- three floors, pale brick, stepped gables ----------
const STEP = roof4(3, 1.3, "slate");
/** The bay window of two floors, on its corbels, under a small lead roof. */
const bay = (z: number, floors: number): Primitive[] => {
  const y = -H - 0.14, h = floors * F - 0.12, out: Primitive[] = [box("cream", 0.66, 0.3, h, 0, y, z), box("creamB", 0.5, 0.2, 0.1, 0, y + 0.05, z - 0.1), box("creamB", 0.34, 0.12, 0.09, 0, y + 0.08, z - 0.18), box("slateC", 0.76, 0.38, 0.06, 0, y, z + h), box("slate", 0.6, 0.28, 0.07, 0, y + 0.03, z + h + 0.06)];
  for (let i = 0; i < floors; i++) out.push(...[-0.15, 0.15].flatMap((x) => pane(x, y - 0.15, z + 0.14 + i * F, { w: 0.22, h: 0.46, frame: "creamB", lit: (i + (x > 0 ? 1 : 0)) % 2 === 0 })), box("blue", 0.6, 0.02, 0.07, 0, y - 0.155, z + 0.01 + i * F));
  return out;
};
const stepped: HallStyle = {
  roof: STEP, body: block("rosy", 3 * F + 0.08),
  wall: (x0, x1, door, gable) => [
    ...bands(x0, x1, 3, "honeyD", "cream"), ...flecks(["rosyB", "rosyC", "rosyB"], x0, x1, -H - 0.004, 0.24, 2.5, 26, 0.15, 0.05), ...(x0 > -1.2 ? quoins(-H + 0.03, -H + 0.03, 0.16, 2.4, "cream", "creamB") : []),
    ...(door ? [...door4("wine"), ...shop(0.74, "wine", ["cream", "mustard"], ["rosyC", "straw", "cut", "straw"]), ...pane(-0.74, -H, 0.32, { w: 0.3, h: 0.42, frame: "cream", arch: true })] : BAYS.flatMap((x) => pane(x, -H, 0.32, { w: 0.28, h: 0.42, frame: "cream", arch: true, lit: !x }))),
    ...[1, 2].flatMap((f) => BAYS.filter((x) => x || !gable).flatMap((x) => pane(x, -H, f * F + 0.2, { w: 0.28, h: 0.46, frame: "cream", arch: f === 2, lit: f === 1 && x < 0, flowers: f === 1 && !gable }))),
    ...(gable ? [...bay(F + 0.06, 2), ...steps("rosy", "cream", H, STEP.z - 0.02, STEP.rise, -H - 0.02, 6), ...pane(0, -H - 0.11, STEP.z + 0.34, { w: 0.24, h: 0.42, frame: "cream", arch: true, lit: true }), rod([0, -H - 0.1, STEP.z + 1.0], [0, -H - 0.14, STEP.z + 1.0], 0.1, 0.1, "cream", 12)] : dormer(0, STEP, "cream", "creamB", 0.5, 0.42, true)),
  ],
  crown: (part) => part !== "Fork" ? [...chimney(0.16, 0.85, STEP.z + 0.75, 0.85, "rosyB", "creamB", 3)] : [],
};

// ---------- four floors, cream stone, balconies ----------
const TALL = roof4(4, 1.36, "slate");
const tall: HallStyle = {
  roof: { ...TALL, eave: 0.13 }, body: block("honeyB", 4 * F + 0.08),
  wall: (x0, x1, door, gable) => [
    ...bands(x0, x1, 4, "honeyD", "cream"), box("cream", x1 - x0 + 0.02, 0.07, F - 0.16, mid(x0, x1), -H + 0.02, 0.16), ...[0.32, 0.48, 0.64].map((z) => box("honeyC", x1 - x0 + 0.03, 0.08, 0.018, mid(x0, x1), -H + 0.02, z)), ...flecks(["honey", "honeyC", "honey"], x0, x1, -H - 0.004, 1.0, 3.3, 20), ...(x0 > -1.2 ? quoins(-H + 0.03, -H + 0.03, F + 0.06, 2.55, "cream", "creamB") : []),
    ...(door ? [...door4("blue"), ...[-0.74, 0.74].flatMap((x) => shop(x, "blue", ["cream", "wine"], x < 0 ? ["blue", "mustard", "wine"] : ["ivory", "rose", "ivory", "yellow"]))] : BAYS.flatMap((x) => pane(x, -H, 0.32, { w: 0.34, h: 0.4, frame: "creamB", arch: true, lit: x < 0 }))),
    ...[1, 2, 3].flatMap((f) => BAYS.flatMap((x) => pane(x, -H, f * F + 0.16, { w: 0.28, h: f === 3 ? 0.42 : 0.52, frame: "cream", shutter: "blue", lit: (f * 2 + Math.round(x * 2)) % 5 === 0 }))),
    ...balcony(0, F + 0.12, 2.05), ...balcony(0, 2 * F + 0.12, 0.62), ...(gable ? [gableWall("honeyB", H, TALL.z, TALL.rise, -H, 0.12), ...[-0.3, 0.3].flatMap((x) => pane(x, -H, TALL.z + 0.18, { w: 0.22, h: 0.38, frame: "cream", arch: true, lit: x > 0 })), rod([0, -H, TALL.z + 0.86], [0, -H - 0.05, TALL.z + 0.86], 0.13, 0.13, "cream", 14), rod([0, -H - 0.02, TALL.z + 0.86], [0, -H - 0.06, TALL.z + 0.86], 0.085, 0.085, "glass", 12)] : [-0.8, 0, 0.8].flatMap((x) => dormer(x, TALL, "cream", "creamB", 0.38, 0.4, !x))),
  ],
  crown: (part) => part !== "Fork" ? [...chimney(0.16, 0.9, TALL.z + 0.8, 0.8, "honeyC", "cream", 3), ...(part === "Lone" ? chimney(-0.16, -0.85, TALL.z + 0.8, 0.7, "honeyC", "cream") : [])] : [],
};

// ---------- the passage, the terrace, the turret ----------
/** Over the arch, two floors of rooms; the street goes through. Laid as a hall Line. */
function passage4(): Primitive[] {
  const h = 3 * F + 0.1, out: Primitive[] = [box("sett", 2.7, 1.2, 0.02, 0, 0, 0), ...Array.from({ length: 30 }, (_, i) => box(["settB", "settC", "settD"][i % 3], 0.18, 0.13, 0.012, -1.2 + ((i * 0.618) % 1) * 2.4, -0.5 + ((i * 0.381) % 1), 0.018))];
  for (const s of [-1, 1]) out.push(box("rosy", 2.2, 0.86, h, 0, s * 1.07, 0));
  out.push(box("rosy", 2.2, 1.4, h - 1.3, 0, 0, 1.3), box("creamB", 2.2, 1.3, 0.05, 0, 0, 1.26));
  const wall = [
    ...throughWall(-1.5, 1.5, -H, h, 1.16, 1.22, "rosy", "cream"), box("honeyD", 0.86, 0.06, 0.16, -1.07, -H - 0.01, 0), box("honeyD", 0.86, 0.06, 0.16, 1.07, -H - 0.01, 0), ...flecks(["rosyB", "rosyC"], -1.5, 1.5, -H - 0.004, 1.5, 2.5, 14, 0.15, 0.05), box("cream", 3.02, 0.08, 0.06, 0, -H, 1.42), box("cream", 3.02, 0.14, 0.1, 0, -H, 3 * F),
    ...[-1.06, 1.06].flatMap((x) => pane(x, -H, 0.36, { w: 0.24, h: 0.42, frame: "cream", shutter: "green" })), ...[-0.94, -0.32, 0.32, 0.94].flatMap((x, i) => pane(x, -H, 1.7, { w: 0.26, h: 0.56, frame: "cream", arch: true, lit: i % 3 === 0, flowers: true })),
    rod([0, -H, 1.36], [0, -H - 0.28, 1.36], 0.014, 0.014, "iron", 5), box("lit", 0.12, 0.12, 0.16, 0, -H - 0.28, 1.14), box("iron", 0.16, 0.16, 0.03, 0, -H - 0.28, 1.3), ...dormer(-0.62, STEP, "cream", "creamB", 0.42, 0.4), ...dormer(0.62, STEP, "cream", "creamB", 0.42, 0.4, true),
  ];
  return [...out, ...turned(wall, Q), ...turned(wall, 3 * Q), ...rowRoof(STEP, "rosy", (r) => overlook(3, r)), box("cream", 0.34, 0.34, 0.24, 0, 0, STEP.z + STEP.rise - 0.1), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box("cream", 0.05, 0.05, 0.26, a * 0.13, b * 0.13, STEP.z + STEP.rise + 0.14))), cyl("gold", 0.08, 0.13, 0, 0, STEP.z + STEP.rise + 0.2, 8, 0.04), ...spun([[0.27, STEP.z + STEP.rise + 0.4], [0.02, STEP.z + STEP.rise + 0.86]], 4, () => "slateC", 0, 0, Q / 2)];
}
const gate: HallStyle = { ...stepped, wall: (x0, x1, door, gable) => [...stepped.wall(x0, x1, false, gable), ...(door ? [...archN(0, -H - 0.05, 0.86, 0, 0.84, "cream", "woodD", false, 0.07), box("iron", 0.03, 0.08, 0.6, 0, -H - 0.1, 0.05)] : [])] };

/** One floor of arcades whose roof is lived on: a balustrade, a pergola, tables and pots. */
function terrace(open: boolean[]): Primitive[] {
  const [n, e, s, w] = open, x0 = w ? -1.5 : -H, x1 = e ? 1.5 : H, y0 = n ? -1.5 : -H, y1 = s ? 1.5 : H, z = F + 0.14, out: Primitive[] = [box("honey", x1 - x0, y1 - y0, z, mid(x0, x1), mid(y0, y1), 0), box("creamB", x1 - x0 + 0.12, y1 - y0 + 0.12, 0.07, mid(x0, x1), mid(y0, y1), z - 0.02), box("rosyC", x1 - x0 - 0.12, y1 - y0 - 0.12, 0.012, mid(x0, x1), mid(y0, y1), z + 0.05)];
  for (let i = 0; i < 24; i++) out.push(box(i % 2 ? "rosy" : "creamB", 0.24, 0.24, 0.008, -0.94 + (i % 6) * 0.375, -0.7 + Math.floor(i / 6) * 0.47, z + 0.058));
  for (let d = 0; d < 4; d++) {
    if (open[d]) continue;
    const a = open[(d + 3) % 4] ? -1.5 : -H, b = open[(d + 1) % 4] ? 1.5 : H, y = -H, side: Primitive[] = [box("honeyD", b - a + 0.06, 0.1, 0.16, mid(a, b), y, 0)];
    for (const x of BAYS) side.push(...(x || d ? [...archN(x, y, 0.46, 0.06, 0.74, "cream", d % 3 ? "lit" : "glass", false, 0.04), box("cream", 0.02, 0.06, 0.6, x, y - 0.04, 0.08)] : door4("mustard")), box("cream", 0.12, 0.07, 0.8, x + 0.37, y, 0.06));
    side.push(box("cream", b - a + 0.06, 0.1, 0.06, mid(a, b), y - 0.02, z + 0.31), ...Array.from({ length: Math.round((b - a) / 0.15) }, (_, i, ) => cyl("cream", 0.032, 0.27, a + 0.08 + i * 0.15, y - 0.02, z + 0.05, 6, 0.024)), ...[a, b].map((x) => box("cream", 0.14, 0.14, 0.42, Math.sign(x) * (Math.abs(x) - 0.03), y, z)), ...[-0.55, 0.5].map((x, i) => rock(i ? "rose" : "leafC", x, y - 0.06, z + 0.36, 0.17, 0.09, 0.08, () => 0.5, 0.25, 0)));
    out.push(...turned(side, d * Q));
  }
  // each in its own row: a table under a sunshade, another table and its pots, the pergola at the back
  for (const [a, b] of [[-0.8, 0.6], [0.8, 0.6], [-0.8, 1.1], [0.8, 1.1]]) out.push(box("wood", 0.07, 0.07, 0.86, a, b, z + 0.05));
  for (let i = 0; i < 8; i++) out.push(box("wood", 0.05, 0.76, 0.05, -0.85 + i * 0.243, 0.9, z + 0.92));
  for (let i = 0; i < 9; i++) out.push(rock(i % 3 ? "leaf" : "leafC", -0.75 + ((i * 0.618) % 1) * 1.5, 0.66 + ((i * 0.381) % 1) * 0.46, z + 1.0, 0.19, 0.16, 0.07, () => 0.3 + i * 0.05, 0.25, 0));
  return [...out, box("wood", 0.9, 0.34, 0.04, 0, 0.85, z + 0.3), box("woodD", 0.7, 0.08, 0.26, 0, 0.85, z + 0.05), ...moved(sunshade("mustard", "cream", 0.38), -0.4, -0.88, z + 0.05), ...jarPlant(0.78, -0.72, z + 0.05), ...jarPlant(0.48, -0.86, z + 0.05), ...moved(sunshade("wine", "cream", 0.4), 0.42, 0, z + 0.05), ...jarPlant(-0.86, 0.16, z + 0.05), ...jarPlant(-0.72, -0.14, z + 0.05)];
}
const jarPlant = (x: number, y: number, z = 0): Primitive[] => [cyl("clay", 0.09, 0.18, x, y, z, 9, 0.13), rock("leaf", x, y, z + 0.33, 0.17, 0.17, 0.18, () => 0.45, 0.2, 1)];
/** A round table, two stools, a parasol of eight slices. */
const sunshade = (a: string, b: string, r = 0.46): Primitive[] => [cyl("cream", 0.2, 0.03, 0, 0, 0.27, 12), rod([0, 0, 0], [0, 0, 0.92], 0.018, 0.018, "wood", 6), ...spun([[r, 0.78], [0.02, 1.0]], 8, (i) => i % 2 ? a : b), ...spun([[r, 0.72], [r, 0.79]], 8, (i) => i % 2 ? a : b), ...[0.6, 2.7, 4.6].flatMap((t) => { const [x, y] = polar(r - 0.13, t); return [cyl("wine", 0.08, 0.025, x, y, 0.18, 9), rod([x, y, 0], [x, y, 0.18], 0.02, 0.02, "iron", 5)]; })];

/** The stair turret at a corner: round, its windows climb, a slate cone. */
function turret4(rng: Rng): Primitive[] {
  const n = 14, r = 0.7, top = 3.1, out: Primitive[] = [flat("settC", 0.95, 0, 0.03, 16), ...spun([[r + 0.07, 0.02], [r + 0.05, 0.2]], n, () => "honeyD"), ...spun([[r, 0.18], [r, 1.1], [r, 2.0], [r, top]], n, (i, k) => (i * 5 + k * 3) % 4 ? "honey" : "honeyC")];
  for (const z of [0.98, 2.02]) out.push(...spun([[r + 0.05, z], [r + 0.05, z + 0.06]], n, () => "cream"));
  out.push(...spun([[r + 0.02, top - 0.12], [r + 0.13, top], [r + 0.13, top + 0.06]], n, () => "cream"), ...spun([[r + 0.2, top + 0.04], [0.62, top + 0.42], [0.3, top + 1.1], [0.02, top + 1.8]], n, (i, k) => (i + k) % 2 ? "slate" : "slateC"));
  for (let i = 0; i < 9; i++) out.push(...turned(pane(0, -r + 0.015, 0.42 + i * 0.29, { w: 0.17, h: 0.36, frame: "cream", arch: true, lit: i % 3 === 0 }), 0.5 + i * 0.84 + (i === 0 ? 0.3 : 0)));
  return [...out, rock("gold", 0, 0, top + 1.83, 0.06, 0.06, 0.07, rng, 0, 1), rod([0, 0, top + 1.8], [0, 0, top + 2.12], 0.014, 0.014, "gold", 5), box("gold", 0.2, 0.015, 0.09, 0.1, 0, top + 2.0), ...moved(door4("wine"), 0, H - r - 0.03)];
}

// ---------- the ground between them ----------
/** The bare wall over a lower neighbour: its bands go on, small windows look over the roofs. */
const overlook = (floors: number, r: Roof): Primitive[] => [...Array.from({ length: Math.max(0, floors - 1) }, (_, i) => box("cream", H * 2 + 0.04, 0.03, 0.06, 0, -1.505, (i + 1) * F)), box("cream", H * 2 + 0.06, 0.04, 0.09, 0, -1.505, floors * F), ...pane(0, -1.5, r.z + 0.3, { w: 0.2, h: 0.32, frame: "cream", arch: true }), ...(floors > 2 ? [-0.8, 0.8].flatMap((x) => pane(x, -1.5, (floors - 1) * F + 0.46, { w: 0.2, h: 0.28, frame: "cream", lit: x < 0 && floors > 3 })) : [])];
/** The square: rings of setts, a fountain of two basins, lime trees, benches. */
function square(rng: Rng): Primitive[] {
  const out: Primitive[] = [flat("settD", 2.5, 0, 0.01, 30)];
  for (let k = 0; k < 8; k++) { const r = 0.95 + k * 0.2, n = Math.round(r * 13); for (let i = 0; i < n; i++) { const a = ((i + (k % 2) / 2) / n) * TAU, [x, y] = polar(r, a); if (k < 7 || rng() < 0.7) out.push(box(k === 3 ? "cream" : ["sett", "settB", "settC"][Math.floor(rng() * 3)], 0.17, (TAU * r) / n - 0.03, 0.014, x, y, 0.008, a)); } }
  out.push(...spun([[0.86, 0], [0.9, 0.3]], 16, (i) => i % 2 ? "cream" : "creamB"), ...spun([[0.95, 0.28], [0.95, 0.36], [0.76, 0.36], [0.76, 0.26]], 16, () => "cream"), cyl("water", 0.78, 0.01, 0, 0, 0.29, 16), cyl("waterB", 0.45, 0.008, 0, 0, 0.3, 14), ...spun([[0.16, 0.28], [0.1, 0.5], [0.12, 0.74], [0.4, 0.86], [0.42, 0.92]], 12, (i) => i % 2 ? "cream" : "creamB"), cyl("waterB", 0.36, 0.01, 0, 0, 0.9, 12), ...spun([[0.09, 0.9], [0.06, 1.1], [0.1, 1.2], [0.02, 1.36]], 9, () => "creamB"), rock("gold", 0, 0, 1.38, 0.05, 0.05, 0.06, rng, 0, 0));
  for (let i = 0; i < 8; i++) { const [x, y] = polar(0.4, i * 0.785 + 0.2), [u, v] = polar(0.55, i * 0.785 + 0.2); out.push(rod([x, y, 0.92], [u, v, 0.32], 0.014, 0.022, "waterB", 5)); }
  for (const a of [0.785, 2.356, 3.927]) {
    const [x, y] = polar(2.02, a);
    out.push(...spun([[0.32, 0], [0.32, 0.12]], 10, () => "creamB", x, y), cyl("soil", 0.27, 0.02, x, y, 0.1, 10), rod([x, y, 0.1], [x, y, 0.85], 0.055, 0.045, "bark", 7), rock("leaf", x, y, 1.12, 0.4, 0.4, 0.38, rng, 0.12, 1), rock("leafC", x - 0.12, y - 0.1, 1.32, 0.23, 0.23, 0.2, rng, 0.12, 1));
  }
  for (const a of [0, 1.57, 3.14]) out.push(...moved(turned([box("wood", 0.7, 0.2, 0.05, 0, 0, 0.21), box("wood", 0.7, 0.04, 0.16, 0, 0.11, 0.32), ...[-0.26, 0.26].map((x) => box("iron", 0.05, 0.2, 0.32, x, 0.04, 0))], a - Q), ...polar(1.95, a)));
  return out;
}
/** The tables of an inn under their parasols. */
const cafe = (rng: Rng): Primitive[] => [...Array.from({ length: 34 }, (_, i) => box(["sett", "settC", "settB"][i % 3], 0.27, 0.27, 0.014, -0.75 + (i % 6) * 0.3 + (rng() - 0.5) * 0.03, -0.75 + Math.floor(i / 6) * 0.3, 0, (rng() - 0.5) * 0.15)), ...moved(sunshade("wine", "cream"), -0.42, -0.35), ...moved(sunshade("greenB", "cream"), 0.45, 0.02), ...moved(sunshade("mustard", "cream"), -0.38, 0.55), ...jarPlant(0.7, -0.68), ...jarPlant(0.78, 0.76)];
/** A small garden: clipped shapes, roses on an arch, a stone bench; its edge is flowers. */
function garden(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (const [x, y, r] of [[-0.42, 0.42, 0.42], [0.46, 0.36, 0.36], [-0.44, -0.42, 0.34], [0.44, -0.46, 0.32]]) {
    out.push(...spun([[r + 0.04, 0], [r, 0.08]], 11, () => "creamB", x, y), cyl("soil", r - 0.03, 0.03, x, y, 0.06, 11));
    for (let i = 0; i < 9; i++) { const [u, v] = polar(r * 0.68, i * 0.7); out.push(rock(i % 2 ? "leaf" : "leafC", x + u, y + v, 0.13, 0.1, 0.1, 0.09, rng, 0.2, 0), rock(["rose", "ivory", "yellow", "red"][(i + Math.round(r * 50)) % 4], x + u, y + v, 0.23, 0.05, 0.05, 0.05, rng, 0.1, 0)); }
    out.push(cyl("bark", 0.03, 0.3, x, y, 0.08, 6), rock(r > 0.35 ? "hedge" : "hedgeB", x, y, 0.55 + (r > 0.4 ? 0.1 : 0), 0.2, 0.2, r > 0.4 ? 0.36 : 0.2, rng, 0.06, 1));
  }
  for (let i = 0; i < 7; i++) out.push(box(["settC", "sett"][i % 2], 0.24, 0.22, 0.016, Math.sin(i) * 0.05, -0.85 + i * 0.28, 0, rng()));
  return [...out, box("cream", 0.5, 0.18, 0.06, 0, 0.88, 0.2), ...[-0.18, 0.18].map((x) => box("creamB", 0.08, 0.16, 0.2, x, 0.88, 0))];
}

const lamp = (): Primitive[] => [cyl("creamB", 0.13, 0.1, 0, 0, 0, 8), rod([0, 0, 0], [0, 0, 1.3], 0.035, 0.026, "iron", 7), cyl("iron", 0.06, 0.05, 0, 0, 0.45, 7), cyl("lit", 0.07, 0.2, 0, 0, 1.3, 6, 0.1), cyl("iron", 0.13, 0.09, 0, 0, 1.5, 6, 0.02)];
/** A wall fountain: a carved post under a slate cap, a gilded lion mouth, a round stone basin. */
const pump = (rng: Rng): Primitive[] => [
  box("creamB", 0.46, 0.2, 0.09, 0, 0.22, 0), box("honey", 0.36, 0.14, 0.66, 0, 0.23, 0.09), ...[-0.18, 0.18].map((x) => box("cream", 0.07, 0.18, 0.54, x, 0.23, 0.09)),
  box("cream", 0.48, 0.23, 0.06, 0, 0.23, 0.63), box("creamB", 0.52, 0.26, 0.04, 0, 0.23, 0.69), ...spun([[0.33, 0.73], [0.06, 0.93]], 4, (i) => i % 2 ? "slate" : "slateC", 0, 0.23, Q / 2), rock("gold", 0, 0.23, 0.96, 0.04, 0.04, 0.05, () => 0.5, 0, 1),
  // the lion mask and its water
  box("cream", 0.24, 0.03, 0.24, 0, 0.15, 0.36), rock("mustard", 0, 0.14, 0.49, 0.1, 0.05, 0.1, () => 0.5, 0.15, 1), rock("gold", 0, 0.105, 0.48, 0.062, 0.04, 0.062, () => 0.5, 0, 1), ...[-0.028, 0.028].map((x) => box("iron", 0.018, 0.015, 0.018, x, 0.062, 0.495)),
  rod([0, 0.09, 0.45], [0, 0.0, 0.42], 0.022, 0.018, "gold", 6), rod([0, 0.0, 0.42], [0, -0.07, 0.34], 0.018, 0.02, "waterB", 6), rod([0, -0.07, 0.34], [0, -0.1, 0.19], 0.02, 0.028, "waterB", 6),
  // the back of the post
  box("cream", 0.22, 0.025, 0.3, 0, 0.307, 0.24), rock("wine", 0, 0.32, 0.4, 0.07, 0.025, 0.09, () => 0.5, 0, 1), box("gold", 0.03, 0.02, 0.08, 0, 0.345, 0.36),
  // the round basin
  ...spun([[0.22, 0], [0.25, 0.04], [0.23, 0.07], [0.29, 0.19]], 12, (i) => i % 2 ? "cream" : "creamB", 0, -0.09), ...spun([[0.29, 0.19], [0.31, 0.21], [0.29, 0.245], [0.23, 0.245], [0.23, 0.17]], 12, () => "cream", 0, -0.09),
  flat("water", 0.232, 0.18, 0.02, 12, 0, -0.09), flat("waterB", 0.07, 0.2, 0.006, 9, 0, -0.1),
  ...jarPlant(-0.31, 0.19), rock("rose", -0.33, 0.14, 0.47, 0.06, 0.06, 0.05, rng, 0, 0), rock("yellow", -0.27, 0.23, 0.5, 0.05, 0.05, 0.05, rng, 0, 0), ...bush(0.27, 0.2, 0, 0.11, rng)];
const bench4 = (rng: Rng): Primitive[] => [box("wood", 0.7, 0.2, 0.05, 0, 0.12, 0.21), box("wood", 0.7, 0.04, 0.16, 0, 0.23, 0.32), ...[-0.26, 0.26].map((x) => box("iron", 0.05, 0.2, 0.3, x, 0.15, 0)), ...jarPlant(-0.34, -0.22), rock("rose", -0.3, -0.25, 0.42, 0.06, 0.06, 0.05, rng, 0, 0)];
const sign = (): Primitive[] => [box("creamB", 0.5, 0.4, 0.12, 0, 0, 0), box("honey", 0.36, 0.26, 0.86, 0, 0, 0.12), box("cream", 0.46, 0.36, 0.07, 0, 0, 0.98), ...spun([[0.26, 1.05], [0.03, 1.28]], 4, () => "slate", 0, 0, Q / 2), box("wine", 0.24, 0.03, 0.36, 0, -0.14, 0.46), gableWall("cream", 0.08, 0.66, 0.08, -0.17, 0.02), box("cream", 0.12, 0.03, 0.12, 0, -0.155, 0.55)];
const plants: Model = { w: 1, d: 1, parts: {
  A: (r) => [rock("hedge", 0, 0, 0.17, 0.26, 0.24, 0.2, r, 0.08, 1), rock("hedgeB", 0.22, 0.12, 0.1, 0.15, 0.15, 0.13, r, 0.08, 1)], B: (r) => [...jarPlant(-0.12, 0.08), cyl("clay", 0.08, 0.13, 0.2, -0.1, 0, 9, 0.11), rock("rose", 0.2, -0.1, 0.2, 0.13, 0.13, 0.11, r, 0.2, 0)],
  C: (r) => Array.from({ length: 10 }, (_, i) => { const [x, y] = polar(0.09 + (i % 3) * 0.1, i * 1.7); return [rock("leaf", x, y, 0.07, 0.09, 0.09, 0.08, r, 0.2, 0), rock(["rose", "ivory", "yellow"][i % 3], x, y, 0.18, 0.05, 0.05, 0.05, r, 0.1, 0)]; }).flat(),
} };

const one = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => ({ w, d, parts: { Lone: draw } });
const TERRACES: Record<string, boolean[]> = { Lone: [false, false, false, false], End: [false, false, true, false], Line: [true, false, true, false], Turn: [false, true, true, false], Fork: [true, true, true, false] };
export const HOMES4: Record<string, Model> = {
  town4: joinedHall(low, "honey", (r) => overlook(2, r)), step4: joinedHall(stepped, "rosy", (r) => overlook(3, r)), tall4: joinedHall(tall, "honeyB", (r) => overlook(4, r)), gate4: gateModel(gate, "rosy", passage4, (r) => overlook(3, r)), terrace4: { w: 3, d: 3, parts: Object.fromEntries(Object.entries(TERRACES).map(([k, o]) => [k, () => terrace(o)])) },
  gallery4: gallery("roofT", "cream", "settC"), turret4: one(2, 2, turret4), square: one(5, 5, square), cafe4: one(2, 2, cafe), garden4: one(2, 2, garden), sign4: one(1, 1, sign), thing4: { w: 1, d: 1, parts: { A: lamp, B: pump, C: bench4 } }, plants4: plants,
};
