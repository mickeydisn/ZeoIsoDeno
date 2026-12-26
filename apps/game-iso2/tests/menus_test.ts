/**
 * Les parties pures des écrans du jeu : paramètres (gardés, réparés), touches et doublons,
 * placement de l'arbre des recherches, état des cartes, Livre de la civilisation.
 *
 *   deno test -A apps/game-iso2/tests/menus_test.ts
 */
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { say } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { Rules, UnlockDef } from "@iso-engine/game/types.ts";
import {
  ACTIONS, defaultKeys, defaultSettings, duplicates, keyLabel, actionOf, capture, refusal, keyWarnings, loadSettings, normalizeSettings, PRESETS, QUALITIES,
  saveSettings, SETTINGS_KEY, type SettingsStore,
} from "../../../libs/web/gameUi/settings.ts";
import { keyText } from "../../../libs/web/gameUi/keyTexts.ts";
import { ageOf, ancestorsOf, boxOf, partWait, cardStatus, directParents, layoutTree, opensNext, parentsOf, placeTree, runningProgress, unlockedBy } from "../../../libs/web/gameUi/researchTree.ts";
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

Deno.test("menus: no key is written by hand in the shared game controls and menus", async () => {
  const ui = "../../../libs/web/gameUi/";
  for (const f of [...["controller", "controls", "commands", "input", "hand"].map((n) => `${ui}play/${n}.ts`), `${ui}menus.ts`, ...[...Deno.readDirSync(new URL(`${ui}menus/`, import.meta.url))].map((e) => `${ui}menus/${e.name}`), `${ui}hud.ts`, `${ui}tutorialView.ts`]) {
    const text = await Deno.readTextFile(new URL(f, import.meta.url));
    const found = text.match(/["'](Key[A-Z]|Digit\d|Space|Escape|Shift(Left|Right))["']|e\.key\b[^\n]*===(?![^\n]*"Escape")|Digit\(/g);
    assertEquals(found, null, f);
  }
});
const U = (id: string, needs?: string[], extra: Partial<UnlockDef> = {}): UnlockDef => ({ id, name: id, text: "", cost: [], seconds: 1, effects: {}, needs, ...extra });
const CROSSINGS = 4;
const tree = (unlocks: UnlockDef[], builds: unknown[] = []) => layoutTree({ unlocks, builds } as unknown as Rules);

const SIZES = { w: 104, h: 144, gx: 32, gy: 48, title: 30 };
/** The straight pieces of a path. */
function segments(d: string) {
  const out: { x1: number; y1: number; x2: number; y2: number }[] = [];
  let x = 0, y = 0;
  for (const [, c, a, b] of d.matchAll(/([MVH])([\d.-]+)(?:,([\d.-]+))?/g)) {
    const nx = c === "V" ? x : +a, ny = c === "H" ? y : c === "M" ? +b : +a;
    if (c !== "M") out.push({ x1: Math.min(x, nx), y1: Math.min(y, ny), x2: Math.max(x, nx), y2: Math.max(y, ny) });
    x = nx, y = ny;
  }
  return out;
}

Deno.test("arbre : from top to bottom, a band per age, each research drawn once (real rules)", () => {
  const lay = layoutTree(rules);
  const at = (id: string) => lay.nodes.find((n) => n.id === id)!;
  assertEquals(lay.nodes.filter((n) => !n.build).map((n) => n.id).sort(), rules.unlocks.map((u) => u.id).sort());
  // an age is above the next; a drawn line goes down or to the right (a tie the zones turn round is a tag)
  for (const l of lay.links) assert(at(l.from).age <= at(l.to).age, `${l.from} avant ${l.to}`);
  for (const l of placeTree(lay, SIZES).paths.filter((p) => !p.tag)) {
    const a = at(l.from), b = at(l.to);
    assert(a.row < b.row || a.col < b.col, `${l.from} avant ${l.to}`);
  }
  for (const n of lay.nodes) {
    const b = lay.bands.find((x) => x.age === n.age)!;
    assert(n.row >= b.row && n.row < b.row + b.rows, n.id);
  }
});

Deno.test("arbre : cour_artisans holds the researches it asks for, with no link to the big one", () => {
  const u = rules.unlocks.find((x) => x.id === "cour_artisans")!;
  const lay = layoutTree(rules);
  const inside = lay.nodes.filter((n) => n.frame === u.id);
  assertEquals(inside.filter((n) => !n.build && n.id !== u.id).map((n) => n.id).sort(), ["bas_fourneau", "fosse_goudron", "four_briques", "mortier", "sentier_dame", "tissage"]);
  assertEquals(inside.filter((n) => n.build).map((n) => n.build), ["carpenter", "ropewalk", "stonecutter", "engraver"]);
  assertEquals(inside.find((n) => n.id === "four_briques")!.opens!.length, 1);
  // what they come after stands outside, each tied to the one inside
  for (const [from, to] of [["terre_cuite", "four_briques"], ["mines", "bas_fourneau"], ["goudron", "fosse_goudron"]]) {
    assertEquals(lay.nodes.find((n) => n.id === from)!.frame, undefined, from);
    assert(lay.links.some((l) => l.from === from && l.to === to), `${from} > ${to}`);
  }
  assertEquals(lay.links.filter((l) => l.to === u.id), []);
  assert(lay.links.some((l) => l.from === "charbon" && l.to === "mines"));
  assert(!lay.links.some((l) => l.from === "camp_recolte" && l.to === "camp_lin"));
});

Deno.test("arbre : unknown, circle, implied links and empty do not break", () => {
  const lay = tree([U("a"), U("b", ["a"]), U("c", ["a", "b"]), U("d", ["zzz"])]);
  assertEquals(lay.links, [{ from: "a", to: "b" }, { from: "b", to: "c" }]);
  assertEquals(lay.others.length, 1); // d
  assertEquals(tree([U("a", ["b"]), U("b", ["a"])]).nodes.length, 2);
  assertEquals(tree([]), { nodes: [], links: [], bands: [], frames: [], others: [], cols: 0, rows: 0 });
  // researches with no link stand side by side
  assertEquals(tree(Array.from({ length: 12 }, (_, i) => U(`u${i}`))).rows, 1);
});

Deno.test("arbre : no overlap, no link through a tile, few crossings (real rules)", () => {
  const at = placeTree(layoutTree(rules), SIZES);
  const all = [...at.pos];
  for (const [i, [a, p]] of all.entries()) {
    for (const [b, q] of all.slice(i + 1)) assert(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `${a} / ${b}`);
  }
  const lines = at.paths.map((l) => ({ ...l, s: segments(l.d) }));
  for (const l of lines) {
    for (const s of l.s) {
      for (const [id, p] of all) assert(!(s.x1 < p.x + p.w && s.x2 > p.x && s.y1 < p.y + p.h && s.y2 > p.y), `${l.from} > ${l.to} through ${id}`);
    }
  }
  // a frame is only gone through by a link with an end in it
  const lay = layoutTree(rules), frameOf = new Map(lay.nodes.map((n) => [n.id, n.frame]));
  for (const l of lines) {
    for (const f of at.frames.filter((f) => f.id !== frameOf.get(l.from) && f.id !== frameOf.get(l.to))) {
      for (const s of l.s) assert(!(s.x1 < f.x + f.w && s.x2 > f.x && s.y1 < f.y + f.h && s.y2 > f.y), `${l.from} > ${l.to} in the frame of ${f.id}`);
    }
  }
  assertEquals(at.paths.length, lay.links.length);
  let crossings = 0;
  for (const a of lines) {
    for (const b of lines) {
      if (a.from === b.from || a.tag || b.tag) continue;
      for (const v of a.s.filter((s) => s.x1 === s.x2)) crossings += b.s.filter((s) => s.y1 === s.y2 && s.x1 < v.x1 && s.x2 > v.x1 && v.y1 < s.y1 && v.y2 > s.y1).length;
    }
  }
  assert(crossings <= CROSSINGS, `${crossings} crossings`);
  // no two parents on the same track
  const drawn = lines.filter((l) => !l.tag);
  for (const a of drawn) {
    for (const b of drawn) {
      if (a.from === b.from) continue;
      for (const p of a.s) {
        for (const q of b.s) {
          assert(!(p.x1 === p.x2 && q.x1 === q.x2 && p.x1 === q.x1 && p.y1 < q.y2 && q.y1 < p.y2), `${a.from} / ${b.from}`);
          assert(!(p.y1 === p.y2 && q.y1 === q.y2 && p.y1 === q.y1 && p.x1 < q.x2 && q.x1 < p.x2), `${a.from} / ${b.from}`);
        }
      }
    }
  }
});

Deno.test("arbre : no dependency is lost, each is a line, a tag or said by its frame (real rules)", () => {
  const lay = layoutTree(rules), at = placeTree(lay, SIZES);
  const frameOf = new Map(lay.nodes.map((n) => [n.id, n.frame]));
  for (const u of rules.unlocks) {
    for (const p of directParents(rules, u)) assert(frameOf.get(p) === u.id || at.paths.some((l) => l.from === p && l.to === u.id), `${p} > ${u.id}`);
  }
});

Deno.test("arbre : nothing looks like it depends on what it does not (real rules)", () => {
  const lay = layoutTree(rules);
  const research = new Map(rules.unlocks.map((u) => [u.id, u]));
  const inside = (frame: string) => lay.nodes.filter((n) => n.frame === frame && !n.build).map((n) => n.id);
  const researches = (n: (typeof lay.nodes)[number]) => n.frame ? inside(n.frame) : [n.id];
  const over = (a: { col: number; w: number }, n: { col: number; span: number }) => n.col < a.col + a.w && a.col < n.col + n.span;
  // under a frame stands only what comes after it
  for (const f of lay.frames) {
    for (const n of lay.nodes.filter((n) => n.age === f.age && n.frame !== f.id && n.row >= f.row + f.rows && over({ col: f.col, w: f.cols }, n))) {
      assert(researches(n).some((id) => inside(f.id).some((x) => ancestorsOf(rules, research.get(id)!).has(x))), `${n.id} under the frame of ${f.id}`);
    }
  }
  // a tile right under a lone one is its child
  for (const a of lay.nodes.filter((n) => !n.frame)) {
    for (const n of lay.nodes.filter((n) => n.age === a.age && n.row === a.row + 1 && over({ col: a.col, w: a.span }, n))) {
      assert(researches(n).some((id) => directParents(rules, research.get(id)!).includes(a.id)), `${n.id} right under ${a.id}`);
    }
  }
});

Deno.test("arbre : three zones in an age: harvest on top, frames side by side, the rest at the right", () => {
  const lay = layoutTree(rules), at = (id: string) => lay.nodes.find((n) => n.id === id)!;
  for (const age of new Set(lay.frames.map((f) => f.age))) {
    const frames = lay.frames.filter((f) => f.age === age);
    assertEquals(new Set(frames.map((f) => f.row)).size, 1, `tops of age ${age}`);
    const right = Math.max(...frames.map((f) => f.col + f.cols));
    for (const side of lay.others.filter((o) => o.age === age)) assert(side.col >= right);
  }
  const yard = lay.frames.find((f) => f.id === "cour_artisans")!;
  for (const id of ["charbon", "terre_cuite", "mines", "goudron", "peche"]) assert(at(id).row < yard.row, id);
  for (const id of ["graines"]) assert(at(id).row < yard.row, id);
  // the ground tools are upgrades: in no frame, at the right of their age
  for (const id of ["grands_gestes", "jardins", "paysagistes"]) {
    const n = at(id);
    assert(!n.frame && n.col >= lay.others.find((o) => o.age === n.age)!.col, id);
  }
  // age 3: the harvest over the three frames, the upgrades and lone buildings at their right
  const three = lay.frames.filter((f) => f.age === 3);
  assertEquals(three.map((f) => f.id).sort(), ["grand_scriptorium", "maconnerie", "manufacture", "pan_de_bois"]);
  for (const id of ["cuivre", "cueillette_ble"]) assert(at(id).row < three[0].row && !at(id).frame, id);
  const beside = lay.others.find((o) => o.age === 3)!;
  for (const id of ["beffroi", "roue_eau"]) assert(at(id).col >= beside.col, id);
});

Deno.test("arbre : what a big building asks for (real rules)", () => {
  const box = (id: string) => boxOf(rules, rules.unlocks.find((u) => u.id === id)!)!;
  const ids = (id: string) => box(id).parts.map((p) => p.build.id);
  assertEquals(ids("camp_recolte"), ["gatherer", "stonepicker", "fibrepicker", "rootpicker", "hunter", "trapper", "flaxpicker"]);
  assertEquals(ids("camp_artisans"), ["slab", "hearth", "school"]);
  assertEquals(ids("cour_artisans"), ["carpenter", "ropewalk", "stonecutter", "engraver", "loom", "kiln", "grinder", "tarpit", "smelter_iron"]);
  // these name no single building: their pieces wait for their own researches
  assertEquals([ids("maconnerie"), ids("pan_de_bois")], [[], []]);
  assertEquals(ids("manufacture").length, 5);
  assertEquals([ids("charpente"), box("charpente").needs, box("charpente").group.map((u) => u.id)], [["cabane_a"], [], ["grande_cabane", "toits_goudron", "halle"]]);
  // the frames hold the researches they need, with no link to the big one
  const lay = layoutTree(rules), inside = (id: string) => lay.nodes.filter((n) => n.frame === id && !n.build && n.id !== id).map((n) => n.id).sort();
  assertEquals(inside("ferme"), ["bergerie", "cuisson", "ecurie", "elevage", "fumage", "moisson", "poulailler", "semailles"]);
  assertEquals(inside("charpente"), ["grande_cabane", "halle", "toits_goudron"]);
  assertEquals([inside("depot"), inside("greniers")], [["hotte", "pont"], ["brouette", "grenier", "lampes", "outils_fer"]]);
  assertEquals(lay.links.filter((l) => l.to === "ferme" || l.to === "charpente"), []);
  // the two houses of age 3, each with its improvements; a research stands in one frame only
  assertEquals(inside("pan_de_bois"), ["batisseurs", "colombages", "plan_quartier", "route_pavee"]);
  assertEquals(inside("maconnerie"), ["charrette", "entrepot", "grand_sac", "pont_pierre"]);
  for (const id of ["charrette", "pont_pierre"]) assert(lay.links.some((l) => l.from === "route_pavee" && l.to === id), id);
  const loom = box("cour_artisans").parts[4];
  assert(partWait({ ...newGame(rules), age: 2 }, loom).includes("recherche"));
  assertEquals(partWait({ ...newGame(rules), age: 2, unlocks: ["tissage"] }, loom), "");
});

Deno.test("arbre : the window and the engine agree on what can start, at every age", () => {
  const say_ = (c: string) => c;
  const known = rules.unlocks.map((u) => u.id);
  for (const age of [1, 2, 3, 5]) {
    for (const u of rules.unlocks.filter((x) => !x.auto)) {
      const s = { ...newGame(rules), age, unlocks: known.filter((id) => id !== u.id) };
      const can = reduce(s, { type: "research", unlock: u.id }, rules).events[0]?.type !== "refused";
      assertEquals(cardStatus(s, rules, u, say_).canStart, can, `${u.id} at age ${age}`);
      // one put aside with its pieces goes on whatever the age
      const kept = { ...s, kept: { [u.id]: { [u.cost[0].id]: 1 } } };
      if (ageOf(rules, u) > age && !u.needsBuilds) assertEquals(cardStatus(kept, rules, u, say_).canStart, true, u.id);
    }
  }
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
  const cuisson = rules.unlocks.find((u) => u.id === "camp_recolte")!; // of age 1, as the hotte
  const other = cardStatus(run, rules, cuisson, say_);
  assertEquals([other.kind, other.canStart], ["possible", true]);
  assertEquals(cardStatus({ ...s, kept: { hotte: { tablet: 2 } } }, rules, hotte, say_).missing, [{ id: "tablet", n: 3 }]);
  assertEquals(cardStatus({ ...s, unlocks: ["hotte"] }, rules, hotte, say_).kind, "known");
  assertEquals(cardStatus({ ...s, unlocks: ["hotte"] }, rules, pont, say_).kind, "possible");
  assertEquals(runningProgress(s, rules), null);
  assertEquals(runningProgress(run, rules)?.name, "La hotte");
});

Deno.test("cartes : ce qu'elle débloque, et ce qu'elle ouvre ensuite", () => {
  const find = (id: string) => rules.unlocks.find((u) => u.id === id)!;
  const names = ["ironmine"].map((b) => rules.builds.find((x) => x.id === b)!.name);
  // the bloomery is now opened by its own research, inside the craft yard
  assertEquals(unlockedBy(rules, find("bas_fourneau"))[0], rules.builds.find((x) => x.id === "smelter_iron")!.name);
  assert(unlockedBy(rules, find("mines")).some((t) => t.startsWith("Récolte : ")));
  // (les effets neufs « ores », « fed », « houses »... sont montrés tels quels par unlockedBy : à rédiger côté fenêtre)
  assertEquals(unlockedBy(rules, find("mines")).slice(0, names.length), names);
  assert(unlockedBy(rules, find("hotte")).join().includes("16 cases"));
  assertEquals(opensNext(rules, "hotte").map((u) => u.id).sort(), ["brouette", "grands_gestes", "pont"]);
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
