/// <reference lib="dom" />
/** The window "Trains", all by the mouse: lay rails, place a named station, add a train, give it a line, drive. */
import { ofThing } from "@iso-engine/game/french.ts";
import { townTransport } from "@iso-engine/game/townTransport.ts";
import { openKinds } from "./pathKinds.ts";
import { ORDERS, orderStop } from "./trainOrders.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { ELECTRIC_AGE, ELECTRIC_COST, TRAIN_AGE, TRAIN_COSTS } from "@iso-engine/game/trainActions.ts";
import { loaded } from "@iso-engine/game/trainCargo.ts";
import type { Stack } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import type { WindowDef, WindowHost } from "../dock/windows.ts";
import { iconUrl } from "../../itemIcons.ts";

/** The train the player drives (the camera follows it). */
export const cab = { driving: null as number | null };

const WHY = { no_path: "Pas de chemin", blocked: "Voie occupée", deadlock: "Ajoute une voie d'évitement", no_fuel: "Plus de charbon", no_current: "Pas de courant : rails électriques et poteau près d'une gare", no_schedule: "Pas d'horaire", no_goods: "Rien à charger", stores_full: "Réserve pleine, ajoutes-en une" };
/** What the player is choosing in the window: name of the next station, wagons, line of each train. */
const form = { name: "", wagons: 2, electric: false, lines: new Map<number, [number, number]>() };

const hasRail = ({ state }: WindowHost) => Object.values(state.paths).some((p) => p === "rail" || p === "erail");

export const trainsWindow: WindowDef = {
  id: "trains",
  label: "Trains",
  icon: "╫",
  visible: (host) => townTransport(host.rules) && (hasRail(host) || openKinds(host.rules, host.state.age, host.state.unlocks).includes("rail")),
  stamp: ({ state }) => [state.age, state.rail?.stations, cab.driving, state.rail?.trains.map((t) => [t.id, t.stops, t.stop, t.why, t.waiting, loaded(t)])],
  body(host, again) {
    const { state } = host, stations = state.rail?.stations ?? [], trains = state.rail?.trains ?? [];
    const name = (id: number) => stations.find((x) => x.id === id)?.name ?? "?";
    const row = (...parts: (Node | string)[]) => h("div", { class: "dk-row dk-tight" }, ...parts);
    const button = (label: string, on: () => void) => h("button", { type: "button", onclick: () => (on(), again()) }, label);
    const icon = (id: string) => h("img", { attrs: { src: iconUrl(id), alt: nameOf(host.rules, id), title: nameOf(host.rules, id), width: "22", height: "22" } });
    const price = (cost: Stack[]) => h("span", { class: "dk-muted" }, ...cost.flatMap((c) => [` ${c.n} `, icon(c.id)]));
    const select = (value: number, options: [number, string][], on: (v: number) => void) => {
      const el = h("select", { onchange: () => (on(Number(el.value)), el.blur()) }, ...options.map(([v, text]) => h("option", { attrs: { value: String(v) } }, text)));
      el.value = String(value);
      return el;
    };
    const input = h("input", { attrs: { type: "text", maxlength: "24", placeholder: "Nom de la gare", size: "14" }, oninput: () => (form.name = input.value) });
    input.value = form.name;
    const station = () => host.arm("Gare : choisis une case de rail", (x, y) => {
      if (!host.act({ type: "rail", op: "station", x, y, name: form.name || undefined })) form.name = "";
    });

    const rails = h("button", { type: "button", title: "Glisse la souris sur le sol.", onclick: () => host.tool("rail") }, "Tracer des rails");
    const out: HTMLElement[] = [row(rails)];
    if (state.age < TRAIN_AGE) return [...out, row("La locomotive arrive à l'âge 6.")];
    const stationRow = row(input, button("Poser une gare", station), price(TRAIN_COSTS.station));
    out.push(stationRow);
    if (stations.length) {
      const wagons = select(form.wagons, [0, 1, 2, 3, 4].map((n) => [n, `${n} wagon${n > 1 ? "s" : ""}`]), (v) => (form.wagons = v, again()));
      out.push(row(h("span", { class: "grow" }, "Nouveau train"), wagons));
      if (state.age >= ELECTRIC_AGE) {
        const kind = (electric: boolean, text: string, picture: string) => h("button", { type: "button", class: form.electric === electric ? "on" : "", onclick: () => (form.electric = electric, again()) }, icon(picture), ` ${text}`);
        out.push(row(kind(false, "Vapeur", "coal"), kind(true, "Électrique", "wire")));
      }
      // the whole price on a line of its own
      const loco = form.electric ? ELECTRIC_COST : TRAIN_COSTS.loco;
      const all = loco.map((c) => ({ id: c.id, n: c.n + form.wagons * (TRAIN_COSTS.wagon.find((w) => w.id === c.id)?.n ?? 0) }));
      const more = TRAIN_COSTS.wagon.filter((w) => !loco.some((c) => c.id === w.id)).map((c) => ({ id: c.id, n: c.n * form.wagons })).filter((c) => c.n);
      out.push(row(price([...all, ...more])));
    }
    // the one next step, large, at the top
    const next = (label: string, on: () => void) => out.unshift(h("div", { class: "dk-row dk-next" }, button(label, on)));
    const idle = trains.find((t) => t.stops.length < 2);
    if (!hasRail(host)) next("Tracer des rails", () => host.tool("rail"));
    else if (stations.length < 2) {
      // its own row, with the name and the price, goes to the top
      stationRow.classList.add("dk-next");
      out.splice(out.indexOf(stationRow), 1);
      out.unshift(stationRow);
    }
    else if (!trains.length) next("Poser un train", () => host.act({ type: "rail", op: "train", station: stations[0].id, wagons: form.wagons, electric: form.electric }));
    else if (idle) next("Faire la navette", () => host.act({ type: "rail", op: "schedule", id: idle.id, stops: [{ station: stations[0].id, until: "full" }, { station: stations[1].id, until: "empty" }] }));
    else next("Voir mon train", () => {
      const [x, y] = trains[0].tiles[Math.round(trains[0].at)].split(",").map(Number);
      host.look(x, y);
    });
    for (const st of stations) {
      out.push(row(h("b", { class: "grow" }, st.name),
        button("+ train", () => host.act({ type: "rail", op: "train", station: st.id, wagons: form.wagons, electric: form.electric })),
        button("Voir", () => host.look(st.x, st.y)),
        button("Retirer", () => host.act({ type: "rail", op: "removeStation", id: st.id }))));
    }
    for (const t of trains) {
      const head = t.tiles[Math.round(t.at)], [x, y] = head.split(",").map(Number);
      const near = [...stations].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      const why = t.why ? `${WHY[t.why]}${near ? ` près ${ofThing(near.name)}` : ""}` : t.waiting ? "À quai" : t.speed > 0 ? "En route" : "À l'arrêt";
      out.push(row(h("b", {}, `Train ${t.id}`), h("span", { class: "grow" }, ` ${why} · ${loaded(t)} chargés`), button("Voir", () => host.look(x, y))));
      // each stop of the line, with its order picked by a picture
      t.stops.forEach((s, i) => out.push(row(h("span", { class: "grow" }, name(s.station)), ...ORDERS.map((o) => h("button", {
        type: "button",
        title: o.text,
        class: s.until === o.until ? "on" : "",
        onclick: () => (host.act({ type: "rail", op: "schedule", id: t.id, stops: orderStop(t.stops, i, o.until) }), again()),
      }, o.until === "time" && s.until === "time" ? `${o.picture} ${s.seconds ?? 10} s` : o.picture)))));
      if (stations.length > 1) {
        const line = form.lines.get(t.id) ?? [t.stops[0]?.station ?? stations[0].id, t.stops[1]?.station ?? stations[1].id];
        const options = stations.map((s) => [s.id, s.name] as [number, string]);
        out.push(row("De", select(line[0], options, (v) => form.lines.set(t.id, [v, line[1]])), "à", select(line[1], options, (v) => form.lines.set(t.id, [line[0], v])),
          button("Faire la navette", () => {
            const [a, b] = form.lines.get(t.id) ?? line;
            host.act({ type: "rail", op: "schedule", id: t.id, stops: [{ station: a, until: "full" }, { station: b, until: "empty" }] });
          })));
      }
      const gas = (v: number | null) => host.act({ type: "rail", op: "drive", id: t.id, gas: v });
      out.push(row(
        ...(cab.driving === t.id
          ? [button("Avancer", () => gas(1)), button("Freiner", () => gas(0)), button("Descendre", () => (gas(null), cab.driving = null))]
          : [button("Conduire", () => (cab.driving = t.id, gas(0))), button("Retirer", () => (form.lines.delete(t.id), host.act({ type: "rail", op: "removeTrain", id: t.id })))])));
    }
    return out;
  },
};
