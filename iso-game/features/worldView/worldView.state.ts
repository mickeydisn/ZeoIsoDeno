/** What the headless world view remembers: watched region, entity timer, placed cities, given ids. */
import type { Region } from "@iso-engine/world/view.ts";
import type {
  ViewBuilding,
  ViewCity,
} from "@iso-game/protocol/toScreen.ts";

/**
 * What the headless world view remembers: the watched region, the entity
 * timer, the cities placed in this session and the ids it gave to buildings
 * and entities (the game's objects have none).
 */
export class WorldViewState {
  /** viewInit ran: services started, citizens spawned. */
  ready = false;
  /** A view is watching: the entity timer runs. */
  active = false;
  /** The region the page last asked for (re-sent after each edit). */
  region: Region | null = null;
  timer: ReturnType<typeof setInterval> | null = null;

  /** Cities placed in this session. The game keeps no city list on disk. */
  cities: ViewCity[] = [];
  /** The buildings of the last region sent, by id (for the cell detail). */
  lastBuildings = new Map<number, ViewBuilding>();

  private ids = new WeakMap<object, number>();
  private nextId = 1;

  /** A stable id (1, 2, 3...) for a game object. */
  idOf(obj: object): number {
    let id = this.ids.get(obj);
    if (id === undefined) {
      id = this.nextId++;
      this.ids.set(obj, id);
    }
    return id;
  }

  stopTimer() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }
}
