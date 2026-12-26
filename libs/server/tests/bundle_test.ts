/** The server's bundle cache, on temporary files. */
import { assert, assertEquals, assertRejects, assertStringIncludes } from "@std/assert";
import * as esbuild from "npm:esbuild@0.20.2";
import { createBundler, inputPath } from "../bundle.ts";

Deno.test("bundle: input names are mapped to files, unknown namespaces are not checkable", () => {
  assertEquals(inputPath("a/b.ts", "/r"), "/r/a/b.ts");
  assertEquals(inputPath("file:///x/sp%20ace.ts", "/r"), "/x/sp ace.ts");
  assertEquals(inputPath("https://deno.land/x/oak/mod.ts", "/r"), "");
  assertEquals(inputPath("virtual:thing", "/r"), null);
  assertEquals(inputPath("(disabled):fs", "/r"), null);
});

Deno.test({
  name: "bundle: cached until an input or deno.json changes; shared builds; failures not kept",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const dir = await Deno.makeTempDir();
    const write = (name: string, text: string) => Deno.writeTextFile(`${dir}/${name}`, text);
    // files written just before a build are not kept (they may have changed during it)
    const settle = () => new Promise((r) => setTimeout(r, 60));
    try {
      await write("deno.json", "{}");
      await write("dep.ts", `export const v = "one";`);
      await write("a.ts", `import { v } from "./dep.ts"; console.log(v);`);
      await write("b.ts", `console.log("b");`);
      await settle();
      const b = createBundler({ max: 1, root: dir });
      const entry = `${dir}/a.ts`;

      const [first, second] = await Promise.all([b.bundle(entry), b.bundle(entry)]);
      assertEquals([b.builds(), first.etag], [1, second.etag]);
      await b.bundle(entry);
      assertEquals(b.builds(), 1);

      await write("dep.ts", `export const v = "two";`);
      await settle();
      assertStringIncludes((await b.bundle(entry)).code, "two");
      assertEquals(b.builds(), 2);

      await write("deno.json", `{ "imports": {} }`);
      await settle();
      await b.bundle(entry);
      assertEquals(b.builds(), 3);

      await b.bundle(`${dir}/b.ts`);
      assertEquals(b.size(), 1);
      await b.bundle(entry);
      assertEquals(b.builds(), 5);

      await Deno.remove(`${dir}/dep.ts`);
      await assertRejects(() => b.bundle(entry));
      await assertRejects(() => b.bundle(entry));
      assert(b.builds() === 7);
    } finally {
      await esbuild.stop();
      await Deno.remove(dir, { recursive: true });
    }
  },
});
