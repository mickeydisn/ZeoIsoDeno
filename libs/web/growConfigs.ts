/** The configs of the growing buildings in a page: one copy, for every reader of its thread. */
import { keptConfigs } from "@iso-engine/generator/building/keptConfigs.ts";

export const growConfigs = keptConfigs(() =>
  fetch("/building-config/api/buildings", { cache: "no-store" }).then((r) => r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`)))
);
