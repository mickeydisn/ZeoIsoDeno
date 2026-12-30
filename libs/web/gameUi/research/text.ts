/** The sentences about research that several windows say: why it waits, where a material comes from, the monument. */
import type { AgeGoal, NeededItem } from "@iso-engine/game/goals/ageGoal.ts";
import type { ResearchWait } from "@iso-engine/game/research/researchWait.ts";
import { inQuarter, quarterSays } from "@iso-engine/game/quarters/open.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

/** The research window, on this research (menus.ts listens). */
export const showResearch = (id?: string): void => void globalThis.dispatchEvent(new CustomEvent("zeoiso-research", { detail: id }));

/** The window of the quarter that holds this monument (the page listens). */
export const showMonument = (build: string): void => void globalThis.dispatchEvent(new CustomEvent("zeoiso-monument", { detail: build }));

const low = (t: string) => t.toLowerCase();
export const time = (s: number): string => s < 60 ? `${s} s` : `${Math.ceil(s / 60)} min`;

/** What to say of the research running, and whether something is to be done. */
export function waitText(w: ResearchWait, relay = "pose un relais"): { text: string; bad: boolean } {
  const what = low(w.colours.find((c) => c.id === w.item)!.name), bad = (text: string) => ({ text, bad: true });
  switch (w.code) {
    case "runs": {
      const who = w.school === "work" ? "" : w.school === "empty" ? " Personne à l'étude : tu enseignes seul, depuis ton sac." : " Pas de lieu de savoir : tu enseignes depuis ton sac.";
      return { text: `Elle avance : encore ${time(w.seconds!)}.${who}`, bad: false };
    }
    case "coming": return { text: `Les porteurs apportent : ${what}.`, bad: false };
    case "to_come": return { text: `Les porteurs vont apporter : ${what}.`, bad: false };
    case "none": return bad(`Nulle part : ${what} (il en faut ${w.n}). Fabrique-en.`);
    case "no_school": return bad(`Pas de lieu de savoir. À prendre dans ton sac : ${what}. Tu enseignes toi-même.`);
    case "nobody": return bad("Personne à l'étude : mets-y quelqu'un.");
    case "off": return bad("L'étude est arrêtée : rallume-la.");
    case "no_carrier": return bad(`Aucun porteur : ${relay}, avec un chemin vers le lieu de savoir.`);
    case "no_path_school": return bad(`Aucun porteur n'arrive au lieu de savoir : ${relay}, avec un chemin vers lui.`);
    case "no_path_source": return bad(`Trace un chemin de la réserve au lieu de savoir : ${what}.`);
  }
}

/** What brings porters: the part of a composed building when the player has one, or a relay. */
export function relayWords(s: GameState, rules: Rules): string | undefined {
  const q = inQuarter(s, rules, "relay");
  return q ? quarterSays(q) : undefined;
}

/** Where a missing material comes from. */
export function fromText(i: NeededItem): string {
  const f = i.from;
  const source = !f ? "" : f.kind === "made" ? f.name : f.kind === "recipe" ? `à fabriquer : ${f.name}` : f.kind === "bag" ? "à fabriquer dans ton sac" : "à ramasser";
  return [source, i.far ? `${i.far} en réserve trop loin` : ""].filter(Boolean).join(" · ");
}

/** Why the button is off, or what to know before pressing it. */
export function placeText(g: AgeGoal): string {
  const m = g.monument, why = m.place.why;
  if (m.state === "done") return `Monument bâti : ${m.name}.`;
  if (m.stage) return `Monument posé : étape ${m.stage.n} / ${m.stage.of}, ${Math.floor(m.stage.progress * 100)} %.${m.stage.waiting ? " Il attend ses matériaux." : " Bâtis-le."}`;
  if (why?.code === "closed") return "Fais d'abord la recherche qui l'ouvre.";
  if (why?.code === "near") return `Pose d'abord : ${m.near!.name}.`;
  if (why?.code === "bag") return `Pour le poser, dans ton sac : ${why.item} ${why.have} / ${why.need}.`;
  return m.near ? `À poser près de : ${m.near.name} (${m.near.radius} cases au plus).` : "";
}
