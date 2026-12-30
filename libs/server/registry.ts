/**
 * The domains of the server: what the generic config code (config/) does for
 * each one. A new domain: add it to @iso-engine/registry/domains.ts, write its
 * handler (and its builder, if it makes files) next to its server code, and
 * list them here.
 */
import { ANIM_HANDLERS } from "./anim/configHandler.ts";
import { ASSET_BUILDERS } from "./asset/builders.ts";
import { ASSET_HANDLERS } from "./asset/configHandler.ts";
import { BUILDING_BUILDERS } from "./building/builders.ts";
import { BUILDING_HANDLERS } from "./building/configHandler.ts";
import { RECIPE_HANDLERS } from "./building/recipeHandler.ts";
import { addUsageRoutes } from "./building/usageRoutes.ts";
import { CITY_HANDLERS } from "./city/configHandler.ts";
import type { Builder } from "./config/builder.ts";
import type { DomainRoutes } from "./config/routes.ts";
import type { DomainHandlers } from "./config/store.ts";
import { MAP_HANDLERS } from "./map/configHandler.ts";
import { RIG_HANDLERS } from "./rig/configHandler.ts";
import { RULES_HANDLERS } from "./rules/configHandler.ts";
import { SOUND_HANDLERS } from "./sound/configHandler.ts";
import { VOXEL_BUILDERS } from "./voxel/builders.ts";
import { VOXEL_HANDLERS } from "./voxel/configHandler.ts";
import type { DomainId } from "@iso-engine/registry/domains.ts";

/** How the store checks and formats each domain of iso-config/. */
export const CONFIG_HANDLERS: DomainHandlers = {
  ...VOXEL_HANDLERS,
  ...ASSET_HANDLERS,
  ...ANIM_HANDLERS,
  ...RIG_HANDLERS,
  ...RECIPE_HANDLERS,
  ...MAP_HANDLERS,
  ...BUILDING_HANDLERS,
  ...CITY_HANDLERS,
  ...RULES_HANDLERS,
  ...SOUND_HANDLERS,
} satisfies Record<DomainId, unknown>;

/** What the pipeline does for each domain that has outputs or checks. */
export const BUILDERS: Partial<Record<DomainId, Builder>> = { ...VOXEL_BUILDERS, ...ASSET_BUILDERS, ...BUILDING_BUILDERS };

/** The routes a domain adds under /api/config. */
export const DOMAIN_ROUTES: readonly DomainRoutes[] = [addUsageRoutes];
