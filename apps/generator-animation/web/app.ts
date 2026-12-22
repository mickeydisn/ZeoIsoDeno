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
import {
  cloneVariant,
  DEFAULT_VARIANT,
  defaultVariant,
} from "@iso-engine/generator/anim/model.ts";
import type { Group, Part, ServerState, Variant } from "./types.ts";
import { animFields, loadAnimSettings } from "../../../libs/web/anim/animPreview.ts";
import {
  byId,
  setStatusLine,
  warnBeforeUnload,
  writeLocal,
} from "../../../libs/web/dom.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import { fetchState } from "./api.ts";
import { Stage } from "./ui/stage.ts";
import { loadPrefs, PREFS_KEY, type Sheet } from "./prefs.ts";
import { applyScale, buildAnim, selectSource } from "./sheets.ts";
import { renderAll, selectPartById } from "./panels.ts";
import { onHover, onSheetClick } from "./pointer.ts";
import { switchVariant } from "./variants.ts";
import {
  bindHeader,
  bindInspector,
  bindKeys,
  bindSidebar,
} from "./bindings.ts";

export class AnimGenApp {
  state: ServerState = {
    refDir: "",
    confDir: "",
    exportRoot: "",
    sources: [],
    variants: {},
    errors: [],
  };

  /** Stored text of each variant, to tell edits. */
  saved = new Map<string, string>();

  /** Every variant as edited (switching keeps the edits, Save all saves them). */
  edits = new Map<string, Variant>();

  current = DEFAULT_VARIANT;

  sheets = new Map<string, Sheet>();

  sheet: Sheet | null = null;

  loading = "";

  selected = 0;

  prefs = loadPrefs();

  anim = loadAnimSettings();

  picking = false;

  /** Space held: show the original. */
  peek = false;

  busy = false;

  written: string[] = [];

  raf = 0;

  /** What the sheet canvas shows now: [view, key], to skip redraws. */
  shownKey = "";

  timing = "";

  readonly el = {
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

  readonly stage = new Stage(byId("shot"), byId("animBox"), this.anim, {
    hover: (p) => onHover(this, p),
    click: (p) => onSheetClick(this, p),
  });

  async start(): Promise<void> {
    // Deep link: #<variant>/<sheet>, read before anything rewrites the hash.
    const [hashVariant, hashSource] = decodeURIComponent(location.hash.slice(1))
      .split("/");
    if (hashVariant) this.prefs.variant = hashVariant;
    if (hashSource) this.prefs.source = hashSource;
    bindHeader(this);
    bindSidebar(this);
    bindInspector(this);
    bindKeys(this);
    warnBeforeUnload(() => this.anyDirty());
    this.el.previewBody.append(animFields(this.anim, () => buildAnim(this)));
    this.el.viewScale.value = String(this.prefs.scale);
    this.el.showGrid.checked = this.prefs.grid;
    this.el.showBands.checked = this.prefs.bands;
    applyScale(this);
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
  get v(): Variant {
    let v = this.edits.get(this.current);
    if (!v) this.edits.set(this.current, v = defaultVariant(this.current));
    return v;
  }

  set v(value: Variant) {
    this.edits.set(this.current, value);
  }

  /** Reads the variants and the reference folder again (unsaved edits are dropped, after asking). */
  async reload(ask = true): Promise<void> {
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
    selectPartById(this, this.prefs.part);
    renderAll(this);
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
    if (source) await selectSource(this, source);
  }

  isDirty = (name = this.current): boolean => {
    const v = this.edits.get(name);
    return !!v && this.saved.get(name) !== JSON.stringify(v);
  };

  anyDirty = (): boolean => [...this.edits.keys()].some((n) => this.isDirty(n));

  savePrefs(): void {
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
  async followHash(): Promise<void> {
    const [name, source] = decodeURIComponent(location.hash.slice(1)).split(
      "/",
    );
    if (name && this.edits.has(name) && name !== this.current) {
      switchVariant(this, name);
    }
    if (
      source && source !== this.sheet?.file &&
      this.state.sources.some((s) => s.file === source)
    ) await selectSource(this, source);
  }

  status(message: string, kind?: "error"): void {
    setStatusLine(this.el.status, message, kind);
  }

  // ------------------------------------------------------------ panels

  part = (): Part | undefined => this.v.parts[this.selected];

  /** The group of the selected part. */
  group = (): Group | undefined =>
    this.v.groups.find((g) => g.id === this.part()?.group);
}
