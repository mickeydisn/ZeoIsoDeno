/// <reference lib="dom" />
/** The panel of the selected node: its card (model/card.ts) drawn. Read only: nothing here changes the rules. */
import { appHref, askServer } from "../../../libs/web/appNav.ts";
import { h } from "../../../libs/web/dom.ts";
import { colorOf, hasPicture, iconUrl } from "../../../libs/web/itemIcons.ts";
import { biomeSection } from "./biomes.ts";
import type { BuildDef } from "../../../libs/engine/game/types.ts";
import { buildPicture } from "../../../libs/web/gameUi/buildPictures.ts";
import { type Assets, sheetLink } from "./model/assets.ts";
import type { KitRow } from "./model/growing.ts";
import type { Card, Flow, Picture, Rel, Section } from "./model/card.ts";
import { TYPE_COLOR } from "./view.ts";

export interface PanelCtx {
  assets: Assets;
  /** Selects a node in the graph, shown if the filters hide it. */
  go: (id: string) => void;
  /** Highlights a node in the graph while hovered; null: no more. */
  peek: (id: string | null) => void;
  focus: (id: string) => void;
}

/** How many rows of a list show before "Show all". */
const FIRST = 8;

const sheets = new Map<string, Promise<HTMLImageElement>>();
const load = (src: string) =>
  sheets.get(src) ?? sheets.set(src, new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = no;
    img.src = src;
  })).get(src)!;

/** One cell of a plant sheet (its first direction), cut to what is drawn. */
function plant(ctx: PanelCtx, sheet: string, label: string, size: number): HTMLElement {
  const canvas = h("canvas", { class: "pic", width: size * 2, height: size * 2, style: { width: `${size}px`, height: `${size}px` } });
  const conf = ctx.assets.get(sheet);
  const row = conf?.images.find((i) => i.label === label)?.row;
  if (conf && row !== undefined) {
    const w = conf.imgWidth ?? 192, hh = conf.imgHeight ?? 224;
    void load(`/img/asset-opti/${conf.src}`).then((img) => {
      const cell = h("canvas", { width: w, height: hh }), g = cell.getContext("2d", { willReadFrequently: true })!;
      g.drawImage(img, 0, row * hh, w, hh, 0, 0, w, hh);
      const data = g.getImageData(0, 0, w, hh).data;
      let x0 = w, y0 = hh, x1 = 0, y1 = 0;
      for (let y = 0; y < hh; y++) {
        for (let x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 20) (x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y));
        }
      }
      if (x1 <= x0) return;
      const side = Math.max(x1 - x0, y1 - y0) + 1, k = canvas.width / side;
      canvas.getContext("2d")!.drawImage(cell, x0, y0, x1 - x0 + 1, y1 - y0 + 1, (side - (x1 - x0 + 1)) / 2 * k, (side - (y1 - y0 + 1)) * k, (x1 - x0 + 1) * k, (y1 - y0 + 1) * k);
    }, () => {});
  }
  return canvas;
}

/** A building's picture comes late (cut from its sheet): the image is set again until it is there. */
function building(p: Extract<Picture, { kind: "build" }>, size: number): HTMLImageElement {
  const def = { id: p.id, building: p.building, age: p.age, grows: p.grows } as BuildDef;
  const img = h("img", { class: "pic", width: size, height: size, alt: "" });
  img.src = buildPicture(def);
  let tries = 0;
  const again = () => {
    const src = buildPicture(def);
    if (src !== img.src) img.src = src;
    else if (tries++ < (p.grows ? 40 : 8)) setTimeout(again, 250); // a start house is read and drawn first
  };
  setTimeout(again, 150);
  return img;
}

function picture(ctx: PanelCtx, p: Picture | undefined, size: number): HTMLElement {
  if (p?.kind === "item") {
    if (hasPicture(p.id)) return h("img", { class: "pic", width: size, height: size, alt: "", src: iconUrl(p.id) });
    return h("span", { class: "pic dot", style: { width: `${size}px`, height: `${size}px`, "--c": colorOf(p.id) } });
  }
  if (p?.kind === "build") return building(p, size);
  if (p?.kind === "plant") return plant(ctx, p.sheet, p.label, size);
  return h("span", { class: "pic dot", style: { width: `${size}px`, height: `${size}px`, "--c": p ? TYPE_COLOR[p.type] : "var(--line)" } });
}

/** A related thing: clickable when it is a node of the graph. */
function chip(ctx: PanelCtx, r: Rel, size = 24, extra = ""): HTMLElement {
  const body = [
    picture(ctx, r.picture, size),
    h("span", { class: "chip-name" }, r.name),
    r.amount ? h("b", { class: "chip-amount" }, r.amount) : null,
    r.note ? h("small", { class: "chip-note" }, r.note) : null,
  ];
  if (!r.id) return h("span", { class: `chip plain ${extra}` }, ...body);
  const id = r.id;
  return h("button", {
    type: "button", class: `chip ${extra}`, title: r.name, dataset: { node: id },
    onclick: () => ctx.go(id),
    onpointerenter: () => ctx.peek(id),
    onpointerleave: () => ctx.peek(null),
  }, ...body);
}

function flow(ctx: PanelCtx, f: Flow, title: boolean): HTMLElement {
  const side = (list: Rel[]) => h("div", { class: "flow-side" }, ...list.length ? list.map((r) => chip(ctx, r)) : [h("span", { class: "chip plain" }, "nothing")]);
  return h("div", { class: "flow-box" },
    title && f.id ? chip(ctx, { id: f.id, name: f.name ?? f.id }, 0, "flow-name") : null,
    h("div", { class: "flow-line" }, side(f.inputs), h("span", { class: "flow-arrow" }, "→"), side(f.outputs)),
    h("div", { class: "flow-where" },
      title && f.seconds !== undefined ? h("span", null, `${f.seconds} s`) : null,
      f.at ? h("span", null, f.at.id ? "at " : "", f.at.id ? chip(ctx, f.at, 20) : f.at.name.toLowerCase()) : null,
      f.needs ? h("span", null, "after ", chip(ctx, f.needs, 14)) : null));
}

/** The first ones, then "Show all (N)". */
function folded(list: HTMLElement[], cls: string): HTMLElement {
  const box = h("div", { class: cls }, ...list.slice(0, FIRST));
  if (list.length > FIRST) {
    const more = h("button", { type: "button", class: "mini more", onclick: () => (more.remove(), box.append(...list.slice(FIRST))) }, `Show all (${list.length})`);
    box.append(more);
  }
  return box;
}

const section = (ctx: PanelCtx, s: Section) =>
  h("div", { class: "card-sec" },
    h("h3", null, s.title),
    s.note ? h("p", { class: "note" }, s.note) : null,
    s.flows ? folded(s.flows.map((f) => flow(ctx, f, true)), "flows") : folded(s.rows!.map((r) => chip(ctx, r)), "chips"));

/** A link to another app, its address set again once the server said where the apps are. */
function appLink(href: string, text: string): HTMLElement {
  const a = h("a", { href: appHref(href), target: "_blank", rel: "noopener" }, `${text} ↗`);
  void askServer().then(() => (a.href = appHref(href)));
  return a;
}

/** The first picture of a kit's sheet, a corner or a wall when it has one. */
function kitPicture(ctx: PanelCtx, sheet: string | undefined): HTMLElement {
  const images = sheet ? ctx.assets.get(sheet)?.images ?? [] : [];
  const label = (images.find((i) => /corner|inside|line/i.test(i.label ?? "")) ?? images[0])?.label;
  return sheet && label ? plant(ctx, sheet, label, 34) : h("span", { class: "pic kit-none", title: "No picture" });
}

function kitRow(ctx: PanelCtx, r: KitRow & { costs?: Rel[]; needs?: Rel }, quiet: boolean): HTMLElement {
  const limits = r.limits.map((t) => `${t.most ?? "∞"} up to ${t.upTo}`).join(" · ");
  return h("div", { class: `kit-row ${quiet ? "quiet" : ""}` },
    kitPicture(ctx, r.sheet),
    h("div", { class: "kit-body" },
      h("div", { class: "kit-title" }, h("b", null, r.name ?? r.layer), h("small", null, r.layer),
        r.kit ? appLink(`/asset-voxel-building-kit/#${r.kit}`, r.colors && r.colors !== "own" ? `${r.kit} · ${r.colors}` : r.kit) : r.sheet ? h("small", null, r.sheet) : null),
      r.missing ? h("div", { class: "kit-missing" }, `Missing: ${r.missing}`) : null,
      r.gives.length ? h("div", { class: "kit-gives" }, r.gives.join(", ")) : null,
      r.costs?.length ? h("div", { class: "kit-cost" }, ...r.costs.map((c) => chip(ctx, c, 16)), r.dearer ? h("small", null, `each further one ${Math.round(r.dearer * 100)} % dearer`) : null, r.needs ? h("span", { class: "kit-after" }, "after ", chip(ctx, r.needs, 14)) : null) : null,
      limits ? h("div", { class: "kit-limits", title: "Units of this kind at most, by size of the building" }, `Limit: ${limits}`) : null));
}

function growSection(ctx: PanelCtx, g: NonNullable<Card["grow"]>): HTMLElement {
  return h("div", { class: "card-sec grow" },
    h("h3", null, "Kits"),
    h("p", { class: "note" }, "Config ", appLink(`/building-config/#${g.config}`, g.config), g.graph ? ` · graph ${g.graph}` : "", ` · at most ${g.max} units · reach ${g.reach}`),
    g.missing ? h("p", { class: "kit-missing" }, `Missing: ${g.missing}`) : null,
    ...g.rows.map((r) => kitRow(ctx, r, false)),
    g.working.length ? h("p", { class: "note" }, `Working parts together: ${g.working.map((t) => `${t.most} up to ${t.upTo}`).join(" · ")}`) : null,
    g.others.length ? h("h4", null, "Layers no unit orders") : null,
    ...g.others.map((r) => kitRow(ctx, r, true)));
}

function openIn(card: Card): HTMLElement {
  const apps = [...new Set(card.links.map((l) => l.app))];
  return h("div", { class: "card-sec open-in" },
    h("h3", null, "Open in"),
    ...apps.map((app) =>
      h("div", { class: "open-app" },
        h("span", { class: "open-name" }, app),
        h("div", null, ...card.links.filter((l) => l.app === app).map((l) => {
          const a = h("a", { href: appHref(l.href), target: "_blank", rel: "noopener" }, `${l.text} ↗`);
          void askServer().then(() => (a.href = appHref(l.href)));
          return a;
        })))));
}

export function renderCard(box: HTMLElement, ctx: PanelCtx, card: Card, issues: HTMLElement[]): void {
  box.replaceChildren(
    ...(issues.length ? [h("div", { class: "card-issues" }, ...issues)] : []),
    h("div", { class: "card-head" },
      h("div", { class: "card-pic" }, picture(ctx, card.picture, 76)),
      h("div", null,
        h("div", { class: "card-tags" }, h("span", { class: "tag", style: { "--c": TYPE_COLOR[card.type] } }, card.typeLabel), h("span", { class: "tag" }, `Age ${card.age}`)),
        h("h2", null, card.title),
        h("p", { class: "note" }, card.key))),
    ...(card.description ? [h("p", { class: "card-text" }, card.description)] : []),
    h("button", { class: "mini", type: "button", title: "Only this node and its neighbours (F)", onclick: () => ctx.focus(card.id) }, "Focus"),
    ...(card.facts.length ? [h("dl", { class: "facts" }, ...card.facts.flatMap((f) => [h("dt", null, f.label), h("dd", null, f.value)]))] : []),
    ...(card.flow ? [h("div", { class: "card-sec" }, h("h3", null, card.type === "build" ? "Production" : "Recipe"), flow(ctx, card.flow, false))] : []),
    ...(card.grow ? [growSection(ctx, card.grow)] : []),
    ...(card.biomes
      ? [biomeSection(card.biomes, { picture: (sheet, label) => plant(ctx, sheet, label, 34), href: (sheet, label) => sheetLink(ctx.assets, sheet, label, label)[0]?.href })]
      : []),
    ...card.sections.map((s) => section(ctx, s)),
    openIn(card),
    h("p", { class: "note" }, `Defined in ${card.files.join(", ")}`),
  );
}
