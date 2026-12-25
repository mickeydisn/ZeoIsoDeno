/// <reference lib="dom" />
/**
 * Left column: every sheet, by kind (buildings, environment...) and sub-group,
 * with how the configs use it. An animation folder (the Row Composer's export
 * of an animation group) is one item, with the animation icon.
 */
import { byId, h, rememberFolders } from "../../../../libs/web/dom.ts";
import { gameBadges, GameFilter } from "../../../../libs/web/gameFilter.ts";
import { fetchJson } from "../../../../libs/web/http.ts";
import type { GameId } from "@iso-engine/registry/games.ts";
import type { GameUse } from "@iso-engine/registry/gameUse.ts";
import { ASSET_KINDS, assetKind } from "@iso-engine/registry/assetKind.ts";
import { animIcon } from "../../../../libs/web/icons.ts";
import {
  isDirty,
  itemCount,
  itemMatches,
  itemStatus,
  outsideCount,
} from "@iso-engine/asset/manager/model.ts";
import type { SheetItem, SheetStatus } from "../types.ts";
import type { AppContext } from "./context.ts";

/** The "used by" filter: the games this tool speaks of. */
const GAMES_SHOWN: readonly GameId[] = ["game-iso", "game-iso2"];

const STATUS_TEXT: Record<SheetStatus, string> = {
  used: "every row has an asset",
  partial: "some rows have no asset",
  empty: "config with no asset",
  unused: "no config: not loaded by the game",
  missing: "the config's PNG is not in the folder",
};

export class SheetListView {
  private readonly root = byId("sheetList");
  /** Sections the user opened or closed (all are closed by default, except those of the current sheet). */
  private readonly toggled = rememberFolders(this.root);

  /** Which game loads each group, and the game chosen. */
  private use: GameUse["sheets"] = {};
  private readonly filter = new GameFilter(() => this.render(), GAMES_SHOWN);

  constructor(private readonly ctx: AppContext) {
    fetchJson<GameUse>("./api/games", { cache: "no-store" }).then((use) => {
      this.use = use.sheets;
      this.root.before(this.filter.el);
      this.render();
    }).catch(() => {}); // the list works without it
    this.root.addEventListener("click", (event) => {
      const item = (event.target as Element).closest<HTMLElement>(
        "[data-path]",
      );
      if (item) ctx.select(item.dataset.path!);
    });
  }

  private games(item: SheetItem): GameId[] {
    return [...new Set(item.entries.flatMap((e) => this.use[e.config.group] ?? []))].filter((g) => GAMES_SHOWN.includes(g));
  }

  /** How many of the sheet's assets the chosen save uses, of how many. */
  private inSave(item: SheetItem): { used: number; total: number; times: number } {
    const labels = [...new Set(item.entries.flatMap((e) => e.config.images.map((i) => i.label)))];
    const times = labels.map((l) => this.ctx.state.save?.counts.get(l) ?? 0);
    const nature = this.ctx.state.save?.nature;
    const rules = this.ctx.state.save?.rules;
    return { used: labels.filter((l, i) => times[i] > 0 || nature?.has(l) || rules?.has(l)).length, total: labels.length, times: times.reduce((a, b) => a + b, 0) };
  }

  render(): void {
    const { state } = this.ctx;
    const items = this.ctx.items();
    const shown = items.filter((item) =>
      itemMatches(item, state.filter, state.search) && this.filter.shows(this.games(item)) &&
      (!state.save || this.inSave(item).used > 0)
    );
    this.filter.count(items.map((i) => this.games(i)));

    // kind -> sub-group -> sheets
    const kinds = new Map<string, Map<string, SheetItem[]>>();
    for (const item of shown) {
      const { kind, sub } = assetKind(item.path, item.entries[0]?.config);
      const subs = kinds.get(kind) ?? new Map<string, SheetItem[]>();
      kinds.set(kind, subs.set(sub, [...subs.get(sub) ?? [], item]));
    }

    const section = (key: string, title: string, list: SheetItem[], body: HTMLElement[], cls = "") => {
      const details = h(
        "details",
        { class: `folder disclose${cls}`, dataset: { folder: key } },
        h("summary", null, title, h("span", { class: "count" }, list.length)),
        h("div", { class: "folder-items" }, ...body),
      );
      details.open = (this.toggled.get(key) ?? false) || list.some((i) => i.path === state.selected);
      return details;
    };
    const nodes = ASSET_KINDS.flatMap(({ id, label }) => {
      const subs = [...kinds.get(id) ?? []].sort(([a], [b]) => a.localeCompare(b));
      if (!subs.length) return [];
      const body = subs.length === 1
        ? subs[0][1].map((item) => this.itemNode(item))
        : subs.map(([sub, list]) => section(`${id}/${sub}`, sub, list, list.map((item) => this.itemNode(item)), " sub-kind"));
      return [section(id, label, subs.flatMap(([, list]) => list), body)];
    });
    this.root.replaceChildren(
      ...(nodes.length
        ? nodes
        : [h("p", { class: "empty" }, "No sheet matches.")]),
    );

    const count = (s: SheetStatus) =>
      items.filter((i) => itemStatus(i) === s).length;
    byId("totals").textContent =
      `${state.entries.length} configs · ${items.length} sheets · ${
        count("unused")
      } unused`;
  }

  private itemNode(item: SheetItem): HTMLButtonElement {
    const status = itemStatus(item);
    const name = item.path.split("/").pop()!;
    const group = item.entries[0]?.config.group;
    const outside = item.entries.reduce(
      (n, e) => n + outsideCount(item.sheet, e.config),
      0,
    );
    const files = item.sheet?.files;
    const inSave = this.ctx.state.save && this.inSave(item);
    const kind = files
      ? `\nAnimation folder: ${files.length} animation${
        files.length === 1 ? "" : "s"
      } (${files.map((f) => f.name).join(", ")})`
      : "";
    return h(
      "button",
      {
        type: "button",
        class: "menu-item" +
          (item.path === this.ctx.state.selected ? " is-active" : ""),
        title: `${item.path}${files ? "/" : ""}${
          group ? ` -> ${group}` : ""
        }${kind}\n${STATUS_TEXT[status]}${inSave ? `\n${this.ctx.state.save!.rules ? "The save and its rules use" : this.ctx.state.save!.nature ? "The save and its map use" : "The save uses"} ${inSave.used} of its ${inSave.total} assets; ${inSave.times} times in the save` : ""}${
          outside
            ? `\n${outside} assets ${
              files
                ? "with no file"
                : "below the last row of the sheet (cut empty)"
            }`
            : ""
        }`,
        dataset: { path: item.path },
      },
      files && animIcon("Animation folder: one PNG per animation"),
      h("span", { class: "name" }, files ? `${name}/` : name),
      this.games(item).length > 0 && gameBadges(this.games(item), true),
      item.entries.some(isDirty) &&
        h("span", { class: "dirty-dot", title: "Not saved" }),
      h(
        "span",
        { class: `badge ${status}${outside ? " over" : ""}` },
        inSave ? `${inSave.used}/${inSave.total}` : status === "unused" || status === "missing" ? status : itemCount(item),
      ),
    );
  }
}
