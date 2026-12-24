/**
 * Les règles du jeu : un fichier JSON par âge dans iso-config/game-rules/ (format : @iso-engine/game/phases.ts).
 *
 *   GET    /game-rules/api/state          -> { game: texte, rules: { nom: texte }, buildings: [nom], looks: [nom] }
 *                                            (buildings, looks : les bâtiments posables du jeu d'abord, puis ceux des éditeurs)
 *   GET    /game-rules/api/configs/:nom   -> { name, rev, value, problems }   (ETag : la rev)
 *   PUT    /game-rules/api/configs/:nom   -> corps : le JSON ; `?new=1` crée (409 s'il existe)
 *   DELETE /game-rules/api/configs/:nom
 *
 * `game` (tous les âges mis ensemble, dans l'ordre de `needs`) est lu par le jeu au démarrage : ne pas changer ce champ.
 * Un âge est toujours contrôlé avec les autres : ce qui manquerait à un âge qui en dépend est refusé.
 * Écrire passe par le magasin de configs (domaine « game-rules ») : un fichier faux est refusé.
 * Avant lui, la route refuse avec une phrase en anglais (objet inconnu...) et refuse un champ que le code ne connaît
 * pas (le magasin l'effacerait sans rien dire).
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { fail } from "../../libs/server/files.ts";
import { checkRules, formatRules } from "@iso-engine/game/rules.ts";
import { checkPhases, type PhaseFiles } from "@iso-engine/game/phases.ts";
import { gameText } from "../../libs/server/rules/gameRules.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { answerStoreError, nameParam, writerOf } from "../../libs/server/config/http.ts";
import { ConfigError, type ConfigStore } from "../../libs/server/config/store.ts";
import { readBuildings } from "../../libs/server/building/buildings.ts";
import { lostFields, plainProblem } from "./problems.ts";

export const GAME_RULES_API = "/game-rules/api";
/** Les bâtiments posables du jeu (plans et aspects), qui ne sont pas encore un domaine du magasin. */
export const POSABLES_DIR = pathFrom(import.meta.url, "../../iso-config/batiments-posables");

/** Les noms (sans .json) des fichiers d'un dossier. Un dossier absent donne une liste vide. */
export async function jsonNames(dir: string): Promise<string[]> {
  const names: string[] = [];
  try {
    for await (const e of Deno.readDir(dir)) if (e.isFile && e.name.endsWith(".json")) names.push(e.name.slice(0, -5));
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  return names;
}

/** Refuse un ensemble d'âges qui ne tient pas : les problèmes en français, puis les champs qui seraient perdus. */
export function checkBeforeWrite(files: PhaseFiles): void {
  const { problems, phase, value } = checkPhases(files);
  if (problems.length) {
    const lines = problems.slice(0, 6).map((p) => plainProblem(p, value));
    const more = problems.length > 6 ? ` (and ${problems.length - 6} more)` : "";
    throw new ConfigError(400, `Save refused${phase ? ` (${phase})` : ""}. ${lines.join(" ")}${more}`);
  }
  const lost = lostFields(value, JSON.parse(formatRules(checkRules(value).rules)));
  if (lost.length) {
    throw new ConfigError(
      400,
      `Save refused: the game does not know these fields yet and would erase them: ${lost.slice(0, 6).join(", ")}${lost.length > 6 ? "…" : ""}.`,
    );
  }
}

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
export function addGameRulesRoutes(router: Router, store: ConfigStore = configStore, posablesDir = POSABLES_DIR, { readOnly = false } = {}): void {
  router.get(`${GAME_RULES_API}/state`, async (ctx) => {
    // les plans et les aspects : ceux des éditeurs (magasin) et les bâtiments posables du jeu
    const [lib, b2, l2] = await Promise.all([
      readBuildings(store),
      jsonNames(`${posablesDir}/buildings`),
      jsonNames(`${posablesDir}/looks`),
    ]);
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
    const { problems, value } = checkPhases(await readPhases(store));
    ctx.response.body = { name, rev: entry.rev, value: entry.value, problems: problems.map((p) => plainProblem(p, value)) };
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
      checkBeforeWrite({ ...await readPhases(store), [name]: body });
      const create = ctx.request.url.searchParams.has("new");
      const result = await store.write("game-rules", name, body, { create, expect: create ? undefined : ifMatch(ctx), by: writerOf(ctx) });
      ctx.response.body = { saved: name, changed: result.changed, rev: result.entry.rev, value: result.entry.value };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.delete(`${GAME_RULES_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    try {
      const { [name]: _gone, ...rest } = await readPhases(store);
      if (Object.keys(rest).length) checkBeforeWrite(rest);
      await store.remove("game-rules", name, { by: writerOf(ctx) });
      ctx.response.body = { deleted: name };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });
}
