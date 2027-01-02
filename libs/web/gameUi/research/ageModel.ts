/**
 * The state of the current age as its component shows it: the steps (researches, materials, the monument) and the one
 * thing to do now. Drawn by ageProgress.ts, from the engine's `ageGoal`. Pure.
 */
import { ageGoal, type AgeGoal, type NeededItem, type NeededResearch } from "@iso-engine/game/goals/ageGoal.ts";
import { researchWait } from "@iso-engine/game/research/researchWait.ts";
import { availableBuilds, nameOf } from "@iso-engine/game/rules/lookup.ts";
import { stageLack } from "@iso-engine/game/sites/building.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { placeText, relayWords, waitText } from "./text.ts";

/** One click: open the window on a research, start it, queue it, or take a building in hand. */
export interface Act {
  do: "open" | "start" | "study" | "build" | "monument";
  id: string;
  label: string;
}

export interface Next {
  /** What to picture: a research, an item or a building. */
  pic: { research: string } | { item: string } | { build: string };
  title: string;
  sub: string;
  bad?: boolean;
  act?: Act;
}

export type Step = "on" | "run" | "";

export interface AgeView {
  goal: AgeGoal;
  title: string;
  name: string;
  steps: Step[];
  researches: { done: number; all: number };
  resources: { met: number; all: number };
  monument: string;
  next: Next;
}

/** Where a missing material's building stands: its research first, else place it, else it is built. */
export function makerOf(s: GameState, rules: Rules, i: NeededItem): { build: string; note: string; act: Act } | undefined {
  const id = i.from?.ref, b = id ? rules.builds.find((x) => x.id === id) : undefined;
  if (!b) return undefined;
  const open = availableBuilds(s, rules).some((x) => x.id === b.id), built = s.placed.some((p) => p.built && p.build === b.id);
  const gate = open ? undefined : rules.unlocks.find((u) => u.effects.builds?.includes(b.id) && !s.unlocks.includes(u.id));
  if (gate) return { build: b.id, note: "à chercher", act: { do: "open", id: gate.id, label: "Voir" } };
  if (!open) return undefined;
  return { build: b.id, note: built ? "déjà bâti" : "à poser", act: { do: "build", id: b.id, label: built ? "Voir" : "Poser" } };
}

/** Where a research on the way stands, in a few words. */
export function researchSays(r: NeededResearch): string {
  if (r.state === "done") return "connue";
  if (r.state === "running") return "en cours";
  if (r.state === "line") return `en file (${r.line})`;
  if (r.state === "startable") return "à lancer";
  const why = r.why!;
  return "age" in why ? `âge ${why.age}` : "auto" in why ? "vient toute seule" : `après : ${why.needs.join(", ")}`;
}

function nextThing(s: GameState, rules: Rules, g: AgeGoal): Next {
  const m = g.monument, pic = { build: m.id };
  if (m.state === "done") return { pic, title: `Bâti : ${m.name}`, sub: placeText(g) };
  const see: Act = { do: "monument", id: m.id, label: "Voir" };
  if (m.stage) return { pic, title: `Bâtir : ${m.name}`, sub: monumentSays(s, rules, g), ...(m.block ? { act: see } : {}) };
  const running = g.researches.find((r) => r.state === "running"), wait = researchWait(s, rules);
  if (running) {
    const w = wait ? waitText(wait, relayWords(s, rules)) : { text: "", bad: false };
    return { pic: { research: running.id }, title: `${w.bad ? "Débloquer" : "En cours"} : ${running.name}`, sub: w.text, bad: w.bad, act: { do: "open", id: running.id, label: "Voir" } };
  }
  const startable = g.researches.find((r) => r.state === "startable");
  if (startable) {
    // one already searched is not put aside: this one goes after it
    const act: Act = s.research ? { do: "study", id: startable.id, label: "Chercher ensuite" } : { do: "start", id: startable.id, label: "Chercher" };
    return { pic: { research: startable.id }, title: `Lancer : ${startable.name}`, sub: `Elle ouvre la suite vers ${m.name}.`, act };
  }
  const miss = g.resources.find((i) => i.have < i.need);
  if (miss) {
    const maker = makerOf(s, rules, miss);
    const by = !miss.from ? "" : miss.from.kind === "made" || miss.from.kind === "recipe" ? `Fait par : ${miss.from.name}` : miss.from.kind === "bag" ? "À fabriquer dans ton sac." : "À ramasser.";
    const far = miss.far ? ` ${miss.far} en réserve trop loin.` : "";
    return { pic: { item: miss.id }, title: `Produire : ${miss.name} ${miss.have} / ${miss.need}`, sub: by + far, ...(maker ? { act: maker.act } : {}) };
  }
  if (m.block) return { pic, title: `Commander : ${m.name}`, sub: monumentSays(s, rules, g), ...(m.block.id !== undefined ? { act: see } : {}) };
  return {
    pic,
    title: `Poser : ${m.name}`,
    sub: placeText(g) || "Tout est prêt.",
    ...(m.place.ok ? { act: { do: "build", id: m.id, label: "Poser" } } : {}),
  };
}

/** Where a monument stands: its stage and what it misses, or why it cannot be ordered yet. */
export function monumentSays(s: GameState, rules: Rules, g: AgeGoal): string {
  const m = g.monument, p = s.placed.find((q) => q.build === m.id);
  if (m.stage) {
    const lack = p ? stageLack(s, rules, p) : null;
    const short = [...(lack?.items ?? []).map((x) => `${nameOf(rules, x.id)} ×${x.n}`), ...(lack?.people ? [`${lack.people.need - lack.people.have} habitants`] : [])];
    return `Étape ${m.stage.n} sur ${m.stage.of}${short.length ? ` : il manque ${short.join(", ")}` : m.stage.waiting ? " : à payer" : " : en chantier"}.`;
  }
  if (!m.block) return placeText(g);
  const why = m.place.why;
  if (m.block.ordered) return "Commandé : les porteurs apportent les matériaux.";
  if (why?.code === "quarter") return `Bâtis d’abord « ${why.name} ».`;
  if (why?.code === "people") return `Il faut ${why.need} habitants : il y en a ${why.have}.`;
  return `C’est un bâtiment de « ${m.block.name} ».`;
}

export function ageView(s: GameState, rules: Rules): AgeView | null {
  const goal = ageGoal(s, rules);
  if (!goal) return null;
  const m = goal.monument;
  const done = goal.researches.filter((r) => r.state === "done").length, met = goal.resources.filter((i) => i.have >= i.need).length;
  return {
    goal,
    title: goal.age === null ? "La fin du voyage" : `Âge ${s.age} → Âge ${goal.age}`,
    name: goal.name.replace(/^Âge \d+ : /, "").replace(/^./, (c) => c.toUpperCase()),
    steps: [
      ...goal.researches.map((r): Step => r.state === "done" ? "on" : r.state === "running" ? "run" : ""),
      ...goal.resources.map((i): Step => i.have >= i.need ? "on" : ""),
      m.state === "done" ? "on" : "",
    ],
    researches: { done, all: goal.researches.length },
    resources: { met, all: goal.resources.length },
    monument: m.state === "done" ? "Bâti" : m.state === "placed" ? "En chantier" : m.state === "ready" ? m.block ? "À commander" : "Prêt à poser" : "Fermé",
    next: nextThing(s, rules, goal),
  };
}
