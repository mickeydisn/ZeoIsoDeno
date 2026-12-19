/// <reference lib="dom" />
/**
 * Right column: the config of the selected sheet, in collapsible sections like the other apps
 * (Config, Animation for the anim layout, Source, Rows, File). Each section remembers whether it
 * is open across renders.
 */
import {
  ASSET_IMG_TYPES,
  assetImageCells,
  isAnimImgType,
} from "@iso-engine/asset/sheetConfig.ts";
import { animFields } from "../../../../libs/web/animPreview.ts";
import { appHref } from "../../../../libs/web/appNav.ts";
import { byId, h } from "../../../../libs/web/dom.ts";
import {
  composerSource,
  groupNameError,
  isDirty,
  isFolderConf,
  outsideCount,
  resetLabels,
  setImgType,
  slotCount,
  useAllRows,
} from "@iso-engine/asset/manager/model.ts";
import { useHash } from "@iso-engine/generator/building/assets/usage.ts";
import type { ConfEntry, SheetItem, TypeAssetGroupConfig } from "../types.ts";
import type { AppContext } from "./context.ts";

const LAYOUTS = ASSET_IMG_TYPES;

type SectionId = "config" | "anim" | "source" | "rows" | "used" | "file";

export class InspectorView {
  private readonly root = byId("inspector");
  /** Sections the user closed; every section starts open. */
  private readonly closed = new Set<string>();

  constructor(private readonly ctx: AppContext) {
    // "toggle" does not bubble: listen in the capture phase.
    this.root.addEventListener("toggle", (event) => {
      const sec = event.target as HTMLDetailsElement;
      const id = sec.dataset?.sec;
      if (!id) return;
      if (sec.open) this.closed.delete(id);
      else this.closed.add(id);
    }, true);
    this.root.addEventListener("click", (event) => {
      const action = (event.target as Element).closest<HTMLElement>(
        "[data-action]",
      )?.dataset.action;
      if (action) this.run(action);
    });
    this.root.addEventListener("change", (event) => {
      const input = event.target as HTMLInputElement;
      const field = input.dataset.field;
      if (field) this.change(field, input);
    });
  }

  render(): void {
    const item = this.ctx.selectedItem();
    const entry = this.ctx.currentEntry();
    const focused = this.root.contains(document.activeElement)
      ? document.activeElement?.id
      : undefined;

    if (!item) {
      this.root.replaceChildren(
        this.section("config", "Settings", "", [
          h("p", { class: "hint" }, "No sheet."),
          h("p", { class: "help" }, "Pick a sheet in the list on the left."),
        ]),
      );
    } else if (!entry) this.root.replaceChildren(...this.noConfig(item));
    else this.root.replaceChildren(...this.form(item, entry));

    if (focused) document.getElementById(focused)?.focus();
  }

  /** A collapsible inspector section: `<details class="insp-sec disclose">`. */
  private section(
    id: SectionId,
    title: string,
    hint: string,
    body: Node[],
  ): HTMLDetailsElement {
    return h(
      "details",
      {
        class: "insp-sec disclose",
        id: `sec-${id}`,
        open: !this.closed.has(id),
        dataset: { sec: id },
      },
      h(
        "summary",
        null,
        h("h2", null, title),
        h("span", { class: "hint", title: hint }, hint),
      ),
      h("div", { class: "inspector-body" }, ...body),
    );
  }

  private noConfig(item: SheetItem): Node[] {
    return [
      this.section("config", "Settings", "none", [
        h(
          "p",
          { class: "hint" },
          "No config uses this sheet, so the game does not load it.",
        ),
        h("button", {
          type: "button",
          class: "primary",
          dataset: { action: "create" },
        }, "Create config"),
        h(
          "p",
          { class: "help" },
          "Creates a config for this sheet with default cells. Save it to write the file.",
        ),
      ]),
      this.source(item),
    ];
  }

  /**
   * The animation preview of the anim layout: Play (animation or frames
   * grid), frame rate and axis. View only, shared with the Row Composer.
   */
  private anim(): HTMLDetailsElement {
    const { anim } = this.ctx.state;
    // The ticker reads the frame rate live: only Play and Axis rebuild the slots.
    const fields = animFields(
      anim,
      (key) => this.ctx.render({ rows: key !== "fps" }),
    );
    return this.section(
      "anim",
      "Animation",
      anim.play ? `${anim.fps} fps` : "off",
      [fields, h("p", { class: "help" }, "Preview only: Play animates the rows here, nothing is saved.")],
    );
  }

  /** The Row Composer config and group that export this sheet, as a link. */
  private source(item: SheetItem): HTMLDetailsElement {
    const { state } = this.ctx;
    const link = composerSource(item.path, state.imageDir, state.composer);
    const nodes: Node[] = [];
    if (!link) {
      nodes.push(
        h("p", { class: "hint" }, "No Row Composer config exports this sheet."),
        h(
          "p",
          { class: "help" },
          "The Row Composer cuts sheets from sources. A sheet drawn by hand has no source.",
        ),
      );
      return this.section("source", "Source", "", nodes);
    }
    nodes.push(h(
      "a",
      {
        class: "btn",
        href: appHref(
          `/asset-composer/#${encodeURIComponent(link.config)}/${
            encodeURIComponent(link.group)
          }`,
        ),
        title:
          `Row Composer: group "${link.group}" of iso-config/asset-composer/${link.config}.json`,
      },
      `Row Composer: ${link.config} › ${link.group}`,
    ));
    const source = state.composer.find((c) => c.name === link.config)?.source;
    if (source) {
      nodes.push(h("p", { class: "hint mono" }, `Cut from ${source}/`));
    }
    nodes.push(h(
      "p",
      { class: "help" },
      "Opens the Row Composer on the group that exports this sheet.",
    ));
    return this.section("source", "Source", link.config, nodes);
  }

  private form(item: SheetItem, entry: ConfEntry): Node[] {
    const { config } = entry;
    const { state } = this.ctx;
    const mgroups = [...new Set(state.entries.map((e) => e.config.mgroup))]
      .sort();
    const nodes: Node[] = [];

    if (item.entries.length > 1) {
      nodes.push(h(
        "label",
        { class: "field" },
        `${item.entries.length} configs use this sheet`,
        h(
          "select",
          { id: "fEntry", dataset: { field: "entry" } },
          ...item.entries.map((e, i) =>
            h(
              "option",
              { value: String(i), selected: i === state.entryIndex },
              e.config.group,
            )
          ),
        ),
      ));
    }

    const field = (label: string, input: HTMLElement) =>
      h("label", { class: "field" }, label, input);
    nodes.push(
      field(
        "Group (file name)",
        h("input", {
          id: "fGroup",
          type: "text",
          value: config.group,
          dataset: { field: "group" },
          spellcheck: false,
        }),
      ),
      h("p", { class: "help" }, "Names the config file. Renaming it renames the file on save."),
      field(
        "Menu group (mgroup)",
        h("input", {
          id: "fMgroup",
          type: "text",
          value: config.mgroup,
          dataset: { field: "mgroup" },
          spellcheck: false,
          attrs: { list: "mgroups" },
        }),
      ),
      h("p", { class: "help" }, "Groups the assets in the game's pickers."),
      h(
        "datalist",
        { id: "mgroups" },
        ...mgroups.map((m) => h("option", { value: m })),
      ),
      field(
        "Layout",
        h(
          "select",
          { id: "fLayout", dataset: { field: "imgType" } },
          ...LAYOUTS.map(([value, text]) =>
            h("option", {
              value,
              selected: (config.imgType ?? "default") === value,
            }, text)
          ),
        ),
      ),
      h("p", { class: "help" }, "How the sheet is cut: single cells, rows of directions or animations."),
      h(
        "div",
        { class: "field-row" },
        field(
          "Cell W",
          h("input", {
            id: "fW",
            type: "number",
            min: "8",
            step: "1",
            value: String(config.imgWidth ?? 192),
            dataset: { field: "imgWidth" },
          }),
        ),
        field(
          "Cell H",
          h("input", {
            id: "fH",
            type: "number",
            min: "8",
            step: "1",
            value: String(config.imgHeight ?? 224),
            dataset: { field: "imgHeight" },
          }),
        ),
      ),
      field(
        isFolderConf(config) ? "Animation folder (src)" : "Sheet (src)",
        h("input", {
          id: "fSrc",
          type: "text",
          value: config.src,
          dataset: { field: "src" },
          spellcheck: false,
          attrs: { list: "sheetPaths" },
        }),
      ),
      h("p", { class: "help" }, "Cell size in pixels, and the PNG this config reads."),
      h(
        "datalist",
        { id: "sheetPaths" },
        ...state.images.map((i) => h("option", { value: i.path })),
      ),
    );

    const slots = slotCount(item.sheet, config);
    const outside = outsideCount(item.sheet, config);
    const dirty = isDirty(entry);
    nodes.push(
      h(
        "dl",
        { class: "stats" },
        h("dt", null, "Assets"),
        h(
          "dd",
          null,
          `${config.images.length}${
            item.sheet
              ? ` of ${slots} ${item.sheet.files ? "animations" : "slots"}`
              : ""
          }`,
        ),
        h("dt", null, "Cuts"),
        h(
          "dd",
          null,
          `${
            config.images.reduce(
              (n, im, i) => n + assetImageCells(config.imgType, im, i).length,
              0,
            )
          }`,
        ),
      ),
      ...(outside > 0
        ? [h(
          "p",
          { class: "err" },
          isFolderConf(config)
            ? `${outside} asset${
              outside > 1 ? "s" : ""
            } with no file in the folder: the game cannot load them. Untick them, or export them again.`
            : `${outside} asset${
              outside > 1 ? "s" : ""
            } below the last row of the sheet: the game cuts them empty. Untick them, or fix the sheet.`,
        )]
        : []),
    );
    return [
      this.section(
        "config",
        "Settings",
        `${config.group}.json${dirty ? " ●" : ""}`,
        nodes,
      ),
      ...(isAnimImgType(config.imgType) ? [this.anim()] : []),
      this.source(item),
      this.section(
        "rows",
        item.sheet?.files ? "Animations" : "Rows",
        `${config.images.length}${item.sheet ? ` / ${slots}` : ""}`,
        [h(
          "div",
          { class: "btn-row" },
          h("button", {
            type: "button",
            dataset: { action: "useAll" },
            disabled: !item.sheet || config.images.length >= slots,
          }, item.sheet?.files ? "Use all animations" : "Use all rows"),
          h("button", {
            type: "button",
            dataset: { action: "useNone" },
            disabled: !config.images.length,
          }, "Use none"),
          h("button", {
            type: "button",
            dataset: { action: "defaultNames" },
            disabled: !config.images.length,
          }, "Reset names"),
        ),
        h(
          "p",
          { class: "help" },
          "Use all or none switches every row of the sheet. Reset names gives each asset its default label.",
        )],
      ),
      this.usedBy(config),
      this.section("file", "Config file", dirty ? "unsaved" : "", [
        h("p", { class: "hint mono" }, `${state.confDir}/${config.group}.json`),
        h("button", {
          type: "button",
          class: "danger",
          dataset: { action: "delete" },
        }, entry.file ? "Delete config" : "Discard config"),
        h(
          "p",
          { class: "help" },
          "Removes the config, not the sheet. The game stops loading the sheet. Ctrl+S saves the config.",
        ),
      ]),
    ];
  }

  /** The building tiles that draw the labels of this config, each a link to the Building Asset Editor. */
  private usedBy(config: TypeAssetGroupConfig): HTMLDetailsElement {
    const { usage } = this.ctx.state;
    const used = config.images.filter((im) => usage[im.label]?.length);
    const buildings = new Set(used.flatMap((im) => usage[im.label].map((u) => u.building)));
    const body: Node[] = used.length
      ? [h(
        "div",
        { class: "used-list" },
        ...used.map((im) =>
          h(
            "div",
            null,
            h("div", { class: "lbl" }, im.label),
            ...usage[im.label].map((u) =>
              h("a", {
                href: appHref(`/generator-building-asset/${useHash(u)}`),
                title: `Building Asset Editor: ${u.building}, tile ${u.tile} (layer ${u.layer || "-"}), variant ${
                  u.variant + 1
                }, asset ${u.index + 1}`,
              }, `${u.building} › ${u.tile} · v${u.variant + 1}`)
            ).flatMap((a, i) => (i ? [h("span", { class: "hint" }, " · "), a] : [a])),
          )
        ),
      )]
      : [h("p", { class: "hint" }, "No building draws these assets.")];
    body.push(h(
      "p",
      { class: "help" },
      "Buildings that draw these assets. A link opens the tile in the Building Asset Editor.",
    ));
    return this.section(
      "used",
      "Used by",
      used.length ? `${buildings.size} building${buildings.size > 1 ? "s" : ""}` : "",
      body,
    );
  }

  private run(action: string): void {
    const { ctx } = this;
    const entry = ctx.currentEntry();
    const item = ctx.selectedItem();
    switch (action) {
      case "create":
        return ctx.createConfig();
      case "useAll":
        return ctx.edit((e) => useAllRows(item?.sheet, e.config));
      case "useNone":
        if (
          entry &&
          confirm(
            `Leave out the ${entry.config.images.length} assets of "${entry.config.group}"?`,
          ) &&
          ctx.confirmDrop(entry.config.images.map((im) => im.label), "Use none")
        ) {
          ctx.edit((e) => e.config.images.splice(0).length);
        }
        return;
      case "defaultNames":
        if (
          confirm(
            `Replace every label by its default name (<group>_<${
              entry && isFolderConf(entry.config) ? "animation" : "row"
            }>)?`,
          ) &&
          (!entry || ctx.confirmDrop(entry.config.images.map((im) => im.label), "Default names renames them"))
        ) {
          ctx.edit((e) => resetLabels(e.config));
        }
        return;
      case "delete":
        if (
          entry &&
          confirm(`Delete the config "${entry.config.group}"? The sheet stays.`) &&
          ctx.confirmDrop(entry.config.images.map((im) => im.label), `Delete "${entry.config.group}"`)
        ) {
          void ctx.deleteEntry(entry);
        }
        return;
    }
  }

  private change(field: string, input: HTMLInputElement): void {
    const { ctx } = this;
    const value = input.value.trim();
    switch (field) {
      case "entry":
        ctx.state.entryIndex = Number(value);
        return ctx.render({ rows: true });
      case "group":
        return ctx.edit((e) => {
          const error = value === e.config.group
            ? null
            : groupNameError(value, e, ctx.state.entries);
          if (error) {
            ctx.setStatus(error, "error");
            input.value = e.config.group;
            return false;
          }
          e.config.group = value;
          return true;
        });
      case "mgroup":
        return ctx.edit((e) => {
          if (!value) return (input.value = e.config.mgroup, false);
          e.config.mgroup = value;
          return true;
        });
      case "imgType":
        return ctx.edit((e) => setImgType(e.config, value), { rows: true });
      case "imgWidth":
      case "imgHeight": {
        const n = Math.round(Number(value));
        return ctx.edit((e) => {
          if (!(n >= 8)) {
            return (input.value = String(e.config[field] ?? ""), false);
          }
          e.config[field] = n;
          return true;
        }, { rows: true });
      }
      case "src":
        return ctx.edit((e) => {
          if (!value || value.split("/").includes("..")) {
            return (input.value = e.config.src, false);
          }
          e.config.src = value;
          ctx.state.selected = value;
          return true;
        }, { rows: true });
    }
  }
}
