/** "Parties et maire": the tabs, the game chosen (both kept in the address), and the watch of the test in hand. */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { byId, h } from "../../../libs/web/dom.ts";
import type { Guide } from "../analysis/mayorGuide.ts";
import type { GameView, Observation } from "../analysis/types.ts";
import type { SaveRow } from "../server/saves.ts";
import { get, post } from "./api.ts";
import { type Council, conseilPage } from "./conseil.ts";
import { mairePage } from "./maire.ts";
import { partiePage } from "./partie.ts";
import { rapportPage } from "./rapport.ts";
import { type TestsState, testsPage } from "./tests.ts";

const TABS = [["partie", "Partie"], ["maire", "Maire"], ["conseil", "Conseil"], ["tests", "Tests"], ["rapport", "Rapport"]] as const;

const query = new URLSearchParams(location.search);
let tab = query.get("onglet") ?? "partie", file = query.get("partie") ?? "";
let saves: SaveRow[] = [], game: GameView | null = null, observed: Observation | null = null, guide: Guide, council: Council, tests: TestsState;
let report: { path: string; text: string } | null = null, error = "";

const name = () => game?.name ?? "";

function draw() {
  history.replaceState(null, "", `?onglet=${tab}&partie=${file}`);
  byId("pages").replaceChildren(...TABS.map(([id, label]) => {
    const a = h("a", { href: `?onglet=${id}&partie=${file}`, class: id === tab ? "on" : "" }, label);
    a.addEventListener("click", (e) => (e.preventDefault(), tab = id, error = "", draw()));
    return a;
  }));
  const page = byId("page");
  const opened = new Set([...page.querySelectorAll<HTMLDetailsElement>("details[open]")].map((d) => d.dataset.run));
  const y = scrollY;
  const body = tab === "maire" ? mairePage(guide, observed, name(), tests.running?.title ?? "", () => run("observe", 0))
    : tab === "conseil" ? conseilPage(council)
    : tab === "tests" ? testsPage(tests, name(), run, stop)
    : tab === "rapport" ? rapportPage(name(), report, make)
    : partiePage(saves, file, game, open);
  page.replaceChildren(...error ? [h("p", { class: "erreur" }, error)] : [], ...body);
  for (const d of page.querySelectorAll<HTMLDetailsElement>("details[data-run]")) d.open = opened.has(d.dataset.run);
  scrollTo(0, y);
}

/** Does this and draws; what fails is said at the top of the page. */
async function attempt(work: () => Promise<unknown>) {
  error = "";
  try {
    await work();
  } catch (e) {
    error = (e as Error).message;
  }
  draw();
}

const open = (to: string) => attempt(async () => {
  file = to;
  byId<HTMLSelectElement>("game").value = to;
  report = null;
  game = observed = null;
  if (!to) return;
  [game, observed] = await Promise.all([get<GameView>(`game?save=${to}`), get<Observation | null>(`observation?save=${to}`)]);
});

let watching = false;
/** Looks at the test in hand every second, until it ends. */
async function watch() {
  if (watching) return;
  watching = true;
  while (tests.running) {
    await new Promise((ok) => setTimeout(ok, 1000));
    tests = await get<TestsState>("tests");
    if (!tests.running && file) observed = await get<Observation | null>(`observation?save=${file}`);
    if (tab === "tests" || !tests.running) draw();
  }
  watching = false;
}

const run = (kind: string, amount: number) => attempt(async () => {
  await post("tests/start", { kind, save: file, amount });
  tests = await get<TestsState>("tests");
  watch();
});
const stop = () => attempt(async () => {
  await post("tests/stop");
  tests = await get<TestsState>("tests");
});
const make = () => attempt(async () => report = await post("report", { save: file }));

mountAppNav("game-mayor");
await attempt(async () => {
  [saves, guide, council, tests] = await Promise.all([get<SaveRow[]>("games"), get<Guide>("guide"), get<Council>("council"), get<TestsState>("tests")]);
  const pick = byId<HTMLSelectElement>("game");
  pick.replaceChildren(h("option", { value: "" }, "aucune"), ...saves.map((s) => h("option", { value: s.file }, s.name)));
  pick.addEventListener("change", () => open(pick.value));
  await open(saves.some((s) => s.file === file) ? file : saves[0]?.file ?? "");
  watch();
});
