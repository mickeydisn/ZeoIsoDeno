/// <reference lib="dom" />
/** The page: which building is shown, the list, the 3D view and the details. The address (#id) opens a building. */
import { type RulesFiles, type SingleBuilding, singleBuildings } from "@iso-game/3d/singleBuildings.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import { byId, setStatusLine } from "../../../libs/web/dom.ts";
import { BuildingList } from "./ui/list.ts";
import { BuildingView } from "./ui/view.ts";
import { renderDetails } from "./ui/details.ts";
import { SingleExports } from "./exports.ts";
import { type BuildingEdit, checkEdit, emptyEdit, formatEdit, isEmptyEdit } from "@iso-engine/generator/voxelBuilding/edits.ts";
import type { ruleModels } from "@iso-engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { setEdit } from "@iso-engine/generator/voxelBuilding/placeable/buildingEdits.ts";
import { SnapshotHistory } from "../../../libs/web/history.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import { jsonBody } from "../../../libs/web/http.ts";

type SheetWish = ReturnType<typeof ruleModels>[number];

export class VoxelBuildingApp {
  buildings: SingleBuilding[] = [];
  sources: Record<string, string> = {};
  current = "";
  /** The buildings exported to 2D: their sheet in the Asset Manager. */
  exported = new Map<string, string>();
  /** What the rules say of each model's 2D sheet. */
  sheets = new Map<string, SheetWish>();
  private readonly exports = new SingleExports(this);
  private view!: BuildingView;
  private list!: BuildingList;
  /** The edits on disk (stable text) and as shown, by building; the history of each. */
  private saved = new Map<string, string>();
  private edits = new Map<string, BuildingEdit>();
  private history = new Map<string, SnapshotHistory<BuildingEdit>>();

  async start(): Promise<void> {
    const status = byId("status");
    try {
      const state = await fetchJson<{ rules: RulesFiles; sources: Record<string, string>; edits: Record<string, unknown>; exported: Record<string, string>; sheets: SheetWish[] }>("./api/state", { cache: "no-store" });
      for (const [id, value] of Object.entries(state.edits)) {
        const edit = checkEdit(value).conf;
        this.edits.set(id, edit), this.saved.set(id, formatEdit(edit)), setEdit(id, edit);
      }
      this.buildings = singleBuildings(state.rules), this.sources = state.sources;
      this.exported = new Map(Object.entries(state.exported));
      this.sheets = new Map(state.sheets.map((s) => [s.model, s]));
      this.view = new BuildingView(byId<HTMLCanvasElement>("view3d"));
      this.list = new BuildingList(this);
      addEventListener("hashchange", () => this.select(location.hash.slice(1)));
      this.select(location.hash.slice(1) || this.buildings[0].id);
      setStatusLine(status, `${this.buildings.length} buildings, as the 3D game draws them.`);
    } catch (e) {
      setStatusLine(status, `Load failed: ${(e as Error).message}`, "error");
    }
  }

  building(): SingleBuilding {
    return this.buildings.find((b) => b.id === this.current)!;
  }

  select(id: string): void {
    if (id === this.current || !this.buildings.some((b) => b.id === id)) return;
    this.current = id;
    history.replaceState(null, "", `#${id}`);
    byId("stageTitle").textContent = `${this.building().label} (${id})`;
    this.list.render();
    this.view.show(id);
    this.refresh();
  }

  edit(id = this.current): BuildingEdit {
    return this.edits.get(id) ?? emptyEdit();
  }

  dirty(id = this.current): boolean {
    return formatEdit(this.edit(id)) !== (this.saved.get(id) ?? formatEdit(emptyEdit()));
  }

  private historyOf(id: string): SnapshotHistory<BuildingEdit> {
    let h = this.history.get(id);
    if (!h) this.history.set(id, h = new SnapshotHistory(this.edit(id)));
    return h;
  }

  can(way: "undo" | "redo"): boolean {
    const h = this.historyOf(this.current);
    return way === "undo" ? h.canUndo : h.canRedo;
  }

  /** A change of the building shown: seen at once, written by save(). */
  change(edit: BuildingEdit): void {
    this.historyOf(this.current).commit(edit);
    this.apply(edit);
  }

  step(way: "undo" | "redo"): void {
    const edit = this.historyOf(this.current)[way]();
    if (edit) this.apply(edit);
  }

  private apply(edit: BuildingEdit): void {
    this.edits.set(this.current, edit);
    setEdit(this.current, edit);
    this.view.build();
    this.refresh();
  }

  /** Writes the edit; an empty one removes the file. */
  async save(): Promise<void> {
    const id = this.current, edit = this.edit(id), url = `./api/edits/${id}`, status = byId("status");
    try {
      if (isEmptyEdit(edit)) {
        if (this.saved.has(id)) await fetchJson(url, configClient.sign({ method: "DELETE" }));
        this.saved.delete(id);
      } else {
        await fetchJson(url, configClient.sign(jsonBody("PUT", edit)));
        this.saved.set(id, formatEdit(edit));
      }
      setStatusLine(status, `Saved ${id}: the 3D game reads it at its next load.`);
    } catch (e) {
      setStatusLine(status, `Save failed: ${(e as Error).message}`, "error");
    }
    this.refresh();
  }

  /** The panel on the right, again. */
  refresh(): void {
    renderDetails(byId("details"), this);
    void this.exports.show();
  }

  /** The list and the panel again (after an export). */
  redraw(): void {
    this.list.render();
    this.refresh();
  }
}
