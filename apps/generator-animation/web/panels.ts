/// <reference lib="dom" />
/** Animation Variants: the panels around the sheet (sources, parts, palette, export). */
import { DEFAULT_VARIANT } from "@iso-engine/generator/anim/model.ts";
import {
  renderDenoise,
  renderExport,
  renderGroup,
  renderPart,
  renderPartPick,
  renderStyle,
} from "./ui/inspector.ts";
import { renderPalette, renderSources, renderVariants } from "./ui/sidebar.ts";
import { schedule, selectSource } from "./sheets.ts";
import { addSeed } from "./editing.ts";
import { switchVariant } from "./variants.ts";
import { type AnimGenApp } from "./app.ts";

export function selectPart(app: AnimGenApp, i: number): void {
  app.selected = Math.max(0, Math.min(app.v.parts.length - 1, i));
  app.savePrefs();
  showPartPick(app);
  showPartPanel(app);
  showGroupPanel(app);
  schedule(app);
}

export function selectPartById(app: AnimGenApp, id: string): void {
  const i = app.v.parts.findIndex((p) => p.id === id);
  app.selected = i >= 0 ? i : 0;
}

export function renderAll(app: AnimGenApp): void {
  app.selected = Math.max(
    0,
    Math.min(app.v.parts.length - 1, app.selected),
  );
  showSources(app);
  showPartPick(app);
  showPalette(app);
  showPartPanel(app);
  showGroupPanel(app);
  renderStyle(app.el.styleBody, app.v.style);
  renderDenoise(app.el.denoiseBody, app.v.style);
  showExportPanel(app);
  showDirty(app);
  app.shownKey = "";
  schedule(app);
}

export function showSources(app: AnimGenApp): void {
  renderSources(
    app.el.sourceList,
    app.state.sources,
    app.sheet?.file ?? "",
    (f) => void selectSource(app, f),
  );
  app.el.sourceCount.textContent = String(app.state.sources.length);
}

export function showPartPick(app: AnimGenApp): void {
  renderPartPick(
    app.el.partPick,
    app.v,
    app.sheet?.seg?.counts ?? null,
    app.selected,
    {
      select: (i) => selectPart(app, i),
      toggleHide: (i) => {
        app.v.parts[i].look.hide = !app.v.parts[i].look.hide;
        edited(app);
        if (i === app.selected) showPartPanel(app);
      },
    },
  );
}

export function showPalette(app: AnimGenApp): void {
  renderPalette(
    app.el.palette,
    app.sheet?.palette ?? [],
    app.v,
    (hex) => addSeed(app, hex),
  );
}

export function showPartPanel(app: AnimGenApp): void {
  renderPart(app.el.partBody, app.v, app.selected, app.picking);
  app.el.partLabel.textContent = app.part()?.id ?? "";
}

export function showGroupPanel(app: AnimGenApp): void {
  const g = app.group();
  renderGroup(app.el.groupBody, app.v, app.part(), g);
  app.el.groupLabel.textContent = g?.id ?? "";
}

export function showExportPanel(app: AnimGenApp): void {
  renderExport(app.el.exportBody, app.v, {
    exportRoot: app.state.exportRoot,
    confDir: app.state.confDir,
    sources: app.state.sources.length,
    written: app.written,
  });
}

/** Variant list, header buttons and title, after a change of what is saved or edited. */
export function showDirty(app: AnimGenApp): void {
  const dirty = app.isDirty();
  app.el.btnSave.disabled = !dirty || app.busy;
  app.el.btnSaveAll.disabled = !app.anyDirty() || app.busy;
  app.el.btnRevert.disabled = !dirty || !app.configs.get(app.current)?.saved ||
    app.busy;
  app.el.btnDelete.disabled = app.current === DEFAULT_VARIANT ||
    !app.configs.get(app.current)?.saved || app.busy;
  document.title = `${dirty ? "• " : ""}${app.current} · Animation Variants`;
  renderVariants(
    app.el.variantList,
    [...app.configs.keys()],
    app.current,
    (n) => app.isDirty(n),
    (n) => switchVariant(app, n),
  );
}

/** After any change of the variant. */
export function edited(app: AnimGenApp): void {
  showDirty(app);
  showPartPick(app);
  schedule(app);
}
