/// <reference lib="dom" />
/**
 * Left column: the menu of configs and their groups, in the style of the
 * Asset Manager's sheet list (lib/css/base.css: .folder, .menu-item, .badge).
 *
 *  - one folder per config of iso-config/asset-composer/ (for the asset configs, one
 *    per folder of img/asset-gen), its groups inside with their row count;
 *    an animation group (anim layout: exports a folder of animations) has
 *    the animation icon;
 *  - the open config's groups come from the live state (drop targets for
 *    rows, draggable onto the stage or to reorder); the others from the server
 *    listing; a click opens the config and shows the group;
 *  - the folders of img/asset-gen with no config yet get a "Create" button
 *    each, at the bottom of the column (#sourceList);
 *  - in-memory sheets (debug API) are listed first.
 * Rows are not listed: the stage shows them.
 */
import { h, rememberFolders } from "../../../../libs/web/dom.ts";
import { animIcon } from "../../../../libs/web/icons.ts";
import { NOT_USED } from "@iso-engine/asset/composer/constants.ts";
import { animFolderName } from "@iso-engine/asset/animFolder.ts";
import type { ServerConfig, SourceDir } from "../io/workspace.ts";
import type { ComposerContext } from "./context.ts";

/** What the menu lists besides the live state (ComposerApp keeps it). */
export interface MenuData {
  configs: ServerConfig[];
  sources: SourceDir[];
}

interface MenuGroup {
  name: string;
  rows: number;
  /** Anim layout: exported as a folder, one PNG per animation. */
  anim: boolean;
}

interface MenuFolder {
  /** Config name; "" for in-memory sheets. */
  config: string;
  label: string;
  title: string;
  live: boolean;
  groups: MenuGroup[];
}

/** The asset configs (source in img/asset-gen) first, then the others. */
const byKind = (sourceRoot: string) => (a: ServerConfig, b: ServerConfig) =>
  Number(!a.source.startsWith(sourceRoot)) -
    Number(!b.source.startsWith(sourceRoot)) ||
  a.name.localeCompare(b.name);

export class GroupMenuView {
  private readonly root: HTMLElement;
  private readonly sources: HTMLElement;
  /** Folders the user opened or closed (all are closed by default). */
  private readonly toggled: Map<string, boolean>;

  constructor(
    private readonly ctx: ComposerContext,
    private readonly data: () => MenuData,
  ) {
    this.root = ctx.els.groupList;
    this.sources = ctx.els.sourceList;
    this.sources.addEventListener("click", (event) => {
      const create = (event.target as Element).closest<HTMLElement>(
        "[data-create]",
      );
      if (create) ctx.createConfig(create.dataset.create!);
    });
    this.root.addEventListener("click", (event) => {
      const target = event.target as Element;
      const item = target.closest<HTMLElement>("[data-group]");
      if (item) ctx.openGroup(item.dataset.config!, item.dataset.group!);
    });
    this.toggled = rememberFolders(this.root);
    ctx.els.groupSearch.addEventListener("input", () => this.render());
  }

  render(): void {
    const { ctx } = this;
    const query = ctx.els.groupSearch.value.trim().toLowerCase();
    const nodes = this.folders()
      .map((folder) => {
        if (!query || folder.label.toLowerCase().includes(query)) return folder;
        return {
          ...folder,
          groups: folder.groups.filter((g) =>
            g.name.toLowerCase().includes(query)
          ),
        };
      })
      .filter((folder) =>
        !query || folder.groups.length ||
        folder.label.toLowerCase().includes(query)
      )
      .map((folder) => this.folderNode(folder));
    this.root.replaceChildren(
      ...(nodes.length ? nodes : [
        h(
          "p",
          { class: "empty" },
          query ? "No group matches." : "No config.",
        ),
      ]),
    );
    this.renderSources();
    this.renderConfigName();
  }

  /** Right menu: the open config's name, with a dot while it is not saved. */
  private renderConfigName(): void {
    const { ctx } = this;
    const name = ctx.currentConfig() ?? (ctx.hasSource() ? ctx.workspaceName() : "");
    ctx.els.configName.replaceChildren(
      name || "No config open",
      ...(name && ctx.isDirty()
        ? [h("span", { class: "dirty-dot", title: "Not saved" })]
        : []),
    );
  }

  /** One "Create" button per folder of img/asset-gen with no config. */
  private renderSources(): void {
    const root = this.ctx.sourceRoot();
    const missing = this.data().sources.filter((s) => !s.config);
    this.sources.hidden = !missing.length;
    this.sources.replaceChildren(
      h("p", { class: "sec" }, `${root} without config`),
      ...missing.map((s) =>
        h(
          "button",
          {
            type: "button",
            dataset: { create: s.dir },
            title:
              `Creates iso-config/asset-composer/${s.dir}.json: one group per sheet of ${root}/${s.dir}, ` +
              `exported into its asset-opti folder`,
          },
          h("span", { class: "name" }, `+ ${s.dir}`),
          h("span", { class: "badge empty" }, s.sheets),
        )
      ),
    );
  }

  private folders(): MenuFolder[] {
    const { ctx } = this;
    const { configs } = this.data();
    const live = (): MenuGroup[] =>
      ctx.state.groups.map((g) => ({
        name: g.name,
        rows: g.rows.length,
        anim: ctx.isAnimGroup(g.name),
      }));
    const current = ctx.currentConfig();
    const folders: MenuFolder[] = [];
    if (ctx.hasSource() && current === null) {
      folders.push({
        config: "",
        label: ctx.workspaceName(),
        title: "In-memory sheets",
        live: true,
        groups: live(),
      });
    }
    const sourceRoot = ctx.sourceRoot();
    for (const c of [...configs].sort(byKind(sourceRoot))) {
      const isLive = c.name === current;
      folders.push({
        config: c.name,
        label: c.name,
        title: `iso-config/asset-composer/${c.name}.json\n${
          c.source || "(folder)"
        } -> ${c.target || "(folder)"}`,
        live: isLive,
        groups: isLive ? live() : c.groups.map((g) => ({
          name: g.name,
          rows: g.rows,
          anim: g.name !== NOT_USED && g.layout === "anim",
        })),
      });
    }
    return folders;
  }

  private folderNode(folder: MenuFolder): HTMLDetailsElement {
    const key = folder.config || "(in memory)";
    const exported = folder.groups.filter((g) => g.name !== NOT_USED).length;
    const details = h(
      "details",
      {
        class: "folder disclose" + (folder.live ? " is-current" : ""),
        dataset: { folder: key },
      },
      h(
        "summary",
        { attrs: { title: folder.title } },
        folder.label,
        folder.live && this.ctx.isDirty() &&
          h("span", { class: "dirty-dot", title: "Not saved" }),
        h("span", { class: "count" }, exported),
      ),
      h(
        "div",
        { class: "folder-items" },
        ...folder.groups.map((g) => this.itemNode(folder, g)),
      ),
    );
    // Closed by default; only the current config's folder is open (or what the user chose).
    details.open = (this.toggled.get(key) ?? false) || folder.live;
    return details;
  }

  private itemNode(folder: MenuFolder, group: MenuGroup): HTMLButtonElement {
    const notUsed = group.name === NOT_USED;
    const active = folder.live && group.name === this.ctx.state.activeGroup;
    const status = notUsed
      ? (group.rows ? "partial" : "empty")
      : group.rows
      ? "used"
      : "empty";
    const target = group.anim
      ? `${animFolderName(group.name)}/anim-1…${
        Math.max(1, group.rows)
      }.png (animations)`
      : `${group.name}.png`;
    const title = notUsed
      ? `Rows in no group: not exported${
        folder.live ? "" : `\nClick to open ${folder.label}`
      }`
      : `${group.rows} ${group.anim ? "animation" : "row"}${
        group.rows === 1 ? "" : "s"
      } -> ${target}${
        folder.live
          ? "\nDrop rows here. Drag onto the stage to show, or onto a group to reorder."
          : `\nClick to open ${folder.label}`
      }`;
    return h(
      "button",
      {
        type: "button",
        class: "menu-item" + (active ? " is-active" : "") +
          (notUsed ? " is-pinned" : ""),
        draggable: folder.live,
        title,
        dataset: {
          config: folder.config,
          group: group.name,
          ...(folder.live
            ? {
              live: "",
              drag: JSON.stringify({ kind: "group", name: group.name }),
            }
            : {}),
        },
      },
      group.anim &&
        animIcon("Animation group: one PNG per animation, in a folder"),
      h("span", { class: "name" }, group.name),
      h("span", { class: `badge ${status}` }, group.rows),
    );
  }
}
