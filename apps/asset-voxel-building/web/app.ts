/// <reference lib="dom" />
/** The page: which building is shown, the list, the 3D view and the details. The address (#id) opens a building. */
import { type RulesFiles, type SingleBuilding, singleBuildings } from "@iso-game/3d/singleBuildings.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import { byId, setStatusLine } from "../../../libs/web/dom.ts";
import { BuildingList } from "./ui/list.ts";
import { BuildingView } from "./ui/view.ts";
import { renderDetails } from "./ui/details.ts";

export class VoxelBuildingApp {
  buildings: SingleBuilding[] = [];
  sources: Record<string, string> = {};
  current = "";
  private view!: BuildingView;
  private list!: BuildingList;

  async start(): Promise<void> {
    const status = byId("status");
    try {
      const state = await fetchJson<{ rules: RulesFiles; sources: Record<string, string> }>("./api/state", { cache: "no-store" });
      this.buildings = singleBuildings(state.rules), this.sources = state.sources;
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

  /** The panel on the right, again. */
  refresh(): void {
    renderDetails(byId("details"), this);
  }
}
