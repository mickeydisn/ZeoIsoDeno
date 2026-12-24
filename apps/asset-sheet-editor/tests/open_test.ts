/** Opening the Sheet Editor (it reads every folder of sheets) writes nothing: only a user's action saves. */
import { assert, assertEquals } from "@std/assert";
import { fromFileUrl } from "jsr:@std/path@1";
import { SHEET_EDITOR_CONF_DIR } from "@iso-engine/config/paths.ts";
import { readState } from "../configFiles.ts";

const CONF = fromFileUrl(new URL(`../../../${SHEET_EDITOR_CONF_DIR}`, import.meta.url));

async function files(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for await (const e of Deno.readDir(CONF)) {
    if (e.isFile) out[e.name] = `${(await Deno.stat(`${CONF}/${e.name}`)).mtime?.getTime()} ${await Deno.readTextFile(`${CONF}/${e.name}`)}`;
  }
  return out;
}

Deno.test("opening every sheet folder changes no config", async () => {
  const before = await files();
  const state = await readState();
  assert(state.dirs.length > 0);
  assertEquals(await files(), before);
});
