import { CityEntity } from "./entity/cityEntity.ts";
import { log } from "@iso-engine/core/log.ts";

export class World {
  seed: string = "mickey";
  entities: CityEntity[] = [];
  /** Hour of the day, set by the game loop: the citizens live by it. */
  hour = 8;
  // player: Player;

  constructor() {
    this.entities = [];
  }

  tick() {
    log.debug("word tick");
    for (const e of this.entities) {
      e.doTick();
    }
  }

  removeEntity(entity: CityEntity) {
    this.entities = this.entities.filter((t) => t !== entity);
  }

  init() {
  }
}
