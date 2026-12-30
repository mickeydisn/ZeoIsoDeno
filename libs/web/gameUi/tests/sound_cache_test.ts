/** The sounds are computed once in the life of their recipe: the second launch starts no worker. */
import { assert, assertEquals } from "@std/assert";
import { SoundBank } from "../sound/render/bank.ts";
import { clipKey, type ClipStore, tooMany } from "../sound/render/clipCache.ts";
import type { Clip } from "../sound/render/render.ts";
import type { ToneAsk } from "../sound/music/tones.ts";

const clip = (n: number): Clip => ({ rate: 22050, loop: false, data: [new Float32Array(n)], right: [new Float32Array(n)] });
const kept = (): ClipStore & { size: () => number } => {
  const m = new Map<string, Clip>();
  return { get: (k) => Promise.resolve(m.get(k)), put: (k, c) => Promise.resolve(void m.set(k, c)), size: () => m.size };
};
/** A worker that answers at once; `asked`: what it was given. */
function maker() {
  const asked: Record<string, unknown>[] = [];
  let ended = 0;
  const make = () => {
    const w = {
      onmessage: (_: unknown) => {},
      postMessage(m: Record<string, unknown>) {
        asked.push(m);
        queueMicrotask(() => {
          if (m.tones) for (const t of m.tones as ToneAsk[]) w.onmessage({ data: { tone: t.key, clip: clip(4), ms: 1 } });
          else for (const name of Object.keys(m)) w.onmessage({ data: { name, clip: clip(8), ms: 2 } });
          w.onmessage({ data: { done: true } });
        });
      },
      terminate: () => ended++,
    };
    return w as unknown as Worker;
  };
  return { make, asked, ended: () => ended };
}
async function launch(store: ClipStore, configs: Record<string, unknown>, make: () => Worker) {
  const real = globalThis.fetch;
  globalThis.fetch = () => Promise.resolve(Response.json({ configs }));
  try {
    const bank = new SoundBank(store);
    await bank.load("/sounds", make);
    return bank;
  } finally {
    globalThis.fetch = real;
  }
}
const FILES = { click: { a: 1 }, hover: { a: 2 }, "ins-flute": { a: 3 }, "morceau-x": { a: 4 } };

Deno.test("the second launch renders no sound; a recipe that changed is rendered alone", async () => {
  const store = kept(), first = maker(), bank = await launch(store, FILES, first.make);
  assertEquals(first.asked, [{ click: { a: 1 }, hover: { a: 2 } }], "neither the instruments nor the pieces");
  assertEquals([bank.stats.sounds, bank.stats.kept, bank.stats.bytes, bank.stats.workers, first.ended()], [2, 0, 128, 0, 1]);

  const second = maker(), again = await launch(store, FILES, second.make);
  assertEquals([second.asked.length, again.stats.kept, again.stats.total, again.stats.done], [0, 2, 0, true]);
  assert(again.get("click")?.right);
  assertEquals(again.files, FILES);

  const third = maker();
  await launch(store, { ...FILES, hover: { a: 9 } }, third.make);
  assertEquals(third.asked, [{ hover: { a: 9 } }]);
});

Deno.test("the notes of a piece are computed once, and kept too", async () => {
  const store = kept(), w = maker(), bank = await launch(store, FILES, w.make);
  const asks = ["a", "b"].map((key) => ({ key, file: {}, shift: 0, tempo: 60 }) as unknown as ToneAsk);
  assertEquals([...(await bank.tones(asks)).keys()], ["a", "b"]);
  assertEquals([...(await bank.tones(asks)).keys()].sort(), ["a", "b"]);
  assertEquals([w.asked.length, w.ended(), store.size()], [2, 2, 4]);
});

Deno.test("a browser that keeps nothing still has its sounds", async () => {
  const broken: ClipStore = { get: () => Promise.reject(new Error("no")), put: () => Promise.reject(new Error("no")) }, warn = console.warn;
  console.warn = () => {};
  try {
    assertEquals((await launch(broken, FILES, maker().make)).stats.sounds, 2);
  } finally {
    console.warn = warn;
  }
});

Deno.test("the key follows the recipe; past the room given, the oldest go", () => {
  assert(clipKey({ a: 1 }) === clipKey({ a: 1 }) && clipKey({ a: 1 }) !== clipKey({ a: 2 }));
  assertEquals(tooMany([{ key: "old", at: 1, bytes: 50 }, { key: "new", at: 9, bytes: 60 }, { key: "mid", at: 5, bytes: 30 }], 100), ["old"]);
});
