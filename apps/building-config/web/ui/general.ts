/// <reference lib="dom" />
/** The graph of the building, what the game knows of it, and the rare settings. */
import { layerOf } from "@iso-engine/generator/building/assemble/assemble.ts";
import type { BuildingRecipe } from "@iso-engine/generator/building/assemble/types.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, check, field, help, link, note, number, row, section, select, text } from "../../../../libs/web/studio/controls.ts";
import { stepHref } from "../../../../libs/web/studio/steps.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";

type S = Studio<BuildingRecipe>;

export function graphSection(s: S): HTMLElement {
  const { graphs } = s.lib.parts, { graph } = s.conf;
  const change = (name: string) =>
    s.edit((b) => {
      const g = graphs[name], tiles = [...g.startTileOptions, ...g.listFaceKey], layers = new Set(tiles.map(layerOf)), names = new Set(tiles.map((t) => t.name));
      const keep = <V>(o: Record<string, V> | undefined, has: (k: string) => boolean) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => has(k)));
      // the kits of the layers both graphs have stay; what names tiles of the old one goes
      b.graph = name;
      b.layers = keep(b.layers, (k) => layers.has(k));
      b.growth.phases = structuredClone(g.phases);
      b.growth.weights = keep(b.growth.weights, (k) => names.has(k));
      b.tiles = keep(b.tiles, (k) => names.has(k));
      if (!Object.keys(b.growth.weights).length) delete b.growth.weights;
      if (!Object.keys(b.tiles).length) delete b.tiles;
    });
  return section("secGraph", "Graph", graph, true,
    help("The graph says where walls, fences and paths may go. Several buildings can share one."),
    row(field("Graph", select(Object.keys(graphs).sort(), graph, change)), link("Open", stepHref("generator-building-graph", graph), "Edit the graph")));
}

export function gameSection(s: S): HTMLElement {
  const { conf } = s;
  return section("secGame", "In the game", conf.game ? "the player can build it" : "", false,
    field("Name", text(conf.name, (v) => s.edit((b) => b.name = v, "name"))),
    field("Description", text(conf.description, (v) => s.edit((b) => b.description = v, "description"), { area: true })),
    check("The player can build it", !!conf.game, (on) => s.edit((b) => on ? b.game = true : delete b.game)),
    help("Its cost and its rules are set in Game Rules."));
}

/** What few buildings need: seed of the 3D details, another look of a building, weights and tiles of its own. */
export function moreSection(s: S): HTMLElement {
  const { conf, current } = s, weights = Object.entries(conf.growth.weights ?? {}), tiles = Object.entries(conf.tiles ?? {});
  const g = s.lib.parts.graphs[conf.graph], names = [...(g?.startTileOptions ?? []), ...(g?.listFaceKey ?? [])];
  const others = Object.keys(s.lib.recipes).filter((n) => n !== current && !s.lib.recipes[n].variantOf).sort();
  const free = names.map((t) => t.name!).filter((n) => n && !(n in (conf.growth.weights ?? {})));
  return section("secMore", "More", weights.length + tiles.length ? `${weights.length + tiles.length} exceptions` : "", false,
    row(
      field("Seed of the 3D details", number(conf.seed3d ?? 1, (v) => s.edit((b) => b.seed3d = v), { min: 0 })),
      field("3D look of", select([{ value: "", label: "itself" }, ...others], conf.variantOf ?? "", (v) => s.edit((b) => v ? b.variantOf = v : delete b.variantOf)), "Another 3D look of a building: the 2D game does not list it")),
    h("h3", { class: "sec" }, "Tile weights"),
    help("How often a tile is chosen, when this building does not want the graph's weight."),
    h("div", { class: "st-table" }, ...weights.map(([n, w]) =>
      h("div", { class: "st-line" }, h("span", { class: "name" }, n),
        number(w, (v) => s.edit((b) => b.growth.weights![n] = v), { min: 0, title: "Weight" }),
        button("✕", () => s.edit((b) => (delete b.growth.weights![n], Object.keys(b.growth.weights!).length || delete b.growth.weights)), { class: "ico", title: "Back to the graph's weight" })))),
    select([{ value: "", label: "Add a weight…" }, ...free], "", (n) => s.edit((b) => (b.growth.weights ??= {})[n] = names.find((t) => t.name === n)!.weight)),
    h("h3", { class: "sec" }, "Tiles of its own"),
    help("Tiles that do not follow their layer's kit: a bench, a camp fire."),
    h("div", { class: "st-table" }, ...tiles.map(([n, t]) =>
      h("div", { class: "st-line" }, h("span", { class: "name" }, n), h("span", { class: "hint" }, [t.draw && "2D", t.look3d && "3D"].filter(Boolean).join(" + ")),
        button("✕", () => s.edit((b) => (delete b.tiles![n], Object.keys(b.tiles!).length || delete b.tiles)), { class: "ico", title: "Follow the kit again" })))),
    tiles.length ? null : note("None: every tile follows its kit."));
}
