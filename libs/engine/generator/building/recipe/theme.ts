/**
 * Looks by code: a theme (iso-config/generator-building-recipe/themes/<id>.json) names, for each
 * role, a style and tags of the banana3 roles catalogue (banana3-roles.json); `applyTheme`
 * draws every tile of a compiled layout from them (PLAN.md 4.2). Pure.
 *
 * House tiles stack one wall per storey of their layer (h 0..n-1: the ground floor from the
 * `ground` tags, the others from `upper`) and their roof on top (h n); a door wall has its door
 * on the ground floor; an inside tile is a block at the top storey; a lone tile a stack of
 * blocks. Walls, roofs and fences roll one variant per building (`pick: building`), so a house
 * stays alike; tunnels and props roll per cell.
 */
import type { BuildingConfig, TileAsset, TileDef, TileVariant } from "../types.ts";
import type { CompileReport } from "./compile.ts";
import type { TileKind } from "./types.ts";

export interface RoleRows {
  keyR: number;
  styles: Record<string, Record<string, string[]>>;
  more?: { keyR: number; rows: string[] };
}
export type Roles = Record<string, RoleRows>;

/** Style + tags of a role. */
export interface Pick {
  style: string;
  tags: string[];
}

export interface Theme {
  id: string;
  /** Put in front of the layout's name: "Timber" Cottage. */
  label: string;
  walls: { style: string; ground: string[]; upper: string[] };
  roof: Pick;
  /** house.block tags (style "cube"): inside and lone tiles. */
  block: string[];
  /** roof.top tags (style "Dome") on inside tiles; none: a flat block. */
  top?: string[];
  /** house.door tags (style "walk"). */
  door: string[];
  fence: Pick;
  /** A fence gate: the open arch, or nothing drawn (an opening). */
  gate: "arch" | "open";
  /** tunnel.path tags (style "tube"); `extraCorners`: also the corner rows drawn half a turn apart. */
  tunnel: { path: string[]; extraCorners?: boolean; frames?: boolean };
  /** Prop asset keys (any Asset Manager label); half of the prop cells stay empty. */
  props: string[];
  /** Decorations of the yard's inner corners (empty = none). */
  crops?: string[];
  /** Colour change by family (`#H<hue>_S<sat>_C<c>_B<b>`). */
  tint?: Partial<Record<"house" | "fence" | "tunnel", string>>;
  /** Variants per tile at most (default 3). */
  variants?: number;
}

/** The rows of a role for a style and tags (every tag of the style when `tags` is empty). */
export function rowsOf(roles: Roles, role: string, style: string, tags: string[]): string[] {
  const r = roles[role];
  if (!r) throw new Error(`theme: no role ${role}`);
  const s = r.styles[style];
  if (!s) throw new Error(`theme: role ${role} has no style ${style} (${Object.keys(r.styles).join(", ")})`);
  const rows = (tags.length ? tags : Object.keys(s)).flatMap((t) => s[t] ?? []);
  if (!rows.length) throw new Error(`theme: role ${role} style ${style} has no row tagged ${tags.join(", ")}`);
  return rows;
}

const at = <T>(list: T[], i: number) => list[i % list.length];

/** The layer families, for the tints. */
const familyOfLayer = (layer: string, report: CompileReport): "house" | "fence" | "tunnel" | null => {
  const kind = report.layers.find((l) => l.id === layer)?.kind;
  if (kind === "house") return "house";
  if (kind === "network") return "tunnel";
  if (kind === "ring" && layer !== "FP") return "fence";
  return null;
};

/** A copy of `cfg` drawn with `theme`: variants, pick, layerTint; id / name / description set. */
export function applyTheme(
  cfg: BuildingConfig,
  report: CompileReport,
  theme: Theme,
  roles: Roles,
  look: { id: string; layoutName: string; description?: string },
): BuildingConfig {
  const out = structuredClone(cfg);
  const kinds = new Map<string, TileKind>(report.tiles.map((t) => [t.name, t]));
  const storeys = new Map(report.layers.map((l) => [l.id, l.storeys ?? 1]));
  const n = theme.variants ?? 3;
  const keyR = (role: string) => roles[role].keyR;
  const asset = (key: string, role: string, h = 0, r = keyR(role)): TileAsset => ({ key, ...(r ? { keyR: r } : {}), ...(h ? { h } : {}) });

  const walls = {
    ground: rowsOf(roles, "house.wall", theme.walls.style, theme.walls.ground),
    upper: rowsOf(roles, "house.wall", theme.walls.style, theme.walls.upper),
    cGround: rowsOf(roles, "house.corner", theme.walls.style, theme.walls.ground),
    cUpper: rowsOf(roles, "house.corner", theme.walls.style, theme.walls.upper),
  };
  const roof = {
    wall: rowsOf(roles, "roof.wall", theme.roof.style, theme.roof.tags),
    inner: rowsOf(roles, "roof.innerCorner", theme.roof.style, theme.roof.tags),
    corner: rowsOf(roles, "roof.corner", theme.roof.style, theme.roof.tags),
  };
  const blocks = rowsOf(roles, "house.block", "cube", theme.block);
  const tops = theme.top ? rowsOf(roles, "roof.top", "Dome", theme.top) : [];
  const doors = rowsOf(roles, "house.door", "walk", theme.door);
  const fence = {
    wall: rowsOf(roles, "fence.wall", theme.fence.style, theme.fence.tags),
    corner: rowsOf(roles, "fence.corner", theme.fence.style, theme.fence.tags),
  };
  const gate = rowsOf(roles, "fence.gate", "arch", []);
  const tube = {
    path: rowsOf(roles, "tunnel.path", "tube", theme.tunnel.path),
    corner: [
      ...rowsOf(roles, "tunnel.corner", "tube", []).map((k) => asset(k, "tunnel.corner")),
      ...(theme.tunnel.extraCorners && roles["tunnel.corner"].more
        ? roles["tunnel.corner"].more.rows.map((k) => asset(k, "tunnel.corner", 0, roles["tunnel.corner"].more!.keyR))
        : []),
    ],
    t: rowsOf(roles, "tunnel.t", "tube", theme.tunnel.frames ? [] : ["plain"]),
    x: rowsOf(roles, "tunnel.x", "tube", []),
    end: rowsOf(roles, "tunnel.end", "tube", []),
  };

  /** `count` variants, weights n, n-1, ... (the first is the most common). */
  const variants = (count: number, make: (i: number) => TileAsset[]): TileVariant[] =>
    Array.from({ length: count }, (_, i) => ({ weight: count - i, assets: make(i) }));
  const stack = (s: number, i: number, ground: string[], upper: string[], role: string) =>
    Array.from({ length: s }, (_, h) => asset(at(h === 0 ? ground : upper, i + h), role, h));

  const drawHouse = (part: string, s: number): TileVariant[] => {
    const top = (i: number, h: number) => (tops.length ? [asset(at(tops, i), "roof.top", h)] : []);
    switch (part) {
      case "wall":
        return variants(n, (i) => [...stack(s, i, walls.ground, walls.upper, "house.wall"), asset(at(roof.wall, i), "roof.wall", s)]);
      case "door":
      case "dock":
        return variants(Math.min(n, doors.length), (i) => [
          asset(at(doors, i), "house.door"),
          ...stack(s, i, walls.ground, walls.upper, "house.wall").slice(1),
          asset(at(roof.wall, i), "roof.wall", s),
        ]);
      case "corner":
        return variants(n, (i) => [...stack(s, i, walls.cGround, walls.cUpper, "house.corner"), asset(at(roof.corner, i), "roof.corner", s)]);
      case "innerCorner":
        return variants(Math.min(n, roof.inner.length), (i) => [asset(at(roof.inner, i), "roof.innerCorner", s)]);
      case "in":
        return variants(Math.min(n, Math.max(blocks.length, tops.length || 1)), (i) => [asset(at(blocks, i), "house.block", s - 1), ...top(i, s)]);
      case "single":
        return variants(Math.min(n, blocks.length), (i) => [...Array.from({ length: s }, (_, h) => asset(at(blocks, i), "house.block", h)), ...top(i, s)]);
    }
    return [];
  };

  const draw = (t: TileDef): { variants: TileVariant[]; pick?: "building" } => {
    const kind = kinds.get(t.name ?? "");
    const layer = report.layers.find((l) => l.id === t.layer);
    if (!kind || !layer) return { variants: [] };
    const part = kind.part;
    switch (layer.kind) {
      case "house":
        return { variants: drawHouse(part, storeys.get(layer.id) ?? 1), pick: "building" };
      case "ring": {
        if (layer.id === "FP") {
          const crops = theme.crops ?? [];
          return part === "innerCorner" && crops.length
            ? { variants: [...crops.map((k) => ({ weight: 1, assets: [{ key: k }] })), { weight: crops.length, assets: [] }] }
            : { variants: [] };
        }
        if (part === "wall") return { variants: variants(Math.min(n, fence.wall.length), (i) => [asset(at(fence.wall, i), "fence.wall")]), pick: "building" };
        if (part === "corner") return { variants: variants(Math.min(n, fence.corner.length), (i) => [asset(at(fence.corner, i), "fence.corner")]), pick: "building" };
        if (part === "gate") return { variants: theme.gate === "arch" ? [{ weight: 1, assets: [asset(gate[0], "fence.gate")] }] : [] };
        return { variants: [] };
      }
      case "network": {
        const list = (keys: string[], role: string) => keys.map((k) => ({ weight: 1, assets: [asset(k, role)] }));
        if (part === "path") return { variants: list(tube.path, "tunnel.path") };
        if (part === "corner") return { variants: tube.corner.map((a) => ({ weight: 1, assets: [a] })) };
        if (part === "t") return { variants: list(tube.t, "tunnel.t") };
        if (part === "x") return { variants: list(tube.x, "tunnel.x") };
        if (part === "end") return { variants: list(tube.end, "tunnel.end") };
        return { variants: [] };
      }
      case "filler":
        return { variants: [...theme.props.map((k) => ({ weight: 1, assets: [{ key: k }] })), { weight: theme.props.length, assets: [] }] };
    }
    return { variants: [] };
  };

  for (const t of [...out.listFaceKey, ...out.startTileOptions]) {
    const d = draw(t);
    t.variants = d.variants;
    if (d.pick) t.pick = d.pick;
    else delete t.pick;
  }
  const tint: Record<string, string> = {};
  for (const l of report.layers) {
    const fam = familyOfLayer(l.id, report);
    const text = fam && theme.tint?.[fam];
    if (text) tint[l.id] = text;
  }
  if (Object.keys(tint).length) out.layerTint = tint;
  else delete out.layerTint;
  out.id = look.id;
  out.name = `${theme.label} ${look.layoutName}`;
  if (look.description) out.description = `${look.description} Look: ${theme.label.toLowerCase()}.`;
  return out;
}
