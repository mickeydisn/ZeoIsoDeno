/**
 * Recipe modules -> layers and tile kinds (sockets, not labels yet).
 *
 * The tile shapes are today's (presets and built-in configs), so a compiled layout reads like
 * the hand-made ones: same faces, same labels when no rule splits them.
 * Containers: the ground, then each fence ring inside the previous one, then the yard; a
 * house, tunnel or props module goes in the innermost container unless it names one (`in`).
 */
import type { LayerKind, LayerSpec, Module, PartWeights, Socket, TileKind } from "./types.ts";

export interface Expanded {
  layers: LayerSpec[];
  tiles: TileKind[];
}

type Side = [type: string, part?: string] | null;

const GROUND_WEIGHT: PartWeights = { x1: 4, x2: 4, x2opp: 4, x3: 4, x4: 1 };

/** Tile shapes per layer kind: [part, name suffix, sides N E S W, default weight]. */
const SHAPES: Record<Exclude<LayerKind, "ground">, [string, string, Side[], number][]> = {
  ring: [
    ["corner", "Corner", [["out"], ["out"], ["r"], ["l"]], 100],
    ["wall", "Wall", [["in"], ["l"], ["out"], ["r"]], 100],
    ["innerCorner", "CornerInner", [["in"], ["in"], ["l"], ["r"]], 100],
  ],
  house: [
    ["single", "Single", [["out"], ["out"], ["out"], ["out"]], 0],
    ["corner", "Corner", [["out"], ["out"], ["r"], ["l"]], 50],
    ["innerCorner", "CornerInner", [["eq"], ["eq"], ["l"], ["r"]], 50],
    ["wall", "Wall", [["eq"], ["l"], ["out"], ["r"]], 100],
    ["door", "WallDoor", [["eq"], ["l"], ["outD"], ["r"]], 30],
    ["in", "In", [["eq"], ["eq"], ["eq"], ["eq"]], 60],
  ],
  network: [
    ["end", "Door", [["in"], ["out"], ["outD"], ["out"]], 40],
    ["path", "Path", [["in"], ["out"], ["in"], ["out"]], 100],
    ["corner", "Corner", [["in"], ["in"], ["out"], ["out"]], 50],
    ["t", "T", [["in"], ["in"], ["in"], ["out"]], 30],
    ["x", "X", [["in"], ["in"], ["in"], ["in"]], 5],
  ],
  filler: [["prop", "", [["all"], ["all"], ["all"], ["all"]], 100]],
};

const GROUND_SHAPES: [string, string, boolean[]][] = [
  ["x1", "1", [true, false, false, false]],
  ["x2", "2", [true, true, false, false]],
  ["x2opp", "2opp", [true, false, true, false]],
  ["x3", "3", [true, true, true, false]],
  ["x4", "4", [true, true, true, true]],
];

/** Fence rings and the ground are drawn flat (no frieze). */
const FRISE: Record<LayerKind, boolean> = { ground: false, ring: true, house: true, network: true, filler: true };

function shapeTiles(layer: LayerSpec, title: string, weights: PartWeights = {}, frise = FRISE[layer.kind]): TileKind[] {
  if (layer.kind === "ground") {
    return GROUND_SHAPES.map(([part, suffix, open]) => ({
      name: `${title}${suffix}`,
      layer: layer.id,
      part,
      sides: open.map((x) => (x ? { layer: layer.id, type: "", part } : null)),
      weight: weights[part] ?? GROUND_WEIGHT[part],
      isFrise: false,
    }));
  }
  return SHAPES[layer.kind].map(([part, suffix, sides, weight]) => ({
    name: `${title}${suffix}`,
    layer: layer.id,
    part,
    sides: sides.map((s): Socket | null => (s ? { layer: layer.id, type: s[0], part: s[1] ?? part } : null)),
    weight: weights[part] ?? weight,
    isFrise: frise,
    ...(layer.kind === "filler" ? { empty: true } : {}),
  }));
}

/** Expands the modules, in order. Throws on a bad module (unknown container, duplicate layer). */
export function expandModules(modules: Module[]): Expanded {
  const layers: LayerSpec[] = [];
  const tiles: TileKind[] = [];
  const containers: string[] = [];
  const add = (spec: LayerSpec, tileList: TileKind[]) => {
    if (layers.some((l) => l.id === spec.id)) throw new Error(`layer ${spec.id} defined twice`);
    if (spec.parent !== undefined && !layers.some((l) => l.id === spec.parent)) {
      throw new Error(`layer ${spec.id}: no container ${spec.parent}`);
    }
    layers.push(spec);
    tiles.push(...tileList);
  };
  const inner = (named?: string) => {
    const p = named ?? containers.at(-1);
    if (!p) throw new Error("a ground module must come first");
    return p;
  };

  for (const m of modules) {
    switch (m.kind) {
      case "ground": {
        const spec: LayerSpec = { id: m.layer ?? "X", kind: "ground" };
        add(spec, shapeTiles(spec, spec.id, m.weights));
        containers.push(spec.id);
        break;
      }
      case "fences": {
        const base = m.layer ?? "F";
        for (let i = 1; i <= m.rings; i++) {
          const spec: LayerSpec = { id: i === 1 ? base : `${base}${i}`, kind: "ring", parent: inner() };
          add(spec, shapeTiles(spec, i === 1 ? "Fence" : `Fence${i}`, m.weights, false));
          containers.push(spec.id);
        }
        break;
      }
      case "yard": {
        const spec: LayerSpec = { id: m.layer ?? "FP", kind: "ring", parent: inner() };
        add(spec, shapeTiles(spec, "Yard", m.weights));
        containers.push(spec.id);
        break;
      }
      case "house": {
        const spec: LayerSpec = { id: m.layer ?? "H", kind: "house", parent: inner(m.in) };
        let list = shapeTiles(spec, spec.id === "H" ? "House" : `House${spec.id}`, m.weights);
        if (m.doors === false) list = list.filter((t) => t.part !== "door");
        add(spec, list);
        break;
      }
      case "tunnel": {
        const spec: LayerSpec = { id: m.layer ?? "CL", kind: "network", parent: inner(m.in) };
        add(spec, shapeTiles(spec, spec.id === "CL" ? "Tunnel" : `Tunnel${spec.id}`, m.weights));
        break;
      }
      case "props": {
        const spec: LayerSpec = { id: m.layer ?? "0", kind: "filler", parent: inner(m.in) };
        add(spec, shapeTiles(spec, spec.id === "0" ? "Prop" : `Prop${spec.id}`, m.weights));
        break;
      }
    }
  }
  return { layers, tiles };
}
