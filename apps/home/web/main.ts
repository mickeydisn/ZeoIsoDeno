/// <reference lib="dom" />
/**
 * Home page - browser entry point, bundled on request by serve.ts (GET /home/main.ts).
 *
 * Every card comes from allAppLinks() (libs/web/appNav.ts): an app added to the
 * menu shows up here too. Keys 1..9 open the first nine apps. The module docs
 * are a separate page of this app: docs.html.
 */
import { SERVER_PORT } from "@iso-engine/config/paths.ts";
import {
  allAppLinks,
  APP_SECTIONS,
  appHref,
  type AppLink,
  type AppSection,
  mountAppNav,
} from "../../../libs/web/appNav.ts";
import { byId, h, isTyping } from "../../../libs/web/dom.ts";
import { isoColumn, svgEl } from "./iso.ts";

/** Apps the hero buttons open, by id (not by their order in APP_LINKS). */
const PLAY_ID = "game-iso";
const PLAY_ISO2_ID = "game-iso2";
const PLAY_3D_ID = "game-3d";
/** Number keys 1..MAX_KEYS open a card. */
const MAX_KEYS = 9;

interface SectionInfo {
  id: string;
  /** Small iso drawing of the section's cards. */
  glyph: "game" | "asset" | "generator" | "tools";
  lead: string;
}

const SECTION_INFO: Record<AppSection, SectionInfo> = {
  Game: {
    id: "game",
    glyph: "game",
    lead: "The map itself: the 2D games and the saved worlds.",
  },
  Asset: {
    id: "asset",
    glyph: "asset",
    lead: "Every sheet of the game and its config, in one place.",
  },
  "2D Asset Creator": {
    id: "asset-2d",
    glyph: "asset",
    lead: "From images to game sprites: fix the cells, cut them into rows.",
  },
  "3D Asset Creator": {
    id: "asset-3d",
    glyph: "asset",
    lead: "Voxel models turned into game sprites: characters, trees, rocks and plants.",
  },
  "Game Engine Config": {
    id: "engine",
    glyph: "generator",
    lead: "The rules of the game and of its world, tried on a preview before the game uses them.",
  },
  Building: {
    id: "building",
    glyph: "generator",
    lead: "A building from its config to its assets and its voxel model.",
  },
  Other: {
    id: "other",
    glyph: "tools",
    lead: "Animation variants and earlier sprite sheet tools.",
  },
  "3D": {
    id: "three-d",
    glyph: "game",
    lead: "The game in 3D, and how its world is drawn.",
  },
};

// ---------------------------------------------------------------- hero diorama

/** A small island: w water, g grass, t tree, p path, a digit = a building of that many floors. */
const ISLAND = [
  "wwwwwwww",
  "wwggggww",
  "wgt3gp2w",
  "wggppptw",
  "wg4pgggw",
  "wgtp2tgw",
  "wwgpggww",
  "wwwwwwww",
];

/** The tiles the player hops along, in order (a loop on the path). */
const ROUTE: [number, number][] = [
  [3, 6], [3, 5], [3, 4], [3, 3], [4, 3], [5, 3],
  [5, 2], [5, 3], [4, 3], [3, 3], [3, 4], [3, 5],
];

function diorama(): SVGSVGElement {
  const W = 64, U = 16;
  const n = ISLAND.length;
  const svg = svgEl("svg", {
    viewBox: `${-n * W / 2 - 8} ${-96} ${n * W + 16} ${n * W / 2 + 140}`,
    class: "diorama",
  });
  const cells = ISLAND.flatMap((row, j) => [...row].map((c, i) => ({ i, j, c })));
  cells.sort((a, b) => a.i + a.j - (b.i + b.j) || a.i - b.i); // back to front

  for (const { i, j, c } of cells) {
    const cx = (i - j) * W / 2;
    const cy = (i + j) * W / 4;
    const delay = `${((i + j) * 0.045).toFixed(2)}s`;
    const base = c === "w" ? 0 : 0.6;
    const kind = c === "w" ? "water" : c === "p" ? "path" : "grass";
    const ground = isoColumn(cx, cy, W, base, U, kind);
    ground.style.setProperty("--d", delay);
    svg.append(ground);

    let prop: SVGGElement | null = null;
    if (c === "t") {
      prop = svgEl("g", { class: "tree" });
      prop.append(isoColumn(cx, cy + W / 6, W * 0.4, base + 1.5, U, "leaf"));
    } else if (/\d/.test(c)) {
      const floors = Number(c);
      prop = svgEl("g", { class: "house" });
      prop.append(
        isoColumn(cx, cy + W / 16, W * 0.84, base + floors * 1.6, U, floors >= 3 ? "tower" : "block"),
      );
    }
    if (prop) {
      prop.style.setProperty("--d", delay);
      svg.append(prop);
    }
  }

  // The player: a small amber cube that hops along the path.
  const player = svgEl("g", { class: "player" });
  player.append(isoColumn(0, 0, W / 3, 1.2, U, "avatar"));
  svg.append(player);
  let step = 0;
  const place = () => {
    const [i, j] = ROUTE[step++ % ROUTE.length];
    player.setAttribute("transform", `translate(${(i - j) * W / 2} ${(i + j) * W / 4 + W / 6 - 0.6 * U})`);
  };
  place();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setInterval(place, 700);
  return svg;
}

// ---------------------------------------------------------------- cards

/** Small iso glyph for a section's cards. */
function glyph(section: AppSection): SVGSVGElement {
  const kind = SECTION_INFO[section].glyph;
  const svg = svgEl("svg", { viewBox: "-26 -30 52 52", class: "glyph", "aria-hidden": "true" });
  if (kind === "asset") {
    // Three stacked sheets: the steps from an image to a sprite.
    for (const k of [0, 1, 2]) svg.append(isoColumn(0, 4 - k * 9, 36, 0.5, 6, `g-asset lvl${k}`));
  } else if (kind === "generator") {
    const blocks = [[-12, -4, 1.2], [12, -4, 2.6], [0, 2, 0.6], [0, -10, 1.8]] as const;
    for (const [x, y, z] of blocks) svg.append(isoColumn(x, y, 22, z, 6, "g-generator"));
  } else if (kind === "tools") {
    svg.append(isoColumn(0, -4, 34, 0.6, 6, "g-tools"), isoColumn(0, -6, 14, 3, 6, "g-tools lvl2"));
  } else {
    svg.append(isoColumn(0, -2, 40, 0.6, 6, "g-grass"), isoColumn(0, -4, 18, 3, 6, `g-${kind}`));
  }
  return svg;
}

function card(app: AppLink, index: number, section: AppSection): HTMLAnchorElement {
  const key = index + 1;
  return h(
    "a",
    { class: "app-card", href: appHref(app.path) },
    h("span", { class: "card-glyph" }, glyph(section)),
    h(
      "span",
      { class: "card-body" },
      h("span", { class: "card-name" }, app.name),
      h("span", { class: "card-hint" }, app.hint),
      h("span", { class: "card-path mono" }, app.path),
    ),
    key <= MAX_KEYS && h("kbd", { class: "card-key", title: `Press ${key}` }, String(key)),
  );
}

function renderSections(links: readonly AppLink[]): HTMLAnchorElement[] {
  const root = byId<HTMLDivElement>("sections");
  const cards: HTMLAnchorElement[] = [];
  APP_SECTIONS.forEach((section, index) => {
    const apps = links.filter((a) => a.section === section);
    if (!apps.length) return;
    const info = SECTION_INFO[section];
    const grid = h("div", { class: "cards" });
    for (const app of apps) {
      const c = card(app, cards.length, section);
      cards.push(c);
      grid.append(c);
    }
    root.append(
      h(
        "section",
        { class: `group group-${info.id}`, attrs: { "aria-labelledby": `sec-${info.id}` } },
        h(
          "div",
          { class: "group-head" },
          h("span", { class: "group-num mono" }, String(index + 1).padStart(2, "0")),
          h("h2", { id: `sec-${info.id}` }, section),
          h("p", {}, info.lead),
        ),
        grid,
      ),
    );
  });
  return cards;
}

// ---------------------------------------------------------------- start

function heroButtons(links: readonly AppLink[]): void {
  const play = links.find((a) => a.id === PLAY_ID);
  const playIso2 = links.find((a) => a.id === PLAY_ISO2_ID);
  const play3d = links.find((a) => a.id === PLAY_3D_ID);
  const hero = byId("heroActions");
  if (play) {
    hero.append(h("a", { class: "btn primary big", href: appHref(play.path) }, "Play the map"));
    byId("topActions").append(h("a", { class: "btn primary", href: appHref(play.path) }, "Play"));
  }
  if (playIso2) hero.append(h("a", { class: "btn big", href: appHref(playIso2.path) }, "Play Iso game 2 (in progress)"));
  if (play3d) hero.append(h("a", { class: "btn big", href: appHref(play3d.path) }, "Play in 3D"));
  hero.append(
    h("a", { class: "btn big", href: "/home/docs.html" }, "Read the module docs"),
    h("a", { class: "btn big", href: "/home/big-plan.html" }, "The big plan"),
    h("a", { class: "btn big", href: "/home/big-plan-iso.html" }, "The big plan ISO"),
    h("a", { class: "btn big ghost", href: "#sections" }, "All tools ↓"),
  );
}

async function start(): Promise<void> {
  byId("serverLine").textContent = `Dev server · ${location.hostname}:${location.port || SERVER_PORT}`;
  byId("heroArt").append(diorama());
  const links = await allAppLinks();
  heroButtons(links);

  const cards = renderSections(links);
  byId("lastKey").textContent = String(Math.min(cards.length, MAX_KEYS));
  document.addEventListener("keydown", (ev) => {
    if (isTyping() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const n = Number(ev.key);
    if (Number.isInteger(n) && n >= 1 && n <= Math.min(cards.length, MAX_KEYS)) {
      cards[n - 1].classList.add("is-pressed");
      location.href = cards[n - 1].href;
    }
  });

  mountAppNav("home");
}

await start();
