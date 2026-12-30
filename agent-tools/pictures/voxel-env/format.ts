/**
 * Rewrites the Voxel Environment configs in their stable format (checkModel /
 * formatModel, checkSheet / formatSheet) and prints their problems. Until the
 * config store knows the domain (STORY step 6), this is how hand-written
 * configs are cleaned.
 *
 *   deno run -A agent-tools/pictures/voxel-env/format.ts
 */
import { checkModel, checkSheet, formatModel, formatSheet } from "../../../libs/engine/asset/voxelEnv/conf.ts";
import { VOXEL_ENV_CONF_DIR } from "../../../libs/engine/config/paths.ts";

const ROOT = new URL(`../../../${VOXEL_ENV_CONF_DIR}/`, import.meta.url);
let bad = 0;
for (const [dir, check, format] of [["models", checkModel, formatModel], ["sheets", checkSheet, formatSheet]] as const) {
  for await (const e of Deno.readDir(new URL(`${dir}/`, ROOT))) {
    if (!e.name.endsWith(".json")) continue;
    const url = new URL(`${dir}/${e.name}`, ROOT), before = await Deno.readTextFile(url);
    // deno-lint-ignore no-explicit-any
    const { conf, problems } = (check as (raw: unknown) => { conf: any; problems: string[] })(JSON.parse(before));
    if (problems.length) {
      bad++;
      console.warn(`${dir}/${e.name}:`, problems.join("; "));
      continue;
    }
    const after = (format as (c: unknown) => string)(conf);
    if (after !== before) await Deno.writeTextFile(url, after), console.log("formatted", `${dir}/${e.name}`);
  }
}
if (bad) Deno.exit(1);
