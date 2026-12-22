/**
 * The capsule's orders, with the mouse: take one, fulfil it (state prepared), choose a plan, refuse the next three,
 * reload and find it all again. Played at the end of the "recherche" trial of menus.ts.
 */
import { wait } from "./lib.ts";

export async function orders(p: any, check: (n: string, ok: boolean, info?: unknown) => void, shot: (n: string) => Promise<unknown>) {
  const ev = (f: any, ...a: any[]): Promise<any> => p.evaluate(f, ...a);
  const state = (): Promise<any> => ev(() => (globalThis as any).__jeu.session.state);
  const click = async (sel: string) => { await p.click(sel); await wait(300); };
  const text = () => ev(() => document.querySelector(".zm-orders:not([hidden])")?.textContent ?? "");
  /** The pace is reached: `n` pieces made by a building in the last minute, and `held` seconds already held. */
  const fed = async (item: string, n: number, held: number) => {
    await ev((item: string, n: number, held: number) => {
      const s = (globalThis as any).__jeu.session;
      s.state.stats.recent.push({ t: s.state.time, item, n, kind: "in", from: 1 });
      s.state.order.held = held;
      s.dispatch({ type: "tick", dt: 0.25 });
    }, item, n, held);
    await wait(500);
  };

  // the trial before this one researched a plan: without it, three are left to offer
  await ev(() => { const s = (globalThis as any).__jeu.session.state; s.unlocks = s.unlocks.filter((id: string) => id !== "hotte"); s.research = null; });
  await p.keyboard.press("KeyO");
  await wait(400);
  check("O ouvre les commandes", /24 bois/.test(await text()), await text());
  await click(".zm-orders [data-take=order_wood]");
  check("Prendre lance la commande", (await state()).order?.id === "order_wood");
  await fed("wood", 30, 70);
  check("débit et temps tenu affichés", /30 \/ 24 par minute/.test(await text()) && /Temps tenu : 7\d s sur 120/.test(await text()), await text());
  await shot("4-commande-en-cours");
  await fed("wood", 0, 121);
  const offer = (await state()).offer ?? [];
  check("réussite : 3 cartes et « Aucun plan »", offer.length === 3 && (await ev(() => document.querySelectorAll(".zo-card").length)) === 3 && /Aucun plan \(défi\)/.test(await text()), offer);
  await shot("5-cartes");
  const chosen = offer[0];
  await click(`.zm-orders [data-plan=${chosen}]`);
  check("le plan choisi est acquis, la fenêtre se ferme", (await state()).unlocks.includes(chosen) && !(await text()), chosen);

  await ev(() => { (globalThis as any).__jeu.session.state.age = 2; });
  await p.keyboard.press("KeyO");
  await wait(400);
  await click(".zm-orders [data-take=order_brick]");
  await fed("brick", 40, 121);
  const second = (await state()).offer ?? [];
  await click(".zm-orders [data-refuse]");
  const s = await state();
  // a plan already known (chosen at the first order) is not offered again
  check("Aucun plan : rien de donné, les refus comptés", !s.offer && second.length >= 2 && s.plansRefused === second.length && second.every((id: string) => id === chosen || !s.unlocks.includes(id)), second);
  await ev(() => (globalThis as any).__jeu.session.save());
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__w3d?.mode === "player" && (globalThis as any).__jeu?.session, { timeout: 40000 });
  await wait(1500);
  const back = await state();
  check("après rechargement : même état", back.unlocks.includes(chosen) && back.plansRefused === second.length && !back.offer && !back.order && back.ordersDone?.join() === "order_wood,order_brick", { done: back.ordersDone, refused: back.plansRefused });
}
