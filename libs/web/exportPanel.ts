/// <reference lib="dom" />
/**
 * The "Export as 2D IsoAsset" panel of the 3D asset apps (Voxel Environment, Voxel Building): the picture of the
 * iso sheet, its size, the asset's name, where the export stands in plain words, the button, and once exported the
 * link to that sheet in the Asset Manager. exportLink() is the same link for a row of a list.
 */
import type { ExportState } from "@iso-engine/asset/isoExport.ts";
import type { Raster } from "@iso-engine/raster/raster.ts";
import { appHref, askServer } from "./appNav.ts";
import { h } from "./dom.ts";

export const EXPORT_WORDS: Record<ExportState, string> = {
  none: "not exported",
  exported: "exported",
  changed: "changed since the export",
};

export interface ExportView {
  /** The asset's name (its label in the Asset Manager), or "" when nothing can be exported. */
  name: string;
  /** null: being checked. */
  state: ExportState | null;
  /** The iso sheet: one row, every direction. */
  picture: Raster | null;
  /** The sheet in the Asset Manager ("voxel-env/VoxTree.png"). */
  src: string;
  note?: string;
  error?: string;
  busy?: boolean;
  onExport(): void;
}

/** The Asset Manager opened on one sheet. */
export const managerHref = (src: string): string => appHref(`/asset-manager/#${encodeURI(src)}`);

function link(src: string, text: string, cls: string): HTMLAnchorElement {
  const a = h("a", { class: cls, href: managerHref(src), target: "_blank", title: `Open ${src} in the Asset Manager` }, text);
  // Alone on its own port, the link points to the main server: known only after asking.
  askServer().then(() => a.href = managerHref(src));
  a.addEventListener("click", (e) => e.stopPropagation());
  return a;
}

/** The small mark of an exported item in a list. */
export const exportLink = (src: string): HTMLAnchorElement => link(src, "2D ↗", "export-mark");

function canvasOf(picture: Raster): HTMLCanvasElement {
  const canvas = h("canvas", { class: "export-sheet" });
  canvas.width = picture.width, canvas.height = picture.height;
  canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(picture.data), picture.width, picture.height), 0, 0);
  return canvas;
}

export function renderExportPanel(root: HTMLElement, v: ExportView): void {
  const state = v.busy ? "exporting…" : v.state ? EXPORT_WORDS[v.state] : "checking…";
  const button = h("button", { type: "button", class: "primary", disabled: !v.name || !!v.busy }, v.state === "none" || !v.state ? "Export" : "Export again");
  button.addEventListener("click", () => v.onExport());
  root.classList.add("export-panel");
  root.replaceChildren(
    h("h2", null, "Export as 2D IsoAsset"),
    ...(v.picture ? [canvasOf(v.picture), h("p", { class: "help" }, `NE · NW · SW · SE, ${v.picture.width} × ${v.picture.height} px`)] : []),
    h("p", null, "Name: ", h("b", { class: "mono" }, v.name || "—")),
    h("p", null, "State: ", h("b", { class: `export-state is-${v.state ?? "checking"}` }, v.name ? state : "nothing to export")),
    ...(v.note ? [h("p", { class: "help" }, v.note)] : []),
    ...(v.error ? [h("p", { class: "export-error", attrs: { role: "alert" } }, v.error)] : []),
    h("div", { class: "btn-row" }, button, ...(v.name && v.state && v.state !== "none" ? [link(v.src, "Open in Asset Manager ↗", "btn")] : [])),
  );
}
