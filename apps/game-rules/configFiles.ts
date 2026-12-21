/**
 * Les règles du jeu : les fichiers JSON de iso-config/game-rules/ (format : @iso-engine/game/rules.ts).
 *
 *   GET    /game-rules/api/state          -> { rules: { nom: texte }, buildings: [nom], looks: [nom] }
 *                                            (buildings, looks : les bâtiments posables du jeu d'abord, puis ceux des éditeurs)
 *   GET    /game-rules/api/configs/:nom   -> { name, rev, value, problems }   (ETag : la rev)
 *   PUT    /game-rules/api/configs/:nom   -> corps : le JSON ; `?new=1` crée (409 s'il existe)
 *   DELETE /game-rules/api/configs/:nom
 *
 * `rules` (texte de chaque fichier) est lu par le jeu au démarrage : ne pas changer ce champ.
 * Écrire passe par le magasin de configs (domaine « game-rules ») : un fichier faux est refusé.
 * Avant lui, la route refuse en français (objet inconnu...) et refuse un champ que le code ne connaît
 * pas (le magasin l'effacerait sans rien dire).
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { fail } from "../../libs/server/files.ts";
import { GAME_RULES_CONF_DIR } from "@iso-engine/config/paths.ts";
import { CONFIG_NAME } from "@iso-engine/config/pipeline.ts";
import { checkRules, formatRules } from "@iso-engine/game/rules.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { answerStoreError, nameParam, writerOf } from "../../libs/server/config/http.ts";
import { ConfigError, type ConfigStore } from "../../libs/server/config/store.ts";
import { frenchProblem, lostFields } from "./problemsFr.ts";

export const GAME_RULES_API = "/game-rules/api";
export const CONFIG_DIR = pathFrom(import.meta.url, `../../${GAME_RULES_CONF_DIR}`);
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

/** Every rules file as text, by name (no .json). An absent folder gives an empty list. */
export async function readRules(dir = CONFIG_DIR): Promise<Record<string, string>> {
  const names: string[] = [];
  try {
    for await (const e of Deno.readDir(dir)) {
      if (e.isFile && e.name.endsWith(".json") && CONFIG_NAME.test(e.name.slice(0, -5))) names.push(e.name.slice(0, -5));
    }
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  names.sort();
  const out: Record<string, string> = {};
  for (const name of names) out[name] = await Deno.readTextFile(`${dir}/${name}.json`);
  return out;
}

/** Le contrôle avant d'écrire : les problèmes en français, puis les champs qui seraient perdus. */
export function checkBeforeWrite(body: unknown): void {
  const { rules, problems } = checkRules(body);
  if (problems.length) {
    const lines = problems.slice(0, 6).map((p) => frenchProblem(p, body));
    const more = problems.length > 6 ? ` (et ${problems.length - 6} autres)` : "";
    throw new ConfigError(400, `Enregistrement refusé. ${lines.join(" ")}${more}`);
  }
  const lost = lostFields(body, JSON.parse(formatRules(rules)));
  if (lost.length) {
    throw new ConfigError(
      400,
      `Enregistrement refusé : le jeu ne connaît pas encore ces champs et les effacerait : ${lost.slice(0, 6).join(", ")}${lost.length > 6 ? "…" : ""}.`,
    );
  }
}

const ifMatch = (ctx: Context): string | undefined => ctx.request.headers.get("If-Match")?.replace(/^W\/|"/g, "") || undefined;

/**
 * Adds the API routes. Register before a static route that could match the path.
 * `store` : celui du serveur, un magasin sur dossier temporaire dans les tests.
 */
export function addGameRulesRoutes(router: Router, store: ConfigStore = configStore, posablesDir = POSABLES_DIR): void {
  router.get(`${GAME_RULES_API}/state`, async (ctx) => {
    // les plans et les aspects : ceux des éditeurs (magasin) et les bâtiments posables du jeu
    const [b1, l1, b2, l2] = await Promise.all([
      store.readAll("generator-building").then((r) => r.entries.map((e) => e.name)),
      store.readAll("asset-voxel-building").then((r) => r.entries.map((e) => e.name)),
      jsonNames(`${posablesDir}/buildings`),
      jsonNames(`${posablesDir}/looks`),
    ]);
    const merge = (a: string[], b: string[]) => [...new Set([...b.sort(), ...a])];
    const buildings = merge(b1, b2), looks = merge(l1, l2);
    // `rules` : le texte de chaque fichier, tel que le jeu le lit (dans le magasin, donc dans son dossier)
    const rules: Record<string, string> = store === configStore ? await readRules() : {};
    if (store !== configStore) {
      for (const name of await store.list("game-rules")) {
        const e = await store.read("game-rules", name);
        if (e) rules[name] = JSON.stringify(e.value, null, 2);
      }
    }
    ctx.response.body = { rules, buildings, looks };
  });

  router.get(`${GAME_RULES_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    const entry = await store.read("game-rules", name);
    if (!entry) return fail(ctx, 404, `${name}.json introuvable`);
    ctx.response.headers.set("ETag", `"${entry.rev}"`);
    const { problems } = checkRules(entry.value);
    ctx.response.body = { name, rev: entry.rev, value: entry.value, problems: problems.map((p) => frenchProblem(p, entry.value)) };
  });

  router.put(`${GAME_RULES_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    try {
      let body: unknown;
      try {
        body = JSON.parse(await ctx.request.body.text());
      } catch (e) {
        throw new ConfigError(400, `JSON illisible : ${(e as Error).message}`);
      }
      checkBeforeWrite(body);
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
      await store.remove("game-rules", name, { by: writerOf(ctx) });
      ctx.response.body = { deleted: name };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });
}
