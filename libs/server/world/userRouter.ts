/**
 * The potion inventory routes (/api/potions).
 *
 *   app.use(createUserRouter(serverDataBase, "name").routes());
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import type { mapServerDatabase } from "./serverDatabase.ts";

/** What the routes need of the database. */
export type PotionStore = Pick<mapServerDatabase, "getAllPotions" | "savePotion" | "deletePotion">;

/** The routes over `db`; `defaultUser` is the player of a request that names none. */
export function createUserRouter(db: PotionStore, defaultUser: string): Router {
  const userRouter = new Router();

  // === Potion Inventory Routes ===

  userRouter.get("/api/potions", (ctx) => {
    const username = ctx.request.url.searchParams.get("username") ||
      defaultUser;

    try {
      const potions = db.getAllPotions(username);
      ctx.response.body = { success: true, potions };
    } catch (error) {
      ctx.response.status = 500;
      // @ts-ignore error
      ctx.response.body = { success: false, error: error.message };
    }
  });

  userRouter.post("/api/potions", async (ctx) => {
    try {
      const body = await ctx.request.body.json();
      const { username, potion } = body ?? {};

      if (!potion || !potion.id) {
        ctx.response.status = 400;
        ctx.response.body = {
          success: false,
          error: "Missing potion object with id",
        };
        return;
      }

      db.savePotion(username || defaultUser, potion);
      ctx.response.body = { success: true };
    } catch (error) {
      ctx.response.status = 500;
      // @ts-ignore error
      ctx.response.body = { success: false, error: error.message };
    }
  });

  userRouter.delete("/api/potions/:id", (ctx) => {
    const id = ctx.params.id;

    if (!id) {
      ctx.response.status = 400;
      ctx.response.body = { success: false, error: "Missing potion id" };
      return;
    }

    try {
      db.deletePotion(id);
      ctx.response.body = { success: true };
    } catch (error) {
      ctx.response.status = 500;
      // @ts-ignore error
      ctx.response.body = { success: false, error: error.message };
    }
  });

  return userRouter;
}
