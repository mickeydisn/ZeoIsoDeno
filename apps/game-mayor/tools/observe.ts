/**
 * The mayor put before a copy of a saved game: it plays a short time in memory and tells what it knows, wants and does.
 * Nothing is written in iso-saves/.
 *
 *   deno run -A --no-lock --no-check apps/game-mayor/tools/observe.ts <save file name> [--minutes=1] [--out=<file.json>]
 */
import { said as why } from "../../../libs/engine/game/mayor/know/aside.ts";
import { Brain } from "../../../libs/engine/game/mayor/brain.ts";
import { SAYS } from "../../../libs/engine/game/mayor/lever/means.ts";
import { Player } from "../../../libs/server/play/player.ts";
import { playthrough } from "../../../libs/server/play/playthrough.ts";
import { KIND } from "../../../libs/server/play/mayorBook.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { WISHERS } from "../../../libs/engine/game/mayor/wish/list.ts";
import { WISH_WORDS } from "../analysis/mayorGuide.ts";
import type { Action, GameState } from "../../../libs/engine/game/types.ts";
import type { Observation } from "../analysis/types.ts";
import { namesOf } from "../analysis/readGame.ts";
import { checkpointFrom, readSaveFile } from "../server/saves.ts";

/** A simple look: no minutes asked, one round of thought. */
const QUICK = 0;
/** Real seconds each kind of wish takes to be thought of: a slow one holds the whole mayor. */
const spent = new Map<string, number>();
WISHERS.forEach((wisher, i) => WISHERS[i] = function* (round) {
  const t = performance.now(), found = [...wisher(round)];
  spent.set(wisher.name, (spent.get(wisher.name) ?? 0) + (performance.now() - t) / 1000);
  yield* found;
});

const [file, ...rest] = Deno.args, o = Object.fromEntries(rest.map((a) => a.replace(/^--/, "").split("=")));
const minutes = Math.min(120, Number(o.minutes ?? QUICK));
const save = await readSaveFile(file), rules = await playRules(), name = namesOf(rules);
console.log(`Lecture de ${save.name}, terrain ${save.land}`);
const world = realWorld(rules, undefined, undefined, save.land);
console.log("Terrain prêt. Le maire regarde la ville...");
const numbers = (s: GameState) => ({ âge: s.age, habitants: s.citizens.length, bâtiments: s.placed.filter((q) => q.built).length, recherches: s.unlocks.length, quêtes: s.done.length, "sans métier": s.citizens.filter((z) => z.job === null).length, affamés: s.citizens.filter((z) => z.why?.code === "hungry").length });

const log: Action[] = [];
let before: Record<string, number> | undefined, start = 0, said = 0, choices: Observation["choices"] = [], last = 0;
const collect = (brain: Brain) => {
  choices = [...choices, ...brain.choices.filter((c) => c.at > last)].slice(-150);
  last = choices.at(-1)?.at ?? last;
};

/** Until the mayor has weighed its wishes once: the game barely moves. */
function glance() {
  const from = checkpointFrom(save), player = new Player(rules, world), brain = new Brain(player);
  [player.s, player.pos, player.log] = [save.state, from.pos, log];
  before = numbers(player.s);
  const work = brain.step();
  for (let next = work.next(); !next.done && !brain.wished().length; next = work.next()) {
    const seconds = next.value;
    player.run((function* () {
      yield seconds;
    })());
  }
  return { result: "un tour de réflexion", brain, player };
}

const play = () => playthrough(rules, world, {
  from: checkpointFrom(save), minutes, lastAge: 9, log,
  onStep: (p, brain) => {
    if (!before) [before, start] = [numbers(p.s), p.s.time];
    collect(brain);
    if (p.s.time - start >= said) {
      console.log(`Jeu : ${((p.s.time - start) / 60).toFixed(1)} / ${minutes} min ; manque : ${brain.lack || "rien"}`);
      said += 60;
    }
  },
});
const run = minutes === QUICK ? glance() : play();
const { brain, player } = run, s = player.s, look = brain.outlook, note = brain.daily.note;
collect(brain);
/** Its words name things by their ids: the player reads their names. */
const PHRASES: [RegExp, string][] = [[/^late /, "en retard : "], [/^food$/, "nourriture"], [/^beds$/, "lits"], [/^nursery for /, "pépinière pour "], [/^posts for the train$/, "postes pour le train"], [/ \(for /, " (pour "]];
const words = (text: string) => {
  const cause = /\(([a-z_]+)\)$/.exec(text)?.[1], said = cause && cause in SAYS ? text.replace(`(${cause})`, `[${cause}]`) : text;
  const named = PHRASES.reduce((t, [from, to]) => t.replace(from, to), said).replace(/(?<![\p{L}[])[a-z][a-z0-9_]*(?:\.[a-z0-9_~]+)?(?![\p{L}\]])/gu, (w) => name(w));
  return cause && cause in SAYS ? named.replace(`[${cause}]`, `: ${SAYS[cause as keyof typeof SAYS]}`) : named;
};
const building = (id: unknown) => {
  const q = s.placed.find((x) => x.id === id);
  return q ? `${name(q.build)} n°${id}` : "";
};
const DOES: Record<string, string> = { configure: "Régler", research: "Rechercher", growOrder: "Agrandir", work: "Travailler à la main", place: "Poser", path: "Tracer un chemin", harvest: "Récolter", deposit: "Déposer", withdraw: "Prendre", craft: "Fabriquer" };
const orders: Observation["orders"] = [];
let t = 0;
for (const a of log) {
  if (a.type === "tick") t += a.dt;
  else if (a.type !== "move") {
    const { type, ...more } = a as Action & Record<string, unknown>;
    const detail = type === "research" ? name(String(more.unlock)) : building(more.id) || words(JSON.stringify(more).slice(0, 80));
    const text = `${DOES[type] ?? type} ${detail}`, prior = orders.at(-1);
    if (prior?.text !== text) orders.push({ t: Math.round(t), text });
  }
}
const out: Observation = {
  file, at: new Date().toISOString().slice(0, 16).replace("T", " "), minutes, result: run.result, lack: words(brain.lack),
  wishes: brain.wished().map((w) => ({ ...w, why: words(w.why), item: w.item && name(w.item) })),
  choices: choices.map((c) => ({ ...c, why: words(c.why), what: words(c.what), lack: c.lack && words(c.lack), over: c.over?.map((x) => ({ ...x, why: words(x.why) })) })),
  orders: orders.slice(-200),
  refusals: [...player.refusals].map(([text, n]) => ({ text, n })).sort((a, b) => b.n - a.n),
  thinking: [...spent].filter(([, s]) => s >= 0.5).sort((a, b) => b[1] - a[1]).map(([who, s]) => ({ who: WISH_WORDS[who]?.[0] ?? who, seconds: Math.round(s) })),
  unsure: Object.values(note.unsure).map((a) => `${words(a.wish)} : ${why(a)}`),
  needs: note.needs.map((n) => `${KIND[n.kind]} ${n.item ? name(n.item) : ""} ${(100 * n.share).toFixed(1)} %`.replace("  ", " ")),
  outlook: look && {
    best: look.best, minutes: look.minutes, path: look.path.map(name),
    links: look.links.slice(0, 20).map((l) => ({ item: name(l.item), need: Math.round(l.need), have: Math.round(l.have), minutes: l.minutes, cause: SAYS[l.cause], by: l.by && name(l.by) })),
  },
  before: before ?? numbers(s), after: numbers(s),
};
if (o.out) Deno.writeTextFileSync(o.out, JSON.stringify(out));
console.log(`Résultat : ${run.result}. Réflexion lente : ${out.thinking!.map((x) => `${x.who} ${x.seconds} s`).join(", ") || "non"}. Manque : ${out.lack || "rien"}. ${out.orders.length} ordres, ${out.refusals.length} sortes de refus.`);
console.log(`Avant : ${JSON.stringify(out.before)}\nAprès : ${JSON.stringify(out.after)}`);
