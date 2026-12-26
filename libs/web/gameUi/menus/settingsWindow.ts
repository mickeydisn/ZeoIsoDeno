import { FPS_LIMITS } from "@iso-engine/core/pace.ts";
import { h } from "../../dom.ts";
import { detailMode, ACTIONS, defaultSettings, describeQuality, keyLabel, KEY_GROUPS, keyWarnings, LIMITS, QUALITIES, type Quality, WOOD_STYLES, type VolumeKey } from "../settings.ts";
import { type MenuCtx, btn } from "./context.ts";

export function installSettings(ctx: MenuCtx): void {
  // ---------- modals: settings and the book ----------

  const keysBox = h("div", { class: "zs-keys" });
  /** Un curseur : il règle tout de suite, et dit sa valeur à côté. */
  function toggle(key: "calm" | "shapes", label: string): HTMLElement {
    const b = h("button", { type: "button", class: `zm-btn small${ctx.settings[key] ? " on" : ""}`, attrs: { id: `zs-${key}`, "aria-pressed": String(ctx.settings[key]) }, onclick: () => {
      ctx.settings = { ...ctx.settings, [key]: !ctx.settings[key] };
      ctx.commit();
      b.classList.toggle("on", ctx.settings[key]);
      b.setAttribute("aria-pressed", String(ctx.settings[key]));
    } }, label);
    return b;
  }

  function muteButton(): HTMLElement {
    const b = h("button", { type: "button", class: `zm-btn small${ctx.settings.muted ? " on" : ""}`, attrs: { id: "zs-muted", "aria-pressed": String(ctx.settings.muted) }, onclick: () => {
      ctx.settings = { ...ctx.settings, muted: !ctx.settings.muted };
      ctx.commit();
      b.classList.toggle("on", ctx.settings.muted);
      b.setAttribute("aria-pressed", String(ctx.settings.muted));
      b.textContent = ctx.settings.muted ? "Son coupé" : "Couper le son";
    } }, ctx.settings.muted ? "Son coupé" : "Couper le son");
    return b;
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
    return h("div", { class: "zs-row" }, h("label", { htmlFor: `zs-${key}` }, label), input, out, note ? h("p", { class: "zs-note" }, note) : null);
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
    return [
      ctx.head("Paramètres"),
      h("div", { class: "zs-scroll" },
        h("h3", {}, "Image"),
        ctx.stage.flat ? null : h("div", { class: "zs-row" }, h("label", {}, "Qualité"), seg, desc),
        h("div", { class: "zs-row" }, h("label", {}, "Images par seconde"), rate, h("p", { class: "zs-note" }, "Une limite fait moins chauffer l'ordinateur. Le jeu va à la même vitesse.")),
        ...(ctx.stage.flat ? [] : [
          slider("Luminosité", "brightness", (v) => `${Math.round(v * 100)} %`),
          h("div", { class: "zs-row" }, h("label", {}, "Bois des chemins"), woods),
        ]),
        ...(ctx.stage.own?.rows() ?? []),
        h("h3", {}, "Confort"),
        slider("Taille des textes et des boutons", "textScale", (v) => `${Math.round(v * 100)} %`),
        slider("Vitesse de la caméra", "cameraSpeed", (v) => `× ${v.toFixed(1).replace(".", ",")}`),
        slider("Zoom au départ (loin à près)", "startZoom", (v) => `environ ${Math.round(720 / v)} cases de haut`),
        h("h3", {}, "Son"),
        slider("Musique", "musicVolume", (v) => `${Math.round(v * 100)} %`),
        slider("Ambiance", "ambienceVolume", (v) => `${Math.round(v * 100)} %`),
        slider("Bruitages", "effectsVolume", (v) => `${Math.round(v * 100)} %`),
        slider("Boutons et alertes", "uiVolume", (v) => `${Math.round(v * 100)} %`),
        muteButton(),
        h("h3", {}, "Confort"),
        toggle("calm", "Moins d'animations"),
        toggle("shapes", "Signes avec une forme en plus de la couleur"),
        h("h3", {}, "Touches"),
        h("p", { class: "zs-note" }, "Clique sur une touche, puis appuie sur la nouvelle. Échap annule."),
        keysBox,
        h("div", { class: "zs-foot" }, btn("Remettre par défaut", () => {
          ctx.settings = defaultSettings();
          ctx.stage.own?.reset();
          ctx.commit();
          ctx.openModal("settings");
          ctx.modalBox.querySelector(".zs-note.ok")!.textContent = "Réglages remis par défaut.";
        }, "danger small"), note)),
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
