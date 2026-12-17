import { CityEntity } from "./entity/cityEntity.ts";
import { log } from "@iso-engine/core/log.ts";

export class World {
  seed: string = "mickey";
  entities: CityEntity[] = [];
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
