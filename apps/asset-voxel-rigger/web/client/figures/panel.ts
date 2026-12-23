/// <reference lib="dom" />
/**
 * Every character of the games, by game: a species opens in the rigger as before; a figure of a game takes the middle of
 * the page, with its real gestures. The address keeps the game (?game=) and the character (#id).
 */
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import type { GameUse } from "@iso-engine/registry/gameUse.ts";
import { GroupView } from "../../../../../libs/web/asset/groupView.ts";
import { appHref, askServer } from "../../../../../libs/web/appNav.ts";
import { byId, h } from "../../../../../libs/web/dom.ts";
import { managerHref } from "../../../../../libs/web/exportPanel.ts";
import { gameBadges, GameFilter, gameName } from "../../../../../libs/web/gameFilter.ts";
import { fetchJson } from "../../../../../libs/web/http.ts";
import { type FigureItem, figureItems, gestureOf, lifeAnims, speciesId } from "./items.ts";
import { LifeView } from "./lifeView.ts";
import type { SolidView } from "./solidView.ts";

export interface RiggerLink {
  species: { name: string; group: string }[];
  /** The species of the saved look. */
  rendered: string;
  setSpecies(name: string): void;
}

const FPS = 6;
/** The 3D people and animals are read from these files. */
const FILES_3D = { people: "iso-config/3d-people (libs/3d/character/people)", animals: "iso-config/3d-animals (libs/3d/character/animals)" };

export class FigurePanel {
  private items: FigureItem[] = [];
  private current = "";
  private readonly filter = new GameFilter(() => this.gameChanged());
  private readonly search = byId<HTMLInputElement>("figSearch");
  private readonly life = new LifeView();
  private readonly sheet = new GroupView((src) => `./api/image?path=${encodeURIComponent(src)}`);
  private solid: SolidView | null = null;
  private playing = true;
  private time = 0;
  private draw: ((seconds: number) => void) | null = null;
  private seq = 0;

  constructor(private readonly rigger: RiggerLink) {
    byId("figGames").append(this.filter.el);
    this.search.addEventListener("input", () => this.render());
    // the keys of the rigger are for the character it poses
    addEventListener("keydown", (e) => {
      if (byId("figStage").hidden || (e.target as Element).closest?.("input, select, textarea")) return;
      if (e.key === " ") e.preventDefault(), this.play(!this.playing);
      if (/^( |[1-9]|Arrow(Left|Right)|[rtRT]|Escape)$/.test(e.key)) e.stopImmediatePropagation();
    }, { capture: true });
    let last = performance.now();
    const loop = (now: number) => {
      if (this.playing) this.time += (now - last) / 1000;
      last = now;
      if (!byId("figStage").hidden) this.draw?.(this.time);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  async start(): Promise<void> {
    let use: Pick<GameUse, "figures"> = { figures: [] };
    try {
      use = await fetchJson<GameUse>("./api/games", { cache: "no-store" });
    } catch (e) {
      byId("figList").before(h("p", { class: "hint" }, `The characters of the games cannot be read: ${(e as Error).message}`));
    }
    await askServer();
    this.items = figureItems(this.rigger.species, this.rigger.rendered, use.figures, gameName);
    this.filter.count(this.items.map((i) => i.games));
    const asked = () => decodeURIComponent(location.hash.slice(1));
    addEventListener("hashchange", () => this.select(asked()));
    const shown = this.shown();
    if (this.items.some((i) => i.id === asked())) this.select(asked());
    else if (this.filter.choice !== "all" && shown.length) this.select(shown[0].id);
    else this.mark(speciesId(this.rigger.rendered));
  }

  private shown(): FigureItem[] {
    return this.items.filter((i) => this.filter.shows(i.games));
  }

  private gameChanged(): void {
    const shown = this.shown();
    if (shown.length && !shown.some((i) => i.id === this.current)) this.select(shown[0].id);
    else this.render();
  }

  /** The species was changed elsewhere (the Character menu, undo): the list follows. */
  mark(id: string): void {
    this.current = id;
    byId("figStage").hidden = true;
    document.body.classList.remove("shows-figure");
    this.draw = null;
    this.render();
  }

  select(id: string): void {
    const item = this.items.find((i) => i.id === id);
    if (!item || id === this.current) return;
    this.current = id;
    history.replaceState(null, "", `#${encodeURIComponent(id)}`);
    if (item.species) return this.rigger.setSpecies(item.species), this.mark(id);
    this.render();
    document.body.classList.add("shows-figure");
    byId("figStage").hidden = false;
    void this.open(item);
  }

  private render(): void {
    const q = this.search.value.trim().toLowerCase(), groups = new Map<string, FigureItem[]>();
    for (const i of this.shown()) if (!q || `${i.label} ${i.id} ${i.heading}`.toLowerCase().includes(q)) groups.set(i.heading, [...groups.get(i.heading) ?? [], i]);
    byId("figList").replaceChildren(...[...groups].flatMap(([heading, list]) => [
      h("div", { class: "grp" }, h("span", null, `${heading} (${list.length})`)),
      ...list.map((i) => {
        const b = h("button", { type: "button", class: `menu-item${i.id === this.current ? " is-active" : ""}`, dataset: { id: i.id } }, h("span", { class: "name" }, i.label), gameBadges(i.games, true));
        b.addEventListener("click", () => this.select(i.id));
        return b;
      }),
    ]));
    byId("figList").querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
    if (!groups.size) byId("figList").append(h("p", { class: "hint" }, "No character matches."));
  }

  private play(on: boolean): void {
    this.playing = on;
    byId("figPlay").textContent = on ? "■ Stop" : "▶ Play";
  }

  /** The gestures as buttons; the first one asked is shown at once. */
  private gestures(names: string[], show: (name: string) => void, first = names[0]): HTMLElement {
    const row = h("div", { class: "btn-row" }), pick = (name: string) => {
      this.time = 0;
      [...row.children].forEach((b) => b.classList.toggle("on", (b as HTMLElement).dataset.name === name));
      show(name);
    };
    for (const name of names) {
      const b = h("button", { type: "button", dataset: { name } }, name.replaceAll("_", " "));
      b.addEventListener("click", () => pick(name));
      row.append(b);
    }
    pick(first);
    return row;
  }

  private async open(item: FigureItem): Promise<void> {
    const seq = ++this.seq, f = item.figure!, bar = byId("figBar"), view = byId("figView"), note = byId("figNote"), code = lifeAnims(f.group);
    this.draw = null, this.solid?.stop();
    byId("figTitle").replaceChildren(item.label, " ", gameBadges(item.games));
    const playButton = h("button", { type: "button", class: "primary", id: "figPlay" });
    playButton.addEventListener("click", () => this.play(!this.playing));
    bar.replaceChildren(playButton), view.replaceChildren(), note.replaceChildren();
    this.play(true);
    const link = (href: () => string, text: string) => h("a", { href: href(), target: "_blank" }, text);
    if (code) {
      view.append(this.life.el);
      const names = code.anims.map((a) => gestureOf(a.label, f.group!));
      bar.append(this.gestures(names, (name) => {
        this.life.show(code.anims[names.indexOf(name)], code.cell);
        this.draw = (t) => this.life.draw(Math.floor(t * FPS));
      }, names.includes("walk") ? "walk" : names[0]));
      note.append("Drawn here by the code of Iso game 2 itself: its clothes, tools and gestures are not edited on this page but in ", h("code", null, code.source), " (tools.ts, hats.ts and figure.ts beside it). ", link(() => managerHref(`life/${f.group}.png`), "Its baked sheet in the Asset Manager ↗"));
    } else if (f.group) {
      playButton.hidden = true;
      view.append(this.sheet.el);
      note.append(f.group.startsWith("perso-render")
        ? "The player of Iso game, from the sheets this app makes with Render all. The game keeps its own list of them (iso-config/v1)."
        : f.walks
        ? "The citizens of Iso game: pictures, not a voxel character, so nothing to pose. They are edited in the Row Composer and the Sheet Editor."
        : "A sheet Iso game loads and offers in its asset menu; nobody on its map is drawn with it.");
      try {
        const group = await fetchJson<TypeAssetGroupConfig>(`./api/iso-figure/${f.group}`);
        if (seq !== this.seq) return;
        // its frozen sheets (v1/) are not in the Asset Manager
        if (!group.src.startsWith("v1/")) note.append(" ", link(() => managerHref(group.src), "Its sheet in the Asset Manager ↗"));
        await this.sheet.show(group);
      } catch (e) {
        if (seq === this.seq) note.append(` ${(e as Error).message}`);
      }
    } else {
      note.append("The model and the gestures of the 3D game, from its own files: ", h("code", null, FILES_3D[f.kind]), ". They cannot be posed or edited here. ", link(() => appHref("/game-3d/"), `${gameName("game-3d")} ↗`));
      try {
        const { SolidView } = await import("./solidView.ts");
        this.solid ??= new SolidView();
        const { gestures, play } = await this.solid.open(f.kind, f.id.slice(3));
        if (seq !== this.seq) return;
        view.append(this.solid.el);
        let variant = 0, now = "walk";
        bar.append(this.gestures(gestures, (name) => play(now = name, variant), "walk"));
        if (f.kind === "people") {
          const other = h("button", { type: "button", title: "The same trade, another face and build" }, "Another one");
          other.addEventListener("click", () => play(now, variant = (variant + 1) % 12));
          bar.append(other);
        }
        this.draw = (t) => this.solid!.draw(t);
      } catch (e) {
        if (seq === this.seq) note.append(h("strong", null, `Cannot be shown: ${(e as Error).message}`));
      }
    }
  }
}
