/// <reference lib="dom" />
/** The page: which building is shown, the list, the 3D view and the details. The address (#id) opens a building. */
import { type RulesFiles, type SingleBuilding, singleBuildings } from "@iso-game/3d/singleBuildings.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import { byId, readLocal, setStatusLine, writeLocal } from "../../../libs/web/dom.ts";
import { clampNum } from "@iso-engine/core/num.ts";
import { BuildingList } from "./ui/list.ts";
import { Stage } from "./ui/stage.ts";
import { type Item, itemsOf, type Wave } from "./items.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { VIEW_SCALE } from "../../../libs/web/asset/sheetRows.ts";
import { renderDetails } from "./ui/details.ts";
import { SingleExports } from "./exports.ts";
import { checkEdit } from "@iso-engine/generator/voxelBuilding/model/edits.ts";
import type { ruleModels } from "@iso-engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { setEdit } from "@iso-engine/generator/voxelBuilding/placeable/buildingEdits.ts";
import type { GameUse } from "@iso-engine/registry/gameUse.ts";
import { GameFilter } from "../../../libs/web/gameFilter.ts";

type SheetWish = ReturnType<typeof ruleModels>[number];

export class VoxelBuildingApp {
  /** The voxel models, and everything the list shows: them and what the games draw another way. */
  buildings: SingleBuilding[] = [];
  rules: RulesFiles = {};
  items: Item[] = [];
  /** The game chosen: it filters the list. */
  readonly filter = new GameFilter(() => this.gameChanged());
  current = "";
  /** The buildings exported to 2D: their sheet in the Asset Manager. */
  exported = new Map<string, string>();
  /** What the rules say of each model's 2D sheet. */
  sheets = new Map<string, SheetWish>();
  private readonly exports = new SingleExports(this);
  private stage!: Stage;
  private list!: BuildingList;
  async start(): Promise<void> {
    const status = byId("status");
    try {
      byId("games").append(this.filter.el);
      const use = fetchJson<GameUse>("./api/games", { cache: "no-store" });
      const state = await fetchJson<{ rules: RulesFiles; edits: Record<string, unknown>; exported: Record<string, string>; sheets: SheetWish[]; groups: TypeAssetGroupConfig[]; waves: Wave[] }>("./api/state", { cache: "no-store" });
      // the colours and numbers on disk, so the drawing is the one the export writes
      for (const [id, value] of Object.entries(state.edits)) setEdit(id, checkEdit(value).conf);
      this.rules = state.rules;
      this.buildings = singleBuildings(state.rules);
      this.exported = new Map(Object.entries(state.exported));
      this.sheets = new Map(state.sheets.map((s) => [s.model, s]));
      this.items = itemsOf(this.buildings, await use, state.groups, state.waves);
      this.filter.count(this.items.map((i) => i.games));
      this.stage = new Stage(this);
      this.bindScale();
      this.list = new BuildingList(this);
      const asked = () => decodeURIComponent(location.hash.slice(1));
      addEventListener("hashchange", () => this.select(this.idOf(asked()) ?? this.current));
      this.select(this.idOf(asked()) ?? this.shown()[0].id);
      const count = (kind: Item["kind"]) => this.items.filter((i) => i.kind === kind).length;
      setStatusLine(status, `${count("model")} with a 3D model, ${count("code")} drawn by code, ${count("wave")} wave collapse.`);
    } catch (e) {
      setStatusLine(status, `Load failed: ${(e as Error).message}`, "error");
    }
  }

  /** The item of an address: its id, or the name of its sheet. */
  private idOf(asked: string): string | undefined {
    return this.items.find((i) => i.id === asked || (i.kind === "code" && i.group === asked) || (i.kind === "model" && i.sheets.some((s) => s.config.group === asked)))?.id;
  }

  /** The zoom of the sheets' cells, kept in this browser. */
  private bindScale(): void {
    const input = byId<HTMLInputElement>("viewScale"), key = "asset-voxel-building";
    let scale = clampNum(readLocal(key).scale, VIEW_SCALE, 0.5);
    const apply = () => (input.value = String(scale), this.stage.scale(scale));
    input.addEventListener("change", () => {
      scale = clampNum(Number(input.value), VIEW_SCALE, scale);
      writeLocal(key, { scale });
      apply();
    });
    apply();
  }

  item(): Item {
    return this.items.find((i) => i.id === this.current)!;
  }

  /** The voxel model shown (only when `item().kind` is "model"). */
  building(): SingleBuilding {
    return this.buildings.find((b) => b.id === this.current)!;
  }

  /** The items of the game chosen. */
  shown(): Item[] {
    return this.items.filter((i) => this.filter.shows(i.games));
  }

  private gameChanged(): void {
    const shown = this.shown();
    if (shown.length && !shown.some((i) => i.id === this.current)) return this.select(shown[0].id);
    this.list.render();
    this.stage.show(this.item());
    this.refresh();
  }

  select(id: string): void {
    if (id === this.current || !this.items.some((i) => i.id === id)) return;
    this.current = id;
    history.replaceState(null, "", `#${id}`);
    byId("stageTitle").textContent = `${this.item().label} (${id})`;
    this.list.render();
    this.stage.show(this.item());
    this.refresh();
    // a link to what the game chosen does not use: every game, so the list has it
    if (!this.filter.shows(this.item().games)) this.filter.set("all");
  }

  /** The panel on the right, again. */
  refresh(): void {
    renderDetails(byId("details"), this);
    if (this.item().kind === "model") void this.exports.show();
    else this.exports.clear();
  }

  /** The list and the panel again (after an export). */
  redraw(): void {
    this.list.render();
    this.refresh();
  }
}
