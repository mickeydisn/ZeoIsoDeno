/** Where the windows stand: the bag beside a building, the older one leaving, Escape, the last tab. */
import { assert, assertEquals } from "@std/assert";
import { Frames } from "../web/js/ui/shell/frames.ts";
import { comeBack, leave } from "../web/js/ui/shell/memory.ts";
import { El } from "./stand_in_page.ts";

const WIDE: Record<string, number> = { s: 440, m: 560, l: 700, narrow: 312 };

class Node_ extends El {
  get offsetWidth(): number {
    const c = this.className.split(" ");
    return WIDE[c.includes("folded") ? "narrow" : c.find((x) => x in WIDE) ?? ""] ?? 0;
  }
  offsetHeight = 400;
  override get classList() {
    const list = () => this.className.split(" ");
    return {
      contains: (c: string) => list().includes(c),
      add: (c: string) => (this.className += ` ${c}`),
      toggle: (c = "", on = !list().includes(c)) => void (this.className = [...list().filter((x) => x !== c), ...(on ? [c] : [])].join(" ")),
    };
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
  }
}
Object.assign(globalThis, { document: { createElement: (tag: string) => new Node_(tag), createElementNS: (_: string, tag: string) => new Node_(tag) } });

const area = { x: 10, y: 50, w: 1036, h: 650, clear: 274 };
const win = (size: "s" | "m" | "l") => ({ title: "x", icon: "bag" as const, size });

Deno.test("the bag stands narrow beside a building, whole, in either order; the town takes the building's place", () => {
  for (const order of [["bag", "building"], ["building", "bag"]]) {
    for (const size of ["s", "m"] as const) {
      const frames = new Frames(() => area);
      for (const id of order) frames.open(id, win(id === "bag" ? "l" : size));
      const bag = frames.get("bag")!, building = frames.get("building")!;
      assert(bag.folded);
      assert(bag.box.x >= area.x && bag.box.x + 312 <= building.box.x, `${order} ${size}`);
      assert(building.box.x + WIDE[size] <= area.x + area.w);
      // a small building leaves the left column in sight
      if (size === "s") assert(bag.box.x >= area.clear);
      frames.close("building");
      assert(!bag.folded);
    }
  }
  const frames = new Frames(() => area);
  frames.open("grow", win("m"));
  frames.open("city", win("l"));
  assertEquals([frames.has("grow"), frames.has("city")], [false, true]);
  let shut = 0;
  frames.escapes.push(() => shut++ === 0);
  assert(frames.closeTop() && frames.has("city"), "what lies over the window leaves first");
  assert(frames.closeTop() && !frames.has("city"));
});

Deno.test("a building comes back on its tab and scroll; the tab carried from another goes first", () => {
  leave("woodpile", 3, "transport", 40);
  assertEquals(comeBack("woodpile", 3), { prefer: ["transport"], restore: { tab: "transport", top: 40 } });
  assertEquals(comeBack("woodpile", 4, "reserve"), { prefer: ["reserve", "transport"], restore: undefined });
});
