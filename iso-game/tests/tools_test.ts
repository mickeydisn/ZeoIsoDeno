/**
 * The tool system: features, one ToolService, brush tools as data.
 *
 *   deno test -A iso-game/tests
 */
import { assertEquals, assertThrows } from "@std/assert";
import { iterShape } from "@iso-engine/map/actions/utils/geometry.ts";
import { ToolService } from "../tools/toolService.ts";
import { brushTool, defineTool } from "../tools/type.ts";
import type { AnyTool } from "../tools/type.ts";
import { defineFeature, mergeFeatures } from "../tools/feature.ts";
import { gameAction } from "../handlers/game/contexts.ts";
import { FEATURES } from "../features/index.ts";
import { clickTile } from "../handlers/game/handler/tileInput.ts";
import type { TGameHandlerContext } from "../handlers/game/contexts.ts";

const ctx = {} as TGameHandlerContext;

/** A ToolService over a one-feature list made of `tools`. */
function serviceOf(...tools: AnyTool[]) {
  return new ToolService([defineFeature({ id: "test", tools })]);
}

const plain = (key: string) =>
  defineTool({
    key,
    name: key,
    icon: "",
    category: "x",
    execute: () => ({ ok: true }),
  });

Deno.test("iterShape square of size 1 is the centre tile alone", () => {
  assertEquals([...iterShape(7, -3, 1, "square")], [{ x: 7, y: -3 }]);
});

Deno.test("FEATURES give the same tools as before, in the same order", () => {
  // The list tools/register.ts held before Phase 7 (now deleted).
  assertEquals(new ToolService(FEATURES).keys(), [
    "block_layer",
    "unblock_layer",
    "frise_layer",
    "unfrise_layer",
    "raise_terrain",
    "lower_terrain",
    "flatten",
    "lvlByStep",
    "smooth",
    "plateau",
    "paint_color",
    "clear_color",
    "smooth_color",
    "random_shade",
    "color_picker",
    "eyedropper",
    "asset_picker",
    "place_asset",
    "clear_items",
    "place_itemsbox",
    "place_building",
    "place_iso2",
    "remove_iso2",
    "use_potion",
  ]);
});

Deno.test("every feature handler has its own action", () => {
  // mergeFeatures throws on a duplicate; the list is not empty.
  const { handlers } = mergeFeatures(FEATURES);
  const actions = handlers.map((h) => (h as { _action?: string })._action);
  assertEquals(new Set(actions).size, actions.length);
  assertEquals(actions.includes("setColor"), true);
});

Deno.test("mergeFeatures refuses a duplicate feature id or handler", () => {
  const h = gameAction<{ action: "dup" }>("dup", () => {});
  assertThrows(
    () =>
      mergeFeatures([defineFeature({ id: "a" }), defineFeature({ id: "a" })]),
    Error,
    '"a"',
  );
  assertThrows(
    () =>
      mergeFeatures([
        defineFeature({ id: "a", handlers: [h] }),
        defineFeature({ id: "b", handlers: [h] }),
      ]),
    Error,
    '"dup"',
  );
});

Deno.test("ToolService throws on a duplicate key", () => {
  assertThrows(() => serviceOf(plain("a"), plain("a")), Error, '"a"');
});

Deno.test("state(id): one slice per feature, kept across tool changes", () => {
  const tools = new ToolService(FEATURES);
  tools.state("color").setActiveColor(1, 2, 3);
  tools.setActive("place_asset");
  tools.setActive("paint_color");
  assertEquals(tools.state("color").getActiveColor(), [1, 2, 3]);
  assertEquals(tools.state("potion").inventory, []);
  // @ts-expect-error terrain has no state
  assertThrows(() => tools.state("terrain"), Error, '"terrain"');
});

Deno.test("click: no active tool is not ok", async () => {
  const tools = new ToolService([]);
  assertEquals((await tools.click({ x: 1, y: 2 }, ctx)).ok, false);
  assertEquals(tools.tileSelectStates.current, { x: 1, y: 2 });
});

Deno.test("click awaits async tools and passes the brush size", async () => {
  const seen: number[] = [];
  const slow = defineTool({
    key: "slow",
    name: "Slow",
    icon: "",
    category: "x",
    brush: true,
    async execute({ brush }) {
      await new Promise((r) => setTimeout(r, 5));
      seen.push(brush);
      return { ok: false, reason: "done" };
    },
  });
  const tools = serviceOf(slow);
  tools.setActive("slow");
  tools.brushStates.setBrushSize(3);
  assertEquals(await tools.click({ x: 0, y: 0 }, ctx), {
    ok: false,
    reason: "done",
  });
  assertEquals(seen, [3]);
});

Deno.test("clickTile: a feature's beforeClick can take the click", async () => {
  let picking = true;
  const ran: string[] = [];
  const tool = defineTool({
    key: "t",
    name: "T",
    icon: "",
    category: "x",
    execute: () => (ran.push("tool"), { ok: true }),
  });
  const tools = new ToolService([
    defineFeature({
      id: "picker",
      tools: [tool],
      beforeClick: (_tile: { x: number; y: number }): boolean => picking,
    }),
  ]);
  tools.setActive("t");
  const emitted: string[] = [];
  const fakeCtx = {
    tools,
    emit: (name: string) => emitted.push(name),
  } as unknown as TGameHandlerContext;

  assertEquals(await clickTile({ x: 0, y: 0 }, fakeCtx), null);
  assertEquals([ran, emitted], [[], []]);
  picking = false;
  assertEquals(await clickTile({ x: 0, y: 0 }, fakeCtx), { ok: true });
  assertEquals([ran, emitted], [["tool"], ["toolExecuted"]]);
});

Deno.test("tool state is reset on activate (two-click tool)", async () => {
  const twoClicks = defineTool({
    key: "two",
    name: "Two",
    icon: "",
    category: "x",
    state: () => ({ first: null as number | null }),
    execute({ x }, _ctx, state) {
      if (state.first === null) {
        state.first = x;
        return { ok: true, reason: "first" };
      }
      return { ok: true, reason: `second from ${state.first}` };
    },
  });
  const tools = serviceOf(twoClicks as AnyTool, plain("other"));
  tools.setActive("two");
  assertEquals((await tools.click({ x: 4, y: 0 }, ctx)).reason, "first");
  // Switching tool between the two clicks starts over.
  tools.setActive("other");
  tools.setActive("two");
  assertEquals((await tools.click({ x: 9, y: 0 }, ctx)).reason, "first");
  assertEquals(
    (await tools.click({ x: 1, y: 0 }, ctx)).reason,
    "second from 9",
  );
});

Deno.test("a tool without brush puts the brush back to 1", () => {
  const tools = new ToolService(FEATURES);
  tools.brushStates.setBrushSize(5);
  tools.setActive("raise_terrain");
  assertEquals(tools.brushStates.getBrushSize(), 5);
  tools.setActive("place_asset");
  assertEquals(tools.brushStates.getBrushSize(), 1);
});

Deno.test("brushTool runs the shape action with size = brush (min 1)", async () => {
  // A fake `services.actions`: no map, no singleton to patch (Phase 8).
  const sent: unknown[] = [];
  const fakeCtx = {
    services: {
      actions: { doAction: (conf: unknown) => void sent.push(conf) },
    },
  } as unknown as TGameHandlerContext;
  const raise = brushTool({
    key: "raise",
    name: "Raise",
    icon: "",
    category: "terrain",
    action: (p) => ({ func: "lvlUpSquare", ...p, lvl: 1 }),
  });
  const tools = serviceOf(raise);
  tools.setActive("raise");
  await tools.click({ x: 2, y: 3 }, fakeCtx);
  tools.brushStates.setBrushSize(3);
  await tools.click({ x: 2, y: 3 }, fakeCtx);
  assertEquals(sent, [
    { func: "lvlUpSquare", x: 2, y: 3, size: 1, lvl: 1 },
    { func: "lvlUpSquare", x: 2, y: 3, size: 3, lvl: 1 },
  ]);
});
