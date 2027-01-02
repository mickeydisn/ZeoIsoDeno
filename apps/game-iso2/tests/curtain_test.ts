import { assertEquals } from "jsr:@std/assert";
import { Curtain } from "../web/js/play/scene/curtain.ts";

/** Just enough of an element for the curtain. */
const element = () => ({ className: "", hidden: false, textContent: "", style: {} as Record<string, string>, append() {} });

Deno.test("the curtain stays until the last picture of the village is there, and never for ever", () => {
  const made: ReturnType<typeof element>[] = [];
  Object.assign(globalThis, { document: { createElement: () => (made.push(element()), made.at(-1)) } });
  let now = 0, next: (() => void) | null = null;
  const c = new Curtain(element() as unknown as HTMLElement, () => now, (run) => next = run), root = made[0];
  const go = (ms: number) => {
    for (const end = now + ms; now < end && next;) {
      const run = next;
      now += 50, next = null, run();
    }
  };
  assertEquals(root.hidden, true);
  c.down();
  go(300);
  assertEquals(root.hidden, false, "the worker was not asked yet");
  c.left(9);
  go(2000);
  assertEquals(root.hidden, false, "nine pictures on their way");
  c.left(0);
  go(400);
  assertEquals(root.hidden, true);
  c.down();
  c.left(3);
  go(9000);
  assertEquals(root.hidden, true, "a picture that never comes does not lock the game");
});
