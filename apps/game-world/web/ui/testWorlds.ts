/** "Mondes de test": the games of the mayor's test rounds, by round, to open on the map like any save. Read only. */
import { h } from "../../../../libs/web/dom.ts";
import { byRound, gameLink, reportLink, roundName, worldFacts } from "../../../../libs/web/testWorlds.ts";
import type { LandWorlds } from "../../../../libs/server/play/testWorlds.ts";
import type { SaveSource } from "../saves/source.ts";

export interface TestWorlds {
  /** The world the address asks for. */
  wanted?: SaveSource;
  /** Another save is shown: none of these is marked. */
  clear(): void;
}

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`./api/${path}`), data = await r.json();
  if (!r.ok) throw new Error(data?.error ?? `erreur ${r.status}`);
  return data as T;
}

export async function mountTestWorlds(host: HTMLElement, open: (source: SaveSource) => void, address: string): Promise<TestWorlds> {
  const lands = await get<LandWorlds[]>("worlds").catch((e) => (console.warn("Mondes de test", e), [] as LandWorlds[]));
  const cards: HTMLElement[] = [];
  const clear = () => cards.forEach((c) => c.classList.remove("on"));
  let wanted: SaveSource | undefined;
  const card = (l: LandWorlds): HTMLElement => {
    const select = h("select", { attrs: { "aria-label": "Moment" } }, ...l.moments.map((m) => h("option", { value: m.id }, m.label)));
    const report = h("a", null, "Voir son rapport"), play = h("a", null, "Ouvrir dans le jeu"), box = h("div", { class: "test-world" });
    const source = (): SaveSource => {
      const id = select.value;
      clear();
      box.classList.add("on");
      return {
        id: `test:${id}`, game: "iso2", name: `${l.land} (test)`, date: null, facts: [],
        read: async () => ({ kind: "game", text: (await get<{ text: string }>(`worlds/save?id=${encodeURIComponent(id)}`)).text }),
      };
    };
    const asked = l.moments.find((m) => `test:${m.id}` === address);
    if (asked) select.value = asked.id;
    const link = () => (report.href = reportLink(select.value), play.href = gameLink(select.value));
    link();
    select.addEventListener("change", () => (link(), open(source())));
    box.append(h("button", { type: "button", onclick: () => open(source()) }, h("b", null, l.land), h("small", null, worldFacts(l))), h("div", null, select, report, play));
    cards.push(box);
    if (asked) wanted = source();
    return box;
  };
  if (lands.length) host.append(h("h2", null, "Mondes de test"), ...byRound(lands).flatMap((round) => [h("h3", null, roundName(round[0])), ...round.map(card)]));
  return { wanted, clear };
}
