import { h } from "../../dom.ts";
import { saveIdKey, saveKey } from "../games/session.ts";
import { keyName } from "../games/settings.ts";
import { freeStore } from "../games/freePlay.ts";
import { type NewGameChoice, newGameScreen } from "../start/newGameScreen.ts";
import { landPicker } from "../start/landPicker.ts";
import { readLook, writeLook } from "../start/heroLook.ts";
import { type MenuCtx } from "./context.ts";
import { body, foot, head, sheet, wide } from "./pieces.ts";
import { button, note } from "../kit/pieces.ts";

/** Les cinq phrases d'ouverture si le fichier de règles n'a pas `story_1`... (l'histoire est dans age1_prehistoire.json). */
const STORY_FALLBACK = [
  "Le voyage devait durer longtemps. Il a duré plus.",
  "La capsule a choisi un endroit. Elle n'a pas choisi la douceur.",
  "Tu es vivant. La capsule, moins.",
  "De la fumée, plus bas dans la vallée. Un feu. Des gens.",
  "Ils te regardent venir. Aucun n'a l'air surpris.",
];

export function installFlow(ctx: MenuCtx): void {
  // ---------- new game: difficulty and character ----------

  const setup = h("div", { class: "layer veil", hidden: true });
  ctx.root.append(setup);
  /** A fast click may come before the rules are read. */
  const withRules = (then: () => void): void => ctx.jeu.rules ? then() : void ctx.jeu.ready?.then(() => ctx.jeu.rules && then());
  const backHome = () => (setup.hidden = true, ctx.showTitle());

  function openSetup(): void {
    setup.hidden = false;
    ctx.title.hidden = true;
    if (!ctx.jeu.rules) {
      // the difficulties and the skills are in the rules: the screen waits for them
      setup.replaceChildren(sheet("wide", head("Nouvelle partie"), body(note("Je prépare la partie…")),
        foot(button({ text: "Retour", data: { do: "back" }, press: backHome }))));
      return withRules(() => setup.hidden || openSetup());
    }
    setup.replaceChildren(newGameScreen({
      difficulties: ctx.jeu.rules.difficulties ?? [],
      skills: ctx.jeu.rules.skills,
      look: readLook(ctx.store, ctx.worldId()),
      land: ctx.jeu.lands && ((chosen) => landPicker({ draw: (w) => ctx.jeu.lands!.draw(w), taken: (c) => ctx.jeu.lands!.taken(c), chosen })),
      bodies: ctx.jeu.bodies,
      portrait: (look) => ctx.jeu.portrait(look),
      back: backHome,
      done: (choice) => {
        setup.hidden = true;
        if (choice.free) return beginFree(choice);
        if (choice.land) ctx.jeu.setFree(false), ctx.jeu.lands!.open(choice.land);
        writeLook(ctx.store, ctx.worldId(), choice.look);
        ctx.jeu.prepare(choice);
        beginStory();
      },
    }));
    setup.querySelector<HTMLElement>("[data-do=go]")?.focus({ preventScroll: true });
  }

  /** A game with everything unlocked: no story, and only the free save is erased (the free game before it goes). */
  function beginFree(choice: NewGameChoice): void {
    const { lands } = ctx.jeu;
    const old = lands ? ctx.worldId().replace(lands.shown(), lands.freeCurrent()) : ctx.worldId();
    ctx.jeu.setFree(true);
    ctx.jeu.forget();
    freeStore(ctx.store).removeItem(saveKey(old));
    freeStore(ctx.store).removeItem(saveIdKey(old));
    if (choice.land) lands!.open(choice.land, true);
    writeLook(ctx.store, ctx.worldId(), choice.look);
    ctx.jeu.prepare(choice);
    play();
  }

  /** Entre dans le jeu (la partie gardée, ou la partie neuve du nouveau monde). */
  function play(): void {
    if (!ctx.stage.loading().done) {
      ctx.wanted = true;
      ctx.shown = 0;
      return ctx.setView("loading");
    }
    ctx.setView("none");
    ctx.stage.spin = false;
    ctx.stage.play();
  }

  // ---------- story ----------

  function storyLines(): string[] {
    const texts = ctx.jeu.rules?.texts ?? {};
    const out: string[] = [];
    for (let i = 1; texts[`story_${i}`]; i++) out.push(texts[`story_${i}`]);
    return out.length ? out : STORY_FALLBACK;
  }

  /** The whole story on one screen: one click or one key, and the game begins. */
  function beginStory(): void {
    ctx.storyText.replaceChildren(...storyLines().map((line) => h("p", {}, line)));
    ctx.setView("story");
  }

  /** La partie neuve commence : l'ancienne est effacée (et jamais avant la fin de l'histoire). */
  function endStory(): void {
    ctx.jeu.setFree(false);
    ctx.jeu.forget();
    ctx.store.removeItem(saveIdKey(ctx.worldId()));
    // with lands, the new one has no save and the older games stay
    if (!ctx.jeu.lands) ctx.store.removeItem(saveKey(ctx.worldId()));
    play();
  }

  // the button has its own click
  ctx.story.addEventListener("click", (e) => {
    if (!(e.target as HTMLElement).closest("[data-do=skip]")) endStory();
  });
  ctx.story.addEventListener("keydown", (e) => {
    if (e.repeat || e.code === "Tab" || (e.target as HTMLElement).closest("[data-do=skip]")) return;
    e.preventDefault();
    endStory();
  });

  // ---------- pause ----------

  function openPause(): void {
    ctx.stage.paused = true;
    ctx.stage.release();
    ctx.jeu.session?.save();
    ctx.pauseMenu.replaceChildren(
      wide("Reprendre", () => resume(), "go"),
      ...ctx.own("pause"),
      ...(ctx.page.ownGames ? [] : [wide("Parties", () => ctx.openModal("saves"))]),
      wide("Paramètres", () => ctx.openModal("settings")),
      ...(ctx.jeu.tutorial && !ctx.jeu.tutorial.on ? [wide("Reprendre le tuto", () => {
        ctx.jeu.tutorial?.restart();
        resume();
      })] : []),
      button({ text: "Livre de la civilisation", wide: true, key: keyName("civilisation"), press: () => ctx.openModal("livre") }),
      wide("Sauver et revenir au titre", () => backToTitle()),
      ...ctx.own("pause", true),
    );
    ctx.setView("pause");
  }

  function resume(): void {
    ctx.setView("none");
    ctx.stage.paused = false;
  }

  function backToTitle(then: () => void = ctx.showTitle): void {
    ctx.jeu.session?.save();
    ctx.pause.hidden = true;
    ctx.leaving = true;
    ctx.stage.leave();
    // la vue de loin revient après le fondu ; le temps reste arrêté jusque-là
    const wait = setInterval(() => {
      if (ctx.stage.mode !== "free" || ctx.stage.busy) return; // play() waits for the end of the fade
      clearInterval(wait);
      ctx.stage.paused = false;
      ctx.leaving = false;
      then();
    }, 100);
  }

  /** The land and mode under the screens now. */
  const playing = (code: string, free: boolean) => ctx.jeu.lands?.shown() === code && ctx.jeu.free === free;

  function playGame(code: string, free: boolean): void {
    ctx.closeModal();
    if (playing(code, free)) return ctx.view === "pause" ? resume() : play();
    const apply = () => withRules(() => {
      ctx.showTitle();
      ctx.jeu.setFree(free);
      ctx.jeu.lands!.open(code, free);
      play();
    });
    if (ctx.view !== "pause") return apply();
    backToTitle(apply);
  }
  ctx.withRules = withRules;
  ctx.backToTitle = backToTitle;
  ctx.endStory = endStory;
  ctx.openPause = openPause;
  ctx.openSetup = openSetup;
  ctx.play = play;
  ctx.playGame = playGame;
  ctx.resume = resume;
}
