/// <reference lib="dom" />
/**
 * The list of the window of a growing building: one row for each work part (what it takes and makes, the limit of each
 * product, its people, stop), then the kinds that could be added. Nothing unfolds: what a normal building window
 * offers is in the row, the rare things as small icons shown only when they apply.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { isOff, placesOf, priorityOf } from "@iso-engine/game/conf.ts";
import { extractorOf, levelSpeed, planterOf } from "@iso-engine/game/levels.ts";
import { productLimits } from "@iso-engine/game/limits.ts";
import { nameOf, say } from "@iso-engine/game/rules.ts";
import { intakeOf, tableRecipes } from "@iso-engine/game/tableWork.ts";
import { postOffer } from "@iso-engine/game/tools.ts";
import { count } from "@iso-engine/game/inventory.ts";
import type { Placed } from "@iso-engine/game/types.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/flowsNow.ts";
import { kindColor } from "../../../../../../libs/web/gameUi/growZones.ts";
import { beastRows, buildingExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import { repairOf, runFix, shortWhy } from "../../../../../../libs/web/gameUi/repair.ts";
import { icon, type IconName } from "../icons.ts";
import { limitText } from "./growOrder.ts";
import { closedWhy, costs, gives, type GrowView, item, man, sumUnits } from "./growView.ts";

const PRIORITY = ["basse", "normale", "haute"];
const EXTRA_ICON: Record<string, IconName> = { upgrade: "raise", reconvert: "rotate", equip: "build", catch: "search", buy: "plus" };

const mini = (title: string, data: Record<string, string>, ...content: (HTMLElement | string)[]) =>
  h("button", { type: "button", class: "i2-grow-mini", title, attrs: { "aria-label": title }, dataset: data }, ...content);

/** People set to this part, else those there. */
const wantedIn = (v: GrowView, q: Placed): number => q.conf?.crew ?? v.s.citizens.filter((z) => z.job === q.id && !z.stuck).length;

function crew(v: GrowView, q: Placed): HTMLElement {
  const def = v.rules.builds.find((b) => b.id === q.build)!, places = placesOf(def, q), off = isOff(q);
  const here = v.s.citizens.filter((z) => z.job === q.id && !z.stuck), wanted = wantedIn(v, q), color = kindColor(v.g, q.part!.kind);
  // what the other parts leave
  const left = places - v.parts.filter((o) => o.id !== q.id && !isOff(o)).reduce((n, o) => n + wantedIn(v, o), 0);
  return h("div", { class: "i2-grow-crew" }, ...Array.from({ length: places }, (_, i) => {
    const k = i + 1, title = k === wanted ? "Un de moins" : `${k} au travail`;
    const el = h("button", { type: "button", title, attrs: { "aria-label": title, "aria-pressed": String(k <= wanted) }, dataset: { do: `crew:${k}` } },
      man(k <= Math.max(wanted, here.length) ? color : null, "", k > here.length && k <= wanted ? "coming" : ""));
    el.disabled = off || k > Math.max(left, wanted);
    return el;
  }));
}

/** The number held and the limit of a product, a button that turns into a field. */
const limit = (v: GrowView, id: string, have: number, max: number | null, enough: boolean) =>
  h("button", { type: "button", class: `i2-grow-limit${enough ? " enough" : ""}`, title: `${nameOf(v.rules, id)} : en réserve / limite de production`, attrs: { "aria-label": `Limite de ${nameOf(v.rules, id).toLowerCase()}` }, dataset: { do: `limit:${id}` } }, limitText(have, max));

/** What goes in, what comes out, the pace, and what is wrong. */
function make(v: GrowView, q: Placed): HTMLElement {
  const def = v.rules.builds.find((b) => b.id === q.build)!, f = flowsNow(v.s, v.rules).buildings.find((b) => b.id === q.id);
  const w = intakeOf(v.rules, q), ex = extractorOf(def, q) ?? planterOf(def, q), speed = levelSpeed(def, q), off = isOff(q);
  const limits = new Map(productLimits(v.s, v.rules, q).map((l) => [l.item, l]));
  const held = (list: { id: string; n: number }[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
  const inputs = (w?.in ?? []).map((i) => {
    const have = held(q.input, i.id), cap = w!.caps?.[i.id] ?? w!.inCap, bag = count(v.s.inventory, i.id);
    const title = `${nameOf(v.rules, i.id)} ${have} / ${cap}${bag ? " : poser du sac" : ""}`;
    return h("button", { type: "button", class: `i2-grow-in${have < i.n ? " short" : ""}`, title, attrs: { "aria-label": title }, disabled: !bag, dataset: { pour: i.id } }, item(v.rules, i.id, "small", title));
  });
  const product = (id: string, picture: HTMLElement) => {
    const l = limits.get(id);
    return h("span", { class: "i2-grow-out" }, picture, ...(l ? [limit(v, id, l.have, l.limit, l.enough)] : []));
  };
  const recipes = def.tableOf ? tableRecipes(v.rules, v.s, q) : [];
  const outputs = def.tableOf
    ? recipes.map((r) => {
      const title = `${r.name}${r.on ? r.now ? " : en cours" : " : fabriqué" : ""}`;
      const tick = h("button", { type: "button", class: `i2-grow-tick${r.on ? " on" : ""}`, title, attrs: { "aria-label": title, "aria-pressed": String(r.on) }, dataset: { do: `tick:${r.id}` } }, item(v.rules, r.item, "", title));
      return r.on ? product(r.item, tick) : tick;
    })
    : def.workshop
    ? def.workshop.out.map((o) => product(o.id, item(v.rules, o.id)))
    : def.extractor
    ? [product(def.extractor.item, item(v.rules, def.extractor.item))]
    : [];
  const kind = v.g.kinds.find((k) => k.id === q.part!.kind);
  const pace = off ? "À l'arrêt" : [
    ...(def.workshop || def.extractor ? [`${f?.producedPerMin ?? 0}/min`] : []),
    ...(ex ? [`à ${ex.radius} tuiles`] : []),
    ...(!def.workshop && !def.extractor && !ex ? [kind?.text ?? def.name] : []),
  ].join(" · ");
  const line: HTMLElement[] = [h("em", { title: speed > 1 ? `vitesse +${Math.round((speed - 1) * 100)} %` : "" }, pace)];
  if (!off) {
    const nobody = q.conf?.crew === 0 && placesOf(def, q) > 0, why = nobody ? null : f?.why;
    if (nobody) line.push(h("em", { class: "warn" }, "Personne n'y travaille"));
    else if (why) {
      const full = say(v.rules, why.code, why.vars), calm = why.code === "enough_stock";
      // a limit reached is what was asked: said calmly
      line.push(h("em", { class: calm ? "calm" : "warn", title: full }, calm ? full : shortWhy(v.rules, def, f!)));
      const repair = calm ? null : repairOf(v.s, v.rules, f!, q);
      if (repair) {
        line.push(h("button", { type: "button", class: "i2-grow-fix", onclick: () => {
          runFix(repair.fix, v.on);
          // what is now in hand is used on the ground: the window leaves the way
          if (repair.fix.do === "build" || repair.fix.do === "path") v.close();
        } }, repair.label));
      }
    }
  }
  return h("div", { class: "i2-grow-make" }, ...inputs, ...(inputs.length && outputs.length ? [h("span", { class: "i2-grow-arrow" }, "→")] : []), ...outputs, h("div", { class: "i2-grow-pace" }, ...line));
}

/** The rare things of a part: taking its products, its beasts, giving a tool, upgrade, priority. */
function tools(v: GrowView, q: Placed): HTMLElement[] {
  const def = v.rules.builds.find((b) => b.id === q.build)!, act = (a: Parameters<GrowView["on"]["act"]>[0]) => v.on.act(a);
  const out: HTMLElement[] = q.store.filter((s) => s.n > 0).map((s) => {
    const title = `Prendre ${s.n} ${nameOf(v.rules, s.id).toLowerCase()}`;
    return mini(title, { empty: s.id }, icon("bag"), item(v.rules, s.id, "tiny", title));
  });
  // the buttons of a normal building's window, as icons; its lines, in one tooltip
  const rows = [...buildingExtras(v.s, v.rules, q, act), ...beastRows(v.s, v.rules, q, act)].filter((e) => !e.classList.contains("bx-level"));
  const lines: string[] = [];
  for (const e of rows) {
    const what = e.dataset.change;
    if (!what) {
      lines.push(e.textContent ?? "");
      continue;
    }
    const title = what === "equip" ? `Donner au poste : ${postOffer(v.s, v.rules, q)?.name ?? ""}. ${e.getAttribute("title") ?? ""}` : e.textContent ?? "";
    e.className = "i2-grow-mini";
    e.setAttribute("title", title);
    e.setAttribute("aria-label", title);
    e.replaceChildren(icon(EXTRA_ICON[what] ?? "plus"));
    out.push(e);
  }
  if (lines.length) out.push(h("span", { class: "i2-grow-mini info", title: lines.join("\n"), attrs: { role: "img", "aria-label": lines.join(". ") } }, icon("info")));
  if (placesOf(def, q) > 0) {
    const first = priorityOf(q), title = `Priorité ${PRIORITY[first]} : toucher pour changer`;
    out.push(mini(title, { set: `priority:${(first + 1) % 3}` }, h("span", { class: `i2-grow-prio p${first}` }, h("i"), h("i"), h("i"))));
  }
  return out;
}

/** One square per unit it may ever have (done, ordered) and the "+" that orders one. */
function squares(v: GrowView, q: Placed): HTMLElement {
  const id = q.part!.kind, k = v.g.kinds.find((x) => x.id === id), done = q.part!.n;
  const ordered = v.units.reduce((n, u) => n + (u.kind === id ? u.n : 0), 0), most = Math.max(done + ordered, v.g.tiers?.at(-1)?.most[id] ?? v.g.max);
  const at = v.room.kinds.find((x) => x.id === id);
  const why = k && at && !at.can ? closedWhy(v.rules, v.g, v.room, id) || "Plus de place" : "";
  const title = why || `Agrandir : ${k?.name}`;
  return h("small", {}, ...Array.from({ length: most }, (_, i) => h("u", { class: i < done ? "done" : i < done + ordered ? "ordered" : "" })),
    ...(k && most > 1 && !v.final.has(id)
      ? [h("button", { type: "button", class: "i2-grow-plus", title, attrs: { "aria-label": title }, disabled: !at?.can || v.busy || v.starting, dataset: { do: `add:${id}` } }, "+")]
      : []));
}

export function partRow(v: GrowView, q: Placed): HTMLElement {
  const def = v.rules.builds.find((b) => b.id === q.build)!, id = q.part!.kind, off = isOff(q), run = off ? "Reprendre" : "Arrêter";
  return h("div", { class: `i2-grow-row${off ? " off" : ""}${v.picked === id ? " on" : ""}`, dataset: { part: String(q.id), kind: id } },
    h("span", { class: "i2-grow-edge", style: { background: kindColor(v.g, id) } }),
    h("div", { class: "i2-grow-name" }, h("b", {}, v.g.kinds.find((k) => k.id === id)?.name ?? def.name), squares(v, q)),
    make(v, q),
    crew(v, q),
    h("div", { class: "i2-grow-tools" }, ...tools(v, q),
      h("button", { type: "button", class: `i2-grow-run${off ? " off" : ""}`, title: run, attrs: { "aria-label": run }, dataset: { set: off ? "off:0" : "off:1" } })));
}

/** The kinds not there yet, and those with no work: those that may still come one day. */
export function addList(v: GrowView): HTMLElement[] {
  const kinds = v.g.kinds.filter((k) => !v.final.has(k.id) && !v.parts.some((q) => q.part!.kind === k.id));
  if (!kinds.length) return [];
  return [
    h("h3", {}, "À ajouter"),
    h("div", { class: "i2-grow-new" }, ...kinds.map((k) => {
      const at = v.room.kinds.find((x) => x.id === k.id)!, why = closedWhy(v.rules, v.g, v.room, k.id);
      const what = !k.gives?.work ? gives(v.rules, k) : "";
      return h("button", { type: "button", disabled: !at.can || v.busy || v.starting, title: k.text ?? (gives(v.rules, k) || "Décor"), dataset: { do: `add:${k.id}`, kind: k.id } },
        h("span", {}, `${why ? "" : "+ "}${k.name}${what ? ` : ${what}` : ""}`),
        h("small", {}, why || costs(v.rules, k.cost)));
    })),
  ];
}

/** The building is full: said in the foot. */
export const fullNow = (v: GrowView): boolean => sumUnits(v.p.grow!.done) + sumUnits(v.units) >= v.room.max;
