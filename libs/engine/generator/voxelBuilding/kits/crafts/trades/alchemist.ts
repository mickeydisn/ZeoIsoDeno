/**
 * The alchemist's laboratory (kind alchemist): pale walls nearly all glass, hothouses on a verdigris deck, a round tower
 * under a copper dome that bears a giant flask.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import { type AtelierTrade } from "./walls.ts";
import { turnPrim } from "../../../model/parts.ts";
import { moved } from "../../drawing/hameauOutils.ts";
import { outers } from "../../houses/slimRoofs.ts";
import { arch, FLOOR, glazing, groundFloor, marquee, quoins, storey } from "./industry.ts";

/** The front's cut stone, whitened. */
const pale = (prims: Primitive[]): Primitive[] => prims.map((p) => ({ ...p, role: p.role === "cut" ? "paleStone" : p.role === "cutTop" ? "paleTop" : p.role }));

export const ALCHEMIST: AtelierTrade = {
  kind: "alchemist",
  group: "brick3",
  palette: { verdigris: "#5f9a86", verdigrisDark: "#477a69", paleStone: "#ddd6c2", paleTop: "#f1ebda", labGlass: "#5d8a98", hothouse: "#7fb06a", hothousePale: "#b9dcc0", elixir: "#b05ad8", flaskGlass: "#cfe6e4", copper: "#c8743c", copperDark: "#8f4f2a", tint_alchemist: "#4f7468", alchemistLiquid: "#ff9a2e" },
  goods: () => [
    // a shelf of glass vessels, half of them full of liquid, a stone mortar and its pestle
    box("plank", 0.8, 0.2, 0.05, 0, -0.56, 0.26),
    ...[-0.27, -0.14, -0.01, 0.12].map((x, i) => cyl(i % 2 ? "alchemistLiquid" : "glass", 0.045, 0.14 + (i % 2) * 0.05, x, -0.56, 0.31, 8)),
    { shape: "lathe", sides: 8, role: "cutTop", pos: [0.25, -0.5, 0], profile: [[0.13, 0], [0.15, 0.12], [0.12, 0.2], [0, 0.2]] },
    rod([0.25, -0.5, 0.2], [0.33, -0.44, 0.34], 0.018, 0.018, "woodNew", 4),
  ],
  works: () => [
    // a stone bench with its burner, the copper retort on it and the tube running to the wall
    ...[-0.34, 0.34].map((x) => box("cut", 0.08, 0.1, 0.33, x, -0.56, 0)),
    box("cutTop", 0.78, 0.22, 0.06, 0, -0.56, 0.33),
    cyl("cut", 0.1, 0.1, -0.2, -0.56, 0.39, 8), cyl("copperDark", 0.12, 0.03, -0.2, -0.56, 0.49, 8),
    { shape: "lathe", sides: 10, role: "copper", pos: [0.2, -0.56, 0.39], profile: [[0.1, 0], [0.12, 0.05], [0.13, 0.12], [0.1, 0.18], [0.055, 0.22], [0, 0.25]] },
    rod([0.2, -0.56, 0.62], [0.36, -0.5, 0.66], 0.02, 0.02, "copper", 5),
  ],
  mark: () => [
    // a small flask on a copper plate
    box("copper", 0.2, 0.03, 0.2, 0.25, -0.55, 0.58), box("glass", 0.08, 0.035, 0.08, 0.25, -0.56, 0.66),
  ],
  own: {
    // the laboratory: pale walls nearly all glass, a verdigris deck with its glass house, the round tower under a copper dome
    look: { base: "verdigris", parapet: ["paleStone", "paleTop"], trim: { band: "copper", gutter: "copperDark", ridge: "copperDark" }, cover: (t) => [-0.33, 0, 0.33].flatMap((x) => [box("verdigrisDark", 0.025, 1, 0.015, x, 0, t.z1 + 0.05)]) },
    wall: (how) => pale(groundFloor("cut", how === "blank" ? "window" : how)),
    upper: () => pale(storey("cut", "cutTop", 1.74, glazing(0, FLOOR + 0.12, 0.7, 0.6, "cutTop", -0.53, "labGlass"))),
    open: () => [...pale(groundFloor("cut", "bay")), ...ALCHEMIST.goods(() => 0.5)],
    stall: (rng) => [...pale(groundFloor("cut", "bay")), box("trodden", 0.94, 0.3, 0.02, 0, -0.62, 0), ...ALCHEMIST.works(rng), ...marquee("verdigris")],
    corner: () => pale(quoins("cut", "cutTop", 1.74)),
    feature: () => [
      // the condenser: a copper pipe from the tower down to its boiler
      rod([-0.66, 0.1, 0.4], [-0.66, 0.1, 2.35], 0.045, 0.045, "copper", 7), rod([-0.66, 0.1, 2.35], [-0.3, 0.02, 2.5], 0.045, 0.045, "copper", 7), rock("copper", -0.66, 0.1, 2.35, 0.06, 0.06, 0.06, () => 0.5, 0, 1),
      { shape: "lathe", sides: 10, role: "copper", pos: [-0.68, 0.1, 0], profile: [[0.13, 0], [0.17, 0.12], [0.17, 0.3], [0.09, 0.44], [0, 0.46]] }, cyl("copperDark", 0.18, 0.04, -0.68, 0.1, 0.18, 10),
    ],
    top: (cell, t) => {
      const z = t.z1 + 0.05, out: Primitive[] = [];
      // urns of stone at the outer corners, a balustrade between
      for (const s of outers(t.shape)) out.push(...[-0.3, -0.1, 0.1, 0.3].map((x) => turnPrim(box("labGlass", 0.12, 0.13, 0.1, x, -0.5, t.z1 + 0.06), s)));
      if (cell === 0) {
        const r = 0.36, c = -0.08, h = 0.86;
        out.push({ shape: "lathe", sides: 8, role: "paleStone", phase: Math.PI / 8, pos: [c, c, z], profile: [[r + 0.02, 0], [r, h], [0, h]] });
        for (let s = 0; s < 4; s++) out.push(...moved(pale(arch(0, z + 0.2, 0.24, 0.5, "cutTop", -r + 0.01, "labGlass", 6)).map((p) => turnPrim(p, s)), c, c));
        out.push(cyl("paleTop", r + 0.08, 0.09, c, c, z + h, 12), { shape: "lathe", sides: 12, role: "copper", pos: [c, c, z + h + 0.09], profile: [[r + 0.04, 0], [r + 0.01, 0.18], [r - 0.09, 0.35], [0.14, 0.45], [0, 0.46]] });
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; out.push(rod([c + Math.cos(a) * (r + 0.03), c + Math.sin(a) * (r + 0.03), z + h + 0.1], [c + Math.cos(a) * (r - 0.09), c + Math.sin(a) * (r - 0.09), z + h + 0.46], 0.02, 0.02, "copperDark", 4)); }
        return out;
      }
      if (cell === 7) return out;
      if (cell === 2) return [
        ...out,
        // two great stills side by side, their necks joined
        ...[-0.2, 0.18].flatMap((x): Primitive[] => [cyl("paleStone", 0.17, 0.08, x, 0.02, z, 10), { shape: "lathe", sides: 10, role: "copper", pos: [x, 0.02, z + 0.08], profile: [[0.14, 0], [0.18, 0.1], [0.16, 0.24], [0.06, 0.36], [0.045, 0.5], [0, 0.5]] }, cyl("copperDark", 0.185, 0.03, x, 0.02, z + 0.17, 10)]),
        rod([-0.2, 0.02, z + 0.56], [0.18, 0.02, z + 0.56], 0.04, 0.04, "copper", 7),
      ];
      // the glass house: green behind its panes, ridge across the house on every tile
      const w = 0.32, d = 0.27, y = cell === 1 ? 0.12 : 0.1, h = 0.26;
      out.push(box("paleStone", 2 * w + 0.06, 2 * d + 0.06, 0.07, 0, y, z), box("hothouse", 2 * w, 2 * d, h, 0, y, z + 0.07));
      out.push({ shape: "hull", role: "hothousePale", planes: [[1, 0, 0, w], [-1, 0, 0, w], [0, 1, 0.75, d + y + 0.75 * (z + 0.07 + h)], [0, -1, 0.75, d - y + 0.75 * (z + 0.07 + h)], [0, 0, -1, -(z + 0.07 + h)]] });
      for (const x of [-w, -w / 3, w / 3, w]) out.push(...[-1, 1].flatMap((s) => [box("paleTop", 0.03, 0.03, h, x, y + s * d, z + 0.07), rod([x, y + s * d, z + 0.07 + h], [x, y, z + 0.07 + h + d / 0.75], 0.017, 0.017, "paleTop", 4)]));
      out.push(rod([-w, y, z + 0.07 + h + d / 0.75], [w, y, z + 0.07 + h + d / 0.75], 0.025, 0.025, "copper", 5));
      return out;
    },
    // the great flask on the dome, full of its glowing liquor
    tipAt: [-0.08, -0.08],
    tip: () => [
      cyl("copperDark", 0.15, 0.08, 0, 0, 1.38, 10),
      { shape: "lathe", sides: 12, role: "elixir", pos: [0, 0, 1.4], profile: [[0.1, 0], [0.24, 0.12], [0.27, 0.26], [0.2, 0.4], [0, 0.42]] },
      { shape: "lathe", sides: 12, role: "flaskGlass", pos: [0, 0, 1.4], profile: [[0.205, 0.4], [0.1, 0.5], [0.075, 0.54], [0.075, 0.74], [0.11, 0.77], [0, 0.77]] },
      cyl("wEnd", 0.075, 0.09, 0, 0, 2.16, 8),
    ],
  },
};
