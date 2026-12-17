/// <reference lib="dom" />
/**
 * Home page - browser entry point.
 * Bundled on request by serve.ts (GET /home/main.ts).
 *
 * Every card comes from APP_LINKS (lib/web/appNav.ts): an app added to the
 * menu shows up here too. Keys 1..n open the n-th app.
 */
import { SERVER_PORT } from "@iso-engine/config/paths.ts";
import {
  APP_LINKS,
  APP_SECTIONS,
  appHref,
  type AppLink,
  type AppSection,
  mountAppNav,
} from "../../../libs/web/appNav.ts";
import { byId, h, isTyping } from "../../../libs/web/dom.ts";

const SVG = "http://www.w3.org/2000/svg";

interface SectionInfo {
  id: string;
  lead: string;
  /** Show the cards as steps of a pipeline (arrows between them). */
  flow?: boolean;
}

const SECTION_INFO: Record<AppSection, SectionInfo> = {
  Game: {
    id: "game",
    lead: "The map itself, in the 2D canvas renderer or in three.js.",
  },
  Assets: {
    id: "asset",
    lead:
      "From generated images to game sprites: fix the cells, cut them into rows, then describe each sheet.",
    flow: true,
  },
  Generators: {
    id: "generator",
    lead:
      "The rules that lay out the world, tried on a preview before the game uses them.",
  },
  "Old tools": {
    id: "tools",
    lead: "Earlier sprite sheet tools, kept for reference.",
  },
};

// ---------------------------------------------------------------- svg helpers

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

const pts = (list: [number, number][]) =>
  list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/**
 * One iso column: its top diamond at height `z`, its two visible sides down
 * to the ground. `w` is the tile width; a tile is w/2 high, a height unit `u`.
 */
function isoColumn(
  cx: number,
  cy: number,
  w: number,
  z: number,
  u: number,
  kind: string,
): SVGGElement {
  const g = svgEl("g", { class: `col ${kind}` });
  const top = cy - z * u;
  const l: [number, number] = [cx - w / 2, top + w / 4];
  const r: [number, number] = [cx + w / 2, top + w / 4];
  const b: [number, number] = [cx, top + w / 2];
  const t: [number, number] = [cx, top];
  const drop = z * u;
  if (drop > 0) {
    g.append(
      svgEl("polygon", {
        class: "side-l",
        points: pts([l, b, [b[0], b[1] + drop], [l[0], l[1] + drop]]),
      }),
      svgEl("polygon", {
        class: "side-r",
        points: pts([b, r, [r[0], r[1] + drop], [b[0], b[1] + drop]]),
      }),
    );
  }
  g.append(svgEl("polygon", { class: "face", points: pts([t, r, b, l]) }));
  return g;
}

// ---------------------------------------------------------------- hero diorama

/** A small island: w water, g grass, t tree, b building (digit = floors), p path. */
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

function diorama(): SVGSVGElement {
  const W = 64, U = 16;
  const n = ISLAND.length;
  const svg = svgEl("svg", {
    viewBox: `${-n * W / 2 - 8} ${-96} ${n * W + 16} ${n * W / 2 + 140}`,
    class: "diorama",
  });
  const cells: { i: number; j: number; c: string }[] = [];
  ISLAND.forEach((row, j) =>
    [...row].forEach((c, i) => cells.push({ i, j, c }))
  );
  cells.sort((a, b) => a.i + a.j - (b.i + b.j) || a.i - b.i);

  for (const { i, j, c } of cells) {
    const cx = (i - j) * W / 2;
    const cy = (i + j) * W / 4;
    const d = `${((i + j) * 0.045).toFixed(2)}s`;
    const base = c === "w" ? 0 : 0.6;
    const ground = isoColumn(
      cx,
      cy,
      W,
      base,
      U,
      c === "w" ? "water" : c === "p" ? "path" : "grass",
    );
    ground.style.setProperty("--d", d);
    svg.append(ground);

    if (c === "t") {
      const tree = svgEl("g", { class: "tree" });
      tree.style.setProperty("--d", d);
      tree.append(isoColumn(cx, cy + W / 6, W * 0.4, base + 1.5, U, "leaf"));
      svg.append(tree);
    } else if (/\d/.test(c)) {
      const floors = Number(c);
      const house = svgEl("g", { class: "house" });
      house.style.setProperty("--d", d);
      house.append(
        isoColumn(
          cx,
          cy + W / 16,
          W * 0.84,
          base + floors * 1.6,
          U,
          floors >= 3 ? "tower" : "block",
        ),
      );
      svg.append(house);
    }
  }

  // The player: a small amber cube that hops along the path.
  const hop = svgEl("g", { class: "player" });
  hop.append(isoColumn(0, 0, W / 3, 1.2, U, "avatar"));
  svg.append(hop);
  const route: [number, number][] = [
    [3, 6],
    [3, 5],
    [3, 4],
    [3, 3],
    [4, 3],
    [5, 3],
    [5, 2],
    [5, 3],
    [4, 3],
    [3, 3],
    [3, 4],
    [3, 5],
  ];
  let step = 0;
  const place = () => {
    const [i, j] = route[step % route.length];
    hop.setAttribute(
      "transform",
      `translate(${(i - j) * W / 2} ${(i + j) * W / 4 + W / 6 - 0.6 * U})`,
    );
    step++;
  };
  place();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setInterval(place, 700);
  }
  return svg;
}

// ---------------------------------------------------------------- cards

/** Small iso glyph for a section's cards. */
function glyph(section: AppSection): SVGSVGElement {
  const svg = svgEl("svg", {
    viewBox: "-26 -30 52 52",
    class: "glyph",
    "aria-hidden": "true",
  });
  const kind = SECTION_INFO[section].id;
  if (kind === "asset") {
    // Three sheets stacked with a gap: the pipeline steps.
    for (const k of [0, 1, 2]) {
      svg.append(isoColumn(0, 4 - k * 9, 36, 0.5, 6, `g-${kind} lvl${k}`));
    }
  } else if (kind === "generator") {
    for (
      const [x, y, z] of [[-12, -4, 1.2], [12, -4, 2.6], [0, 2, 0.6], [
        0,
        -10,
        1.8,
      ]] as const
    ) {
      svg.append(isoColumn(x, y, 22, z, 6, `g-${kind}`));
    }
  } else if (kind === "tools") {
    svg.append(
      isoColumn(0, -4, 34, 0.6, 6, `g-${kind}`),
      isoColumn(0, -6, 14, 3, 6, `g-${kind} lvl2`),
    );
  } else {
    svg.append(
      isoColumn(0, -2, 40, 0.6, 6, "g-grass"),
      isoColumn(0, -4, 18, 3, 6, `g-${kind}`),
    );
  }
  return svg;
}

function card(
  app: AppLink,
  key: number,
  section: AppSection,
): HTMLAnchorElement {
  return h(
    "a",
    {
      class: "app-card",
      href: appHref(app.path),
      dataset: { key: String(key) },
    },
    h("span", { class: "card-glyph" }, glyph(section)),
    h(
      "span",
      { class: "card-body" },
      h("span", { class: "card-name" }, app.name),
      h("span", { class: "card-hint" }, app.hint),
      h("span", { class: "card-path mono" }, app.path),
    ),
    h("kbd", { class: "card-key", title: `Press ${key}` }, String(key)),
  );
}

function renderSections(): HTMLAnchorElement[] {
  const root = byId<HTMLDivElement>("sections");
  const cards: HTMLAnchorElement[] = [];
  APP_SECTIONS.forEach((section, index) => {
    const apps = APP_LINKS.filter((a) => a.section === section);
    if (!apps.length) return;
    const info = SECTION_INFO[section];
    const grid = h("div", { class: info.flow ? "cards flow" : "cards" });
    for (const app of apps) {
      const c = card(app, cards.length + 1, section);
      cards.push(c);
      grid.append(c);
    }
    root.append(
      h(
        "section",
        {
          class: `group group-${info.id}`,
          attrs: { "aria-labelledby": `sec-${info.id}` },
        },
        h(
          "div",
          { class: "group-head" },
          h(
            "span",
            { class: "group-num mono" },
            String(index + 1).padStart(2, "0"),
          ),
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

function start(): void {
  const game = APP_LINKS.filter((a) => a.section === "Game");
  const [play, play3d] = game;

  byId("serverLine").textContent = `Dev server · ${location.hostname}:${
    location.port || SERVER_PORT
  }`;
  byId("heroArt").append(diorama());
  if (play) {
    byId("heroActions").append(
      h(
        "a",
        { class: "btn primary big", href: appHref(play.path) },
        `Play ${play.name.toLowerCase()}`,
      ),
    );
    byId("topActions").append(
      h("a", { class: "btn primary", href: appHref(play.path) }, "Play"),
    );
  }
  if (play3d) {
    byId("heroActions").append(
      h("a", { class: "btn big", href: appHref(play3d.path) }, "Open in 3D"),
    );
  }
  byId("heroActions").append(
    h("a", { class: "btn big ghost", href: "#sections" }, "All tools ↓"),
  );

  const cards = renderSections();
  byId("lastKey").textContent = String(Math.min(cards.length, 9));
  document.addEventListener("keydown", (ev) => {
    if (isTyping() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const n = Number(ev.key);
    if (n >= 1 && n <= cards.length) {
      cards[n - 1].classList.add("is-pressed");
      location.href = cards[n - 1].href;
    }
  });

  mountAppNav("home");
}

start();
