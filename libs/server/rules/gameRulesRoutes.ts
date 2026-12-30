/**
 * Les règles du jeu : un fichier JSON par âge dans iso-config/game-rules/ (format : @iso-engine/game/phases.ts).
 *
 *   GET    /game-rules/api/state          -> { game: texte, rules: { nom: texte }, buildings: [nom], looks: [nom] }
 *                                            (buildings, looks : les bâtiments posables du jeu d'abord, puis ceux des éditeurs)
 *   GET    /game-rules/api/configs/:nom   -> { name, rev, value, problems, warnings }   (ETag : la rev)
 *   PUT    /game-rules/api/configs/:nom   -> corps : le JSON ; `?new=1` crée (409 s'il existe) ; répond avec warnings
 *   DELETE /game-rules/api/configs/:nom
 *
 * `game` (tous les âges mis ensemble, dans l'ordre de `needs`) est lu par le jeu au démarrage : ne pas changer ce champ.
 * Un âge est toujours contrôlé avec les autres : ce qui manquerait à un âge qui en dépend est refusé.
 * Écrire passe par le magasin de configs (domaine « game-rules ») : un fichier faux est refusé.
 * Le magasin refuse avec une phrase en anglais (objet inconnu, valeur que le jeu ne prend pas) ; un champ que le jeu
 * ne lit pas est gardé et seulement signalé (`warnings`, configHandler.ts).
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { fail } from "../files.ts";
import { checkPhases, type PhaseFiles } from "@iso-engine/game/phases.ts";
import { gameText } from "./gameRules.ts";
import { configStore } from "../config/index.ts";
import { answerStoreError, nameParam, writerOf } from "../config/http.ts";
import { ConfigError, type ConfigStore } from "../config/store.ts";
import { checkBeforeWrite, rulesWarnings } from "./configHandler.ts";
import { readBuildings } from "../building/buildings.ts";
import { plainProblem } from "../../engine/game/rulesProblems.ts";
import { PLACEABLE_DATA } from "@iso-engine/generator/voxelBuilding/placeable/placeableData.ts";

export { checkBeforeWrite };

export const GAME_RULES_API = "/game-rules/api";
/** Les bâtiments posables du jeu (plans et aspects), pris dans le code : ce n'est pas un domaine du magasin. */
export const POSABLES = { buildings: Object.keys(PLACEABLE_DATA.buildings), looks: Object.keys(PLACEABLE_DATA.looks) };

/** Tous les âges, lus par le magasin. */
async function readPhases(store: ConfigStore): Promise<PhaseFiles> {
  const { entries } = await store.readAll("game-rules");
  return Object.fromEntries(entries.map((e) => [e.name, e.value]));
}

const ifMatch = (ctx: Context): string | undefined => ctx.request.headers.get("If-Match")?.replace(/^W\/|"/g, "") || undefined;

/**
 * Adds the API routes. Register before a static route that could match the path.
 * `store` : celui du serveur, un magasin sur dossier temporaire dans les tests.
 * `readOnly` : only the GET routes (a viewer of the rules).
 */
export function addGameRulesRoutes(router: Router, store: ConfigStore = configStore, posables = POSABLES, { readOnly = false } = {}): void {
  router.get(`${GAME_RULES_API}/state`, async (ctx) => {
    // les plans et les aspects : ceux des éditeurs (magasin) et les bâtiments posables du jeu
    const lib = await readBuildings(store), b2 = [...posables.buildings], l2 = [...posables.looks];
    const b1 = Object.keys(lib.configs).filter((n) => !lib.recipes[n].variantOf), l1 = Object.keys(lib.looks);
    const merge = (a: string[], b: string[]) => [...new Set([...b.sort(), ...a])];
    const buildings = merge(b1, b2), looks = merge(l1, l2);
    const rules = Object.fromEntries(Object.entries(await readPhases(store)).map(([n, v]) => [n, JSON.stringify(v)]));
    ctx.response.body = { game: gameText(rules), rules, buildings, looks };
  });

  router.get(`${GAME_RULES_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    const entry = await store.read("game-rules", name);
    if (!entry) return fail(ctx, 404, `${name}.json not found`);
    ctx.response.headers.set("ETag", `"${entry.rev}"`);
    const files = await readPhases(store);
    const { problems, value } = checkPhases(files);
    ctx.response.body = { name, rev: entry.rev, value: entry.value, problems: problems.map((p) => plainProblem(p, value)), warnings: rulesWarnings(files) };
  });

  if (readOnly) return;

  router.put(`${GAME_RULES_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    try {
      let body: unknown;
      try {
        body = JSON.parse(await ctx.request.body.text());
      } catch (e) {
        throw new ConfigError(400, `Unreadable JSON: ${(e as Error).message}`);
      }
      const create = ctx.request.url.searchParams.has("new");
      const result = await store.write("game-rules", name, body, { create, expect: create ? undefined : ifMatch(ctx), by: writerOf(ctx) });
      const warnings = rulesWarnings(await readPhases(store));
      ctx.response.body = { saved: name, changed: result.changed, rev: result.entry.rev, value: result.entry.value, warnings };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.delete(`${GAME_RULES_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    try {
      await store.remove("game-rules", name, { by: writerOf(ctx) });
      ctx.response.body = { deleted: name };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });
}
