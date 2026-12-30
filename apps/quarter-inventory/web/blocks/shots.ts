/** Pictures drawn by the page itself (dungeons, exchange pieces), one a turn, only when they come near the window. */
import { h } from "../../../../libs/web/dom.ts";
import type { Raster } from "@iso-engine/raster/raster.ts";
import { type Role, ROLES } from "./inventory.ts";
import { quiet } from "../pages/ui.ts";

const made = new Map<string, { url: string; w: number; h: number }>();
const waiting = new WeakMap<Element, { key: string; alt: string; draw: () => Raster }>();

const watcher = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    watcher.unobserve(e.target);
    setTimeout(() => show(e.target as HTMLElement));
  }
}, { rootMargin: "600px 0px" });

function show(el: HTMLElement) {
  const { key, alt, draw } = waiting.get(el)!;
  let pic = made.get(key);
  if (!pic) {
    const { width, height, data } = draw();
    const canvas = h("canvas", { width, height });
    canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
    made.set(key, pic = { url: canvas.toDataURL(), w: width, h: height });
  }
  el.replaceChildren(h("img", { src: pic.url, alt, width: pic.w, height: pic.h }));
}

/** A box of at least `w` by `height` px that holds the picture of `key`, made once. */
export function lazyShot(key: string, alt: string, draw: () => Raster, w: number, height: number): HTMLElement {
  const el = h("div", { class: "drawn", style: { "--w": `${w}px`, "min-height": `${height}px` } }, quiet("Dessin en cours…"));
  waiting.set(el, { key, alt, draw });
  if (made.has(key)) show(el);
  else watcher.observe(el);
  return el;
}

/** The switch of the role colours, the same for every detail. */
export const view = { roles: true };

/** A block laid case by case with its role colours: the shapes the game lays, then their tiles one by one. */
export function rolesFrame(redraw: () => void, title: string, shapes: HTMLElement[], tiles: HTMLElement[], roles: ReadonlySet<Role>): Node[] {
  const legend = h("div", { class: "legend" }, ...(Object.keys(ROLES) as Role[]).filter((r) => roles.has(r)).map((r) => h("span", {}, h("i", { style: { background: ROLES[r].color } }), ROLES[r].name)));
  legend.hidden = !view.roles;
  const input = h("input", { type: "checkbox", id: "roles", checked: view.roles, attrs: { role: "switch" }, onchange: (ev: Event) => (view.roles = (ev.target as HTMLInputElement).checked, redraw()) });
  return [
    h("div", {}, h("label", { class: "roles-switch" }, input, "Colorer les rôles"), legend),
    h("section", {}, h("h3", {}, title), h("div", { class: "shots shapes" }, ...shapes)),
    h("section", {}, h("h3", {}, `Les tuiles, une par une (${tiles.length})`), h("div", { class: "shots tiles" }, ...tiles)),
  ];
}
