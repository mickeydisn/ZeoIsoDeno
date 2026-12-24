/// <reference lib="dom" />
/**
 * App menu of the apps headers: a button before the title that opens
 * a list of every app of the dev server, to jump from one to another.
 *
 *   mountAppNav("asset-composer");   // in the app's main.ts: the app's folder name
 *
 * The menu goes into `header.top .brand`. It closes on Escape, on a click
 * outside it and when a link is followed. When the app runs standalone on its
 * own port, links to the other apps point to the main server (SERVER_PORT).
 */
import { SERVER_PORT } from "@iso-engine/config/paths.ts";
import { h } from "./dom.ts";

/** Menu sections, in order: what you do there, not the folder prefix. */
export const APP_SECTIONS = [
  "Game",
  "Asset",
  "2D Asset Creator",
  "3D Asset Creator",
  "Game Engine Config",
  "Building",
  "Other",
] as const;
export type AppSection = typeof APP_SECTIONS[number];

export interface AppLink {
  id: string;
  name: string;
  icon: string;
  /** Path on the main server. */
  path: string;
  hint: string;
  section: AppSection;
}

/** The home page (apps/home), first in the menu, outside the sections. */
export const HOME_LINK = {
  id: "home",
  name: "Home",
  icon: "🏠",
  path: "/",
  hint: "Every app, by section",
} as const;

export const APP_LINKS: readonly AppLink[] = [
  {
    id: "game-iso",
    icon: "🎮",
    name: "Iso game",
    path: "/game-iso/indexIso.html",
    hint: "Version 1: the map, 2D canvas",
    section: "Game",
  },
  {
    id: "game-iso2",
    icon: "🕹️",
    name: "Iso game 2",
    path: "/game-iso2/",
    hint: "Version 2, in progress: the full game, in 2D iso",
    section: "Game",
  },
  {
    id: "game-world",
    icon: "🌍",
    name: "World",
    path: "/game-world/",
    hint: "Saved worlds: navigate a map config and its saved tiles",
    section: "Game",
  },
  {
    id: "add-asset",
    icon: "🧭",
    name: "Add an asset",
    path: "/home/add-asset.html",
    hint: "Step by step, from a picture to the game",
    section: "Asset",
  },
  {
    id: "asset-manager",
    icon: "🗂️",
    name: "Asset Manager",
    path: "/asset-manager/",
    hint: "Sheets and asset configs",
    section: "Asset",
  },
  {
    id: "generator-sound",
    icon: "🔊",
    name: "Sound Workshop",
    path: "/generator-sound/",
    hint: "Sound effects made by calculation: layers, frequencies, a scene, WAV export",
    section: "Asset",
  },
  {
    id: "asset-sheet-editor",
    icon: "✏️",
    name: "Sheet Editor",
    path: "/asset-sheet-editor/",
    hint: "Move, scale, flip, colour cells; writes _fixed.png",
    section: "2D Asset Creator",
  },
  {
    id: "asset-composer",
    icon: "🎞️",
    name: "Row Composer",
    path: "/asset-composer/",
    hint: "Cut images into 224px rows",
    section: "2D Asset Creator",
  },
  {
    id: "asset-voxel-rigger",
    icon: "🧍",
    name: "Voxel Rigger",
    path: "/asset-voxel-rigger/",
    hint: "Pose a voxel character, export 8-direction animation sheets",
    section: "3D Asset Creator",
  },
  {
    id: "asset-voxel-env",
    icon: "🌲",
    name: "Voxel Environment",
    path: "/asset-voxel-env/",
    hint: "Procedural trees, rocks and plants: models, variants, sheets",
    section: "3D Asset Creator",
  },
  {
    id: "asset-voxel-building",
    icon: "🛖",
    name: "Voxel Building",
    path: "/asset-voxel-building/",
    hint: "Every single building of the 3D game: view, colours, 2D iso sheet",
    section: "3D Asset Creator",
  },
  {
    id: "game-rules",
    icon: "📜",
    name: "Game Rules",
    path: "/game-rules/",
    hint: "Items, recipes, buildings, research and objectives of the game, with the production chain",
    section: "Game Engine Config",
  },
  {
    id: "game-rules-graph",
    icon: "🕸️",
    name: "Tech Tree Graph",
    path: "/game-rules-graph/",
    hint: "The technology tree of the game as a graph: see and check it, with a card of every entry",
    section: "Game Engine Config",
  },
  {
    id: "generator-map",
    icon: "🗺️",
    name: "Map Generator",
    path: "/generator-map/",
    hint: "Terrain of the world: noise, relief, biomes, items",
    section: "Game Engine Config",
  },
  {
    id: "generator-city",
    icon: "🏙️",
    name: "City Config Editor",
    path: "/generator-city/",
    hint: "Roads and buildings of a city, on a preview map",
    section: "Game Engine Config",
  },
  {
    id: "generator-building-graph",
    icon: "🏗️",
    name: "Building Graph",
    path: "/generator-building-graph/",
    hint: "1. Where the walls, fences and paths of a building may grow",
    section: "Building",
  },
  {
    id: "asset-voxel-building-kit",
    icon: "🏢",
    name: "3D Building Kits",
    path: "/asset-voxel-building-kit/",
    hint: "2. The shape of one layer, in several colours, and its 2D version",
    section: "Building",
  },
  {
    id: "asset-building-kit",
    icon: "🧱",
    name: "2D Building Kits",
    path: "/asset-building-kit/",
    hint: "3. The pictures of one layer: walls, corners, doors",
    section: "Building",
  },
  {
    id: "building-config",
    icon: "🏠",
    name: "Building Config",
    path: "/building-config/",
    hint: "4. A graph + kits + colours + growth: a building of the game",
    section: "Building",
  },
  {
    id: "generator-animation",
    icon: "🏃",
    name: "Animation Variants",
    path: "/generator-animation/",
    hint:
      "Character variants of the reference animations: colour, size, style of each body part",
    section: "Other",
  },
  {
    id: "other-tools",
    icon: "🧰",
    name: "Other Tools",
    path: "/other-tools/",
    hint: "Older sprite sheet tools (pallet)",
    section: "Other",
  },
];

/** The 3D links, served only when the 3D is there (serve3d.ts). */
export const MENU_3D_PATH = "/apps/menu-3d.json";

/** APP_LINKS, with the links of the 3D after the game's when the server has it. */
export async function allAppLinks(): Promise<readonly AppLink[]> {
  // Asked to the server of this page; an app alone on its own port asks the main server.
  const read = (url: string): Promise<AppLink[] | null> => fetch(url).then((r) => r.status === 200 ? r.json() : null).catch(() => null);
  await askServer();
  const main = appHref(MENU_3D_PATH);
  const extra = await read(MENU_3D_PATH) ?? (main === MENU_3D_PATH ? null : await read(main)) ?? [];
  const at = APP_LINKS.findIndex((a) => a.id === "game-world") + 1;
  return [...APP_LINKS.slice(0, at), ...extra, ...APP_LINKS.slice(at)];
}

let servedHere = false;
let asked: Promise<void> | null = null;

/** Asks the server of this page, once, whether it serves every app (libs/server/webApp.ts appsAnswers). */
export function askServer(): Promise<void> {
  return asked ??= fetch("/apps/server.json")
    .then((r) => r.status === 200 ? r.json() : null)
    .then((j) => void (servedHere = j?.main === true))
    .catch(() => {});
}

/** URL of an app: same origin when it serves it (askServer, or the main server's port), else the main server's port. */
export function appHref(
  path: string,
  loc: { protocol: string; hostname: string; port: string } = location,
  here = servedHere,
): string {
  if (here || loc.port === String(SERVER_PORT)) return path;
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
    attrs: {
      "aria-label": "Apps",
      "aria-expanded": "false",
      "aria-controls": "appNavMenu",
      "aria-haspopup": "true",
    },
  }, appsIcon());

  const menu = h("div", {
    class: "app-nav-menu",
    id: "appNavMenu",
    hidden: true,
  });
  const atHome = current === HOME_LINK.id;
  menu.append(h(
    "a",
    {
      class: atHome
        ? "app-link app-link-home is-current"
        : "app-link app-link-home",
      href: atHome ? HOME_LINK.path : appHref(HOME_LINK.path),
      attrs: atHome ? { "aria-current": "page" } : {},
    },
    h(
      "span",
      { class: "app-link-icon", attrs: { "aria-hidden": "true" } },
      HOME_LINK.icon,
    ),
    h("span", { class: "app-link-name" }, HOME_LINK.name),
  ));
  const fill = (links: readonly AppLink[]) => {
    menu.querySelectorAll(":scope > :not(.app-link-home)").forEach((el) => el.remove());
    if (!atHome) menu.querySelector("a")!.href = appHref(HOME_LINK.path);
    for (const section of APP_SECTIONS) {
      menu.append(h("div", { class: "app-nav-sec" }, section));
      for (const app of links.filter((a) => a.section === section)) {
        const isCurrent = app.id === current;
        menu.append(h(
          "a",
          {
            class: isCurrent ? "app-link is-current" : "app-link",
            href: isCurrent ? "./" : appHref(app.path),
            attrs: isCurrent ? { "aria-current": "page" } : {},
          },
          h(
            "span",
            { class: "app-link-icon", attrs: { "aria-hidden": "true" } },
            app.icon,
          ),
          h("span", { class: "app-link-name" }, app.name),
        ));
      }
    }
  };
  fill(APP_LINKS);
  void allAppLinks().then(fill);

  const nav = h(
    "nav",
    { class: "app-nav", attrs: { "aria-label": "Apps" } },
    button,
    menu,
  );
  brand.classList.add("with-nav");
  brand.prepend(nav);

  const setOpen = (open: boolean) => {
    menu.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (open) {
      menu.querySelector<HTMLElement>(".is-current, .app-link")?.focus();
    }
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
