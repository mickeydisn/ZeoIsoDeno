import { assertEquals } from "@std/assert";
import { Application } from "https://deno.land/x/oak/mod.ts";
import { createUserRouter, type PotionStore } from "../userRouter.ts";

Deno.test("potions: a request that names no player gets the default one of the router", async () => {
  const asked: string[] = [];
  const db: PotionStore = {
    getAllPotions: (username) => (asked.push(username), []),
    savePotion: (username) => void asked.push(username),
    deletePotion: () => {},
  };
  const app = new Application();
  app.use(createUserRouter(db, "someone").routes());
  const call = async (path: string, body?: unknown) => {
    const init = body ? { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } } : undefined;
    return (await app.handle(new Request(`http://x${path}`, init)))!.status;
  };
  assertEquals(await call("/api/potions"), 200);
  assertEquals(await call("/api/potions?username=ana"), 200);
  assertEquals(await call("/api/potions", { potion: { id: "p1" } }), 200);
  assertEquals(asked, ["someone", "ana", "someone"]);
});
