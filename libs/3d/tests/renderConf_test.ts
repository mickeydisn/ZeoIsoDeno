import { assertEquals } from "jsr:@std/assert@1";
import { checkRenderConf, defaultRenderConf, formatRenderConf, RENDER_LIMITS } from "../renderConf.ts";

Deno.test("render conf: the default is good and its text reads back the same", () => {
  assertEquals(checkRenderConf(defaultRenderConf()), { conf: defaultRenderConf(), problems: [] });
  assertEquals(checkRenderConf(JSON.parse(formatRenderConf(defaultRenderConf()))).conf, defaultRenderConf());
});

Deno.test("render conf: what is missing takes its default, what is wrong is told", () => {
  const r = checkRenderConf({ height: 2, ground: "wood", wind: { strength: 99 }, colour: 1, mist: true });
  assertEquals(r.conf, { ...defaultRenderConf(), height: 2 });
  assertEquals(r.problems.length, 4);
  assertEquals(checkRenderConf(null).problems.length, 1);
});

Deno.test("render conf: every limit names a number that exists", () => {
  for (const [path, [lo, hi]] of Object.entries(RENDER_LIMITS)) {
    const v = path.split(".").reduce((o, k) => (o as Record<string, unknown>)[k], defaultRenderConf() as unknown);
    assertEquals(typeof v === "number" && v >= lo && v <= hi, true, path);
  }
});
