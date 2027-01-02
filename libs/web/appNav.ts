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
  "Jouer",
  "Voir",
  "Bâtiments",
  "Régler",
  "Images",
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
  /** A thin line before this link, inside its section. */
  separator?: true;
}

/** The home page (apps/home), first in the menu, outside the sections. */
export const HOME_LINK = {
  id: "home",
  name: "Accueil",
  icon: "🏠",
  path: "/",
  hint: "Toutes les applications",
} as const;

export const APP_LINKS: readonly AppLink[] = [
  {
    id: "game-iso2",
    icon: "🕹️",
    name: "Jeu",
    path: "/game-iso2/",
    hint: "Le jeu complet, en 2D isométrique",
    section: "Jouer",
  },
  {
    id: "demo-dungeon",
    icon: "🗝️",
    name: "Donjons",
    path: "/demo-dungeon/",
    hint: "Les donjons des sept âges : en choisir un et y marcher",
    section: "Jouer",
  },
  {
    id: "quarter-inventory",
    icon: "📖",
    name: "Le jeu, âge par âge",
    path: "/quarter-inventory/",
    hint: "Savoirs, histoire, quartiers et blocs, lus dans le jeu actuel",
    section: "Voir",
  },
  {
    id: "game-mayor",
    icon: "🏛️",
    name: "Parties et maire",
    path: "/game-mayor/",
    hint: "Une partie, le maire, son conseil, les tests et un rapport",
    section: "Voir",
  },
  {
    id: "game-world",
    icon: "🌍",
    name: "Mondes",
    path: "/game-world/",
    hint: "Les parties sauvées, vues du ciel (lecture seule)",
    section: "Voir",
  },
  {
    id: "asset-voxel-building",
    icon: "🛖",
    name: "Bâtiments isolés",
    path: "/asset-voxel-building/",
    hint: "Chaque bâtiment en 3D, avec ses couleurs et sa planche",
    section: "Voir",
  },
  {
    id: "asset-voxel-env",
    icon: "🌲",
    name: "Nature",
    path: "/asset-voxel-env/",
    hint: "Arbres, rochers et plantes",
    section: "Voir",
  },
  {
    id: "asset-voxel-rigger",
    icon: "🧍",
    name: "Personnages",
    path: "/asset-voxel-rigger/",
    hint: "Poser un personnage et sortir ses planches d’animation",
    section: "Voir",
  },
  {
    id: "generator-sound",
    icon: "🔊",
    name: "Sons",
    path: "/generator-sound/",
    hint: "Les sons calculés : écoute, couches et export WAV",
    section: "Voir",
  },
  {
    id: "generator-building-graph",
    icon: "🏗️",
    name: "Graphes",
    path: "/generator-building-graph/",
    hint: "Où les murs, clôtures et chemins d’un bâtiment peuvent pousser",
    section: "Bâtiments",
  },
  {
    id: "asset-voxel-building-kit",
    icon: "🧱",
    name: "Kits",
    path: "/asset-voxel-building-kit/",
    hint: "Les couches des bâtiments, en 2D et en 3D",
    section: "Bâtiments",
  },
  {
    id: "building-config",
    icon: "🏠",
    name: "Croissance",
    path: "/building-config/",
    hint: "Un bâtiment du jeu : graphe, kits, couleurs et ordre de croissance",
    section: "Bâtiments",
  },
  {
    id: "game-rules",
    icon: "📜",
    name: "Règles",
    path: "/game-rules/",
    hint: "Objets, recettes, bâtiments, savoirs et objectifs",
    section: "Régler",
  },
  {
    id: "generator-map",
    icon: "🗺️",
    name: "Carte",
    path: "/generator-map/",
    hint: "Le terrain : relief, biomes et objets posés",
    section: "Régler",
  },
  {
    id: "generator-city",
    icon: "🏙️",
    name: "Ville",
    path: "/generator-city/",
    hint: "Routes et bâtiments d’une ville, sur une carte d’essai",
    section: "Régler",
  },
  {
    id: "asset-manager",
    icon: "🗂️",
    name: "Planches",
    path: "/asset-manager/",
    hint: "Les planches d’images et leurs réglages",
    section: "Images",
  },
  {
    id: "asset-sheet-editor",
    icon: "✏️",
    name: "Retouche",
    path: "/asset-sheet-editor/",
    hint: "Déplacer, agrandir, retourner, colorer des cases",
    section: "Images",
  },
  {
    id: "asset-composer",
    icon: "🎞️",
    name: "Rangées",
    path: "/asset-composer/",
    hint: "Découper des images en rangées de 224 px",
    section: "Images",
  },
];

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
    title: "Applications",
    attrs: {
      "aria-label": "Applications",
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
      const apps = links.filter((a) => a.section === section);
      if (!apps.length) continue;
      menu.append(h("div", { class: "app-nav-sec" }, section));
      for (const app of apps) {
        const isCurrent = app.id === current;
        if (app.separator) menu.append(h("div", { class: "app-nav-sep", attrs: { role: "separator" } }));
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
  // Filled again once the server has answered: the links of an app alone on its own port point to the main one.
  void askServer().then(() => fill(APP_LINKS));

  const nav = h(
    "nav",
    { class: "app-nav", attrs: { "aria-label": "Applications" } },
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
