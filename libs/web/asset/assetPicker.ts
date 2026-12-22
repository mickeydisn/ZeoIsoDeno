/// <reference lib="dom" />
/**
 * The asset picker: a floating panel listing every label of the Asset Manager,
 * with a search box, grouped by asset group, each with its picture. Used here
 * and recently picked labels come first. Hover: the four directions. Click:
 * picks it. A link opens the label's sheet in the Asset Manager.
 *
 *   const picker = new AssetPicker(images, labels);
 *   picker.open(button, { current: "wallBlock", used: ["roofPoint"], onPick: (label) => ... });
 *
 * Styles: lib/css/assetPicker.css (link it in the page).
 * `pickerSections` (pure: search, groups, order) is tested in libs/tests/assetStack_test.ts.
 * Used by the Building Asset Editor; meant for the Map Generator's items too.
 */
import type { AssetLabelInfo } from "@iso-engine/asset/assetLabel.ts";
import { ASSET_DIRS_4 } from "@iso-engine/config/paths.ts";
import { h, readLocal, writeLocal } from "../dom.ts";
import { appHref } from "../appNav.ts";
import { type AssetImages, drawStackThumb } from "./assetStack.ts";

export interface PickerSection {
  title: string;
  /** "used" / "recent", or the group name. */
  id: string;
  items: AssetLabelInfo[];
}

/** True when every word of `query` is in the label, its group or its menu group (case ignored). */
export function labelMatches(info: AssetLabelInfo, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = `${info.label} ${info.group} ${info.mgroup}`.toLowerCase();
  return words.every((w) => text.includes(w));
}

/**
 * The sections of the picker: "Used here" and "Recent" (when not searching:
 * search results stay in their groups), then one per asset group, ordered by
 * menu group then group name.
 */
export function pickerSections(
  labels: readonly AssetLabelInfo[],
  opts: { query?: string; used?: readonly string[]; recent?: readonly string[] } = {},
): PickerSection[] {
  const query = (opts.query ?? "").trim();
  const found = labels.filter((l) => !query || labelMatches(l, query));
  const byLabel = new Map(labels.map((l) => [l.label, l]));
  const out: PickerSection[] = [];
  if (!query) {
    const pick = (names: readonly string[] = []) =>
      [...new Set(names)].map((n) => byLabel.get(n)).filter((l): l is AssetLabelInfo => !!l);
    const used = pick(opts.used);
    const recent = pick(opts.recent).filter((l) => !used.includes(l));
    if (used.length) out.push({ title: "Used in this building", id: "used", items: used });
    if (recent.length) out.push({ title: "Recent", id: "recent", items: recent });
  }
  const groups = new Map<string, AssetLabelInfo[]>();
  for (const l of found) (groups.get(l.group) ?? groups.set(l.group, []).get(l.group)!).push(l);
  const mgroupOf = (g: string) => groups.get(g)![0].mgroup;
  for (const g of [...groups.keys()].sort((a, b) => mgroupOf(a).localeCompare(mgroupOf(b)) || a.localeCompare(b))) {
    out.push({ title: g, id: g, items: groups.get(g)! });
  }
  return out;
}

/** Puts `label` first in the recent list (`max` kept). */
export const pushRecent = (recent: readonly string[], label: string, max = 16): string[] =>
  [label, ...recent.filter((l) => l !== label)].slice(0, max);

const RECENT_KEY = "asset-picker";

export interface PickerOpen {
  /** The label the field holds now (marked). */
  current?: string;
  /** Labels used in the edited thing (shown first). */
  used?: readonly string[];
  onPick(label: string): void;
}

export class AssetPicker {
  private readonly root: HTMLElement;
  private readonly search: HTMLInputElement;
  private readonly body: HTMLElement;
  private readonly dirs: HTMLElement;
  private opts: PickerOpen | null = null;
  private observer: IntersectionObserver | null = null;

  constructor(private readonly images: AssetImages, private labels: readonly AssetLabelInfo[], host: HTMLElement = document.body) {
    this.search = h("input", { type: "search", placeholder: "Search asset, group", autocomplete: "off", spellcheck: false });
    this.body = h("div", { class: "picker-body" });
    this.dirs = h("div", { class: "picker-dirs" }, h("span", { class: "hint" }, "Hover an asset: its four directions."));
    this.root = h(
      "div",
      { class: "asset-picker", hidden: true, attrs: { role: "dialog", "aria-label": "Pick an asset" } },
      h("div", { class: "picker-head" }, this.search, h("button", { type: "button", class: "ico", title: "Close (Esc)", dataset: { close: "" } }, "✕")),
      this.body,
      this.dirs,
    );
    host.append(this.root);
    this.search.addEventListener("input", () => this.render());
    this.search.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const first = this.body.querySelector<HTMLElement>("[data-label]");
        if (first) this.pick(first.dataset.label!);
      }
    });
    this.root.addEventListener("click", (e) => {
      const t = e.target as Element;
      if (t.closest("[data-close]")) return this.close();
      if (t.closest("a")) return;
      const item = t.closest<HTMLElement>("[data-label]");
      if (item) this.pick(item.dataset.label!);
    });
    this.root.addEventListener("mouseover", (e) => {
      const label = (e.target as Element).closest<HTMLElement>("[data-label]")?.dataset.label;
      if (label) this.showDirs(label);
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !this.root.hidden) this.close();
    });
    document.addEventListener("pointerdown", (e) => {
      if (!this.root.hidden && !this.root.contains(e.target as Node) && !(e.target as Element).closest?.("[data-picker-open]")) this.close();
    });
  }

  setLabels(labels: readonly AssetLabelInfo[]): void {
    this.labels = labels;
    if (!this.root.hidden) this.render();
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Opens next to `anchor` (an element, or a screen point). */
  open(anchor: Element | { x: number; y: number }, opts: PickerOpen): void {
    this.opts = opts;
    this.root.hidden = false;
    const r = anchor instanceof Element ? anchor.getBoundingClientRect() : { left: anchor.x, bottom: anchor.y, top: anchor.y };
    const w = Math.min(520, innerWidth - 16), hgt = Math.min(560, innerHeight - 16);
    this.root.style.width = `${w}px`;
    this.root.style.height = `${hgt}px`;
    this.root.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left - w - 8 > 8 ? r.left - w - 8 : r.left))}px`;
    this.root.style.top = `${Math.max(8, Math.min(innerHeight - hgt - 8, r.top - 40))}px`;
    this.search.value = "";
    this.render();
    this.search.focus();
  }

  close(): void {
    this.root.hidden = true;
    this.opts = null;
    this.observer?.disconnect();
  }

  private pick(label: string): void {
    const recent = readLocal(RECENT_KEY).recent;
    writeLocal(RECENT_KEY, { recent: pushRecent(Array.isArray(recent) ? recent as string[] : [], label) });
    const opts = this.opts;
    this.close();
    opts?.onPick(label);
  }

  private render(): void {
    const recent = readLocal(RECENT_KEY).recent;
    const sections = pickerSections(this.labels, {
      query: this.search.value,
      used: this.opts?.used,
      recent: Array.isArray(recent) ? recent as string[] : [],
    });
    this.observer?.disconnect();
    this.observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        this.observer?.unobserve(e.target);
        const c = e.target as HTMLCanvasElement;
        drawStackThumb(c, this.images, [{ key: c.dataset.thumb! }]);
      }
    }, { root: this.body, rootMargin: "200px 0px" });
    const current = this.opts?.current;
    this.body.replaceChildren(
      ...sections.map((s) =>
        h(
          "section",
          { class: "picker-sec" },
          h(
            "h3",
            null,
            s.title,
            h("span", { class: "count" }, String(s.items.length)),
            s.id !== "used" && s.id !== "recent" && s.items[0]
              ? h("a", {
                href: appHref(`/asset-manager/#${s.items[0].src}`),
                target: "_blank",
                title: `Open ${s.items[0].src} in the Asset Manager`,
              }, "Asset Manager ↗")
              : null,
          ),
          h(
            "div",
            { class: "picker-grid" },
            ...s.items.map((l) => {
              const canvas = h("canvas", { width: 64, height: 72, dataset: { thumb: l.label } });
              this.observer!.observe(canvas);
              return h(
                "button",
                {
                  type: "button",
                  class: `picker-item${l.label === current ? " is-active" : ""}`,
                  dataset: { label: l.label },
                  title: `${l.label} (${l.group})`,
                },
                canvas,
                h("span", null, l.label),
              );
            }),
          ),
        )
      ),
      ...(sections.length ? [] : [h("p", { class: "hint" }, "No asset matches.")]),
    );
  }

  /** Redraws the visible thumbnails (call when images arrive). */
  refresh(): void {
    if (this.root.hidden) return;
    this.body.querySelectorAll<HTMLCanvasElement>("canvas[data-thumb]").forEach((c) => {
      const r = c.getBoundingClientRect(), b = this.body.getBoundingClientRect();
      if (r.bottom >= b.top - 200 && r.top <= b.bottom + 200) drawStackThumb(c, this.images, [{ key: c.dataset.thumb! }]);
    });
    const hovered = this.dirs.dataset.label;
    if (hovered) this.showDirs(hovered);
  }

  private showDirs(label: string): void {
    this.dirs.dataset.label = label;
    const info = this.images.info(label);
    this.dirs.replaceChildren(
      h("span", { class: "mono" }, label),
      ...ASSET_DIRS_4.map((dir) => {
        const c = h("canvas", { width: 56, height: 64, title: dir });
        const img = this.images.get(label, dir);
        const ctx = c.getContext("2d")!;
        if (img) ctx.drawImage(img, 0, 0, c.width, c.height);
        return h("figure", null, c, h("figcaption", null, info?.cells[dir] ? dir : `${dir} –`));
      }),
    );
  }
}
