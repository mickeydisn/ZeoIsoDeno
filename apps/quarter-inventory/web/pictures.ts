/** The pictures of the blocks, drawn from the sheets of the game as it is now, only when they come near the window. */
import { h } from "../../../libs/web/dom.ts";
import { layoutPictures, type Shot } from "../../../libs/web/gameUi/growPictures.ts";
import { eraModel } from "@iso-engine/game/eraLook.ts";
import { isTownTotem } from "@iso-engine/game/totem.ts";
import type { BuildDef } from "@iso-engine/game/types.ts";
import { STAGED } from "@iso-engine/generator/voxelBuilding/placeable/isoMonuments.ts";
import type { Guide, GuideBlock } from "./guide.ts";
import { cardLayout, type Entry, entryLayout, loneLayout } from "./inventory.ts";

export const phone = matchMedia("(max-width: 700px)");
/** CSS px for one px of the sheets in the detail: one for all, so sizes compare. */
export const sheetScale = () => phone.matches ? .4 : .6;
const density = () => Math.min(2, devicePixelRatio || 1);

export interface Want {
  key: string;
  shot: () => Shot;
  /** CSS px for one sheet px. */
  scale: number;
  /** The room it has, CSS px. */
  box: [number, number];
  urgent: boolean;
}
interface Pic {
  url: string;
  w: number;
  h: number;
  reduced: boolean;
}
const made = new Map<string, Pic | null>();
const wants = new WeakMap<Element, Want>();
const near = new Set<HTMLElement>();
let busy = false;

const watcher = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const el = e.target as HTMLElement;
    if (e.isIntersecting) near.add(el);
    else near.delete(el);
  }
  void work();
}, { rootMargin: "600px 0px" });

function fill(el: HTMLElement, pic: Pic | null) {
  const box = el.classList.contains("pic") ? el : el.querySelector<HTMLElement>(".pic")!;
  box.classList.remove("wait");
  if (!pic) return void box.classList.add("failed");
  box.classList.toggle("reduced", pic.reduced);
  box.replaceChildren(h("img", { src: pic.url, alt: "", width: pic.w, height: pic.h, decoding: "async" }));
  watcher.unobserve(el);
  near.delete(el);
}

/** Its picture at the size it is shown, not larger: what is kept stays small. */
async function keep(url: string, want: Want, rendered: number): Promise<Pic> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const w = img.naturalWidth * want.scale / rendered, hi = img.naturalHeight * want.scale / rendered;
  const k = Math.min(1, want.box[0] / w, want.box[1] / hi), out = { w: Math.round(w * k), h: Math.round(hi * k), reduced: k < .97 };
  const px = Math.round(out.w * density());
  if (px >= img.naturalWidth * .9) return { url, ...out };
  const small = h("canvas", { width: px, height: Math.round(out.h * density()) });
  small.getContext("2d")!.drawImage(img, 0, 0, small.width, small.height);
  return { url: small.toDataURL(), ...out };
}

/** The nearest to the middle of the window first, a few at a time: their sheets are opened once, then let go. */
async function work(): Promise<void> {
  if (busy) return;
  busy = true;
  while (near.size) {
    for (const el of near) if (!el.isConnected) near.delete(el), watcher.unobserve(el);
    const middle = innerHeight / 2;
    const order = [...near].map((el) => {
      const r = el.getBoundingClientRect(), want = wants.get(el)!;
      return { el, want, far: want.urgent ? -1e9 + r.top : Math.abs(r.top + r.height / 2 - middle) };
    }).sort((a, b) => a.far - b.far);
    if (!order.length) break;
    const scale = order[0].want.scale, rendered = scale * density();
    const batch = order.filter((j) => j.want.scale === scale).slice(0, 6);
    const todo = batch.filter((j) => !made.has(j.want.key));
    try {
      const urls = await layoutPictures(todo.map((j) => j.want.shot()), { scale: rendered, square: false });
      for (const [i, j] of todo.entries()) made.set(j.want.key, urls[i] ? await keep(urls[i]!, j.want, rendered) : null);
    } catch (e) {
      console.error("Pictures not made:", e);
    }
    for (const j of batch) {
      fill(j.el, made.get(j.want.key) ?? null);
      near.delete(j.el);
    }
    await new Promise((r) => setTimeout(r, 0));
  }
  busy = false;
}

/** Puts a picture in `el` (its `.pic`, or itself): at once when made, else when it comes near the window. */
export function picture(el: HTMLElement, want: Want) {
  const pic = made.get(want.key);
  if (pic !== undefined) return fill(el, pic);
  wants.set(el, want);
  watcher.observe(el);
}

/* ------------------------------------------------- the same small picture of a block everywhere */

/** The room of a thumb, CSS px: a page shows it smaller by its own style, so that it is made once. */
const THUMB: [number, number] = [132, 112];

function thumb(key: string, title: string, shot: () => Shot, cls = ""): HTMLElement {
  const box = h("span", { class: `pic wait ${cls}`, title });
  picture(box, { key: `thumb:${key}`, shot, scale: .4, box: THUMB, urgent: false });
  return box;
}

const none = (title: string, cls: string) => h("span", { class: `pic failed ${cls}`, title });

export const entryPic = (g: Guide, e: Entry, cls = ""): HTMLElement =>
  thumb(e.id, e.name, () => ({ tiles: e.label ? entryLayout(g.configs, e, 0) : cardLayout(g.configs.get(e.quarter.config)!, e.quarter, e) }), cls);

/** A picture of tiles already laid, at the size of a block's. */
export const layoutPic = (key: string, title: string, tiles: () => Shot["tiles"], cls = ""): HTMLElement => thumb(key, title, () => ({ tiles: tiles() }), cls);

export const blockPic = (g: Guide, b: GuideBlock | undefined, cls = ""): HTMLElement => b?.entry ? entryPic(g, b.entry, cls) : none(b?.name ?? "", cls);

/** A monument while its stage `n` (from 1) is built, as the game shows it; null: it has no picture of its own for that. */
export const stagePic = (def: BuildDef, n: number): HTMLElement | null =>
  n <= (isTownTotem(def) ? 3 : STAGED[def.building] ?? 0) ? thumb(`stage:${def.id}:${n}`, def.stages![n - 1].name, () => ({ tiles: loneLayout(`stage_${def.building}_${n}`, 1) })) : null;

/** A building of the rules: its block in a quarter when it has one, else its own sheet; a quarter: its first block that works or houses. */
export function buildPic(g: Guide, def: BuildDef | undefined, cls = ""): HTMLElement {
  if (!def) return none("", cls);
  if (def.grows) return blockPic(g, g.blocks.find((b) => b.age <= def.age && b.quarter.def === def && b.kind?.gives) ?? g.blocks.find((b) => b.used.some((q) => q.def === def)), cls);
  const block = g.blocks.find((b) => b.work === def && b.entry);
  return block ? blockPic(g, block, cls) : thumb(`build:${def.id}`, def.name, () => ({ tiles: loneLayout(`bld_${eraModel(def, def.age)}`, 0) }), cls);
}
