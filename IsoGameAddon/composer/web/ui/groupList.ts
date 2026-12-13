/// <reference lib="dom" />
/** Left column: the groups (show, rename, delete) and their rows. */
import { h } from "../../../core/web/dom.ts";
import { NOT_USED } from "../constants.ts";
import { rowTuned } from "../model/config.ts";
import { deleteGroup, renameGroup, showGroup } from "../model/groups.ts";
import type { Group } from "../types.ts";
import type { ComposerContext } from "./context.ts";

const tunedMark = () => h("span", { class: "tuned" }, " tuned");

export class GroupListView {
  private readonly root: HTMLElement;

  constructor(private readonly ctx: ComposerContext) {
    this.root = ctx.els.groupList;
    this.bind();
  }

  render(): void {
    const open = new Set(
      [...this.root.querySelectorAll<HTMLElement>("details[open]")].map((node) => node.dataset.name),
    );
    this.root.replaceChildren(...this.ctx.state.groups.map((g) => this.groupNode(g, open.has(g.name))));
  }

  private groupNode(group: Group, open: boolean): HTMLDetailsElement {
    const { state, library } = this.ctx;
    const active = group.name === state.activeGroup;
    const summary = h(
      "summary",
      null,
      h("button", {
        type: "button",
        class: "gname",
        draggable: true,
        title: "Show this group, or drag it onto the stage",
        dataset: { show: group.name, drag: JSON.stringify({ kind: "group", name: group.name }) },
      }, group.name),
      h("span", { class: "count" }, group.rows.length),
    );

    const body = h("div", { class: "group-body" });
    if (group.name !== NOT_USED) {
      body.append(
        h("input", {
          type: "text",
          class: "rename",
          value: group.name,
          dataset: { rename: group.name },
          attrs: { "aria-label": "Rename " + group.name },
        }),
        h("button", { type: "button", class: "danger", dataset: { delete: group.name } }, "Delete group"),
      );
    }
    if (!group.rows.length) body.append(h("div", { class: "hint" }, "Drop rows here."));
    for (const ref of group.rows) {
      const row = library.row(ref.file, ref.index);
      body.append(h(
        "div",
        { class: "mini-row", dataset: { file: ref.file, index: String(ref.index) } },
        h("b", null, `${ref.file} · row ${ref.index}`),
        h(
          "span",
          { class: "size" },
          row ? `${row.sheetW}×${row.sheetH}` : "",
          rowTuned(state, ref.file, ref.index) && tunedMark(),
        ),
      ));
    }

    const details = h(
      "details",
      { class: "group disclose" + (active ? " is-active" : ""), dataset: { name: group.name } },
      summary,
      body,
    );
    details.open = open;
    return details;
  }

  /** Updates the "tuned" marks without rebuilding the list (inputs keep focus). */
  refreshTuned(): void {
    for (const line of this.root.querySelectorAll<HTMLElement>(".mini-row[data-file]")) {
      const size = line.querySelector(".size");
      if (!size) continue;
      const on = rowTuned(this.ctx.state, line.dataset.file!, Number(line.dataset.index));
      const mark = size.querySelector(".tuned");
      if (on && !mark) size.append(tunedMark());
      else if (!on && mark) mark.remove();
    }
  }

  private bind(): void {
    const { ctx, root } = this;
    root.addEventListener("click", (event) => {
      const target = event.target as Element;
      const show = target.closest<HTMLElement>("[data-show]");
      if (show) {
        event.preventDefault();
        ctx.edit(() => showGroup(ctx.state, show.dataset.show!), { resetScroll: true });
        return;
      }
      const remove = target.closest<HTMLElement>("[data-delete]");
      const name = remove?.dataset.delete;
      if (name && confirm(`Delete group "${name}"? Its rows return to ${NOT_USED}.`)) {
        ctx.edit(() => deleteGroup(ctx.state, name), { resetScroll: true });
      }
    });
    root.addEventListener("change", (event) => {
      const input = (event.target as Element).closest<HTMLInputElement>("[data-rename]");
      if (!input) return;
      const oldName = input.dataset.rename!;
      let renamed = false;
      ctx.edit(() => (renamed = renameGroup(ctx.state, oldName, input.value)));
      if (!renamed) input.value = oldName;
    });
  }
}
