/** The tab "Habitants", the beds of a home in its window, "Démolir", and the alerts of the inhabitants. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { reduce } from "../../../libs/engine/game/state.ts";
import type { Action, GameState } from "../../../libs/engine/game/types.ts";
import { readOldHousesText } from "../../../libs/engine/game/tests/oldHouses.ts";
import { alertsOf } from "../../../libs/web/gameUi/alerts.ts";
import { homeRows, homeView, takeDownRow } from "../../../libs/web/gameUi/build/homeRows.ts";
import { buildingClick } from "../../../libs/web/gameUi/build/buildingClicks.ts";
import { growthLine } from "../../../libs/web/gameUi/growthText.ts";
import { say as sayOf } from "../../../libs/engine/game/rules.ts";
import { isoRules } from "../web/js/play/isoRules.ts";
import { filterPeople, groupPeople, peopleOf, peopleTop, workOf } from "../web/js/ui/town/peopleModel.ts";
import { peopleTab } from "../web/js/ui/town/peopleTab.ts";
import { MORE_NAMES, pickName, shownNames } from "../../../libs/engine/game/townNames.ts";
import { El, page } from "./stand_in_page.ts";
import { keptVillage } from "./kept_village.ts";

const rules = isoRules(checkRules(JSON.parse(await readOldHousesText())).rules);
const say = (code: string, vars?: Record<string, string | number>) => sayOf(rules, code, vars);

Deno.test("the top: people, beds, the next arrival or what stops it", () => {
  const s = keptVillage(), t = peopleTop(s, rules);
  assertEquals([t.people, t.beds, t.freeBeds], [22, 38, 19]);
  // the home over its beds in the kept game: its people move first
  assertEquals(t.growth, "3 habitants changent de maison d'abord");
  assertEquals(t.gauges.map((g) => g.id), ["food", "sleep", "seats"]);
  assert(/en réserve, [\d,]+ jours? \(/.test(t.gauges[0].text), t.gauges[0].text);
  const beds = new Map(s.placed.map((p) => [p.id, homeView(s, rules, p)?.all ?? 0]));
  const lodged = s.citizens.filter((z) => z.home !== null && beds.get(z.home)! > 0 && (beds.set(z.home, beds.get(z.home)! - 1), true));
  const cold = { ...s, citizens: lodged, placed: s.placed.filter((p) => !["totem", "campfire", "hearth"].includes(p.build) && !p.build.includes("hearth~")) };
  assertEquals(growthLine(cold, rules).text.split(" : ")[0], "Aucun feu");
  assert(/^Prochain habitant dans \d+ (s|min)$/.test(growthLine({ ...s, citizens: lodged }, rules).text), growthLine({ ...s, citizens: lodged }, rules).text);
  const full = { ...s, citizens: Array.from({ length: 38 }, (_, i) => ({ ...s.citizens[i % 22], id: 500 + i })) };
  full.citizens.forEach((z, i) => z.home = s.placed.filter((p) => homeView(s, rules, p)).flatMap((p) => Array(homeView(s, rules, p)!.all).fill(p.id))[i]);
  assertEquals(growthLine(full, rules).text, "38 lits, 38 habitants : bâtis ou agrandis une maison");
});

Deno.test("the work: every place once, grouped by building, the crew of each; the people: one line each", () => {
  const s = keptVillage(), w = workOf(s, rules, say), list = peopleOf(s, rules, say);
  assertEquals(w.now, s.citizens.filter((z) => z.job !== null && !z.stuck).length);
  assertEquals(w.open, w.places - w.now);
  assert(w.groups.some((g) => g.def.grows && g.rows.length > 1), "a composed building shows its trades");
  assertEquals(w.groups.map((g) => g.short), w.groups.map((g) => g.short).sort((a, b) => b - a));
  assertEquals(list.length, 22);
  assert(list.every((p) => p.doing && p.trade && p.home));
  assertEquals(filterPeople(list, "free").length, s.citizens.filter((z) => z.job === null).length);
});

Deno.test("the tab: a line for each, − and + set the crew, a click looks, the elements stay, once a second at most", () => {
  page();
  let s = keptVillage(), now = 0;
  const looks: number[] = [], tab = peopleTab(() => now);
  const act = (a: Action) => (s = reduce(s, a, rules).state, "");
  const draw = () => tab.body({ rules, get state() { return s; }, act, look: (x: number) => looks.push(x) } as never, draw, () => {})[0] as unknown as El;
  const root = draw(), all = () => root.all();
  const men = () => all().filter((e) => e.dataset.man);
  assertEquals(men().length, 22);
  const first = men()[0], groups = () => all().filter((e) => e.dataset.group).map((e) => e.dataset.group), before = groups();
  (first as unknown as { onclick(): void }).onclick();
  assertEquals(looks.length, 1);
  const less = all().find((e) => /^crew:\d+:-1$/.test(e.dataset.k ?? "") && !e.disabled)!, id = Number(less.dataset.k.split(":")[1]);
  const had = workOf(s, rules, say).groups.flatMap((g) => g.rows).find((r) => r.id === id)!.wanted;
  (less as unknown as { onclick(): void }).onclick();
  assertEquals(s.placed.find((p) => p.id === id)!.conf?.crew, had - 1);
  assertEquals([men()[0] === first, groups()], [true, before]);
  // less than a second later: nothing is read again
  s = { ...s, citizens: s.citizens.slice(0, 5) };
  now += 300;
  draw();
  assertEquals(men().length, 22);
  now += 1000;
  draw();
  assertEquals(men().length, 5);
  (all().find((e) => e.dataset.who === "free") as unknown as { onclick(): void }).onclick();
  assertEquals(men().length, s.citizens.filter((z) => z.job === null).length);
});

Deno.test("200 people: the tab is quick to draw", () => {
  page();
  const s = keptVillage(), people = Array.from({ length: 200 }, (_, i) => ({ ...s.citizens[i % 22], id: 9000 + i, name: `N${i}` }));
  let now = 0;
  const tab = peopleTab(() => now), host = { rules, state: { ...s, citizens: people }, act: () => "", look() {} };
  tab.body(host as never, () => {}, () => {});
  const at = performance.now();
  for (let i = 0; i < 10; i++) now += 1000, tab.body(host as never, () => {}, () => {});
  const each = (performance.now() - at) / 10;
  console.log(`   ${each.toFixed(1)} ms for one look at 200 people`);
  assert(each < 60, `${each} ms`);
});

Deno.test("a home: its beds are closed by the same control as the workers; it says who would leave; empty, it comes down", () => {
  page();
  let s = keptVillage();
  const home = s.placed.find((p) => p.build === "grow_home2")!, v = homeView(s, rules, home)!;
  assert(v.living > 0 && v.open === v.all);
  const rows = () => homeRows(s, rules, home).map((e) => e as unknown as El), buttons = () => rows().flatMap((e) => e.all()).filter((e) => e.dataset.beds !== undefined);
  assertEquals(buttons().map((b) => [b.dataset.beds, b.disabled]), [[String(v.all - 1), false], [String(v.all + 1), true], ["0", false]]);
  const button = () => (takeDownRow(s, rules, home, () => {})[0] as unknown as El).all().find((e) => e.dataset.down)!;
  assertEquals(button().disabled, true);
  // nowhere else to sleep: the window says how many would go, before
  const alone = { ...s, placed: s.placed.filter((p) => p.id === home.id || !homeView(s, rules, p)), citizens: s.citizens.filter((z) => z.home === home.id) };
  assert(/^\d+ n'auront pas de lit et finiront par partir$/.test(homeView(alone, rules, home)!.empty), homeView(alone, rules, home)!.empty);
  const set = (id: number, conf: object) => (s = reduce(s, { type: "configure", id, set: conf } as Action, rules).state);
  buildingClick(s, rules, home.id, { beds: "0" }, false, false, { set, take() {}, deposit() {} });
  assertEquals(s.placed.find((p) => p.id === home.id)!.conf, { beds: 0 });
});

Deno.test("the alerts: free beds without a fire for a minute, people without a home; each once", () => {
  const s = keptVillage();
  const codes = (q: GameState) => alertsOf(q, rules, say).map((a) => a.code);
  assert(!codes(s).includes("no_fire") && !codes(s).includes("homeless"));
  const cold: GameState = { ...s, time: s.time + 100, noFire: s.time, placed: s.placed.filter((p) => !["totem", "campfire", "hearth"].includes(p.build) && !p.build.includes("hearth~")) };
  assert(codes(cold).includes("no_fire"));
  const out: GameState = { ...s, citizens: s.citizens.map((z, i) => i < 3 ? { ...z, homeless: s.time } : z) };
  assertEquals(alertsOf(out, rules, say, { all: true }).find((a) => a.code === "homeless")?.text, "3 habitants sans maison : bâtis ou agrandis, le premier part dans 12 min");
});

Deno.test("names: a free one while there is one; namesakes are told apart, the same each time", () => {
  assert(new Set(MORE_NAMES).size === MORE_NAMES.length && MORE_NAMES.length >= 110, String(MORE_NAMES.length));
  assertEquals(pickName(["Ama", "Bran"], ["Ama"], 0.9), "Bran");
  assert(MORE_NAMES.includes(pickName(["Ama"], ["Ama"], 0.5)));
  assertEquals(pickName(["Ama"], ["Ama", ...MORE_NAMES], 0.5), "Ama");
  assertEquals([...shownNames([{ id: 9, name: "Bran" }, { id: 2, name: "Bran" }, { id: 4, name: "Ama" }])], [[2, "Bran"], [4, "Ama"], [9, "Bran II"]]);
  const s = keptVillage(), names = peopleOf(s, rules, say).map((p) => p.name);
  assertEquals(new Set(names).size, names.length);
  assertEquals(peopleOf(keptVillage(), rules, say).map((p) => p.name), names);
});

Deno.test("the people stopped for one reason come together and first, those who are fine last", () => {
  const groups = groupPeople(peopleOf(keptVillage(), rules, say)), rank = groups.map((g) => Number(g.key.split(":")[0]));
  assertEquals(rank, [...rank].sort());
  assertEquals(groups.reduce((n, g) => n + g.people.length, 0), 22);
  assert(groups.every((g) => g.people.every((p) => !p.stop || p.stop === g.title)));
});

Deno.test("who lives where: the kinds and what they give, the crew of the right age, the exchange, the beds of a home", () => {
  page();
  let s = reduce(keptVillage(), { type: "tick", dt: 1 }, rules).state;
  const [k] = peopleTop(s, rules).kinds;
  assertEquals([k.text, k.lacks, k.bonus], ["22 villageois", [], "+15 % aux métiers de l'âge 1 et de l'âge 2"]);
  const list = peopleOf(s, rules, say), rows = workOf(s, rules, say).groups.flatMap((g) => g.rows);
  assert(list.every((p) => p.kind === "villageois"));
  const faster = list.find((p) => p.bonusWhy.includes("logement du même âge"))!;
  assert(/^\+\d+ %$/.test(faster.bonus), faster.bonus);
  assert(rows.every((r) => r.fit <= r.now));
  const place = rows.find((r) => r.better)!;
  assert(place, "somebody would do better somewhere");
  const jobs = (q: GameState) => q.citizens.map((z) => z.job).sort((a, b) => (a ?? 0) - (b ?? 0));
  const r = reduce(s, { type: "bestCrew", id: place.id }, rules);
  assertEquals([jobs(r.state), workOf(r.state, rules, say).groups.flatMap((g) => g.rows).find((q) => q.id === place.id)!.fit > place.fit], [jobs(s), true]);
  // a house of two kinds of pieces says both, and whose beds are closed first
  const home = s.placed.find((p) => p.build === "grow_home2")!;
  s = { ...s, placed: s.placed.map((p) => p === home ? { ...p, build: "grow_colombage", grow: { ...p.grow!, done: [{ kind: "stone", n: 1 }] } } : p) };
  const text = homeRows(s, rules, s.placed.find((p) => p.id === home.id)!).map((e) => (e as unknown as El).textContent).join("|");
  assert(text.includes("lits d'artisans : +15 % aux métiers de l'âge 3 quand") && text.includes("5 lits de citadins : +15 % aux métiers de l'âge 4") && text.includes("Les lits d'artisans se ferment d'abord."), text);
});
