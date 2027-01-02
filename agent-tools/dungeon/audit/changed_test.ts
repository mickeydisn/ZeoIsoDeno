/**
 * The change tracking on a temporary copy of sources: nothing redone without a change, only the items of a changed file.
 * Command: deno test -A --no-check agent-tools/dungeon/audit/changed_test.ts. Output: pass or fail.
 */
import { assertEquals } from "jsr:@std/assert@1";
import { forget, type Item, record, stale, type State } from "./changed.ts";

Deno.test("only the items of a file that changed are redone", async () => {
  const root = `${await Deno.makeTempDir()}/`;
  for (const f of ["shared.ts", "fire.ts", "haul.ts", "p.webp"]) await Deno.writeTextFile(root + f, f);
  const items: Item[] = [{ id: "a", entry: { n: 1 }, files: ["shared.ts", "fire.ts"] }, { id: "b", entry: { n: 2 }, files: ["shared.ts", "haul.ts"] }];
  const state: State = {};
  for (const i of items) state[i.id] = await record(root, i, ["p.webp"]);
  const redone = async () => {
    forget();
    const out: string[] = [];
    for (const i of items) if (await stale(root, root, i, state[i.id])) out.push(i.id);
    return out;
  };
  const touch = (f: string) => Deno.utime(root + f, new Date(), new Date(Date.now() + 60_000));
  assertEquals(await redone(), []);
  // a newer date with the same content (a checkout) redoes nothing
  await touch("fire.ts");
  assertEquals(await redone(), []);
  await Deno.writeTextFile(root + "fire.ts", "changed"), await touch("fire.ts");
  assertEquals(await redone(), ["a"]);
  await Deno.writeTextFile(root + "shared.ts", "changed"), await touch("shared.ts");
  assertEquals(await redone(), ["a", "b"]);
  for (const i of items) forget(), state[i.id] = await record(root, i, ["p.webp"], Date.now() + 120_000);
  assertEquals(await redone(), []);
  items[1].entry = { n: 3 };
  assertEquals(await redone(), ["b"]);
  await Deno.remove(root + "p.webp");
  assertEquals(await redone(), ["a", "b"]);
  await Deno.remove(root, { recursive: true });
});
