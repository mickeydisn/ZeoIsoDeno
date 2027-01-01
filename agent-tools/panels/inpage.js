// Run inside the game page, after look.js: opens what the catalog asks.
window.A = (() => {
  const H = () => __jeu.isoHud;
  const { seen, all, box, check, tabs, pick } = Look;
  const press = (sel) => {
    const e = all(sel)[0];
    if (!e) throw new Error("introuvable : " + sel);
    e.click();
  };
  const button = (text) => {
    const e = all("button").find((b) => b.textContent.trim().startsWith(text));
    if (!e) throw new Error("bouton introuvable : " + text);
    e.click();
  };
  const open = (re, unbuilt = false) => {
    const q = __jeu.session.state.placed.find((p) => new RegExp(re).test(p.build) && !p.build.includes("~") && !!p.built !== unbuilt);
    if (!q) throw new Error("aucun bâtiment de cette sorte dans la partie gardée");
    H().openDepot(q.id);
  };
  // the card of a village that grows stays on top of everything: hidden, but for its own picture
  document.head.insertAdjacentHTML("beforeend", "<style>body:not(.show-choice) .choice-card { display: none !important }</style>");
  const reset = () => {
    document.body.classList.remove("show-choice");
    if (!window.__jeu?.isoHud) return;
    all(".watch [data-do=unwatch]")[0]?.click();
    all(".menus[data-view=pause] button").find((b) => b.textContent.trim().startsWith("Continuer"))?.click();
    for (const b of all(".orders-box .ui-head button")) b.click();
    for (const e of document.querySelectorAll(".problem, #errorScreen, .cheer")) e.remove();
    dispatchEvent(new Event("zeoiso-research-close"));
    H().frames.closeAll();
    // the lines of the left column left open would push the next ones off the screen
    for (const s of document.querySelectorAll("section.block.open:not([data-block=offer])")) s.querySelector(":scope > div > button")?.click();
    H().nav.showBar(null);
    H().shell.drop?.();
    H().tip(null);
    // a window may have sent the camera far away: back over the player
    H().shell.look?.(__iso.scene.walk.pos.x, __iso.scene.walk.pos.y);
  };
  /** Where the mouse goes to hover a building that is in sight. */
  const spot = () => {
    for (const p of __jeu.session.state.placed) {
      const c = p.cells[0], at = c && __iso.scene.camera.screenOf({ x: c.x + 0.5, y: c.y + 0.5 }, 0.5);
      if (at && at.x > 300 && at.x < innerWidth - 300 && at.y > 150 && at.y < innerHeight - 150 && document.elementFromPoint(at.x, at.y)?.id === "world") return at;
    }
    throw new Error("aucun bâtiment en vue");
  };
  /** Every sort of building of the game opened once: its window and its tabs. */
  const survey = async () => {
    const found = {};
    for (const q of __jeu.session.state.placed) {
      if (found[q.build] || q.build.includes("~") || !q.built) continue;
      reset();
      H().openDepot(q.id);
      await new Promise((r) => setTimeout(r, 200));
      found[q.build] = all("[data-dialog]").filter((w) => w.dataset.dialog !== "choice").map((w) => ({ frame: w.dataset.dialog, tabs: tabs(`[data-dialog=${w.dataset.dialog}] [role=tab]`).map((t) => t.id) }));
    }
    reset();
    return found;
  };
  return { press, button, open, reset, spot, box, check, tabs, pick, survey };
})();
