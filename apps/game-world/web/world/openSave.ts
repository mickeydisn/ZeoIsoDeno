/**
 * The one way into the map: `openSave(source, config)` reads a save's content and gives its worlds
 * (a game of Iso game 2 has one per planet). Nothing is written.
 */
import { parse } from "@iso-engine/game/save.ts";
import { placeOf } from "@iso-engine/game/parts.ts";
import { villageLayout } from "@iso-engine/generator/building/villageLayout.ts";
import { outpostParts } from "@iso-engine/generator/voxelBuilding/outpostSprite.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { checkCityConf } from "@iso-engine/generator/city/conf.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { GameLand } from "@iso-engine/generator/map/land.ts";
import { landConf } from "@iso-engine/generator/map/lands.ts";
import { landOf } from "@iso-engine/generator/map/landOf.ts";
import { MAP_TEMPLATE } from "@iso-engine/generator/map/model.ts";
import { useGrowConfigs } from "../../../../libs/web/gameUi/map/growShape.ts";
import { ISO2_MAP } from "../../../../libs/web/saves/browserIso2.ts";
import type { SaveContent, SaveSource } from "../saves/source.ts";
import type { Config } from "./config.ts";
import { gameWorld } from "./gameWorld.ts";
import { gameTerrain } from "./terrain.ts";
import { tileWorld } from "./tileWorld.ts";
import type { World } from "./model.ts";
import type { SaveMap } from "./mapLink.ts";
import type { GameState } from "@iso-engine/game/types.ts";

export interface Opened {
  /** The worlds of the save; the first is the one played. */
  planets: { id: string; name: string }[];
  world(planet: string): World;
  /** The map that planet was made with. */
  map(planet: string): SaveMap;
}

const HOME = "home";

/** The neighbour villages reached, where the game's page stands them (play/villages.ts). */
function standVillages(land: GameLand, s: GameState, config: Config): void {
  if (s.planet) return;
  for (const def of config.rules.neighbours ?? []) {
    if (!def.buildings?.length || def.age > s.age) continue;
    const parts = outpostParts(def.id, def.buildings) ?? def.buildings.map((spec) => {
      const cfg = config.buildings.find((c) => c.id === spec.config);
      return { spec, layout: cfg ? villageLayout(normalizeConfig(structuredClone(cfg)), spec) : [] };
    });
    const site = land.siteVillage({ id: def.id, name: def.name, at: placeOf(s, config.rules, def), parts }, s);
    if (site) land.setVillages([...land.villages.values(), site]);
  }
}

/** The land of a game, as its page makes it (apps/game-iso2/web/js/play/main.ts). */
function landOfGame(s: GameState, homeId: string, config: Config): GameLand {
  const base = parseMapFiles(config.maps[ISO2_MAP]).conf;
  const camp = checkCityConf(JSON.parse(config.towns[ISO2_MAP])).conf;
  const valley = landConf(base, homeId.startsWith(`${ISO2_MAP}-`) ? homeId.slice(ISO2_MAP.length + 1) : base.world.seed);
  const planet = config.rules.planets?.find((p) => p.id === s.planet);
  const { conf, town } = landOf(valley, planet ? { map: planet.map, conf: parseMapFiles(config.maps[planet.map]).conf } : null, s.seed, camp);
  const land = new GameLand(conf, config.plants, { town, mountains: 5, earthworks: true });
  standVillages(land, s, config);
  land.sync(s);
  land.hideTiles(Object.entries(s.harvested).filter(([, back]) => back === null || back > s.time).map(([key]) => {
    const [x, y] = key.split(",").map(Number);
    return { x, y };
  }));
  return land;
}

function openGame(text: string, config: Config): Opened {
  const { state, problems } = parse(text);
  if (!state) throw new Error(`This is not a game that can be read (${problems[0] ?? "empty"}).`);
  const played = state.planet ?? HOME;
  const states: Record<string, GameState> = { ...state.worlds, [played]: state };
  const homeId = states[HOME]?.world.id ?? state.world.id;
  const name = (id: string) => id === HOME ? "Home world" : config.rules.planets?.find((p) => p.id === id)?.name ?? id;
  const made = new Map<string, World>();
  useGrowConfigs(config.buildings);
  return {
    planets: [played, ...Object.keys(states).filter((id) => id !== played)].map((id) => ({ id, name: name(id) })),
    map(id) {
      const planet = config.rules.planets?.find((p) => p.id === (states[id] ?? state).planet);
      if (planet) return { config: planet.map, seed: String((states[id] ?? state).seed) };
      const code = homeId.startsWith(`${ISO2_MAP}-`) ? homeId.slice(ISO2_MAP.length + 1) : "";
      const own = parseMapFiles(config.maps[ISO2_MAP]).conf.world.seed;
      // the first land has the config's own seed
      return { config: ISO2_MAP, ...code && code !== own ? { code } : { seed: own } };
    },
    world(id) {
      let world = made.get(id);
      if (world) return world;
      const s = states[id] ?? state, land = landOfGame(s, homeId, config);
      const terrain = gameTerrain(land.conf, land, s.planted ?? {}, s.paint);
      made.set(id, world = gameWorld(s, config.rules, config.files, terrain, (x, y) => land.wetTile(x, y), [...land.villages.values()]));
      return world;
    },
  };
}

function openTiles(content: Extract<SaveContent, { kind: "tiles" }>, config: Config): Opened {
  const { conf } = parseMapFiles(config.maps[MAP_TEMPLATE]);
  let world: World | null = null;
  return {
    planets: [{ id: HOME, name: "World" }],
    world: () => world ??= tileWorld(conf, content.tiles, config.sheets),
    map: () => ({ config: MAP_TEMPLATE, seed: conf.world.seed }),
  };
}

export async function openSave(source: Pick<SaveSource, "read">, config: Config): Promise<Opened> {
  const content = await source.read();
  return content.kind === "game" ? openGame(content.text, config) : openTiles(content, config);
}
