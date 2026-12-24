/**
 * Les parties pures des écrans du jeu : paramètres (gardés, réparés), touches et doublons,
 * placement de l'arbre des recherches, état des cartes, Livre de la civilisation.
 *
 *   deno test -A apps/game-3d/tests/menus_test.ts
 */
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { say } from "@iso-engine/game/rules.ts";
import { newGame } from "@iso-engine/game/state.ts";
import type { UnlockDef } from "@iso-engine/game/types.ts";
import {
  ACTIONS, defaultKeys, defaultSettings, duplicates, keyLabel, actionOf, capture, refusal, keyWarnings, loadSettings, normalizeSettings, PRESETS, QUALITIES,
  saveSettings, SETTINGS_KEY, type SettingsStore,
} from "../../../libs/web/gameUi/settings.ts";
import { keyText } from "../../../libs/web/gameUi/keyTexts.ts";
import { cardStatus, layoutTree, opensNext, runningProgress, unlockedBy } from "../../../libs/web/gameUi/researchTree.ts";
import { foundIds, markFound } from "../../../libs/web/gameUi/livre.ts";
import { TROUVAILLES } from "../../../libs/web/gameUi/livreDonnees.ts";

const text = await readGameText();
const { rules } = checkRules(JSON.parse(text));

function store(): SettingsStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

// ---------- paramètres ----------

Deno.test("paramètres : sans rien de gardé, ceux d'origine ; ce qu'on garde revient tel quel", () => {
  const s = store();
  const a = loadSettings(s);
  assertEquals(a.settings, defaultSettings());
  assertEquals(a.repaired, false);
  const mine = { ...defaultSettings(), quality: "haute" as const, brightness: 1.2, textScale: 1.25, keys: { ...defaultKeys(), courir: "KeyX" } };
  saveSettings(s, mine);
  assertEquals(loadSettings(s), { settings: mine, repaired: false });
});

Deno.test("paramètres abîmés : texte cassé, mauvais types, valeurs hors limites sont réparés champ par champ", () => {
  const s = store();
  s.data.set(SETTINGS_KEY, "{pas du json");
  assertEquals(loadSettings(s), { settings: defaultSettings(), repaired: true });
  s.data.set(SETTINGS_KEY, "[1,2]");
  assertEquals(loadSettings(s).settings, defaultSettings());
  s.data.set(SETTINGS_KEY, JSON.stringify({ quality: "ultra", brightness: "clair", textScale: 9, cameraSpeed: -3, startZoom: null, volume: 0.5, keys: { courir: "KeyX", sac: 42, sauter: "pas une touche!", inconnue: "KeyZ" } }));
  const r = loadSettings(s);
  assertEquals(r.repaired, true);
  const x = r.settings;
  assertEquals(x.quality, "moyenne"); // inconnue : celle d'origine
  assertEquals(x.brightness, 1); // pas un nombre
  assertEquals(x.textScale, 1.5); // trop grand : ramené à la limite
  assertEquals(x.cameraSpeed, 0.5); // trop petit
  assertEquals(x.startZoom, 64);
  assertEquals([x.musicVolume, x.effectsVolume], [0.5, 0.5]); // old single volume: kept, on all four
  assertEquals(x.keys.courir, "KeyX"); // bonne touche : gardée
  assertEquals(x.keys.sac, "KeyE"); // mauvaise : d'origine
  assertEquals(x.keys.sauter, "Space");
  assertEquals("inconnue" in x.keys, false);
  // et le résultat est stable : le réparer encore ne change rien
  assertEquals(normalizeSettings(x), x);
});

Deno.test("paramètres : les nombres sont arrondis à leur pas, NaN et l'infini refusés", () => {
  assertEquals(normalizeSettings({ brightness: 1.0123 }).brightness, 1);
  assertEquals(normalizeSettings({ textScale: Infinity }).textScale, 1);
  assertEquals(normalizeSettings({ cameraSpeed: NaN }).cameraSpeed, 1);
  assertEquals(normalizeSettings({ startZoom: 65 }).startZoom, 66); // pas de 2 à partir de 24
  assertEquals(normalizeSettings({ startZoom: 1000 }).startZoom, 90);
});

Deno.test("qualités : trois, de la plus légère à la plus lourde", () => {
  assertEquals(QUALITIES, ["basse", "moyenne", "haute"]);
  assert(PRESETS.basse.plants < PRESETS.moyenne.plants && PRESETS.moyenne.plants < PRESETS.haute.plants);
  assert(PRESETS.basse.sharpness < PRESETS.moyenne.sharpness && PRESETS.moyenne.sharpness < PRESETS.haute.sharpness);
  assertEquals(PRESETS.basse.shadow, 0);
});

// ---------- touches ----------

Deno.test("touches d'origine : aucun doublon, aucun avertissement", () => {
  assertEquals(duplicates(defaultKeys()), {});
  assertEquals(keyWarnings(defaultKeys()), {});
  assertEquals(new Set(ACTIONS.map((a) => a.id)).size, ACTIONS.length);
});

Deno.test("touches : une touche prise deux fois avertit les deux actions ; une touche du jeu avertit aussi", () => {
  const keys = { ...defaultKeys(), courir: "KeyB" }; // B sert déjà à construire
  assertEquals(duplicates(keys), { KeyB: ["courir", "construire"] });
  const w = keyWarnings(keys);
  assert(w.courir.includes("Liste des bâtiments") && w.construire.includes("Courir"));
  const pris = keyWarnings({ ...defaultKeys(), courir: "KeyM" });
  assert(pris.courir.includes("Carte")); // M is a normal, changeable key of the map now
  assertEquals(keyWarnings({ ...defaultKeys(), courir: "Digit3" }).courir.includes("3"), true);
});

Deno.test("touches : le nom montré suit le clavier de la personne", () => {
  assertEquals(keyLabel("KeyW"), "W");
  assertEquals(keyLabel("KeyW", { get: () => "z" }), "Z"); // clavier français
  assertEquals(keyLabel("Space"), "Espace");
  assertEquals(keyLabel("ShiftLeft"), "Maj");
  assertEquals(keyLabel("Digit4"), "4");
});

Deno.test("menus: the chosen key does the action, Ctrl shortcuts are read by the letter", () => {
  const k = { ...defaultKeys(), construire: "KeyX" };
  assertEquals(actionOf(k, { code: "KeyX", key: "x" }), "construire");
  assertEquals(actionOf(k, { code: "KeyB", key: "b" }), undefined);
  // AZERTY: the Z key is at the place of the QWERTY W
  assertEquals(actionOf(k, { code: "KeyW", key: "z", ctrlKey: true }), "annuler");
  assertEquals(actionOf(k, { code: "KeyW", key: "z" }), "avancer");
  assertEquals(capture("annuler", { code: "ControlLeft", key: "Control", ctrlKey: true }), null);
  assertEquals(capture("annuler", { code: "KeyU", key: "u", ctrlKey: true }), { code: "Ctrl+u" });
  assertEquals(capture("sac", { code: "KeyI", key: "i" }), { code: "KeyI" });
  for (const c of ["Escape", "F5", "ControlLeft", "AltLeft", "ArrowUp", "Ctrl+w"]) assertEquals(refusal(c) !== "", true, c);
  for (const a of ACTIONS) assertEquals(refusal(a.code), "", a.id);
  // settings kept from before are read again; a key that can no longer be taken goes back to the first one
  const old = normalizeSettings({ keys: { sac: "KeyI", courir: "Escape" } });
  assertEquals([old.keys.sac, old.keys.courir, old.keys.pipette], ["KeyI", "ShiftLeft", "KeyQ"]);
});

Deno.test("menus: no key is written by hand in the game view, the menus and the page", async () => {
  const ui = "../../../libs/web/gameUi/";
  for (const f of ["../web/gameView.ts", "../web/main.ts", ...["controller", "controls", "commands", "input", "hand"].map((n) => `${ui}play/${n}.ts`), `${ui}menus.ts`, `${ui}hud.ts`, `${ui}tutorialView.ts`]) {
    const text = await Deno.readTextFile(new URL(f, import.meta.url));
    const found = text.match(/["'](Key[A-Z]|Digit\d|Space|Escape|Shift(Left|Right))["']|e\.key\b[^\n]*===(?![^\n]*"Escape")|Digit\(/g);
    assertEquals(found, null, f);
  }
});
const U = (id: string, needs?: string[]): UnlockDef => ({ id, name: id, text: "", cost: [], seconds: 1, effects: {}, needs });

Deno.test("arbre : de gauche à droite selon needs, une ligne par carte dans une colonne (règles réelles)", () => {
  const lay = layoutTree(rules.unlocks);
  const at = (id: string) => lay.nodes.find((n) => n.id === id)!;
  assertEquals(lay.nodes.length, rules.unlocks.length);
  for (const u of rules.unlocks) for (const need of u.needs ?? []) assert(at(need).col < at(u.id).col, `${need} avant ${u.id}`);
  assertEquals([at("hotte").col, at("pont").col], [0, 1]);
  // les mines demandent le charbon et la terre cuite (qui demande le grenier) : elles viennent après eux
  assert(at("mines").col > at("terre_cuite").col && at("mines").col > at("charbon").col && at("terre_cuite").col > at("grenier").col);
  assertEquals(at("outils_fer").col, at("mines").col + 1);
  const seen = new Set<string>();
  for (const n of lay.nodes) {
    const k = `${n.col}/${n.row}`;
    assert(!seen.has(k), `deux cartes en ${k}`);
    seen.add(k);
  }
  assertEquals(lay.links.length, rules.unlocks.reduce((n, u) => n + (u.needs?.length ?? 0), 0));
  assertEquals(lay.cols, Math.max(...lay.nodes.map((n) => n.col)) + 1);
});

Deno.test("arbre : une recherche de plus se place seule ; prérequis inconnu, cercle et vide ne cassent rien", () => {
  const lay = layoutTree([U("a"), U("b", ["a"]), U("c", ["a", "b"]), U("d", ["zzz"])]);
  const col = (id: string) => lay.nodes.find((n) => n.id === id)!.col;
  assertEquals([col("a"), col("b"), col("c"), col("d")], [0, 1, 2, 0]); // c après b, d n'a pas de vrai prérequis
  const cercle = layoutTree([U("a", ["b"]), U("b", ["a"])]);
  assertEquals(cercle.nodes.length, 2);
  assert(cercle.cols >= 1 && cercle.cols <= 2);
  assertEquals(layoutTree([]), { nodes: [], links: [], cols: 0, rows: 0 });
  // un enfant se met en face de son parent
  const e = layoutTree([U("a"), U("b"), U("c", ["b"])]);
  assertEquals(e.nodes.find((n) => n.id === "c")!.row, e.nodes.find((n) => n.id === "b")!.row);
});

Deno.test("cartes : découverte, en cours, possible, bloquée, avec la raison et ce qui manque", () => {
  const say_ = (c: string, v?: Record<string, string | number>) => say(rules, c, v);
  const s = newGame(rules);
  const hotte = rules.unlocks.find((u) => u.id === "hotte")!, pont = rules.unlocks.find((u) => u.id === "pont")!;
  let st = cardStatus(s, rules, hotte, say_);
  assertEquals([st.kind, st.canStart, st.missing], ["possible", true, [{ id: "tablet", n: 5 }]]);
  st = cardStatus(s, rules, pont, say_);
  assertEquals(st.kind, "blocked");
  assert(st.reason.includes("La hotte"), st.reason);
  // une recherche en cours : une autre peut prendre sa place, et ce qui a été donné est gardé
  const run = { ...s, research: { unlock: "hotte", fed: { tablet: 2 }, acc: 0.25 } };
  st = cardStatus(run, rules, hotte, say_);
  assertEquals(st.kind, "running");
  assert(st.progress > 0.4 && st.progress < 0.5, String(st.progress)); // (2 + 0,25) / 5 : acc est la part de la leçon en cours
  const grenier = rules.unlocks.find((u) => u.id === "grenier")!;
  const other = cardStatus(run, rules, grenier, say_);
  assertEquals([other.kind, other.canStart], ["possible", true]);
  assertEquals(cardStatus({ ...s, kept: { hotte: { tablet: 2 } } }, rules, hotte, say_).missing, [{ id: "tablet", n: 3 }]);
  assertEquals(cardStatus({ ...s, unlocks: ["hotte"] }, rules, hotte, say_).kind, "known");
  assertEquals(cardStatus({ ...s, unlocks: ["hotte"] }, rules, pont, say_).kind, "possible");
  assertEquals(runningProgress(s, rules), null);
  assertEquals(runningProgress(run, rules)?.name, "La hotte");
});

Deno.test("cartes : ce qu'elle débloque, et ce qu'elle ouvre ensuite", () => {
  const find = (id: string) => rules.unlocks.find((u) => u.id === id)!;
  const names = ["ironmine", "smelter_iron"].map((b) => rules.builds.find((x) => x.id === b)!.name);
  // (les effets neufs « ores », « fed », « houses »... sont montrés tels quels par unlockedBy : à rédiger côté fenêtre)
  assertEquals(unlockedBy(rules, find("mines")).slice(0, names.length), names);
  assert(unlockedBy(rules, find("hotte")).join().includes("16 cases"));
  assertEquals(opensNext(rules, "hotte").map((u) => u.id).sort(), ["brouette", "pont"]);
  // un effet inconnu est montré quand même
  assert(unlockedBy(rules, { ...find("hotte"), effects: { vol: 3 } as never }).includes("vol : 3"));
});

// ---------- histoire et livre ----------

Deno.test("histoire : cinq phrases d'ouverture dans le fichier de règles", () => {
  for (let i = 1; i <= 5; i++) assert((rules.texts[`story_${i}`] ?? "").length > 10, `story_${i}`);
});

Deno.test("livre : une trouvaille s'inscrit une fois, par monde ; un id inconnu ou un texte abîmé est laissé de côté", () => {
  const s = store();
  assertEquals(foundIds(s, "m1"), []);
  assertEquals(markFound(s, "m1", TROUVAILLES[0].id), true);
  assertEquals(markFound(s, "m1", TROUVAILLES[0].id), false);
  assertEquals(markFound(s, "m1", "n_existe_pas"), false);
  assertEquals(foundIds(s, "m1"), [TROUVAILLES[0].id]);
  assertEquals(foundIds(s, "m2"), []);
  s.data.set("zeoiso-livre-m3", "pas du json");
  assertEquals(foundIds(s, "m3"), []);
  s.data.set("zeoiso-livre-m4", JSON.stringify([TROUVAILLES[1].id, 5, "inconnu", TROUVAILLES[1].id]));
  assertEquals(foundIds(s, "m4"), [TROUVAILLES[1].id]);
  assertEquals(TROUVAILLES.length, 12);
  assertEquals(new Set(TROUVAILLES.map((t) => t.id)).size, 12);
});

Deno.test("menus: a text that names a key keeps its numbers", () => {
  assertEquals(keyText("ui_site", "", { n: 40 }), "Tiens le clic sur le chantier pour bâtir (40 %)");
});
