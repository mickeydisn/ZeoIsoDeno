/**
 * The headless top-down view: messages from the world editor page
 * (apps/game-world). No canvas, no drawer: the same services, the same world
 * tick and the same tile actions as the iso game.
 *
 *   page -> worker: viewInit, viewStop, viewRegion, viewSelect, editTile,
 *                   resetTiles, placeCity, saveNow
 *   worker -> page: worldReady, regionTiles, cellDetail, entities
 */
import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import type {
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import type { GameTile } from "@iso-game/map/gameTile.ts";
import type { RecordRawItem } from "@iso-engine/map/source.ts";
import { loadMapConf } from "../../map/persistence/mapConf.ts";
import { loadBuildingConfs } from "@iso-game/generators/building/buildingConfs.ts";
import { generateCity } from "@iso-game/generators/city/cityAdapter.ts";
import { CityEntity } from "@iso-game/world/entity/cityEntity.ts";
import { createRng } from "@iso-engine/core/rng.ts";
import { log } from "@iso-engine/core/log.ts";
import {
  clampRegion,
  isTileChanged,
  isWaterTile,
  itemCountOf,
  packRegion,
  type Region,
  resetTile,
  type TileSample,
} from "@iso-engine/world/view.ts";
import type {
  ViewBuilding,
  ViewCity,
  ViewEntity,
} from "@iso-game/protocol/toScreen.ts";

type Ctx = TGameHandlerContext;

/** The most tiles a reset may cover per side. */
const RESET_MAX = 64;
/** The entity event rate: at most 5 per second. */
const ENTITY_PERIOD_MS = 200;
const CITY_NODES_MAX = 200;

// -------------------------------------
// Helpers

/** The building data a tile carries (`BuildingMark.building`), if any. */
function buildingOf(
  tile: GameTile,
): { x: number; y: number; config: string } | null {
  const mark = tile.building as unknown as
    | { building?: { x: number; y: number; config: string } }
    | undefined;
  const b = mark?.building;
  return b && typeof b === "object" && typeof b.config === "string" ? b : null;
}

function viewEntity(ctx: Ctx, e: CityEntity): ViewEntity {
  const view = ctx.tools.state("worldView");
  return {
    id: view.idOf(e),
    x: e.tile.x + e.offset.x,
    y: e.tile.y + e.offset.y,
    kind: "citizen",
    name: e.name,
    direction: e.direction,
  };
}

/** Every citizen once (the world list can hold one twice). */
function allEntities(ctx: Ctx): ViewEntity[] {
  const seen = new Set<CityEntity>();
  const out: ViewEntity[] = [];
  for (const e of ctx.services.world.entities) {
    if (seen.has(e)) continue;
    seen.add(e);
    out.push(viewEntity(ctx, e));
  }
  return out;
}

/**
 * Send the tiles of a region. It makes the chunks of the region (getTile):
 * saved edits are applied to chunks, so a region of tiles without chunks
 * would show the generated map only. `loaded` is false while a chunk still
 * reads its saved tiles; the page asks again.
 */
function sendRegion(ctx: Ctx, region: Region) {
  const { map } = ctx.services;
  const view = ctx.tools.state("worldView");

  let loaded = true;
  const [cx0, cy0] = map.chunkPoint(region.x0, region.y0);
  const [cx1, cy1] = map.chunkPoint(
    region.x0 + region.w - 1,
    region.y0 + region.h - 1,
  );
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cy = cy0; cy <= cy1; cy++) {
      if (!map.getChunk(cx, cy).isLoaded) loaded = false;
    }
  }

  const found = new Map<number, ViewBuilding>();
  const packed = packRegion(region, (x, y): TileSample => {
    const tile = map.getTile(x, y) as GameTile;
    let buildingId = 0;
    const b = buildingOf(tile);
    if (b) {
      buildingId = view.idOf(b);
      const seen = found.get(buildingId);
      if (seen) {
        seen.tiles++;
        seen.bbox.x0 = Math.min(seen.bbox.x0, x);
        seen.bbox.y0 = Math.min(seen.bbox.y0, y);
        seen.bbox.x1 = Math.max(seen.bbox.x1, x);
        seen.bbox.y1 = Math.max(seen.bbox.y1, y);
      } else {
        found.set(buildingId, {
          id: buildingId,
          config: b.config,
          x: b.x,
          y: b.y,
          tiles: 1,
          bbox: { x0: x, y0: y, x1: x, y1: y },
        });
      }
    }
    return {
      lvl: tile.lvl,
      color: tile.color,
      isBlock: tile.isBlock,
      isFrise: tile.isFrise,
      water: isWaterTile(tile),
      itemCount: itemCountOf(tile),
      buildingId,
      changed: isTileChanged(tile),
    };
  });
  view.lastBuildings = found;

  const inside = (x: number, y: number) =>
    x >= region.x0 && y >= region.y0 && x < region.x0 + region.w &&
    y < region.y0 + region.h;
  const cities = view.cities.filter((c) =>
    inside(c.x, c.y) || c.nodes.some((n) => inside(n.x, n.y))
  );

  ctx.emit("regionTiles", {
    region: packed,
    loaded,
    buildings: [...found.values()],
    cities,
  });
}

function sendCell(ctx: Ctx, x: number, y: number, generate = false) {
  const { map, world } = ctx.services;
  const view = ctx.tools.state("worldView");
  // Hover and info code never makes chunks (invariant 5); an edit already did.
  const tile = (generate ? map.getTile(x, y) : map.getTileNoGen(x, y)) as GameTile;

  const b = buildingOf(tile);
  let building: ViewBuilding | null = null;
  if (b) {
    const id = view.idOf(b);
    building = view.lastBuildings.get(id) ?? {
      id,
      config: b.config,
      x: b.x,
      y: b.y,
      tiles: 1,
      bbox: { x0: x, y0: y, x1: x, y1: y },
    };
  }

  const seen = new Set<CityEntity>();
  const entities: ViewEntity[] = [];
  for (const e of world.entities) {
    if (seen.has(e) || e.tile.x !== x || e.tile.y !== y) continue;
    seen.add(e);
    entities.push(viewEntity(ctx, e));
  }

  ctx.emit("cellDetail", {
    x,
    y,
    tile: tile.toJsonInfo(),
    changed: isTileChanged(tile),
    building,
    entities,
  });
}

/** After a change: the region and the open cell. */
function refresh(ctx: Ctx, cell?: { x: number; y: number }) {
  const view = ctx.tools.state("worldView");
  if (view.region) sendRegion(ctx, view.region);
  if (cell) sendCell(ctx, cell.x, cell.y, true);
}

function startEntityTimer(ctx: Ctx) {
  const view = ctx.tools.state("worldView");
  view.stopTimer();
  view.timer = setInterval(() => {
    if (!view.active) return;
    ctx.emit("entities", { entities: allEntities(ctx) });
  }, ENTITY_PERIOD_MS);
}

// -------------------------------------
// viewInit: the headless twin of `initWorker` (no asset loader, no canvas)

export interface EventViewInit extends TBaseMessage<"viewInit"> {
  /** The map config to play when the world is "default" (iso-config/generator-map/<map>). */
  map?: string;
  /**
   * The world the page expects. The services are built when the worker starts,
   * from its URL (`?world=<name>`), so it is checked, not applied.
   */
  world?: string;
  /** Citizens to spawn (default 21, like the game). */
  entities?: number;
}

const viewInit: TGameHandlerAction<EventViewInit> = gameAction<EventViewInit>(
  "viewInit",
  async (data: EventViewInit, ctx: Ctx) => {
    const view = ctx.tools.state("worldView");
    const { world, map, mapGen, persistence, worldName } =
      ctx.services;
    view.active = true;
    if (view.ready) {
      startEntityTimer(ctx);
      ctx.emit("worldReady", { world: worldName });
      return true;
    }
    if (data.world !== undefined && data.world !== worldName) {
      log.warn(
        `[worldView] asked for world "${data.world}", the worker runs "${worldName}" (start it with ?world=)`,
      );
    }

    world.init();
    // Same map config path as initWorker.
    const mapName = worldName === "default" ? data.map || undefined : undefined;
    mapGen.setConf(await loadMapConf(self.location.origin, mapName));
    await loadBuildingConfs(self.location.origin);
    await persistence.init();
    map.getChunk(0, 0); // loads its saved tiles now

    // The citizens, as initWorker makes them (the constructor adds each to the world).
    const count = Math.max(0, Math.min(200, data.entities ?? 21));
    for (let i = 0; i < count; i++) new CityEntity(world, map, {});

    // The frame loop ticks the world; with no drawer it only skips drawing.
    ctx.gameloop.startLoop();
    view.ready = true;
    startEntityTimer(ctx);
    ctx.emit("worldReady", { world: worldName });
    return true;
  },
);

// -------------------------------------

export interface EventViewStop extends TBaseMessage<"viewStop"> {}

/** The page hides the view: no more entity events (the world keeps its state). */
const viewStop: TGameHandlerAction<EventViewStop> = gameAction<EventViewStop>(
  "viewStop",
  (_data: EventViewStop, ctx: Ctx) => {
    const view = ctx.tools.state("worldView");
    view.active = false;
    view.stopTimer();
    // The frame loop too: viewInit starts it again.
    ctx.gameloop.stopLoop();
  },
);

// -------------------------------------

export interface EventViewRegion extends TBaseMessage<"viewRegion"> {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const viewRegion: TGameHandlerAction<EventViewRegion> = gameAction<
  EventViewRegion
>("viewRegion", (data: EventViewRegion, ctx: Ctx) => {
  const view = ctx.tools.state("worldView");
  view.region = clampRegion(data);
  sendRegion(ctx, view.region);
});

// -------------------------------------

export interface EventViewSelect extends TBaseMessage<"viewSelect"> {
  x: number;
  y: number;
}

const viewSelect: TGameHandlerAction<EventViewSelect> = gameAction<
  EventViewSelect
>("viewSelect", (data: EventViewSelect, ctx: Ctx) => {
  sendCell(ctx, Math.floor(data.x), Math.floor(data.y));
});

// -------------------------------------

export interface EventEditTile extends TBaseMessage<"editTile"> {
  x: number;
  y: number;
  /** [r, g, b] or [r, g, b, a] */
  color?: number[];
  /** Replaces the tile's items. */
  items?: RecordRawItem[];
  /** The level (height). */
  z?: number;
  block?: boolean;
  frise?: boolean;
}

const editTile: TGameHandlerAction<EventEditTile> = gameAction<EventEditTile>(
  "editTile",
  (d: EventEditTile, ctx: Ctx) => {
    const { map, actions } = ctx.services;
    const x = Math.floor(d.x), y = Math.floor(d.y);
    const tile = map.getTile(x, y) as GameTile;
    const wasFrise = tile.isFrise;

    // A frise tile ignores level and colour edits: free it for the edit.
    if (wasFrise && (d.z !== undefined || d.color !== undefined)) {
      actions.doAction({ func: "setFrise", x, y, isFrise: false });
    }
    if (d.block !== undefined) {
      actions.doAction({ func: "setBlocked", x, y, isBlock: d.block });
    }
    if (d.z !== undefined) actions.doAction({ func: "lvlSet", x, y, lvl: d.z });
    if (d.color !== undefined) {
      actions.doAction({ func: "color", x, y, color: d.color });
    }
    if (d.items !== undefined) {
      // No action sets a whole list; the setter tells the map (chunk saved).
      tile.items = d.items.map((i) => ({ ...i }));
      tile.itemsRemoved = d.items.length === 0;
    }
    const frise = d.frise ?? wasFrise;
    if (tile.isFrise !== frise) {
      actions.doAction({ func: "setFrise", x, y, isFrise: frise });
    }
    refresh(ctx, { x, y });
  },
);

// -------------------------------------

export interface EventResetTiles extends TBaseMessage<"resetTiles"> {
  x: number;
  y: number;
  /** Side of the square around (x, y), 1 to 64. */
  size: number;
}

const resetTiles: TGameHandlerAction<EventResetTiles> = gameAction<
  EventResetTiles
>("resetTiles", (d: EventResetTiles, ctx: Ctx) => {
  const { map, saver } = ctx.services;
  const size = Math.max(1, Math.min(RESET_MAX, Math.floor(d.size) || 1));
  const x0 = Math.floor(d.x) - Math.floor(size / 2);
  const y0 = Math.floor(d.y) - Math.floor(size / 2);

  // A chunk still reading its saved tiles has empty deltas: a reset there would
  // save an empty replace and wipe the chunk's other saved tiles. Wait for it.
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      if (!(map.getTile(x0 + i, y0 + j) as GameTile).getChunk.isLoaded) {
        ctx.emit("toolExecuted", { toolId: "resetTiles", success: false, reason: "chunk still loading, try again" });
        return;
      }
    }
  }

  const chunks = new Set<ReturnType<typeof map.getChunk>>();
  // One mark per chunk after the loop, not one save per tile.
  map.silently(() => {
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        const tile = map.getTile(x0 + i, y0 + j) as GameTile;
        resetTile(tile);
        tile.building = undefined;
        tile.cityNode = undefined;
        chunks.add(tile.getChunk);
      }
    }
  });
  // The saved rows of these chunks are replaced.
  for (const chunk of chunks) saver.markChunkReset(chunk);
  refresh(ctx, { x: Math.floor(d.x), y: Math.floor(d.y) });
});

// -------------------------------------

export interface EventPlaceCity extends TBaseMessage<"placeCity"> {
  x: number;
  y: number;
  /** Makes the city the same each time (the generator draws from Math.random). */
  seed?: number;
}

const placeCity: TGameHandlerAction<EventPlaceCity> = gameAction<
  EventPlaceCity
>("placeCity", (d: EventPlaceCity, ctx: Ctx) => {
  const view = ctx.tools.state("worldView");
  const x = Math.floor(d.x), y = Math.floor(d.y);

  // The game's own city path (cityAdapter: roads, then buildings).
  const random = Math.random;
  if (d.seed !== undefined) Math.random = createRng(d.seed);
  let run;
  try {
    run = generateCity(ctx.services, x, y);
  } finally {
    Math.random = random;
  }

  const id = view.cities.reduce((m, c) => Math.max(m, c.id), 0) + 1;
  const city: ViewCity = {
    id,
    name: `City ${id}`,
    x: run.center[0],
    y: run.center[1],
    nodes: run.nodes.slice(0, CITY_NODES_MAX).map((n) => ({ x: n.x, y: n.y })),
  };
  view.cities.push(city);
  refresh(ctx, { x, y });
});

// -------------------------------------

export interface EventSaveNow extends TBaseMessage<"saveNow"> {}

/** Writes the waiting changes to the browser database now; answers once they are written. */
const saveNow: TGameHandlerAction<EventSaveNow> = gameAction<EventSaveNow>(
  "saveNow",
  async (_data: EventSaveNow, ctx: Ctx) => {
    await ctx.services.persistence.flushSaveQueue();
    return true;
  },
);

// -------------------------------------

export const worldViewHandlers = [
  viewInit,
  viewStop,
  viewRegion,
  viewSelect,
  editTile,
  resetTiles,
  placeCity,
  saveNow,
] as const;
