/** The switch of the beautiful effects (render/scene/effects/): off costs nothing, a card that fails is left alone. */
import { assert, assertEquals } from "@std/assert";
import { type Drawn, type Pass, SceneEffects } from "../render/scene/effects/effects.ts";
import { COST, Governor } from "../render/scene/effects/governor.ts";
import { isSoftware } from "../render/scene/effects/glKit.ts";
import type { SceneScreen } from "../render/scene/camera/screen.ts";

const wide = globalThis as unknown as { OffscreenCanvas: unknown };
const screen = {} as SceneScreen, DRAWN = { screen, land: {}, lamps: {}, mood: { kind: "mood", night: 0, lights: [] } } as unknown as Drawn;

/** Runs `test` with canvases that only count themselves; `drawn`: what was put on the page's canvas. */
function pretend(test: (made: () => number, page: never, drawn: unknown[]) => void): void {
  const kept = wide.OffscreenCanvas, drawn: unknown[] = [];
  let made = 0;
  wide.OffscreenCanvas = class {
    constructor(public width: number, public height: number) {
      made++;
    }
    getContext() {
      return { canvas: this, clearRect() {}, drawImage() {} };
    }
  };
  try {
    test(() => made, { drawImage: (c: unknown) => drawn.push(c) } as never, drawn);
  } finally {
    wide.OffscreenCanvas = kept;
  }
}
function fakePass(): Pass & { draws: number; freed: number; lost: boolean } {
  return { canvas: "card" as never, cost: null, lost: false, draws: 0, freed: 0, draw() { this.draws++; }, free() { this.freed++; } };
}

Deno.test("off: nothing is made, the scene goes straight on the page's canvas", () =>
  pretend((made, page, drawn) => {
    const fx = new SceneEffects(() => {}, () => fakePass());
    fx.set({ on: false, strength: "normal" });
    assertEquals([fx.on, fx.begin(800, 600), fx.again(page, 1e4), made(), drawn], [false, null, null, 0, []]);
  }));

Deno.test("on: drawn apart, then copied; at rest only the effects are drawn, 30 times a second; off frees the card", () =>
  pretend((made, page, drawn) => {
    const pass = fakePass(), fx = new SceneEffects(() => {}, () => pass);
    fx.set({ on: true, strength: "normal" });
    const ctx = fx.begin(800, 600)!;
    fx.things(), fx.join(), fx.end(page, DRAWN, 1000);
    assertEquals([ctx.canvas.width, made()], [800, 2], "the scene, and what stands: in a small picture it is its own shape");
    assertEquals([drawn, pass.draws], [["card"], 1]);
    assertEquals([fx.again(page, 1010), fx.again(page, 1040), pass.draws], [null, screen, 2]);
    assert(fx.begin(400, 300) === ctx && fx.again(page, 2000) === null, "a new size waits for the scene");
    for (let i = 0; i < 20; i++) fx.set({ on: i % 2 === 1, strength: "normal" });
    assertEquals([fx.on, pass.freed], [true, 10]);
  }));

Deno.test("no card, or a card taken back: off by itself, said once, the picture still shown", () =>
  pretend((_made, page, drawn) => {
    const said: unknown[] = [];
    const none = new SceneEffects((s) => said.push(s), () => {
      throw new Error("no WebGL2");
    });
    none.set({ on: true, strength: "normal" });
    assertEquals([none.on, none.begin(800, 600), said], [false, null, [{ on: false, detail: 0, refused: true }]]);

    said.length = 0;
    const pass = fakePass();
    const fx = new SceneEffects((s) => said.push(s), () => pass);
    fx.set({ on: true, strength: "normal" });
    const ctx = fx.begin(800, 600)!;
    pass.draw = () => void (pass.lost = true);
    fx.things(), fx.join(), fx.end(page, DRAWN, 1000);
    assertEquals([fx.on, drawn, said.length], [false, [ctx.canvas], 2]);
    assertEquals(fx.begin(800, 600), null);
  }));

Deno.test("too dear or too slow for long: the detail goes down, never for a pause or one bad moment", () => {
  const run = (cost: number, wait: number, n: number, g = new Governor()) => {
    for (let i = 0; i < n; i++) g.picture(cost, wait);
    return g;
  };
  assertEquals(run(COST - 1, 16.7, 2000).detail, 2);
  assertEquals(run(COST + 2, 16.7, 180).detail, 1);
  assertEquals(run(1, 25, 2000).detail, 0);
  assertEquals(run(1, 900, 2000).detail, 2, "a pause");
  assertEquals(run(1, 16.7, 90, run(9, 16.7, 90)).detail, 2, "one bad moment");
  // the usual wait is right, but one picture in four comes late: it is seen
  const jerks = (each: number) => {
    const g = new Governor();
    for (let i = 0; i < 180; i++) g.picture(1, i % each ? 16.7 : 33.4);
    return g.detail;
  };
  assertEquals([jerks(4), jerks(40)], [1, 2]);
  // on a large screen they are made half as large before one of them goes
  const large = Object.assign(new Governor(), { halves: true });
  assertEquals([run(COST + 2, 16.7, 180, large).detail, large.half, run(COST + 2, 16.7, 180, large).detail], [2, true, 1]);
});

Deno.test("a drawing without a card is known by its name", () => {
  assert(isSoftware("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))") && isSoftware("Microsoft Basic Render Driver"));
  assert(!isSoftware("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)") && !isSoftware(""));
});
