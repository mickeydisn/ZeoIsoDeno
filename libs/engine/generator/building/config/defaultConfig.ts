import type { BuildingConfig } from "../types.ts";
import { createTile } from "./tileFactory.ts";

const X = { color: "#5c6b7a", empty: true, layer: "X" };
const F = { color: "#9fbf63", layer: "F" };
const ZERO = { color: "#808080", isFrise: true, empty: true, layer: "0" };
const FP = { color: "#d8b97f", isFrise: true, layer: "FP" };
const CL = { color: "#5aa0d6", isFrise: true, layer: "CL" };

/** The config loaded when the editor opens. */
export function createDefaultConfig(): BuildingConfig {
  return {
    id: "lab_border_a",
    name: "Lab Border",
    description:
      "A laboratory with border walls, fence, and corridor sections.",
    version: 3,
    phases: [
      { kind: "grow", count: 47, target: "CL", bias: "radial", targetFirst: false },
      { kind: "grow", count: 143, target: "X", bias: "radial", targetFirst: false },
      { kind: "close", maxSteps: 300, select: "nearestToNull" },
    ],
    // Derived by normalizeConfig (sum of grow counts / close steps).
    growLoopCount: 190,
    endLoopMax: 300,
    // Derived by normalizeConfig (edge weights for the game engine).
    faceLinkWeight: {},
    edgeFactor: {
      X: 0,
      F_out: 1,
      F_l: 1,
      F_r: 1,
      F_in: 1,
      FP_out: 1,
      FP_r: 1,
      FP_l: 1,
      FP_in: 1,
      CL_outD: 1,
      CL_out: 1,
      CL_r: 1,
      CL_l: 1,
      CL_in: 1,
      "0_all": 1,
    },
    faceLinks: [
      ["X", "X"],
      ["X", "F_out"],
      ["F_l", "F_r"],
      ["F_in", "FP_out"],
      ["FP_l", "FP_r"],
      ["FP_in", "CL_out"],
      ["FP_in", "CL_outD"],
      ["CL_in", "CL_in"],
      ["F_in", "0_all"],
      ["0_all", "0_all"],
      ["0_all", "FP_out"],
      ["FP_in", "0_all"],
      ["0_all", "CL_outD"],
    ],
    startTileOptions: [],
    listTileOptions: [],
    listFaceKey: [
      createTile(["X", null, null, null], X),
      createTile(["X", "X", null, null], X),
      createTile(["X", null, "X", null], X),
      createTile(["X", "X", "X", null], X),
      createTile(["X", "X", "X", "X"], X),
      createTile(["F_out", "F_out", "F_r", "F_l"], F),
      createTile(["F_in", "F_l", "F_out", "F_r"], F),
      createTile(["F_in", "F_in", "F_l", "F_r"], F),
      createTile(["0_all", "0_all", "0_all", "0_all"], ZERO),
      createTile(["FP_out", "FP_out", "FP_r", "FP_l"], FP),
      createTile(["FP_in", "FP_l", "FP_out", "FP_r"], FP),
      createTile(["FP_in", "FP_in", "FP_l", "FP_r"], FP),
      createTile(["CL_in", "CL_out", "CL_outD", "CL_out"], CL),
      createTile(["CL_in", "CL_out", "CL_in", "CL_out"], CL),
      createTile(["CL_in", "CL_in", "CL_out", "CL_out"], CL),
      createTile(["CL_in", "CL_in", "CL_in", "CL_out"], CL),
      createTile(["CL_in", "CL_in", "CL_in", "CL_in"], CL),
    ],
    layerColor: {
      "0": "#808080",
      X: "#5c6b7a",
      F: "#9fbf63",
      FP: "#d8b97f",
      CL: "#5aa0d6",
    },
    edgeColor: {
      out: "#f02019",
      l: "#8f8f8f",
      r: "#707070",
      in: "#3cb44c",
      outD: "#a64ca6",
      all: "#e6e6e6",
    },
  };
}
