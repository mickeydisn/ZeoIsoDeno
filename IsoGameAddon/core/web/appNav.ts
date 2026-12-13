/// <reference lib="dom" />
/**
 * App menu of the IsoGameAddon headers: a button before the title that opens
 * a list of every app of the dev server, to jump from one to another.
 *
 *   mountAppNav("composer");   // in the app's main.ts
 *
 * The menu goes into `header.top .brand`. It closes on Escape, on a click
 * outside it and when a link is followed. When the app runs standalone on its
 * own port, links to the other apps point to the main server (SERVER_PORT).
 */
import { SERVER_PORT } from "../../../IsoConf/Constant.ts";
import { h } from "./dom.ts";

export interface AppLink {
  id: string;
  name: string;
  /** Path on the main server. */
  path: string;
  hint: string;
  section: "Game" | "Tools";
}

export const APP_LINKS: readonly AppLink[] = [
  { id: "game", name: "Iso game", path: "/iso/indexIso.html", hint: "The map, 2D canvas", section: "Game" },
  { id: "game-3d", name: "Iso game 3D", path: "/iso/indexIsoThree.html", hint: "The map, three.js", section: "Game" },
  { id: "asset-manager", name: "Asset Manager", path: "/asset-manager/", hint: "Sheets and asset configs", section: "Tools" },
  { id: "sheet-editor", name: "Sheet Editor", path: "/sheet-editor/", hint: "Move, scale, flip, colour cells; writes _fixed.png", section: "Tools" },
  { id: "composer", name: "Row Composer", path: "/composer/", hint: "Cut images into 224px rows", section: "Tools" },
  { id: "building", name: "Building Config Editor", path: "/building/", hint: "Edge types, layers and tiles", section: "Tools" },
  { id: "tools-city", name: "City Config Editor", path: "/tools-city/", hint: "Roads and buildings of a city, on a preview map", section: "Tools" },
  { id: "pallet", name: "Pallet", path: "/pallet/", hint: "Older sprite sheet tools", section: "Tools" },
];

/** URL of an app: same origin on the main server, else the main server's port. */
export function appHref(path: string, loc: { protocol: string; hostname: string; port: string } = location): string {
  if (loc.port === String(SERVER_PORT)) return path;
  return `${loc.protocol}//${loc.hostname}:${SERVER_PORT}${path}`;
}

const SVG = "http://www.w3.org/2000/svg";

/** Nine squares: the apps icon. */
function appsIcon(): SVGSVGElement {
  const el = document.createElementNS(SVG, "svg");
  el.setAttribute("viewBox", "0 0 24 24");
  el.setAttribute("fill", "currentColor");
  el.setAttribute("aria-hidden", "true");
  el.setAttribute("class", "ico");
  for (const y of [4, 10, 16]) {
    for (const x of [4, 10, 16]) {
      const r = document.createElementNS(SVG, "rect");
      r.setAttribute("x", String(x));
      r.setAttribute("y", String(y));
      r.setAttribute("width", "4");
      r.setAttribute("height", "4");
      r.setAttribute("rx", "1");
      el.appendChild(r);
    }
  }
  return el;
}

/** Adds the app menu to the header's brand block. `current` is an APP_LINKS id. */
export function mountAppNav(current: string): void {
  const brand = document.querySelector<HTMLElement>("header.top .brand");
  if (!brand || brand.querySelector(".app-nav")) return;

  const button = h("button", {
    type: "button",
    class: "app-nav-btn",
    title: "Apps",
    attrs: { "aria-label": "Apps", "aria-expanded": "false", "aria-controls": "appNavMenu", "aria-haspopup": "true" },
  }, appsIcon());

  const menu = h("div", { class: "app-nav-menu", id: "appNavMenu", hidden: true });
  for (const section of ["Game", "Tools"] as const) {
    menu.append(h("div", { class: "app-nav-sec" }, section));
    for (const app of APP_LINKS.filter((a) => a.section === section)) {
      const isCurrent = app.id === current;
      menu.append(h("a", {
        class: isCurrent ? "app-link is-current" : "app-link",
        href: isCurrent ? "./" : appHref(app.path),
        attrs: isCurrent ? { "aria-current": "page" } : {},
      },
        h("span", { class: "app-link-name" }, app.name),
        h("span", { class: "app-link-hint" }, app.hint),
        h("span", { class: "app-link-path mono" }, app.path)));
    }
  }

  const nav = h("nav", { class: "app-nav", attrs: { "aria-label": "Apps" } }, button, menu);
  brand.classList.add("with-nav");
  brand.prepend(nav);

  const setOpen = (open: boolean) => {
    menu.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (open) menu.querySelector<HTMLElement>(".is-current, .app-link")?.focus();
  };

  button.addEventListener("click", () => setOpen(menu.hidden === true));
  menu.addEventListener("click", (ev) => {
    if ((ev.target as Element).closest("a")) setOpen(false);
  });
  document.addEventListener("pointerdown", (ev) => {
    if (!menu.hidden && !nav.contains(ev.target as Node)) setOpen(false);
  });
  nav.addEventListener("keydown", (ev) => {
    if (menu.hidden) return;
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      setOpen(false);
      button.focus();
      return;
    }
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      ev.stopPropagation();
      const links = [...menu.querySelectorAll<HTMLElement>(".app-link")];
      const at = links.indexOf(document.activeElement as HTMLElement);
      const step = ev.key === "ArrowDown" ? 1 : -1;
      links[(at + step + links.length) % links.length]?.focus();
    }
  });
}
