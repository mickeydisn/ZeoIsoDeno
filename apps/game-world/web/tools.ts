/**
 * The tools of the World's toolbar, as plain data and pure functions (no DOM,
 * no worker): which tool does what, and the messages it sends to the engine.
 * Tested in apps/game-world/tests/tools_test.ts.
 *
 * Two kinds of tool:
 *  - the game's own tools (raise, lower, flatten, paint, place a building):
 *    `toolSetup` tells the worker which one is active (setActiveTool, brush,
 *    colour, building), then each click is a `toolClick` at the tile;
 *  - the world view's own actions (place a city, reset to original): one
 *    message each, at the clicked tile.
 */
import { msgToWorker } from "@iso-game/protocol/toWorker.ts";

export type ToolId =
  | "select"
  | "city"
  | "building"
  | "reset"
  | "paint"
  | "raise"
  | "lower"
  | "flatten";

/** A message for the worker (see EngineClient.send). */
export type WorkerMsg = { action: string; [key: string]: unknown };

export interface ToolDef {
  id: ToolId;
  label: string;
  /** Keyboard shortcut (lower case). */
  key: string;
  /** What a click does. */
  hint: string;
  /** Takes a brush size (1, 3 or 5 tiles wide). */
  brush: boolean;
  /** The game's tool key (setActiveTool), when it is one of the game's. */
  gameTool?: string;
}

export const TOOLS: readonly ToolDef[] = [
  { id: "select", label: "Select", key: "v", hint: "click selects a tile", brush: false },
  { id: "city", label: "Place city", key: "c", hint: "click places a city here", brush: false },
  {
    id: "building",
    label: "Place building",
    key: "b",
    hint: "click grows the picked building here",
    brush: false,
    gameTool: "place_building",
  },
  { id: "reset", label: "Reset to original", key: "r", hint: "click puts the tiles back to the generated map", brush: true },
  { id: "paint", label: "Paint colour", key: "p", hint: "click paints the tiles", brush: true, gameTool: "paint_color" },
  { id: "raise", label: "Raise", key: "u", hint: "click raises the ground", brush: true, gameTool: "raise_terrain" },
  { id: "lower", label: "Lower", key: "d", hint: "click lowers the ground", brush: true, gameTool: "lower_terrain" },
  { id: "flatten", label: "Flatten", key: "f", hint: "click flattens the ground", brush: true, gameTool: "flatten" },
];

export const BRUSHES = [1, 3, 5] as const;

/** Range of the building's grow steps (the game's menu: 5 to 300). */
export const GROW_MIN = 5;
export const GROW_MAX = 300;
export const GROW_DEFAULT = 50;

/** What the toolbar holds. */
export interface ToolState {
  tool: ToolId;
  brush: number;
  /** Text of the city seed field (empty: random). */
  seed: string;
  /** Building config id ("" until one is picked). */
  building: string;
  grow: number;
  /** Paint colour, "#rrggbb". */
  color: string;
}

export function defaultToolState(): ToolState {
  return { tool: "select", brush: 1, seed: "", building: "", grow: GROW_DEFAULT, color: "#ff0000" };
}

export const toolDef = (id: ToolId): ToolDef => TOOLS.find((t) => t.id === id)!;

/** The tool of a keyboard key (lower case), or null. */
export function toolForKey(key: string): ToolId | null {
  return TOOLS.find((t) => t.key === key.toLowerCase())?.id ?? null;
}

/** "#rrggbb" to [r, g, b]; anything else gives red. */
export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [255, 0, 0];
}

/** [r, g, b] to "#rrggbb" (each value rounded and kept in 0..255). */
export function rgbToHex(c: ArrayLike<number>): string {
  return "#" + [0, 1, 2].map((i) => Math.max(0, Math.min(255, Math.round(c[i] ?? 0))).toString(16).padStart(2, "0")).join("");
}

/** The seed typed by the user: a whole number, or undefined (random city). */
export function parseSeed(text: string): number | undefined {
  const s = text.trim();
  if (!/^-?\d{1,9}$/.test(s)) return undefined;
  return Number(s);
}

/** Keeps the brush to one of BRUSHES. */
export const clampBrush = (n: number): number => BRUSHES.includes(n as 1) ? n : 1;

/** Keeps the grow steps in the game's range. */
export const clampGrow = (n: number): number => Math.max(GROW_MIN, Math.min(GROW_MAX, Math.round(n) || GROW_DEFAULT));

/** Why the tool cannot be used yet (nothing picked), or null. */
export function toolProblem(s: ToolState): string | null {
  if (s.tool === "building" && !s.building) return "Pick a building first";
  return null;
}

/**
 * What the worker must be told when the tool or one of its settings changes
 * (and again when the worker restarts): the active game tool, its brush, its
 * colour or building. The world view's own tools need nothing.
 */
export function toolSetup(s: ToolState): WorkerMsg[] {
  const def = toolDef(s.tool);
  if (!def.gameTool || toolProblem(s)) return [];
  const out: WorkerMsg[] = [];
  if (s.tool === "building") {
    out.push(msgToWorker.setBuildingConfig({ configId: s.building }));
    out.push(msgToWorker.setBuildingParams({ growLoop: clampGrow(s.grow) }));
  }
  out.push(msgToWorker.setActiveTool({ toolId: def.gameTool }));
  if (s.tool === "paint") {
    const [r, g, b] = hexToRgb(s.color);
    out.push(msgToWorker.setColor({ r, g, b }));
  }
  // After setActiveTool: a tool without brush puts the brush back to 1.
  if (def.brush) out.push(msgToWorker.setBrushSize({ size: clampBrush(s.brush) }));
  return out;
}

/** The messages of one click at tile (x, y) with the tool; none for Select. */
export function toolClick(s: ToolState, x: number, y: number): WorkerMsg[] {
  if (toolProblem(s)) return [];
  switch (s.tool) {
    case "select":
      return [];
    case "city":
      return [msgToWorker.placeCity({ x, y, seed: parseSeed(s.seed) })];
    case "reset":
      return [msgToWorker.resetTiles({ x, y, size: clampBrush(s.brush) })];
    default:
      return [msgToWorker.toolClick({ x, y })];
  }
}

/** The tiles a click touches (both corners included), for the brush outline on the map. */
export function brushArea(s: ToolState, x: number, y: number): { x0: number; y0: number; x1: number; y1: number } {
  const def = toolDef(s.tool);
  const size = def.brush ? clampBrush(s.brush) : 1;
  // resetTiles starts at x - floor(size / 2); the game's brush square is centred the same way for odd sizes.
  const x0 = x - Math.floor(size / 2), y0 = y - Math.floor(size / 2);
  return { x0, y0, x1: x0 + size - 1, y1: y0 + size - 1 };
}

/** One line for the hover hint: the active tool and what a click does. */
export function toolHint(s: ToolState): string {
  const def = toolDef(s.tool);
  const brush = def.brush && s.brush > 1 ? ` ${s.brush}×${s.brush}` : "";
  return `${def.label}${brush}: ${toolProblem(s) ?? def.hint}`;
}

/** The shortcuts, for the help text. */
export function shortcutList(): string {
  return TOOLS.map((t) => `${t.key.toUpperCase()} ${t.label}`).join(", ") + ", [ ] brush size, Esc Select";
}

/** The next brush size of BRUSHES (dir 1 bigger, -1 smaller), kept at the ends. */
export function stepBrush(current: number, dir: 1 | -1): number {
  const i = BRUSHES.indexOf(clampBrush(current) as 1);
  return BRUSHES[Math.max(0, Math.min(BRUSHES.length - 1, i + dir))];
}
