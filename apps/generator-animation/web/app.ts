/// <reference lib="dom" />
/**
 * Animation Variants: state, loading, editing, saving, export, shortcuts,
 * and the edit -> segment -> render -> draw cycle. The panels in ui/
 * render and call back here.
 *
 * Each reference sheet is loaded once (pixels and their OKLab, a few kept),
 * its part masks (@iso-engine/generator/anim/segment.ts) are made again only
 * when the detection changes (segmentKey), the variant (render.ts) at each
 * edit, at most once per frame.
 */
import { clampNum, type NumRange, typedNum } from "@iso-engine/core/num.ts";
import {
  colourDist,
  hexToLab,
  labImage,
} from "@iso-engine/generator/anim/color.ts";
import {
  cloneVariant,
  DEFAULT_VARIANT,
  defaultGroup,
  defaultGroups,
  defaultLook,
  defaultParts,
  defaultRule,
  defaultStyle,
  defaultVariant,
  DENOISE_KEYS,
  exportName,
  formatVariant,
  normalizeVariant,
  RANGES,
  resetStyleKeys,
  segmentKey,
  slugId,
  uniqueId,
} from "@iso-engine/generator/anim/model.ts";
import {
  type PaletteColour,
  relabelPalette,
  sheetPalette,
} from "@iso-engine/generator/anim/palette.ts";
import { cleanKey, cleanSheet } from "@iso-engine/generator/anim/clean.ts";
import { maskSheet, renderSheet } from "@iso-engine/generator/anim/render.ts";
import {
  segmentSheet,
  sheetGrid,
  type SheetImage,
} from "@iso-engine/generator/anim/segment.ts";
import type {
  Group,
  Part,
  Segmentation,
  ServerState,
  Style,
  Variant,
  ViewMode,
} from "./types.ts";
import { ASSET_CONF_NAME, ASSET_DIRS_ANIM } from "@iso-engine/config/paths.ts";
import { animFields, loadAnimSettings } from "../../../libs/web/anim/animPreview.ts";
import {
  byId,
  downloadBlob,
  downloadText,
  readLocal,
  setStatusLine,
  warnBeforeUnload,
  writeLocal,
} from "../../../libs/web/dom.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import {
  deleteVariant,
  fetchState,
  loadSheetPixels,
  putExport,
  saveVariant,
} from "./api.ts";
import type { Scope } from "./ui/fields.ts";
import {
  renderDenoise,
  renderExport,
  renderGroup,
  renderPart,
  renderPartPick,
  renderStyle,
} from "./ui/inspector.ts";
import {
  renderPalette,
  renderSources,
  renderVariants,
  shortName,
} from "./ui/sidebar.ts";
import { type PointerInfo, Stage } from "./ui/stage.ts";

const PREFS_KEY = "generator-animation";
/** Reference sheets kept decoded (pixels + OKLab: ~22 MB each for 768 x 1792). */
const KEEP_SHEETS = 3;

interface Prefs {
  variant: string;
  source: string;
  view: ViewMode;
  scale: number;
  grid: boolean;
  bands: boolean;
  part: string;
}

/**
 * Focus is in a field that takes keys (text, number, select): shortcuts
 * wait. Unlike lib's isTyping, a checkbox or a slider just clicked does not
 * count, so the keys work right after one.
 */
function isTyping(): boolean {
  const el = document.activeElement;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    return true;
  }
  return el instanceof HTMLInputElement &&
    !["checkbox", "radio", "range", "button", "color"].includes(el.type);
}

/** A decoded reference sheet and what was computed from it. */
interface Sheet {
  file: string;
  img: SheetImage;
  lab: Float32Array;
  /** The denoised copy the parts are found in and the result is drawn from (cleanKey of the variant). */
  clean: { key: string; img: SheetImage; lab: Float32Array } | null;
  seg: Segmentation | null;
  segKey: string;
  palette: PaletteColour[] | null;
}

const RANGE_OF: Record<string, NumRange> = {
  tol: RANGES.tol,
  band0: RANGES.band,
  band1: RANGES.band,
  maxArea: RANGES.maxArea,
  hue: RANGES.hue,
  sat: RANGES.pct,
  light: RANGES.pct,
  shade: RANGES.shade,
  scale: RANGES.scale,
  scaleX: RANGES.scale,
  scaleY: RANGES.scale,
  size: RANGES.scale,
  dx: RANGES.shift,
  dy: RANGES.shift,
  outline: RANGES.outline,
  pixelate: RANGES.pixelate,
  posterize: RANGES.posterize,
  smooth: RANGES.smooth,
  alphaMin: RANGES.alphaMin,
  crisp: RANGES.crisp,
  denoise: RANGES.denoise,
  colours: RANGES.colours,
  speckle: RANGES.speckle,
  gaps: RANGES.gaps,
  bridge: RANGES.bridge,
  islands: RANGES.islands,
  stray: RANGES.stray,
};

const VIEWS: ViewMode[] = ["result", "original", "mask"];

function loadPrefs(): Prefs {
  const p = readLocal(PREFS_KEY);
  return {
    variant: typeof p.variant === "string" ? p.variant : DEFAULT_VARIANT,
    source: typeof p.source === "string" ? p.source : "",
    view: VIEWS.includes(p.view as ViewMode) ? p.view as ViewMode : "result",
    scale: clampNum(p.scale, { min: 0.25, max: 6 }, 1),
    grid: typeof p.grid === "boolean" ? p.grid : true,
    bands: typeof p.bands === "boolean" ? p.bands : false,
    part: typeof p.part === "string" ? p.part : "",
  };
}

export class AnimGenApp {
  private state: ServerState = {
    refDir: "",
    confDir: "",
    exportRoot: "",
    sources: [],
    variants: {},
    errors: [],
  };
  /** Stored text of each variant, to tell edits. */
  private saved = new Map<string, string>();
  /** Every variant as edited (switching keeps the edits, Save all saves them). */
  private edits = new Map<string, Variant>();
  private current = DEFAULT_VARIANT;
  private sheets = new Map<string, Sheet>();
  private sheet: Sheet | null = null;
  private loading = "";
  private selected = 0;
  private prefs = loadPrefs();
  private anim = loadAnimSettings();
  private picking = false;
  /** Space held: show the original. */
  private peek = false;
  private busy = false;
  private written: string[] = [];
  private raf = 0;
  /** What the sheet canvas shows now: [view, key], to skip redraws. */
  private shownKey = "";
  private timing = "";

  private readonly el = {
    status: byId("status"),
    variantList: byId("variantList"),
    btnSave: byId<HTMLButtonElement>("btnSave"),
    btnSaveAll: byId<HTMLButtonElement>("btnSaveAll"),
    btnRevert: byId<HTMLButtonElement>("btnRevert"),
    btnDelete: byId<HTMLButtonElement>("btnDelete"),
    viewMode: byId("viewMode"),
    viewScale: byId<HTMLInputElement>("viewScale"),
    showGrid: byId<HTMLInputElement>("showGrid"),
    showBands: byId<HTMLInputElement>("showBands"),
    pickMode: byId<HTMLInputElement>("pickMode"),
    sourceList: byId("sourceList"),
    sourceCount: byId("sourceCount"),
    partPick: byId("partPick"),
    palette: byId("palette"),
    stage: byId("stage"),
    stageTitle: byId("stageTitle"),
    stageHint: byId("stageHint"),
    inspector: byId("inspector"),
    sidebar: byId("sidebar"),
    partBody: byId("partBody"),
    partLabel: byId("partLabel"),
    groupBody: byId("groupBody"),
    groupLabel: byId("groupLabel"),
    styleBody: byId("styleBody"),
    denoiseBody: byId("denoiseBody"),
    previewBody: byId("previewBody"),
    exportBody: byId("exportBody"),
    jsonFile: byId<HTMLInputElement>("jsonFile"),
  };

  private readonly stage = new Stage(byId("shot"), byId("animBox"), this.anim, {
    hover: (p) => this.onHover(p),
    click: (p) => this.onSheetClick(p),
  });

  async start(): Promise<void> {
    // Deep link: #<variant>/<sheet>, read before anything rewrites the hash.
    const [hashVariant, hashSource] = decodeURIComponent(location.hash.slice(1))
      .split("/");
    if (hashVariant) this.prefs.variant = hashVariant;
    if (hashSource) this.prefs.source = hashSource;
    this.bindHeader();
    this.bindSidebar();
    this.bindInspector();
    this.bindKeys();
    warnBeforeUnload(() => this.anyDirty());
    this.el.previewBody.append(animFields(this.anim, () => this.buildAnim()));
    this.el.viewScale.value = String(this.prefs.scale);
    this.el.showGrid.checked = this.prefs.grid;
    this.el.showBands.checked = this.prefs.bands;
    this.applyScale();
    window.addEventListener("hashchange", () => void this.followHash());
    // A variant saved or deleted elsewhere (another tab, a hand edit): read again, unless edits would be lost.
    configClient.onSettled({ domain: "generator-animation" }, () => {
      if (this.anyDirty()) {
        this.status(
          "Variants changed elsewhere: Reload to see them (drops the unsaved changes).",
          "error",
        );
      } else void this.reload(false);
    }, { others: true });
    await this.reload(false);
  }

  // ------------------------------------------------------------ server state

  /** The edited variant. */
  private get v(): Variant {
    let v = this.edits.get(this.current);
    if (!v) this.edits.set(this.current, v = defaultVariant(this.current));
    return v;
  }

  private set v(value: Variant) {
    this.edits.set(this.current, value);
  }

  /** Reads the variants and the reference folder again (unsaved edits are dropped, after asking). */
  private async reload(ask = true): Promise<void> {
    if (
      ask && this.anyDirty() &&
      !confirm(
        "Drop the unsaved changes of every variant and read the files again?",
      )
    ) return;
    try {
      this.state = await fetchState();
    } catch (e) {
      return this.status(
        `Cannot read the state: ${(e as Error).message}`,
        "error",
      );
    }
    this.saved.clear();
    this.edits.clear();
    for (const [name, v] of Object.entries(this.state.variants)) {
      this.saved.set(name, JSON.stringify(v));
      this.edits.set(name, cloneVariant(v));
    }
    this.current = this.edits.has(this.prefs.variant)
      ? this.prefs.variant
      : [...this.edits.keys()][0] ?? DEFAULT_VARIANT;
    this.selectPartById(this.prefs.part);
    this.renderAll();
    const errors = this.state.errors.length
      ? ` Unreadable: ${this.state.errors.join("; ")}`
      : "";
    this.status(
      `${this.state.sources.length} animations in ${this.state.refDir}, ${this.saved.size} variants.${errors}`,
      errors ? "error" : undefined,
    );
    const files = this.state.sources.map((s) => s.file);
    const source = files.includes(this.prefs.source)
      ? this.prefs.source
      : files[0];
    // The reference sheets may have changed on disk too.
    this.sheets.clear();
    this.sheet = null;
    if (source) await this.selectSource(source);
  }

  private isDirty = (name = this.current): boolean => {
    const v = this.edits.get(name);
    return !!v && this.saved.get(name) !== JSON.stringify(v);
  };

  private anyDirty = (): boolean =>
    [...this.edits.keys()].some((n) => this.isDirty(n));

  private savePrefs(): void {
    writeLocal(PREFS_KEY, {
      ...this.prefs,
      variant: this.current,
      source: this.sheet?.file ?? this.prefs.source,
      part: this.part()?.id ?? "",
    });
    const hash = `#${encodeURIComponent(this.current)}/${
      encodeURIComponent(this.sheet?.file ?? "")
    }`;
    if (location.hash !== hash) history.replaceState(null, "", hash);
  }

  /** The hash was changed by hand (or a link): open its variant and sheet. */
  private async followHash(): Promise<void> {
    const [name, source] = decodeURIComponent(location.hash.slice(1)).split(
      "/",
    );
    if (name && this.edits.has(name) && name !== this.current) {
      this.switchVariant(name);
    }
    if (
      source && source !== this.sheet?.file &&
      this.state.sources.some((s) => s.file === source)
    ) await this.selectSource(source);
  }

  private status(message: string, kind?: "error"): void {
    setStatusLine(this.el.status, message, kind);
  }

  // ------------------------------------------------------------ sheets

  private async selectSource(file: string): Promise<void> {
    if (this.loading === file) return;
    let sheet = this.sheets.get(file);
    if (!sheet) {
      this.loading = file;
      this.status(`Loading ${shortName(file)}…`);
      try {
        const pixels = await loadSheetPixels(file);
        const img: SheetImage = {
          width: pixels.width,
          height: pixels.height,
          data: pixels.data,
        };
        sheet = {
          file,
          img,
          lab: labImage(img.data),
          clean: null,
          seg: null,
          segKey: "",
          palette: null,
        };
      } catch (e) {
        this.loading = "";
        return this.status(`${file}: ${(e as Error).message}`, "error");
      }
      this.loading = "";
      this.sheets.set(file, sheet);
      for (const key of this.sheets.keys()) {
        if (this.sheets.size <= KEEP_SHEETS) break;
        if (key !== file) this.sheets.delete(key);
      }
    }
    this.sheet = sheet;
    this.prefs.source = file;
    this.savePrefs();
    this.stage.setSize(sheet.img.width, sheet.img.height);
    this.el.stageTitle.textContent = shortName(file);
    this.el.stageTitle.title = file;
    this.shownKey = "";
    this.renderSources();
    this.buildAnim();
    this.schedule();
    this.status(`${file}: ${sheet.img.width}×${sheet.img.height}`);
  }

  private stepSource(step: number): void {
    const files = this.state.sources.map((s) => s.file);
    if (!files.length) return;
    const at = files.indexOf(this.sheet?.file ?? "");
    void this.selectSource(files[(at + step + files.length) % files.length]);
  }

  /** Masks of the sheet for the current detection (made again only when it changed). */
  private ensureSeg(sheet: Sheet): Segmentation {
    const key = segmentKey(this.v);
    if (!sheet.seg || sheet.segKey !== key) {
      const { img, lab } = this.cleaned(sheet);
      const t = performance.now();
      sheet.seg = segmentSheet(img, lab, this.v);
      sheet.segKey = key;
      this.timing += `${this.timing ? " · " : ""}masks ${
        Math.round(performance.now() - t)
      } ms`;
      if (sheet.palette) relabelPalette(sheet.palette, sheet.seg.labels);
    }
    if (!sheet.palette) {
      const { img, lab } = this.cleaned(sheet);
      sheet.palette = sheetPalette(img, lab, sheet.seg.labels);
    }
    return sheet.seg;
  }

  /** The denoised sheet for the current variant (made again only when its settings changed). */
  private cleaned(sheet: Sheet): { img: SheetImage; lab: Float32Array } {
    const key = cleanKey(this.v.style);
    if (!key) return sheet;
    if (sheet.clean?.key !== key) {
      const t = performance.now();
      sheet.clean = { key, ...cleanSheet(sheet.img, sheet.lab, this.v.style) };
      // Palette colours come from the cleaned pixels.
      sheet.palette = null;
      this.timing += `${this.timing ? " · " : ""}denoise ${
        Math.round(performance.now() - t)
      } ms`;
    }
    return sheet.clean;
  }

  // ------------------------------------------------------------ render cycle

  /** Draws again at the next frame (several edits in a frame: one render). */
  private schedule(): void {
    if (!this.raf) {
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        this.renderNow();
      });
    }
  }

  private renderNow(): void {
    const sheet = this.sheet;
    if (!sheet) return;
    this.timing = "";
    const segBefore = sheet.seg;
    const seg = this.ensureSeg(sheet);
    const view: ViewMode = this.peek ? "original" : this.prefs.view;
    const src = this.cleaned(sheet);
    const key = view === "original"
      ? `o|${sheet.file}`
      : view === "mask"
      ? `m|${sheet.file}|${sheet.segKey}|${this.selected}`
      : `r|${sheet.file}|${JSON.stringify(this.v)}`;
    if (key !== this.shownKey) {
      const t = performance.now();
      const pixels = view === "original"
        ? sheet.img.data
        : view === "mask"
        ? maskSheet(src.img, src.lab, seg, this.selected)
        : renderSheet(src.img, src.lab, seg, this.v);
      if (view === "result") {
        this.timing += `${this.timing ? " · " : ""}render ${
          Math.round(performance.now() - t)
        } ms`;
      }
      this.stage.show(pixels);
      this.shownKey = key;
    }
    this.drawOverlay();
    if (seg !== segBefore || !segBefore) {
      this.renderPartPick();
      this.renderPalette();
    }
    if (this.timing) {
      this.el.stageHint.textContent =
        `${seg.cells.length} cells · ${this.timing}`;
    }
  }

  private drawOverlay(): void {
    this.stage.drawOverlay(
      this.sheet?.seg ?? null,
      this.v,
      this.selected,
      this.prefs.grid,
      this.prefs.bands,
    );
  }

  private buildAnim(): void {
    const sheet = this.sheet;
    if (!sheet) return;
    const grid = sheetGrid(sheet.img.width, sheet.img.height);
    this.stage.buildAnim(grid.cellW, grid.cellH, grid.rows, grid.cols);
  }

  private applyScale(): void {
    this.el.stage.style.setProperty("--scale", String(this.prefs.scale));
  }

  // ------------------------------------------------------------ panels

  private part = (): Part | undefined => this.v.parts[this.selected];
  /** The group of the selected part. */
  private group = (): Group | undefined =>
    this.v.groups.find((g) => g.id === this.part()?.group);

  private selectPart(i: number): void {
    this.selected = Math.max(0, Math.min(this.v.parts.length - 1, i));
    this.savePrefs();
    this.renderPartPick();
    this.renderPartPanel();
    this.renderGroupPanel();
    this.schedule();
  }

  private selectPartById(id: string): void {
    const i = this.v.parts.findIndex((p) => p.id === id);
    this.selected = i >= 0 ? i : 0;
  }

  private renderAll(): void {
    this.selected = Math.max(
      0,
      Math.min(this.v.parts.length - 1, this.selected),
    );
    this.renderSources();
    this.renderPartPick();
    this.renderPalette();
    this.renderPartPanel();
    this.renderGroupPanel();
    renderStyle(this.el.styleBody, this.v.style);
    renderDenoise(this.el.denoiseBody, this.v.style);
    this.renderExportPanel();
    this.renderDirty();
    this.shownKey = "";
    this.schedule();
  }

  private renderSources(): void {
    renderSources(
      this.el.sourceList,
      this.state.sources,
      this.sheet?.file ?? "",
      (f) => void this.selectSource(f),
    );
    this.el.sourceCount.textContent = String(this.state.sources.length);
  }

  private renderPartPick(): void {
    renderPartPick(
      this.el.partPick,
      this.v,
      this.sheet?.seg?.counts ?? null,
      this.selected,
      {
        select: (i) => this.selectPart(i),
        toggleHide: (i) => {
          this.v.parts[i].look.hide = !this.v.parts[i].look.hide;
          this.edited();
          if (i === this.selected) this.renderPartPanel();
        },
      },
    );
  }

  private renderPalette(): void {
    renderPalette(
      this.el.palette,
      this.sheet?.palette ?? [],
      this.v,
      (hex) => this.addSeed(hex),
    );
  }

  private renderPartPanel(): void {
    renderPart(this.el.partBody, this.v, this.selected, this.picking);
    this.el.partLabel.textContent = this.part()?.id ?? "";
  }

  private renderGroupPanel(): void {
    const g = this.group();
    renderGroup(this.el.groupBody, this.v, this.part(), g);
    this.el.groupLabel.textContent = g?.id ?? "";
  }

  private renderExportPanel(): void {
    renderExport(this.el.exportBody, this.v, {
      exportRoot: this.state.exportRoot,
      confDir: this.state.confDir,
      sources: this.state.sources.length,
      written: this.written,
    });
  }

  /** Variant list, header buttons and title, after a change of what is saved or edited. */
  private renderDirty(): void {
    const dirty = this.isDirty();
    this.el.btnSave.disabled = !dirty || this.busy;
    this.el.btnSaveAll.disabled = !this.anyDirty() || this.busy;
    this.el.btnRevert.disabled = !dirty || !this.saved.has(this.current) ||
      this.busy;
    this.el.btnDelete.disabled = this.current === DEFAULT_VARIANT ||
      !this.saved.has(this.current) || this.busy;
    document.title = `${dirty ? "• " : ""}${this.current} · Animation Variants`;
    renderVariants(
      this.el.variantList,
      [...this.edits.keys()],
      this.current,
      (n) => this.isDirty(n),
      (n) => this.switchVariant(n),
    );
  }

  /** After any change of the variant. */
  private edited(): void {
    this.renderDirty();
    this.renderPartPick();
    this.schedule();
  }

  // ------------------------------------------------------------ editing

  private onField(el: HTMLInputElement, final: boolean): void {
    const scope = el.dataset.scope as Scope | undefined;
    const key = el.dataset.key;
    if (!scope || !key) return;
    const p = this.part();
    const num = (current: number) => {
      const range = RANGE_OF[key];
      const n = final
        ? clampNum(el.value, range, current)
        : typedNum(el.value, range, current);
      if (final && el.type === "number") el.value = String(n);
      return n;
    };
    let rebuild: "part" | "group" | "parts" | null = null;

    switch (scope) {
      case "part": {
        if (!p) return;
        if (key === "group") {
          p.group = el.value;
          rebuild = "group";
        }
        break;
      }
      case "look": {
        if (!p) return;
        if (key === "hide" || key === "fill") p.look[key] = el.checked;
        else if (key === "color") {
          p.look.color = el.value;
          if (final) rebuild = "part";
        } else if (
          key === "hue" || key === "sat" || key === "light" || key === "shade"
        ) p.look[key] = num(p.look[key]);
        break;
      }
      case "rule": {
        if (!p) return;
        const r = p.rule;
        if (key === "tol") r.tol = num(r.tol);
        else if (key === "band0") r.band = [num(r.band[0]), r.band[1]];
        else if (key === "band1") r.band = [r.band[0], num(r.band[1])];
        else if (key === "maxArea") r.maxArea = num(r.maxArea);
        else if (key === "inBox") r.inBox = el.checked;
        else if (key === "inside") r.inside = el.value || null;
        else if (key === "dirs") {
          const dir = el.dataset.dir as typeof ASSET_DIRS_ANIM[number];
          const set = new Set(r.dirs);
          if (el.checked) set.add(dir);
          else set.delete(dir);
          r.dirs = set.size === ASSET_DIRS_ANIM.length
            ? []
            : ASSET_DIRS_ANIM.filter((d) => set.has(d));
          if (!r.dirs.length) rebuild = "part";
        }
        break;
      }
      case "group": {
        const g = this.group();
        if (!g) return;
        if (key === "name") {
          g.name = el.value.trim().slice(0, 40) || g.id;
          if (final) rebuild = "part";
        } else if (key === "anchor") g.anchor = el.value as Group["anchor"];
        else if (key === "size") {
          g.scaleX = g.scaleY = num(Math.sqrt(g.scaleX * g.scaleY));
          for (const k of ["scaleX", "scaleY"]) {
            for (
              const input of this.el.groupBody.querySelectorAll<
                HTMLInputElement
              >(`[data-scope="group"][data-key="${k}"]`)
            ) {
              input.value = String(g.scaleX);
            }
          }
        } else if (
          key === "scaleX" || key === "scaleY" || key === "dx" || key === "dy"
        ) g[key] = num(g[key]);
        break;
      }
      case "style": {
        const s = this.v.style;
        if (key === "outlineColor") s.outlineColor = el.value;
        else if (key === "filter") {
          s.filter = el.value === "linear" ? "linear" : "nearest";
        } else if (key in RANGE_OF && key in s) {
          const k = key as Exclude<keyof Style, "outlineColor" | "filter">;
          s[k] = num(s[k]);
          // 1 palette colour would flatten the whole character.
          if (k === "colours" && s.colours === 1) s.colours = final ? 2 : 0;
        }
        break;
      }
      case "variant": {
        if (key === "note") this.v.note = el.value.slice(0, 500);
        else if (key === "exportDir") {
          const ok = ASSET_CONF_NAME.test(el.value);
          el.setCustomValidity(ok ? "" : "letters, digits, _ and - only");
          if (ok) this.v.exportDir = el.value;
          if (final && ok) this.renderExportPanel();
        }
        break;
      }
    }
    if (rebuild === "part") this.renderPartPanel();
    if (rebuild === "group" || rebuild === "part") this.renderGroupPanel();
    this.edited();
  }

  private onAction(name: string, el: HTMLElement): void {
    const p = this.part();
    switch (name) {
      case "colourOn": {
        if (!p) return;
        const on = (el as HTMLInputElement).checked;
        const input = this.el.partBody.querySelector<HTMLInputElement>(
          '[data-scope="look"][data-key="color"]',
        );
        p.look.color = on
          ? (input?.value ?? p.rule.seeds[0] ?? "#888888")
          : null;
        this.renderPartPanel();
        break;
      }
      case "resetLook":
        if (!p) return;
        p.look = defaultLook();
        this.renderPartPanel();
        break;
      case "removeSeed":
        if (!p) return;
        p.rule.seeds.splice(Number(el.dataset.index), 1);
        this.renderPartPanel();
        break;
      case "mainSeed": {
        if (!p) return;
        const i = Number(el.dataset.index);
        if (i > 0) p.rule.seeds.unshift(...p.rule.seeds.splice(i, 1));
        this.renderPartPanel();
        break;
      }
      case "pick":
        this.setPicking(!this.picking);
        return;
      case "addGroup": {
        const name = prompt("Name of the new group", "Group")?.trim();
        if (!name) return;
        const id = uniqueId(
          slugId(name, "group"),
          this.v.groups.map((g) => g.id),
        );
        this.v.groups.push(defaultGroup(id, name.slice(0, 40)));
        if (p) p.group = id;
        this.renderPartPanel();
        this.renderGroupPanel();
        break;
      }
      case "resetGroup": {
        const g = this.group();
        if (!g) return;
        Object.assign(g, { scaleX: 1, scaleY: 1, dx: 0, dy: 0 });
        this.renderGroupPanel();
        break;
      }
      case "removeGroup": {
        const g = this.group();
        if (!g) return;
        const to = this.v.groups.find((x) => x !== g);
        if (!to) {
          return this.status("The last group cannot be removed.", "error");
        }
        const users = this.v.parts.filter((q) => q.group === g.id);
        if (
          users.length &&
          !confirm(
            `Remove the group ${g.name}? ${
              users.map((q) => q.name).join(", ")
            } go to ${to.name}.`,
          )
        ) return;
        for (const q of users) q.group = to.id;
        this.v.groups = this.v.groups.filter((x) => x !== g);
        this.renderPartPanel();
        this.renderGroupPanel();
        break;
      }
      case "resetStyle":
        this.v.style = resetStyleKeys(
          this.v.style,
          (Object.keys(defaultStyle()) as (keyof Style)[]).filter((k) =>
            !(DENOISE_KEYS as readonly string[]).includes(k)
          ),
        );
        renderStyle(this.el.styleBody, this.v.style);
        break;
      case "resetDenoise":
        this.v.style = resetStyleKeys(this.v.style, DENOISE_KEYS);
        renderDenoise(this.el.denoiseBody, this.v.style);
        break;
      case "resetParts":
        if (
          !confirm(
            "Put back the default parts and groups? The looks and sizes of this variant are lost.",
          )
        ) return;
        this.v.parts = defaultParts();
        this.v.groups = defaultGroups();
        this.selectPart(0);
        break;
      case "exportAll":
        void this.exportAll();
        return;
      case "download":
        void this.downloadPng();
        return;
      case "downloadJson":
        downloadText(
          `${this.v.name}.json`,
          formatVariant(this.v),
          "application/json",
        );
        return;
      case "loadJson":
        this.el.jsonFile.click();
        return;
      default:
        return;
    }
    this.edited();
  }

  private setPicking(on: boolean): void {
    this.picking = on;
    this.el.pickMode.checked = on;
    this.stage.setPicking(on);
    this.renderPartPanel();
  }

  private addSeed(hex: string): void {
    const p = this.part();
    if (!p) return this.status("Select a part first.", "error");
    if (p.rule.seeds.includes(hex)) {
      return this.status(`${hex} is already a colour of ${p.name}.`);
    }
    p.rule.seeds.push(hex);
    this.renderPartPanel();
    this.edited();
    this.status(`${hex} added to ${p.name}.`);
  }

  private addPart(): void {
    const name = prompt("Name of the new part", "Part")?.trim();
    if (!name) return;
    const id = uniqueId(slugId(name), this.v.parts.map((p) => p.id));
    const group = this.part()?.group ?? this.v.groups[0]?.id ?? "body";
    if (!this.v.groups.some((g) => g.id === group)) {
      this.v.groups.push(defaultGroup(group));
    }
    this.v.parts.splice(this.selected + 1, 0, {
      id,
      name: name.slice(0, 40),
      group,
      rule: defaultRule(),
      look: defaultLook(),
    });
    this.selectPart(this.selected + 1);
    this.setPicking(true);
    this.edited();
    this.status(
      `${name}: click its colours on the sheet (or the palette), then set its band.`,
    );
  }

  private renamePart(): void {
    const p = this.part();
    if (!p) return;
    const name = prompt("Name of the part", p.name)?.trim();
    if (!name || name === p.name) return;
    p.name = name.slice(0, 40);
    this.renderPartPanel();
    this.renderGroupPanel();
    this.edited();
  }

  private movePart(step: number): void {
    const i = this.selected, j = i + step;
    if (j < 0 || j >= this.v.parts.length) return;
    [this.v.parts[i], this.v.parts[j]] = [this.v.parts[j], this.v.parts[i]];
    this.selectPart(j);
    this.edited();
  }

  private removePart(): void {
    const p = this.part();
    if (!p || !confirm(`Remove the part ${p.name}?`)) return;
    this.v.parts.splice(this.selected, 1);
    for (const q of this.v.parts) {
      if (q.rule.inside === p.id) q.rule.inside = null;
    }
    this.selectPart(this.selected);
    this.edited();
  }

  // ------------------------------------------------------------ sheet pointer

  private pixelInfo(x: number, y: number) {
    const sheet = this.sheet;
    if (!sheet?.seg) return null;
    // What the parts are found in: the denoised pixels.
    const { img, lab } = this.cleaned(sheet);
    const p = y * img.width + x;
    const d = img.data;
    const hex = `#${
      [0, 1, 2].map((c) => d[p * 4 + c].toString(16).padStart(2, "0")).join("")
    }`;
    const cell = sheet.seg.cells.find((c) =>
      x >= c.x && x < c.x + sheet.seg!.cellW && y >= c.y &&
      y < c.y + sheet.seg!.cellH
    );
    return {
      p,
      hex,
      alpha: d[p * 4 + 3],
      label: sheet.seg.labels[p],
      cell,
      lab: [lab[p * 3], lab[p * 3 + 1], lab[p * 3 + 2]],
    };
  }

  /** colourDist of a pixel's OKLab to a seed: the measure the masks use. */
  private distTo(lab: number[], hex: string): number {
    const l = hexToLab(hex);
    return colourDist(lab[0], lab[1], lab[2], l[0], l[1], l[2]);
  }

  private onHover(at: PointerInfo | null): void {
    if (!at) {
      this.el.stageHint.textContent = this.timing
        ? `${this.sheet?.seg?.cells.length ?? 0} cells · ${this.timing}`
        : "";
      return;
    }
    const info = this.pixelInfo(at.x, at.y);
    if (!info) return;
    const part = info.label ? this.v.parts[info.label - 1] : null;
    const sel = this.part();
    let near = "";
    if (sel && info.alpha && sel.rule.seeds.length) {
      const d = Math.min(
        ...sel.rule.seeds.map((s) => this.distTo(info.lab, s)),
      );
      near = ` · ${sel.name} ${d.toFixed(1)} / ${sel.rule.tol}`;
    }
    let rel = "";
    if (info.cell?.box) {
      const b = info.cell.box;
      rel = ` · band ${
        ((at.y - info.cell.y + 0.5 - b.top) / Math.max(1, b.bottom - b.top))
          .toFixed(2)
      }`;
    }
    const where = info.cell ? `${info.cell.dir} f${info.cell.col}` : "";
    this.el.stageHint.textContent = info.alpha
      ? `${at.x},${at.y} ${where} · ${info.hex} α${info.alpha} · ${
        part ? part.name : "no part"
      }${rel}${near}`
      : `${at.x},${at.y} ${where} · empty`;
  }

  private onSheetClick(at: PointerInfo): void {
    const info = this.pixelInfo(at.x, at.y);
    if (!info || !info.alpha) return;
    const p = this.part();
    if (at.alt && p) {
      // Remove the seed closest to this colour.
      if (!p.rule.seeds.length) return;
      let best = 0, bestD = Infinity;
      p.rule.seeds.forEach((s, i) => {
        const d = this.distTo(info.lab, s);
        if (d < bestD) bestD = d, best = i;
      });
      const [gone] = p.rule.seeds.splice(best, 1);
      this.renderPartPanel();
      this.edited();
      return this.status(`${gone} removed from ${p.name}.`);
    }
    if (at.shift || this.picking) return this.addSeed(info.hex);
    if (info.label) this.selectPart(info.label - 1);
  }

  // ------------------------------------------------------------ variants

  /** Shows another variant; its edits (and the ones of this one) are kept. */
  private switchVariant(name: string): void {
    if (name === this.current || !this.edits.has(name)) return;
    const partId = this.part()?.id ?? "";
    this.current = name;
    this.prefs.variant = name;
    this.selectPartById(partId);
    this.savePrefs();
    this.renderAll();
  }

  /** Saves variant `name` (the current one by default); `create` refuses to replace a file. */
  private async save(name = this.current, create = false): Promise<boolean> {
    const v = this.edits.get(name);
    if (!v) return false;
    const sent = JSON.stringify(v);
    try {
      const { saved, variant } = await saveVariant(v, create);
      this.state.variants[variant.name] = variant;
      this.saved.set(variant.name, JSON.stringify(variant));
      // Edits made while saving stay; otherwise take the stored form.
      if (JSON.stringify(this.edits.get(name)) === sent) {
        this.edits.set(name, cloneVariant(variant));
      }
      this.status(`Saved ${saved}.`);
      return true;
    } catch (e) {
      this.status(`Save ${name}: ${(e as Error).message}`, "error");
      return false;
    }
  }

  private async saveCurrent(): Promise<void> {
    if (this.busy || !this.isDirty()) return;
    this.busy = true;
    this.renderDirty();
    await this.save();
    this.busy = false;
    this.renderAll();
  }

  private async saveAll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.renderDirty();
    const names = [...this.edits.keys()].filter((n) => this.isDirty(n));
    let ok = 0;
    for (const name of names) if (await this.save(name)) ok++;
    this.busy = false;
    this.renderAll();
    if (ok === names.length) {
      this.status(`Saved ${ok} variant${ok === 1 ? "" : "s"}.`);
    }
  }

  private askName(title: string, base: string): string | null {
    const name = prompt(title, base)?.trim();
    if (!name) return null;
    if (!ASSET_CONF_NAME.test(name)) {
      this.status(`${name}: letters, digits, _ and - only.`, "error");
      return null;
    }
    if (this.edits.has(name)) {
      this.status(`${name} exists already.`, "error");
      return null;
    }
    return name;
  }

  /** A new variant (default parts) or a copy of this one, saved at once under a new name. */
  private async newVariant(copy: boolean): Promise<void> {
    if (this.busy) return;
    const name = this.askName(
      copy ? "Name of the copy" : "Name of the new variant",
      copy ? `${this.current}-2` : "hero",
    );
    if (!name) return;
    this.edits.set(
      name,
      copy ? { ...cloneVariant(this.v), name } : defaultVariant(name),
    );
    this.busy = true;
    const ok = await this.save(name, true);
    this.busy = false;
    if (!ok) {
      this.edits.delete(name);
      this.renderDirty();
      return;
    }
    this.switchVariant(name);
  }

  private async removeVariant(): Promise<void> {
    const name = this.current;
    if (
      name === DEFAULT_VARIANT ||
      !confirm(`Delete ${name}.json? Its exported PNGs stay.`)
    ) return;
    try {
      await deleteVariant(name);
    } catch (e) {
      return this.status(`Delete: ${(e as Error).message}`, "error");
    }
    delete this.state.variants[name];
    this.saved.delete(name);
    this.edits.delete(name);
    this.current = this.edits.has(DEFAULT_VARIANT)
      ? DEFAULT_VARIANT
      : [...this.edits.keys()][0] ?? DEFAULT_VARIANT;
    this.prefs.variant = this.current;
    this.selectPartById(this.part()?.id ?? "");
    this.savePrefs();
    this.renderAll();
    this.status(`Deleted ${name}.json.`);
  }

  private revert(): void {
    const stored = this.state.variants[this.current];
    if (!stored || !confirm(`Drop the changes of ${this.current}?`)) return;
    this.v = cloneVariant(stored);
    this.renderAll();
  }

  /** Replaces the edited variant with a JSON file (kept under the current name; saved on Save). */
  private async loadJson(file: File): Promise<void> {
    try {
      const v = normalizeVariant(JSON.parse(await file.text()), this.current);
      v.name = this.current;
      this.v = v;
      this.selectPartById("");
      this.renderAll();
      this.status(`${file.name} loaded into ${this.current} (not saved yet).`);
    } catch (e) {
      this.status(`${file.name}: ${(e as Error).message}`, "error");
    }
  }

  // ------------------------------------------------------------ export

  private async toPng(
    pixels: Uint8ClampedArray,
    w: number,
    h: number,
  ): Promise<Blob> {
    const canvas = new OffscreenCanvas(w, h);
    canvas.getContext("2d")!.putImageData(
      new ImageData(new Uint8ClampedArray(pixels), w, h),
      0,
      0,
    );
    return await canvas.convertToBlob({ type: "image/png" });
  }

  private async downloadPng(): Promise<void> {
    const sheet = this.sheet;
    if (!sheet) return;
    const seg = this.ensureSeg(sheet);
    const { img, lab } = this.cleaned(sheet);
    const pixels = renderSheet(img, lab, seg, this.v);
    downloadBlob(
      await this.toPng(pixels, sheet.img.width, sheet.img.height),
      exportName(this.v.name, sheet.file),
    );
  }

  /** Renders the variant of every reference sheet and writes img/asset-gen/<exportDir>/<variant>-<sheet>.png. */
  private async exportAll(): Promise<void> {
    if (this.busy) return;
    const sources = this.state.sources;
    if (!sources.length) return this.status("No animation to export.", "error");
    this.busy = true;
    this.renderDirty();
    const v = cloneVariant(this.v);
    const written: string[] = [];
    try {
      for (const [i, s] of sources.entries()) {
        this.status(`Export ${i + 1}/${sources.length}: ${shortName(s.file)}…`);
        let sheet = this.sheets.get(s.file);
        let img: SheetImage, lab: Float32Array;
        if (sheet) img = sheet.img, lab = sheet.lab;
        else {
          const px = await loadSheetPixels(s.file);
          img = { width: px.width, height: px.height, data: px.data };
          lab = labImage(img.data);
        }
        if (sheet?.clean && sheet.clean.key === cleanKey(v.style)) {
          img = sheet.clean.img, lab = sheet.clean.lab;
        } else ({ img, lab } = cleanSheet(img, lab, v.style));
        const seg = sheet && sheet.segKey === segmentKey(v) && sheet.seg
          ? sheet.seg
          : segmentSheet(img, lab, v);
        const png = await this.toPng(
          renderSheet(img, lab, seg, v),
          img.width,
          img.height,
        );
        const { written: path } = await putExport(
          v.exportDir,
          exportName(v.name, s.file),
          png,
        );
        written.push(path);
        sheet = undefined;
        // Let the page breathe between sheets.
        await new Promise((r) => setTimeout(r, 0));
      }
      this.written = written;
      this.status(
        `Exported ${written.length} sheets to ${this.state.exportRoot}/${v.exportDir}/${
          this.isDirty() ? " (the variant itself is not saved)" : ""
        }.`,
      );
    } catch (e) {
      this.written = written;
      this.status(`Export: ${(e as Error).message}`, "error");
    } finally {
      this.busy = false;
      this.renderDirty();
      this.renderExportPanel();
    }
  }

  // ------------------------------------------------------------ bindings

  private bindHeader(): void {
    byId("btnReload").addEventListener("click", () => void this.reload());
    this.el.btnRevert.addEventListener("click", () => this.revert());
    this.el.btnSaveAll.addEventListener("click", () => void this.saveAll());
    this.el.btnSave.addEventListener("click", () => void this.saveCurrent());
    this.el.viewMode.addEventListener("click", (ev) => {
      const view = (ev.target as HTMLElement).closest<HTMLElement>(
        "[data-view]",
      )?.dataset.view as ViewMode | undefined;
      if (view) this.setView(view);
    });
    this.setView(this.prefs.view);
    this.el.viewScale.addEventListener("change", () => {
      this.prefs.scale = clampNum(this.el.viewScale.value, {
        min: 0.25,
        max: 6,
      }, this.prefs.scale);
      this.el.viewScale.value = String(this.prefs.scale);
      this.applyScale();
      this.savePrefs();
    });
    this.el.showGrid.addEventListener("change", () => {
      this.prefs.grid = this.el.showGrid.checked;
      this.savePrefs();
      this.drawOverlay();
    });
    this.el.showBands.addEventListener("change", () => {
      this.prefs.bands = this.el.showBands.checked;
      this.savePrefs();
      this.drawOverlay();
    });
    this.el.pickMode.addEventListener(
      "change",
      () => this.setPicking(this.el.pickMode.checked),
    );
    this.el.jsonFile.addEventListener("change", () => {
      const file = this.el.jsonFile.files?.[0];
      this.el.jsonFile.value = "";
      if (file) void this.loadJson(file);
    });
  }

  private setView(view: ViewMode): void {
    this.prefs.view = view;
    for (
      const b of this.el.viewMode.querySelectorAll<HTMLElement>("[data-view]")
    ) {
      b.setAttribute("aria-checked", String(b.dataset.view === view));
    }
    this.savePrefs();
    this.schedule();
  }

  private bindSidebar(): void {
    byId("btnNew").addEventListener("click", () => void this.newVariant(false));
    byId("btnDuplicate").addEventListener(
      "click",
      () => void this.newVariant(true),
    );
    this.el.btnDelete.addEventListener(
      "click",
      () => void this.removeVariant(),
    );
    byId("btnAddPart").addEventListener("click", () => this.addPart());
    byId("btnRenamePart").addEventListener("click", () => this.renamePart());
    byId("btnPartUp").addEventListener("click", () => this.movePart(-1));
    byId("btnPartDown").addEventListener("click", () => this.movePart(1));
    byId("btnRemovePart").addEventListener("click", () => this.removePart());
  }

  /** Fields and buttons of both menus (data-scope / data-action). */
  private bindInspector(): void {
    for (const root of [this.el.inspector, this.el.sidebar]) {
      this.bindFields(root);
    }
  }

  private bindFields(root: HTMLElement): void {
    root.addEventListener("input", (ev) => {
      const el = ev.target as HTMLInputElement;
      if (
        el.dataset.scope && el.type !== "checkbox" && el.tagName !== "SELECT"
      ) this.onField(el, false);
    });
    root.addEventListener("change", (ev) => {
      const el = ev.target as HTMLInputElement;
      if (el.dataset.action) return this.onAction(el.dataset.action, el);
      if (el.dataset.scope) this.onField(el, true);
    });
    root.addEventListener("click", (ev) => {
      const el = (ev.target as HTMLElement).closest<HTMLElement>(
        "[data-action]",
      );
      // Checkboxes with an action fire on change.
      if (el && root.contains(el) && !(el instanceof HTMLInputElement)) {
        this.onAction(el.dataset.action!, el);
      }
    });
  }

  private bindKeys(): void {
    document.addEventListener("keydown", (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
        ev.preventDefault();
        void this.saveCurrent();
        return;
      }
      if (isTyping() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const key = ev.key;
      if (key === " ") {
        ev.preventDefault();
        if (!this.peek) {
          this.peek = true;
          this.schedule();
        }
      } else if (key === "p" || key === "P") this.setPicking(!this.picking);
      else if (key === "v" || key === "V") this.setView("result");
      else if (key === "o" || key === "O") this.setView("original");
      else if (key === "m" || key === "M") this.setView("mask");
      else if ((key === "h" || key === "H") && this.part()) {
        this.part()!.look.hide = !this.part()!.look.hide;
        this.renderPartPanel();
        this.edited();
      } else if (key === "ArrowUp" || key === "ArrowDown") {
        ev.preventDefault();
        this.selectPart(this.selected + (key === "ArrowUp" ? -1 : 1));
      } else if (key === "PageUp" || key === "PageDown") {
        ev.preventDefault();
        this.stepSource(key === "PageUp" ? -1 : 1);
      } else if (key === "Escape" && this.picking) this.setPicking(false);
    });
    document.addEventListener("keyup", (ev) => {
      if (ev.key === " " && this.peek) {
        this.peek = false;
        this.schedule();
      }
    });
  }
}
