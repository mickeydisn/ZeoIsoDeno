/// <reference lib="dom" />
/**
 * Animation preview of the "anim" layout (8 rows, one per direction, of the
 * asset's frames: 4 unless it says otherwise), shared by the Asset Manager and the Row Composer:
 *  - AnimSettings: play or not, frame rate, axis (one direction or all),
 *    kept in localStorage under one key, so both apps show the same;
 *  - animFields: the inspector controls of those settings;
 *  - AnimTicker: one requestAnimationFrame loop that draws the current frame
 *    on every animated canvas of the page;
 *  - animStrip: the animated view of one asset, a canvas per shown direction.
 * View only: nothing here is written to a config.
 */
import {
  ASSET_ANIM_FRAMES,
  ASSET_DIRS_ANIM,
} from "@iso-engine/config/paths.ts";
import { clampNum } from "@iso-engine/core/num.ts";
import { h, readLocal, writeLocal } from "../dom.ts";

/** "all", or one of ASSET_DIRS_ANIM. */
export type AnimAxis = "all" | typeof ASSET_DIRS_ANIM[number];

export interface AnimSettings {
  /** Show the animation in place of the frames grid. */
  play: boolean;
  /** Frames per second. */
  fps: number;
  axis: AnimAxis;
}

export const ANIM_FPS = { min: 1, max: 60, integer: true };
const STORE_KEY = "anim-preview";
const DEFAULTS: AnimSettings = { play: false, fps: 8, axis: "all" };

const isAxis = (v: unknown): v is AnimAxis =>
  v === "all" || ASSET_DIRS_ANIM.some((d) => d === v);

export function loadAnimSettings(): AnimSettings {
  const saved = readLocal(STORE_KEY);
  return {
    play: typeof saved.play === "boolean" ? saved.play : DEFAULTS.play,
    fps: clampNum(saved.fps, ANIM_FPS, DEFAULTS.fps),
    axis: isAxis(saved.axis) ? saved.axis : DEFAULTS.axis,
  };
}

export function saveAnimSettings(s: AnimSettings): void {
  writeLocal(STORE_KEY, s);
}

/** The direction rows (indices in ASSET_DIRS_ANIM) the axis shows. */
export const animDirRows = (axis: AnimAxis): number[] =>
  axis === "all"
    ? ASSET_DIRS_ANIM.map((_, i) => i)
    : [ASSET_DIRS_ANIM.indexOf(axis)];

/**
 * The inspector fields of the settings (Play, Frame rate, Axis). Each change
 * updates `s`, stores it, then calls `onChange` with what changed.
 */
export function animFields(
  s: AnimSettings,
  onChange: (key: keyof AnimSettings) => void,
): HTMLElement {
  const play = h("input", {
    type: "checkbox",
    id: "animPlay",
    checked: s.play,
  });
  const fps = h("input", {
    type: "number",
    id: "animFps",
    min: String(ANIM_FPS.min),
    max: String(ANIM_FPS.max),
    step: "1",
    value: String(s.fps),
  });
  const axis = h(
    "select",
    { id: "animAxis" },
    h(
      "option",
      { value: "all", selected: s.axis === "all" },
      "All 8 directions",
    ),
    ...ASSET_DIRS_ANIM.map((d) =>
      h("option", { value: d, selected: s.axis === d }, d)
    ),
  );
  const changed = (key: keyof AnimSettings) => {
    saveAnimSettings(s);
    onChange(key);
  };
  play.addEventListener("change", () => {
    s.play = play.checked;
    changed("play");
  });
  fps.addEventListener("change", () => {
    s.fps = clampNum(Number(fps.value), ANIM_FPS, s.fps);
    fps.value = String(s.fps);
    changed("fps");
  });
  axis.addEventListener("change", () => {
    if (isAxis(axis.value)) s.axis = axis.value;
    changed("axis");
  });
  return h(
    "div",
    { class: "anim-fields" },
    h(
      "label",
      {
        class: "check",
        title: "Play each direction's frames in place of the grid",
      },
      play,
      " Play the animation",
    ),
    h(
      "div",
      { class: "field-row" },
      h("label", { class: "field" }, "Frame rate (fps)", fps),
      h("label", { class: "field" }, "Axis", axis),
    ),
    h(
      "p",
      { class: "hint" },
      `Rows: ${ASSET_DIRS_ANIM.join(" ")}. Columns: the frames of the asset.`,
    ),
  );
}

/** Where frame `frame` of direction row `dir` is read; null: nothing to draw yet. */
export type FrameSource = (dir: number, frame: number) => {
  image: CanvasImageSource;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
} | null;

interface Anim {
  canvas: HTMLCanvasElement;
  dir: number;
  source: FrameSource;
  frames: number;
}

/**
 * Draws the current frame on every registered canvas, when the frame
 * changes (or after invalidate). Canvases taken out of the page are dropped;
 * the loop stops when none is left.
 */
export class AnimTicker {
  private anims = new Set<Anim>();
  private raf = 0;
  private frame = -1;

  constructor(private readonly settings: AnimSettings) {}

  add(canvas: HTMLCanvasElement, dir: number, source: FrameSource, frames: number = ASSET_ANIM_FRAMES): void {
    this.anims.add({ canvas, dir, source, frames });
    this.frame = -1;
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  /** Draws every canvas again at the next tick (their source changed). */
  invalidate(): void {
    this.frame = -1;
  }

  clear(): void {
    this.anims.clear();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private tick = (time: number): void => {
    this.raf = 0;
    // The step of the clock: each canvas takes it modulo its own frames.
    const frame = Math.floor((time / 1000) * this.settings.fps);
    const redraw = frame !== this.frame;
    this.frame = frame;
    for (const anim of this.anims) {
      if (!anim.canvas.isConnected) this.anims.delete(anim);
      else if (redraw) drawFrame(anim, frame);
    }
    if (this.anims.size) this.raf = requestAnimationFrame(this.tick);
  };
}

function drawFrame({ canvas, dir, source, frames }: Anim, step: number): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const src = source(dir, step % frames);
  if (!src) return;
  g.imageSmoothingQuality = "high";
  g.drawImage(
    src.image,
    src.sx,
    src.sy,
    src.sw,
    src.sh,
    0,
    0,
    canvas.width,
    canvas.height,
  );
}

/**
 * The animated view of one asset: a canvas of `cellW` x `cellH` (shown at
 * `--scale`, like the other canvases of the apps) per direction of the axis,
 * with its direction name, all driven by `ticker`. `frames`: how many the asset
 * has; `only`: the one direction of an asset that has no 8 (row 0 of its cells).
 */
export function animStrip(
  ticker: AnimTicker,
  settings: AnimSettings,
  cellW: number,
  cellH: number,
  source: FrameSource,
  frames: number = ASSET_ANIM_FRAMES,
  only?: string,
): HTMLElement {
  const pixels = globalThis.devicePixelRatio || 1;
  const cells = (only === undefined ? animDirRows(settings.axis) : [0]).map((dir) => {
    const name = only ?? ASSET_DIRS_ANIM[dir];
    const canvas = h("canvas", {
      width: Math.round(cellW * pixels),
      height: Math.round(cellH * pixels),
      style: { "--pxw": `${cellW}px`, "--pxh": `${cellH}px` },
      attrs: { "aria-label": `Animation ${name}` },
    });
    ticker.add(canvas, dir, source, frames);
    return h(
      "figure",
      { class: "anim-cell checker" },
      canvas,
      h("figcaption", null, name),
    );
  });
  return h("div", { class: "anim-strip" }, ...cells);
}
