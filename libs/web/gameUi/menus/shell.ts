import { FIXED_KEYS, actionOf, capture, useKeys, saveSettings, shown, volumesOf, ROOM, scaleOf } from "../games/settings.ts";
import { sound } from "../sound/sound.ts";
import { type MenuCtx, type View } from "./context.ts";
import { listen } from "../events.ts";

export function installShell(ctx: MenuCtx): void {
  // ---------- apply and keep ----------

  function commit(): void {
    saveSettings(ctx.store, ctx.settings);
    sound.setVolumes(volumesOf(ctx.settings), ctx.settings.muted);
    ctx.stage.apply(ctx.settings);
    useKeys(ctx.settings.keys);
    shown.perf = ctx.settings.perf;
    document.documentElement.classList.toggle("calm", ctx.settings.calm);
    document.documentElement.classList.toggle("shapes", ctx.settings.shapes);
    applyScale();
  }
  /** The size of the texts, again when the window changes. `narrow`: too few scaled pixels for the names of the tabs. */
  function applyScale(): void {
    const z = scaleOf(ctx.settings), root = document.documentElement;
    root.style.setProperty("--zt", String(z));
    root.classList.toggle("narrow", innerWidth / z < ROOM.w);
    ctx.research.setScale(z);
  }
  window.addEventListener("resize", applyScale);
  function setView(v: View): void {
    ctx.view = v;
    ctx.loading.hidden = v !== "loading";
    ctx.title.hidden = v !== "title";
    ctx.story.hidden = v !== "story";
    ctx.pause.hidden = v !== "pause";
    ctx.root.dataset.view = v;
    if (v === "title") ctx.stage.spin = true;
    const first = ctx.root.querySelector<HTMLElement>(".layer:not([hidden]):not(.over) button:not(:disabled)");
    if (v === "pause" || v === "title") first?.focus({ preventScroll: true });
    if (v === "story") ctx.story.focus({ preventScroll: true });
  }

  /** Une fenêtre (ou un menu) cache le jeu : les touches du jeu ne passent plus. */
  listen("zeoiso-research", (id) => ctx.view === "none" && !ctx.modal && ctx.research.open(id || undefined));
  listen("zeoiso-research-close", () => ctx.research.isOpen && ctx.research.close());
  listen("zeoiso-orders", () => ctx.view === "none" && !ctx.modal && ctx.orders.toggle());
  listen("zeoiso-pause", () => ctx.view === "none" && !ctx.modal && ctx.stage.mode === "player" && ctx.openPause());
  /** A window of the menus asked for from the game: paused meanwhile, and back to it when closed. */
  const overGame = (m: "settings" | "livre") => {
    if (ctx.view !== "none" || ctx.modal || ctx.stage.mode !== "player") return;
    ctx.openPause();
    ctx.fromGame = true;
    ctx.openModal(m);
  };
  listen("zeoiso-settings", () => overGame("settings"));
  listen("zeoiso-book", () => overGame("livre"));
  const blocking = () => ctx.leaving || ctx.view !== "none" || ctx.modal !== null || ctx.research.isOpen || ctx.orders.isOpen;


  // ---------- keys ----------

  /** Échap : ferme ce qui est ouvert, sinon met en pause. Vrai si la touche est prise. */
  function escape(): boolean {
    if (ctx.leaving) return true;
    if (ctx.modal) {
      ctx.closeModal();
      return true;
    }
    if (ctx.orders.isOpen) {
      ctx.orders.close();
      return true;
    }
    if (ctx.research.isOpen) {
      if (!ctx.research.back()) ctx.research.close();
      return true;
    }
    if (ctx.view === "pause") {
      ctx.resume();
      return true;
    }
    if (ctx.view !== "none") return true;
    if (ctx.stage.mode !== "player" || ctx.jeu.hasTool) return false;
    if (ctx.jeu.closeTop()) return true; // une fenêtre du jeu était ouverte
    ctx.openPause();
    return true;
  }

  const typing = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.("input[type=text], select, textarea");

  function onKey(e: KeyboardEvent): void {
    const down = e.type === "keydown";
    if (down && ctx.listening) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code !== FIXED_KEYS.close) {
        const got = capture(ctx.listening, e);
        if (!got) return; // Ctrl seul : on attend la lettre
        ctx.refused = "refused" in got ? got.refused : "";
        if ("code" in got) ctx.settings = { ...ctx.settings, keys: { ...ctx.settings.keys, [ctx.listening]: got.code } };
      }
      ctx.listening = null;
      commit();
      ctx.drawKeys();
      return;
    }
    if (down && e.code === FIXED_KEYS.close) {
      if (!e.repeat && escape()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      return;
    }
    const inside = ctx.root.contains(e.target as Node);
    const action = actionOf(ctx.settings.keys, e);
    if (down && action === "civilisation" && ctx.modal === "livre" && !e.repeat) {
      ctx.closeModal(); // its key shuts it too
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (down && blocking()) {
      const open = action === "recherche" && ctx.research.isOpen ? ctx.research : action === "commandes" && ctx.orders.isOpen ? ctx.orders : null;
      if (open && !ctx.modal && ctx.view === "none" && !ctx.leaving) {
        // la touche ferme la fenêtre qu'elle a ouverte
        if (!e.repeat) open.close();
        e.preventDefault();
        e.stopImmediatePropagation();
      } else if (!inside) e.stopImmediatePropagation(); // dans un menu, les touches ne vont pas au jeu
      return;
    }
    if (ctx.stage.mode !== "player" || typing(e.target) || ctx.view !== "none" || ctx.modal || ctx.leaving) return;
    if (down && action === "recherche" && !e.repeat && !e.ctrlKey) {
      ctx.research.toggle();
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (down && action === "perf" && !e.repeat && !e.ctrlKey) {
      ctx.settings = { ...ctx.settings, perf: !ctx.settings.perf };
      commit();
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (down && action === "civilisation" && !e.repeat && !e.ctrlKey) {
      overGame("livre");
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (down && action === "commandes" && !e.repeat && !e.ctrlKey) {
      ctx.orders.toggle();
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
  }
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);
  // dans nos écrans, les touches ne montent pas jusqu'au jeu
  for (const type of ["keydown", "keyup"]) ctx.root.addEventListener(type, (e) => e.stopPropagation());
  // un clic ailleurs annule le choix d'une touche
  ctx.root.addEventListener("pointerdown", (e) => {
    if (ctx.listening && !(e.target as HTMLElement).closest("[data-action]")) {
      ctx.listening = null;
      ctx.drawKeys();
    }
  });

  // ---------- each frame ----------

  const LOOK_MS = 60;
  let prev = ctx.stage.mode;
  const frame = () => {
    if (ctx.stage.mode !== prev) {
      if (ctx.stage.mode === "player" && prev === "free") ctx.stage.zoom(ctx.settings.startZoom);
      if (ctx.stage.mode !== "player") {
        ctx.research.close();
        ctx.orders.close();
      }
      prev = ctx.stage.mode;
    }
    ctx.root.dataset.mode = ctx.stage.mode;
    ctx.research.update();
    ctx.orders.update(ctx.stage.mode === "player" && ctx.view === "none" && !ctx.modal && !ctx.leaving && !ctx.research.isOpen);
    ctx.loadStep();
    // only the bar of the start and the research window move by themselves; the rest is looked at a few times a second
    if (ctx.view === "loading" || ctx.research.isOpen) requestAnimationFrame(frame);
    else setTimeout(frame, LOOK_MS);
  };
  requestAnimationFrame(frame);

  // ---------- the book ----------

  let toastTimer = 0;
  function say(text: string, ms = 4000): void {
    ctx.toast.textContent = text;
    ctx.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (ctx.toast.hidden = true), ms);
  }
  ctx.commit = commit;
  ctx.say = say;
  ctx.setView = setView;
}
