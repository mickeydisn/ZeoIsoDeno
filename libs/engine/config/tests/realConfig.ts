/**
 * The one way a test of libs/ reads the real configs (iso-config/), at run
 * time. Only for checks of the real files ("every config compiles"); a test
 * of the code itself uses its own tests/fixtures/.
 */
import { CONF_DIR } from "../paths.ts";

/** iso-config/, as a URL ending with "/". */
export const REAL_CONF = new URL(`../../../../${CONF_DIR}/`, import.meta.url);

/** The text of a file, `path` relative to iso-config/. */
export const confText = (path: string): string => Deno.readTextFileSync(new URL(path, REAL_CONF));

/** The same, parsed. */
export const confJson = (path: string) => JSON.parse(confText(path));

/** Every JSON file of a folder of iso-config/, parsed, by name (sorted). */
export function confFolder(folder: string): Record<string, unknown> {
  const names = [...Deno.readDirSync(new URL(`${folder}/`, REAL_CONF))].filter((e) => e.isFile && e.name.endsWith(".json"));
  return Object.fromEntries(names.map((e) => e.name.slice(0, -5)).sort().map((name) => [name, confJson(`${folder}/${name}.json`)]));
}
