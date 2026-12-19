/**
 * Recipe modules -> layers, tile kinds (sockets, not labels yet) and connections.
 *
 * The tile shapes are today's (presets and built-in configs), so a compiled layout reads like
 * the hand-made ones: same faces, same labels when no rule splits them.
 * Containers: the ground, then each fence ring inside the previous one, then the yard; a
 * house, tunnel or props module goes in the innermost container unless it names one (`in`).
 * A house `in` another house is a core (its outside meets the other's inside `eq`).
 *
 * Connections the base rules (compile.ts) do not give: `allow` adds pairs of sockets, `forbid`
 * removes some (a wing's walls lean on another house; tunnel ends on house doors or docks).
 */
import type { LayerSpec, Module, PartWeights, Rule, Socket, TileKind } from "./types.ts";

export interface Expanded {
  layers: LayerSpec[];
  tiles: TileKind[];
  /** Extra pairs that may touch. */
  allow: Rule[];
  /** Pairs that must not touch (on top of the recipe's rules). */
  forbid: Rule[];
}

type Side = [type: string, part?: string] | null;
type Shape = [part: string, suffix: string, sides: Side[], weight: number];

const GROUND_WEIGHT: PartWeights = { x1: 4, x2: 4, x2opp: 4, x3: 4, x4: 1 };

const RING: Shape[] = [
  ["corner", "Corner", [["out"], ["out"], ["r"], ["l"]], 100],
  ["wall", "Wall", [["in"], ["l"], ["out"], ["r"]], 100],
  ["innerCorner", "CornerInner", [["in"], ["in"], ["l"], ["r"]], 100],
];
const GATE: Shape = ["gate", "Gate", [["in"], ["l"], ["outD"], ["r"]], 15];
const HOUSE: Shape[] = [
  ["single", "Single", [["out"], ["out"], ["out"], ["out"]], 0],
  ["corner", "Corner", [["out"], ["out"], ["r"], ["l"]], 50],
  ["innerCorner", "CornerInner", [["eq"], ["eq"], ["l"], ["r"]], 50],
  ["wall", "Wall", [["eq"], ["l"], ["out"], ["r"]], 100],
  ["door", "WallDoor", [["eq"], ["l"], ["outD"], ["r"]], 30],
  ["in", "In", [["eq"], ["eq"], ["eq"], ["eq"]], 60],
];
const DOCK: Shape = ["dock", "WallDock", [["eq"], ["l"], ["outD"], ["r"]], 25];
const NETWORK: Shape[] = [
  ["end", "Door", [["in"], ["out"], ["outD"], ["out"]], 40],
  ["path", "Path", [["in"], ["out"], ["in"], ["out"]], 100],
  ["corner", "Corner", [["in"], ["in"], ["out"], ["out"]], 50],
  ["t", "T", [["in"], ["in"], ["in"], ["out"]], 30],
  ["x", "X", [["in"], ["in"], ["in"], ["in"]], 5],
];
const FILLER: Shape[] = [["prop", "", [["all"], ["all"], ["all"], ["all"]], 100]];

const GROUND_SHAPES: [string, string, boolean[]][] = [
  ["x1", "1", [true, false, false, false]],
  ["x2", "2", [true, true, false, false]],
  ["x2opp", "2opp", [true, false, true, false]],
  ["x3", "3", [true, true, true, false]],
  ["x4", "4", [true, true, true, true]],
];

function groundTiles(layer: LayerSpec, weights: PartWeights = {}): TileKind[] {
  return GROUND_SHAPES.map(([part, suffix, open]) => ({
    name: `${layer.id}${suffix}`,
    layer: layer.id,
    part,
    sides: open.map((x) => (x ? { layer: layer.id, kind: layer.kind, type: "", part } : null)),
    weight: weights[part] ?? GROUND_WEIGHT[part],
    isFrise: false,
  }));
}

function shapeTiles(layer: LayerSpec, title: string, shapes: Shape[], weights: PartWeights, frise: boolean): TileKind[] {
  return shapes.map(([part, suffix, sides, weight]) => ({
    name: `${title}${suffix}`,
    layer: layer.id,
    part,
    sides: sides.map((s): Socket | null => (s ? { layer: layer.id, kind: layer.kind, type: s[0], part: s[1] ?? part } : null)),
    weight: weights[part] ?? weight,
    isFrise: frise,
    ...(layer.kind === "filler" ? { empty: true } : {}),
  }));
}

/** Tile name prefix of a layer: today's names for the usual layer ids. */
const titleOf = (base: string, id: string, usual: string) => (id === usual ? base : `${base}${id}`);

const is = (layer: string, type: string, part?: string) => (s: Socket) =>
  s.layer === layer && s.type === type && (part === undefined || s.part === part);
/** A rule true for (a, b) when a matches `p` and b matches `q`. */
const pair = (p: (s: Socket) => boolean, q: (s: Socket) => boolean): Rule => (a, b) => p(a) && q(b);

/** Expands the modules, in order. Throws on a bad module (unknown container, duplicate layer...). */
export function expandModules(modules: Module[]): Expanded {
  const layers: LayerSpec[] = [];
  const tiles: TileKind[] = [];
  const allow: Rule[] = [];
  const forbid: Rule[] = [];
  const containers: string[] = [];
  const layer = (id: string) => layers.find((l) => l.id === id);
  const add = (spec: LayerSpec, tileList: TileKind[]) => {
    if (layer(spec.id)) throw new Error(`layer ${spec.id} defined twice`);
    if (spec.parent !== undefined && !layer(spec.parent)) throw new Error(`layer ${spec.id}: no container ${spec.parent}`);
    layers.push(spec);
    tiles.push(...tileList);
  };
  const inner = (named?: string) => {
    const p = named ?? containers.at(-1);
    if (!p) throw new Error("a ground module must come first");
    return p;
  };
  /** Connections made once every layer is known. */
  const later: (() => void)[] = [];

  for (const m of modules) {
    const w = m.weights ?? {};
    switch (m.kind) {
      case "ground": {
        const spec: LayerSpec = { id: m.layer ?? "X", kind: "ground" };
        add(spec, groundTiles(spec, w));
        containers.push(spec.id);
        break;
      }
      case "fences": {
        const base = m.layer ?? "F";
        for (let i = 1; i <= m.rings; i++) {
          const spec: LayerSpec = { id: i === 1 ? base : `${base}${i}`, kind: "ring", parent: inner() };
          const gate = m.gates === true || (Array.isArray(m.gates) && m.gates.includes(i));
          add(spec, shapeTiles(spec, i === 1 ? "Fence" : `Fence${i}`, gate ? [...RING, GATE] : RING, w, false));
          containers.push(spec.id);
        }
        break;
      }
      case "yard": {
        const spec: LayerSpec = { id: m.layer ?? "FP", kind: "ring", parent: inner() };
        add(spec, shapeTiles(spec, "Yard", RING, w, true));
        containers.push(spec.id);
        break;
      }
      case "house": {
        const parent = inner(m.in);
        const core = layer(parent)?.kind === "house";
        const spec: LayerSpec = { id: m.layer ?? "H", kind: "house", parent, storeys: m.storeys ?? 1 };
        const doors = m.doors ?? !core;
        add(spec, shapeTiles(spec, titleOf("House", spec.id, "H"), HOUSE.filter((s) => doors || s[0] !== "door"), w, true));
        for (const other of m.touch ?? []) {
          later.push(() => {
            const o = layer(other);
            if (o?.kind !== "house") throw new Error(`house ${spec.id}: touch ${other} is not a house layer`);
            // Outside walls lean on each other (not the doors: outD).
            const out = (id: string) => (s: Socket) => s.layer === id && s.type === "out";
            allow.push(pair(out(spec.id), out(other)));
          });
        }
        break;
      }
      case "tunnel": {
        const spec: LayerSpec = { id: m.layer ?? "CL", kind: "network", parent: inner(m.in) };
        const title = titleOf("Tunnel", spec.id, "CL");
        add(spec, shapeTiles(spec, title, NETWORK, w, true));
        const connect = m.connect ?? "none";
        if (connect === "none") break;
        later.push(() => {
          const houses = m.to ?? layers.filter((l) => l.kind === "house" && l.parent === spec.parent).map((l) => l.id);
          if (!houses.length) throw new Error(`tunnel ${spec.id}: no house to connect to`);
          const end = is(spec.id, "outD", "end");
          const yard = (s: Socket) => s.layer === spec.parent;
          if (connect === "door" || connect === "dock") forbid.push(pair(end, yard));
          for (const h of houses) {
            const house = layer(h);
            if (house?.kind !== "house") throw new Error(`tunnel ${spec.id}: ${h} is not a house layer`);
            if (connect === "dock") {
              const dock = shapeTiles(house, titleOf("House", h, "H"), [DOCK], m.weights ?? {}, true);
              tiles.push(...dock);
              allow.push(pair(end, is(h, "outD", "dock")));
              // A dock opens on a tunnel end only.
              forbid.push(pair(is(h, "outD", "dock"), (s) => !end(s)));
            } else {
              if (!tiles.some((t) => t.layer === h && t.part === "door")) throw new Error(`tunnel ${spec.id}: house ${h} has no door`);
              allow.push(pair(end, is(h, "outD", "door")));
            }
          }
        });
        break;
      }
      case "props": {
        const spec: LayerSpec = { id: m.layer ?? "0", kind: "filler", parent: inner(m.in) };
        add(spec, shapeTiles(spec, titleOf("Prop", spec.id, "0"), FILLER, w, true));
        break;
      }
    }
  }
  later.forEach((f) => f());
  return { layers, tiles, allow, forbid };
}

