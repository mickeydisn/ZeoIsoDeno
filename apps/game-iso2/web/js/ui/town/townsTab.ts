/// <reference lib="dom" />
/** The tab "Voisins": the camp and the other towns, and the people sent to them. */
import { sendPeopleRows, sendPeopleStamp } from "../../../../../../libs/web/gameUi/build/sendPeople.ts";
import { button, cols, plural, say, stack, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { Keeper, type Town } from "./common.ts";
import { townsView } from "./model.ts";
import type { TownTabDef } from "./tabs.ts";

export function townsTab(town: Town): TownTabDef {
  const keeper = new Keeper(), root = stack();

  function draw(): void {
    const host = town.host(), v = townsView(host.state, host.rules), send = sendPeopleRows(host, () => town.again());
    keeper.part(root, [v, send.map((e) => e.textContent), sendPeopleStamp(host)], () => {
      const place = (k: string, name: string, about: string, lack: string[], x: number, y: number) =>
        say(name, about + (lack.length ? ` · demande : ${lack.join(", ")} (liaison, carte M)` : ""), { actions: [button({ text: "Y aller", mini: true, data: { k }, press: () => host.look(x, y) })] });
      return [cols(2,
        stack(title("Les villes"),
          place("camp", "Le camp", `${v.camp.name} · ${plural(v.camp.people, "habitant")}`, [], v.camp.x, v.camp.y),
          ...v.towns.map((t) => place(`town:${t.id}`, t.name, `${t.rank} · ${plural(t.people, "habitant")} · ${t.speciality}`, t.lacks, t.x, t.y))),
        stack(...send))];
    });
  }

  return { id: "villes", label: "Voisins", visible: (host) => townsView(host.state, host.rules).shown, body: () => (draw(), [root]) };
}
