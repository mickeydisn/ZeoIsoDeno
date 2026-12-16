/**
 * The tool system: one ToolService, brush tools as data.
 *
 *   deno test -A iso-engine/tests
 */
import { assertEquals, assertThrows } from "@std/assert";
import { iterShape } from "../map/action/utils/geometry.ts";
import { ToolService } from "../tools/toolService.ts";
import { brushTool, defineTool } from "../tools/type.ts";
import type { AnyTool } from "../tools/type.ts";
import { TilesActions } from "../map/action/tilesActions.ts";
import { TOOLS } from "../tools/register.ts";
import type { TGameHandlerContext } from "../handlers/game/contexts.ts";

const ctx = {} as TGameHandlerContext;

Deno.test("iterShape square of size 1 is the centre tile alone", () => {
  assertEquals([...iterShape(7, -3, 1, "square")], [{ x: 7, y: -3 }]);
});

Deno.test("the game's tool keys are unique (ToolService builds)", () => {
  new ToolService(TOOLS);
});

Deno.test("ToolService throws on a duplicate key", () => {
  const tool = defineTool({
    key: "a",
    name: "A",
    icon: "",
    category: "x",
    execute: () => ({ ok: true }),
  });
  assertThrows(() => new ToolService([tool, tool]), Error, '"a"');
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
  const tools = new ToolService([slow]);
  tools.setActive("slow");
  tools.tileStates.setBrushSize(3);
  assertEquals(await tools.click({ x: 0, y: 0 }, ctx), {
    ok: false,
    reason: "done",
  });
  assertEquals(seen, [3]);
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
  const other = defineTool({
    key: "other",
    name: "Other",
    icon: "",
    category: "x",
    execute: () => ({ ok: true }),
  });
  const tools = new ToolService([twoClicks, other] as AnyTool[]);
  tools.setActive("two");
  assertEquals((await tools.click({ x: 4, y: 0 }, ctx)).reason, "first");
  // Switching tool between the two clicks starts over.
  tools.setActive("other");
  tools.setActive("two");
  assertEquals((await tools.click({ x: 9, y: 0 }, ctx)).reason, "first");
  assertEquals((await tools.click({ x: 1, y: 0 }, ctx)).reason, "second from 9");
});

Deno.test("a tool without brush puts the brush back to 1", () => {
  const tools = new ToolService(TOOLS);
  tools.tileStates.setBrushSize(5);
  tools.setActive("raise_terrain");
  assertEquals(tools.tileStates.getBrushSize(), 5);
  tools.setActive("place_asset");
  assertEquals(tools.tileStates.getBrushSize(), 1);
});

Deno.test("brushTool runs the shape action with size = brush (min 1)", async () => {
  const actions = TilesActions.getInstance();
  const sent: unknown[] = [];
  const original = actions.doAction;
  actions.doAction = (conf) => void sent.push(conf);
  try {
    const raise = brushTool({
      key: "raise",
      name: "Raise",
      icon: "",
      category: "terrain",
      action: (p) => ({ func: "lvlUpSquare", ...p, lvl: 1 }),
    });
    const tools = new ToolService([raise]);
    tools.setActive("raise");
    await tools.click({ x: 2, y: 3 }, ctx);
    tools.tileStates.setBrushSize(3);
    await tools.click({ x: 2, y: 3 }, ctx);
    assertEquals(sent, [
      { func: "lvlUpSquare", x: 2, y: 3, size: 1, lvl: 1 },
      { func: "lvlUpSquare", x: 2, y: 3, size: 3, lvl: 1 },
    ]);
  } finally {
    actions.doAction = original;
  }
});
