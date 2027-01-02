/**
 * Le magasin des règles, sur un dossier temporaire (jamais le vrai iso-config) :
 * lecture, enregistrement, refus en clair, champ non lu gardé et signalé, 409, création, suppression.
 *
 *   deno test -A apps/game-rules/tests/configFiles_test.ts
 */
import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { Application, Router } from "https://deno.land/x/oak/mod.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/registry.ts";
import { configRoutes } from "../../../libs/server/config/routes.ts";
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { checkRules, formatRules } from "@iso-engine/game/rules.ts";
import { addGameRulesRoutes } from "../../../libs/server/rules/gameRulesRoutes.ts";
import { lostFields, plainProblem } from "../../../libs/engine/game/rules/problems.ts";

const fixture = new URL("../../../libs/engine/game/tests/fixtures/rules.json", import.meta.url);
const rulesText = formatRules(checkRules(JSON.parse(Deno.readTextFileSync(fixture))).rules);

/** A write still on its way can put a file back while the folder is being emptied: try again. */
async function removeFolder(dir: string) {
  for (let left = 5; ; left--) {
    try {
      return await Deno.remove(dir, { recursive: true });
    } catch (e) {
      if (!left) throw e;
      await new Promise((done) => setTimeout(done, 100));
    }
  }
}

async function sandbox() {
  const root = await Deno.makeTempDir({ prefix: "game-rules-" });
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  await store.write("game-rules", "essai", JSON.parse(rulesText));
  const router = new Router();
  // de faux bâtiments posables
  addGameRulesRoutes(router, store, { buildings: ["pierre_plate"], looks: ["pierre_plate"] });
  const app = new Application();
  app.use(router.routes());
  const call = async (path: string, init?: RequestInit) => {
    const res = (await app.handle(new Request(`http://x/game-rules/api${path}`, init)))!;
    return { status: res.status, headers: res.headers, body: await res.json() };
  };
  const put = (name: string, value: unknown, rev?: string, query = "") =>
    call(`/configs/${name}${query}`, { method: "PUT", headers: { "Content-Type": "application/json", ...(rev ? { "If-Match": `"${rev}"` } : {}) }, body: JSON.stringify(value) });
  return { store, call, put, root, [Symbol.asyncDispose]: async () => { store.close(); await removeFolder(root); } };
}

Deno.test("état : les règles en texte, les bâtiments et les looks", async () => {
  await using t = await sandbox();
  const s = await t.call("/state");
  assertEquals(s.status, 200);
  assertEquals(Object.keys(s.body.rules), ["essai"]);
  assertEquals(s.body.buildings, ["pierre_plate"]);
  assertEquals(s.body.looks, ["pierre_plate"]);
  assertEquals(JSON.parse(s.body.rules.essai).version, 1);
});

Deno.test("fiche : valeur, rev, ETag, 0 problème", async () => {
  await using t = await sandbox();
  const got = await t.call("/configs/essai");
  assertEquals(got.headers.get("ETag"), `"${got.body.rev}"`);
  assertEquals(got.body.problems, []);
  assertEquals((await t.call("/configs/nexistepas")).status, 404);
  assertEquals((await t.call("/configs/bad..name")).status, 400);
});

Deno.test("enregistrer : changer un débit ne change que cette ligne du fichier", async () => {
  await using t = await sandbox();
  const got = await t.call("/configs/essai");
  const v = structuredClone(got.body.value);
  v.builds.find((b: { id: string }) => b.id === "gatherer").extractor.perMin = 13;
  const res = await t.put("essai", v, got.body.rev);
  assertEquals(res.status, 200);
  const after = await Deno.readTextFile(`${t.root}/iso-config/game-rules/essai.json`);
  const a = rulesText.split("\n"), b = after.split("\n");
  assertEquals(a.length, b.length);
  const diff = a.map((l, i) => [l, b[i]]).filter(([x, y]) => x !== y);
  assertEquals(diff.length, 1, JSON.stringify(diff));
  assertStringIncludes(diff[0][1], '"perMin": 13');
});

Deno.test("refus : un objet inconnu dans un coût, dit en clair", async () => {
  await using t = await sandbox();
  const got = await t.call("/configs/essai");
  const v = structuredClone(got.body.value);
  v.builds[2].cost = [{ id: "fantome", n: 3 }];
  const res = await t.put("essai", v, got.body.rev);
  assertEquals(res.status, 400);
  assertStringIncludes(res.body.error, '"fantome"');
  assertStringIncludes(res.body.error, "does not exist");
  assertStringIncludes(res.body.error, "cost");
  // le fichier n'a pas bougé
  assertEquals(await Deno.readTextFile(`${t.root}/iso-config/game-rules/essai.json`), rulesText);
});

Deno.test("un champ que le jeu ne lit pas : gardé, et signalé", async () => {
  await using t = await sandbox();
  const got = await t.call("/configs/essai");
  assertEquals(got.body.warnings, []);
  const v = structuredClone(got.body.value);
  v.builds[0].futur = { a: 1 };
  const res = await t.put("essai", v, got.body.rev);
  assertEquals(res.status, 200);
  assertEquals(res.body.value.builds[0].futur, { a: 1 });
  assertEquals(res.body.warnings.length, 1);
  assertStringIncludes(res.body.warnings[0], "builds[].futur");
  assertEquals((await t.call("/configs/essai")).body.warnings, res.body.warnings);
});

Deno.test("refus : une valeur que le jeu ne prend pas, à un endroit qu'il lit ailleurs", async () => {
  await using t = await sandbox();
  const got = await t.call("/configs/essai");
  const v = structuredClone(got.body.value);
  v.builds[0].shop = "cafe";
  v.builds[1].shop = "boulangerie";
  const res = await t.put("essai", v, got.body.rev);
  assertEquals(res.status, 400);
  assertStringIncludes(res.body.error, "builds[1].shop");
});

Deno.test("les vraies règles, copiées : relire et enregistrer ne change pas un octet", async () => {
  await using t = await sandbox();
  await t.store.remove("game-rules", "essai");
  const dir = `${t.root}/iso-config/game-rules`;
  const source = new URL("../../../iso-config/game-rules/", import.meta.url);
  const names: string[] = [];
  for await (const e of Deno.readDir(source)) {
    await Deno.copyFile(new URL(e.name, source), `${dir}/${e.name}`);
    names.push(e.name.replace(".json", ""));
  }
  for (const name of names.sort()) {
    const before = await Deno.readTextFile(`${dir}/${name}.json`);
    const got = await t.call(`/configs/${name}`);
    const res = await t.put(name, got.body.value, got.body.rev);
    assertEquals(res.status, 200, res.body.error);
    assertEquals(res.body.changed, false, name);
    assertEquals(await Deno.readTextFile(`${dir}/${name}.json`), before);
    // written again from nothing: the same bytes
    const copy = await t.put(`copy_${name}`, got.body.value, undefined, "?new=1");
    assertEquals(copy.status, 200, copy.body.error);
    assertEquals(await Deno.readTextFile(`${dir}/copy_${name}.json`), before);
    await t.store.remove("game-rules", `copy_${name}`);
  }
});

Deno.test("409 si la rev a changé ; création ?new=1 ; 409 si le fichier existe ; suppression", async () => {
  await using t = await sandbox();
  const got = await t.call("/configs/essai");
  const v = structuredClone(got.body.value);
  v.settings.carry = 5;
  assertEquals((await t.put("essai", v, got.body.rev)).status, 200);
  assertEquals((await t.put("essai", v, got.body.rev)).status, 409);
  assertEquals((await t.put("copie", got.body.value, undefined, "?new=1")).status, 200);
  assertEquals((await t.put("copie", got.body.value, undefined, "?new=1")).status, 409);
  const del = await t.call("/configs/copie", { method: "DELETE" });
  assertEquals(del.status, 200);
  assertEquals((await t.call("/configs/copie")).status, 404);
});

Deno.test("un âge qui dépend d'un autre : accepté, mais l'inverse et la suppression sont refusés", async () => {
  await using t = await sandbox();
  const got = await t.call("/configs/essai");
  const next = { version: 1, needs: ["essai"], items: [{ id: "perle", name: "Perle", stack: 20 }] };
  assertEquals((await t.put("suite", next, undefined, "?new=1")).status, 200);
  assertStringIncludes((await t.call("/state")).body.game, "perle");
  // le premier âge ne peut pas se servir d'un objet du suivant
  const v = structuredClone(got.body.value);
  v.builds[2].cost = [{ id: "perle", n: 1 }];
  const early = await t.put("essai", v, got.body.rev);
  assertEquals(early.status, 400);
  assertStringIncludes(early.body.error, "(essai)");
  // une boucle, un âge absent, et effacer un âge dont un autre dépend
  assertStringIncludes((await t.put("essai", { ...got.body.value, needs: ["suite"] }, got.body.rev)).body.error, "loop");
  assertStringIncludes((await t.put("suite", { ...next, needs: ["rien"] })).body.error, '"rien"');
  assertEquals((await t.call("/configs/essai", { method: "DELETE" })).status, 400);
});

Deno.test("le magasin contrôle les âges ensemble, quel que soit le chemin (PUT /api/config compris)", async () => {
  await using t = await sandbox();
  const router = new Router();
  configRoutes(t.store, undefined, router);
  const app = new Application();
  app.use(router.routes());
  const call = async (name: string, init: RequestInit) => {
    const res = (await app.handle(new Request(`http://x/api/config/game-rules/${name}`, init)))!;
    return { status: res.status, body: await res.json() };
  };
  const v = JSON.parse(rulesText);
  v.builds[2].cost = [{ id: "fantome", n: 3 }];
  const bad = await call("essai", { method: "PUT", body: JSON.stringify(v) });
  assertEquals(bad.status, 400);
  assertStringIncludes(bad.body.error, "Save refused");
  assertStringIncludes(bad.body.error, '"fantome"');
  assertEquals(await Deno.readTextFile(`${t.root}/iso-config/game-rules/essai.json`), rulesText);
  // supprimer un âge dont un autre dépend
  await t.store.write("game-rules", "suite", { version: 1, needs: ["essai"], items: [{ id: "perle", name: "Perle", stack: 20 }] });
  assertEquals((await call("essai", { method: "DELETE" })).status, 400);
});

Deno.test("plainProblem et lostFields", () => {
  const doc = { builds: [{ id: "a", name: "Un poste" }] };
  assertEquals(plainProblem('builds[0].cost[1]: unknown item "x"', doc), 'Building "Un poste" (#1), cost line 2: the item "x" does not exist (see the list of items).');
  assertEquals(plainProblem("texts.far: missing", doc), 'Text "far": it is missing.');
  assertEquals(lostFields({ a: 1, b: [{ c: 2, d: 3 }] }, { a: 1, b: [{ c: 2 }] }), ["b[0].d"]);
  assert(lostFields({ a: 1 }, { a: 1, z: 2 }).length === 0);
});
