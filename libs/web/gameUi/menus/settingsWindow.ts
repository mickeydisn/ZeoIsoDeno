import { FPS_LIMITS } from "@iso-engine/core/pace.ts";
import { h } from "../../dom.ts";
import { detailMode, ACTIONS, defaultSettings, describeQuality, keyLabel, KEY_GROUPS, keyWarnings, LIMITS, QUALITIES, type Quality, WOOD_STYLES, type VolumeKey } from "../settings.ts";
import { type MenuCtx, btn } from "./context.ts";
import { onOffSwitch } from "./onOffSwitch.ts";

type Tab = "image" | "son" | "confort" | "touches";
const TABS: [Tab, string][] = [["image", "Image"], ["son", "Son"], ["confort", "Confort"], ["touches", "Touches"]];

export function installSettings(ctx: MenuCtx): void {
  // ---------- modals: settings and the book ----------

  /** The tab open; kept while the window is drawn again. */
  let tab: Tab = "image";
  const keysBox = h("div", { class: "zs-keys" });
  /** One row: the name on the left, the control on the right, a note under the name. */
  const row = (name: string, control: Node, note: string | HTMLElement = "") => h("div", { class: "zs-row" }, h("label", {}, name), control, typeof note === "string" ? (note ? h("p", { class: "zs-note" }, note) : null) : note);
  /** An on/off setting, kept in the settings at once. */
  function toggle(key: "calm" | "shapes", label: string): HTMLElement {
    return row(label, onOffSwitch(label, ctx.settings[key], (on) => {
      ctx.settings = { ...ctx.settings, [key]: on };
      ctx.commit();
    }, `zs-${key}`));
  }

  function muteRow(): HTMLElement {
    return row("Couper le son", onOffSwitch("Couper le son", ctx.settings.muted, (muted) => {
      ctx.settings = { ...ctx.settings, muted };
      ctx.commit();
    }, "zs-muted"));
  }

  function slider(label: string, key: "brightness" | "textScale" | "cameraSpeed" | "startZoom" | VolumeKey, say: (v: number) => string, note = ""): HTMLElement {
    const lim = key in LIMITS ? LIMITS[key as keyof typeof LIMITS] : LIMITS.volume;
    const out = h("output", {}, say(ctx.settings[key]));
    const input = h("input", { type: "range", min: String(lim.min), max: String(lim.max), step: String(lim.step), value: String(ctx.settings[key]), id: `zs-${key}` });
    input.addEventListener("input", () => {
      ctx.settings = { ...ctx.settings, [key]: Number(input.value) };
      out.textContent = say(ctx.settings[key]);
      ctx.commit();
    });
    const ctl = h("div", { class: "zs-ctl" }, input, out);
    return h("div", { class: "zs-row" }, h("label", { htmlFor: `zs-${key}` }, label), ctl, note ? h("p", { class: "zs-note" }, note) : null);
  }

  function settingsBody(): HTMLElement[] {
    const desc = h("p", { class: "zs-note" }, describeQuality(ctx.settings.quality));
    const seg = h("div", { class: "zs-seg", attrs: { role: "group", "aria-label": "Qualité" } });
    const draw = () => seg.replaceChildren(...QUALITIES.map((q: Quality) =>
      h("button", { type: "button", class: `zm-btn small${q === ctx.settings.quality ? " on" : ""}`, attrs: { "aria-pressed": String(q === ctx.settings.quality) }, onclick: () => {
        ctx.settings = { ...ctx.settings, quality: q };
        ctx.commit();
        desc.textContent = describeQuality(q);
        draw();
      } }, q[0].toUpperCase() + q.slice(1))));
    draw();
    const rate = h("div", { class: "zs-seg", attrs: { role: "group", "aria-label": "Images par seconde" } });
    const drawRate = () => rate.replaceChildren(...FPS_LIMITS.map((f) =>
      h("button", { type: "button", class: `zm-btn small${f === ctx.settings.fps ? " on" : ""}`, attrs: { "aria-pressed": String(f === ctx.settings.fps) }, onclick: () => {
        ctx.settings = { ...ctx.settings, fps: f };
        ctx.commit();
        drawRate();
      } }, f ? String(f) : "Sans limite")));
    drawRate();
    const woods = h("div", { class: "zs-seg", attrs: { role: "group", "aria-label": "Bois des chemins" } });
    const drawWoods = () => woods.replaceChildren(...WOOD_STYLES.map((w) =>
      h("button", { type: "button", class: `zm-btn small${w === ctx.settings.wood ? " on" : ""}`, attrs: { "aria-pressed": String(w === ctx.settings.wood) }, onclick: () => {
        ctx.settings = { ...ctx.settings, wood: w };
        ctx.commit();
        drawWoods();
      } }, { paves: "Pavés", refendus: "Rondins", planches: "Planches" }[w])));
    drawWoods();
    const note = h("p", { class: "zs-note ok", role: "status" });
    drawKeys();
    const pane = (...kids: (Node | null)[]) => h("div", { class: "zs-pane" }, ...kids);
    const panes: Record<Tab, HTMLElement> = {
      image: pane(
        ctx.stage.flat ? null : row("Qualité", seg, desc),
        row("Images par seconde", rate, "Une limite fait moins chauffer l'ordinateur. Le jeu va à la même vitesse."),
        ...(ctx.stage.flat ? [] : [
          slider("Luminosité", "brightness", (v) => `${Math.round(v * 100)} %`),
          row("Bois des chemins", woods),
        ]),
        ...(ctx.stage.own?.rows() ?? []),
      ),
      son: pane(
        slider("Musique", "musicVolume", (v) => `${Math.round(v * 100)} %`),
        slider("Ambiance", "ambienceVolume", (v) => `${Math.round(v * 100)} %`),
        slider("Bruitages", "effectsVolume", (v) => `${Math.round(v * 100)} %`),
        slider("Boutons et alertes", "uiVolume", (v) => `${Math.round(v * 100)} %`),
        muteRow(),
      ),
      confort: pane(
        slider("Taille des textes et des boutons", "textScale", (v) => `${Math.round(v * 100)} %`),
        slider("Vitesse de la caméra", "cameraSpeed", (v) => `× ${v.toFixed(1).replace(".", ",")}`),
        slider("Zoom au départ (loin à près)", "startZoom", (v) => `environ ${Math.round(720 / v)} cases de haut`),
        toggle("calm", "Moins d'animations"),
        toggle("shapes", "Signes avec une forme en plus de la couleur"),
      ),
      touches: pane(
        h("p", { class: "zs-note" }, "Clique sur une touche, puis appuie sur la nouvelle. Échap annule."),
        keysBox,
      ),
    };
    const bar = h("div", { class: "zs-tabs", attrs: { role: "tablist" } });
    const scroll = h("div", { class: "zs-scroll" });
    const show = (): void => {
      bar.replaceChildren(...TABS.map(([id, label]) => h("button", {
        type: "button",
        class: `zs-tab${id === tab ? " on" : ""}`,
        attrs: { role: "tab", id: `zs-tab-${id}`, "aria-selected": String(id === tab) },
        onclick: () => {
          tab = id;
          show();
        },
      }, label)));
      scroll.replaceChildren(panes[tab]);
    };
    show();
    return [
      ctx.head("Paramètres"),
      bar,
      scroll,
      h("div", { class: "zs-foot" }, btn("Remettre par défaut", () => {
        ctx.settings = defaultSettings();
        ctx.stage.own?.reset();
        ctx.commit();
        ctx.openModal("settings");
        ctx.modalBox.querySelector(".zs-note.ok")!.textContent = "Réglages remis par défaut.";
      }, "danger small"), note),
    ];
  }

  function drawKeys(): void {
    // a game with no quick bar does not list its keys
    const listed = ctx.jeu.quickBar === false ? ACTIONS.filter((a) => a.group !== "Barre rapide") : ACTIONS;
    const warn = keyWarnings(ctx.settings.keys, listed);
    const row = (a: (typeof ACTIONS)[number]) =>
      h("div", { class: `zs-key${warn[a.id] ? " warn" : ""}` },
        h("span", {}, a.label),
        h("button", { type: "button", class: `zm-btn small key${ctx.listening === a.id ? " on" : ""}`, dataset: { action: a.id }, onclick: () => {
          ctx.listening = ctx.listening === a.id ? null : a.id;
          ctx.refused = "";
          drawKeys();
        } }, ctx.listening === a.id ? "Appuie sur une touche…" : keyLabel(ctx.settings.keys[a.id], ctx.layout)),
        warn[a.id] ? h("em", {}, warn[a.id]) : null);
    const clashes = Object.keys(warn).length;
    keysBox.replaceChildren(
      ...(ctx.refused ? [h("p", { class: "zs-alert" }, ctx.refused)] : []),
      ...(clashes ? [h("p", { class: "zs-alert" }, `${clashes} touches en conflit : elles sont marquées en dessous.`)] : []),
      ...KEY_GROUPS.filter((g) => listed.some((a) => a.group === g)).flatMap((g) => [h("h4", {}, g), ...listed.filter((a) => a.group === g).map(row)]),
      ...(ctx.stage.own?.keys ?? []).map(([key, what]) => h("div", { class: "zs-key" }, h("span", {}, what), h("kbd", {}, key))),
      h("p", { class: "zs-note" }, `Fixes : ${detailMode.stays ? "Alt (contenu des réserves, puis ouvriers, lits, porteurs et améliorations possibles, puis rien)" : "Alt tenu (voir les réglages des bâtiments)"}, Échap (pause, fermer), flèches (marcher), souris (clic : récolter, bâtir, poser ; droit : retirer ; molette : zoom).`),
    );
  }
  ctx.drawKeys = drawKeys;
  ctx.settingsBody = settingsBody;
}
