/// <reference lib="dom" />
/** Left column: the source sheets of each folder of img/asset-gen, with what is modified. */
import { byId, h, rememberFolders } from "../../../../libs/web/dom.ts";
import { fixedName } from "@iso-engine/asset/fixedSheet.ts";
import { modCounts, sheetModsEmpty } from "@iso-engine/asset/sheet/model.ts";
import type { SheetFile } from "../types.ts";
import type { AppContext, DirEntry } from "./context.ts";

export class FileListView {
  private readonly root = byId("fileList");
  /** Folders the user opened or closed (else: open when it holds the sheet shown). */
  private readonly toggled = rememberFolders(this.root);

  constructor(private readonly ctx: AppContext) {
    this.root.addEventListener("click", (event) => {
      const item = (event.target as Element).closest<HTMLElement>(
        ".menu-item[data-file]",
      );
      if (item) ctx.select(item.dataset.dir!, item.dataset.file!);
    });
  }

  private matches(entry: DirEntry, file: SheetFile): boolean {
    const { search, filter } = this.ctx.state;
    const q = search.trim().toLowerCase();
    if (q && !`${entry.dir}/${file.name}`.toLowerCase().includes(q)) {
      return false;
    }
    const empty = sheetModsEmpty(entry.config.sheets[file.name]);
    switch (filter) {
      case "modified":
        return !empty;
      case "unsaved":
        return this.ctx.isSheetDirty(entry, file.name);
      case "fixed":
        return file.fixed;
      case "plain":
        return empty;
      default:
        return true;
    }
  }

  render(): void {
    const { state } = this.ctx;
    const nodes: HTMLElement[] = [];
    let total = 0, modified = 0;
    for (const entry of state.dirs) {
      total += entry.files.length;
      modified += entry.files.filter((f) =>
        !sheetModsEmpty(entry.config.sheets[f.name])
      ).length;
      const files = entry.files.filter((f) => this.matches(entry, f));
      if (!files.length) continue;
      const live = state.selected?.dir === entry.dir;
      const details = h(
        "details",
        {
          class: "folder disclose" + (live ? " is-current" : ""),
          dataset: { folder: entry.dir },
        },
        h(
          "summary",
          null,
          entry.dir,
          this.ctx.isDirDirty(entry) &&
            h("span", { class: "dirty-dot", title: "Not saved" }),
          h("span", { class: "count" }, files.length),
        ),
        h(
          "div",
          { class: "folder-items" },
          ...files.map((f) => this.itemNode(entry, f)),
        ),
      );
      details.open = !!state.search.trim() ||
        (this.toggled.get(entry.dir) ?? live);
      nodes.push(details);
    }
    this.root.replaceChildren(
      ...(nodes.length
        ? nodes
        : [h("p", { class: "empty" }, "No sheet matches.")]),
    );
    byId("totals").textContent =
      `${state.dirs.length} folders · ${total} sheets · ${modified} modified`;
  }

  private itemNode(entry: DirEntry, file: SheetFile): HTMLButtonElement {
    const sel = this.ctx.state.selected;
    const active = sel?.dir === entry.dir && sel.file === file.name;
    const c = modCounts(entry.config.sheets[file.name]);
    const mods = (c.sheet ? 1 : 0) + c.rows + c.cells + c.moved;
    const parts = [
      c.sheet && "sheet",
      c.rows && `${c.rows} rows`,
      c.cells && `${c.cells} cells`,
      c.moved && `${c.moved} moved cells`,
    ].filter(Boolean);
    return h(
      "button",
      {
        type: "button",
        class: "menu-item" + (active ? " is-active" : ""),
        title: `${entry.dir}/${file.name} · ${file.width}×${file.height}` +
          (parts.length ? `\nModified: ${parts.join(", ")}` : "") +
          (file.onlyFixed
            ? `\nOnly ${
              fixedName(file.name)
            } exists: it is the source; saving first copies it to ${file.name}`
            : file.fixed
            ? `\n${fixedName(file.name)} exists: the Row Composer reads it`
            : ""),
        dataset: { dir: entry.dir, file: file.name },
      },
      h("span", { class: "name" }, file.name),
      this.ctx.isSheetDirty(entry, file.name) &&
        h("span", { class: "dirty-dot", title: "Not saved" }),
      file.onlyFixed
        ? h("span", {
          class: "badge partial",
          title: `Only ${fixedName(file.name)} exists`,
        }, "fixed only")
        : file.fixed &&
          h(
            "span",
            { class: "badge used", title: "Has a _fixed.png" },
            "fixed",
          ),
      mods > 0 &&
        h("span", { class: "badge partial", title: parts.join(", ") }, mods),
    );
  }
}
