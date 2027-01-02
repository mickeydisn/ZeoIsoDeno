/// <reference lib="dom" />
/** The thread of the mayor: a land of its own, the same as the page's, and the thinker (libs/engine/game/mayor/think.ts). */
import { Thinker } from "@iso-engine/game/mayor/think.ts";
import { clearedOf, worldOf } from "@iso-engine/world/mayor/world.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { keptConfigs } from "@iso-engine/generator/building/keptConfigs.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { GameLand, type LandOptions } from "@iso-engine/generator/map/land.ts";
import type { PlantFiles } from "@iso-engine/generator/map/plants/plants.ts";
import type { VillageSite } from "@iso-engine/generator/map/lands/villageSite.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { joinPart, type Part } from "./mayorParts.ts";

type Message =
  | { type: "init"; config: string; rules: Rules; conf: MapConf; files: PlantFiles; opts: LandOptions }
  | { type: "villages"; sites: VillageSite[] }
  | { type: "begin" }
  | { type: "part"; part: Part }
  | { type: "ask"; n: number; fresh: boolean };

/** `sized`: how the page measures the towns of its land. */
export function serveMayor(sized: (rules: Rules) => GameLand["townSize"]): void {
  const read = keptConfigs(() => fetch("/building-config/api/buildings", { cache: "no-store" }).then((r) => r.ok ? r.json() as Promise<BuildingConfig[]> : Promise.reject(new Error(`status ${r.status}`))));
  let thinker: Thinker | undefined, land: GameLand | undefined, state: Record<string, unknown> = {};

  async function init({ config, rules, conf, files, opts }: Extract<Message, { type: "init" }>): Promise<void> {
    const made = land = new GameLand(conf, files, opts);
    const configs = await read(...rules.builds.flatMap((b) => b.grows ? [b.grows.config] : []));
    made.townSize = sized(rules);
    const look = (s: GameState) => (made.sync(s), made.view);
    thinker = new Thinker(rules, config, (s) => ({ ...clearedOf(worldOf(rules, conf, undefined, made.patch), () => made.villageGround), view: look(s) }), look, (def, ask) => {
      const c = configs.get(def.grows!.config);
      return c ? grow(c, ask) : { ok: false, why: "config" } as ReturnType<typeof grow>;
    });
  }

  let queue = Promise.resolve();
  const handle = async (data: Message) => {
    if (data.type === "init") return init(data);
    if (data.type === "villages") return land!.setVillages(data.sites);
    if (data.type === "begin") return void (state = {});
    if (data.type === "part") return joinPart(state, data.part);
    const start = performance.now();
    try {
      self.postMessage({ ...thinker!.think(state as unknown as GameState, data.fresh, data.todo, data.rest), n: data.n, ms: performance.now() - start });
    } catch (e) {
      console.warn("Mayor:", e);
      self.postMessage({ n: data.n, ms: performance.now() - start, failed: String((e as Error)?.stack ?? e) });
    }
  };
  self.onmessage = ({ data }: MessageEvent<Message>) => {
    queue = queue.then(() => handle(data)).catch((e) => console.warn("Mayor thread:", e));
  };
}
