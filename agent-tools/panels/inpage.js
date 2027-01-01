// Run inside the game page: opens what the catalog asks, and looks at what is drawn (cut or overflowing text).
window.A = (() => {
  const H = () => __jeu.isoHud;
  const seen = (e) => !e.closest("[hidden]") && e.getClientRects().length > 0 && e.offsetWidth > 0 && e.offsetHeight > 0 && getComputedStyle(e).visibility !== "hidden";
  const all = (sel) => [...document.querySelectorAll(sel)].filter(seen);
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
  const box = (sel) => {
    const r = all(sel).map((e) => e.getBoundingClientRect()).filter((b) => b.right > 0 && b.bottom > 0 && b.left < innerWidth && b.top < innerHeight);
    if (!r.length) return null;
    const x = Math.max(0, Math.min(...r.map((b) => b.left)) - 6), y = Math.max(0, Math.min(...r.map((b) => b.top)) - 6);
    return { x, y, width: Math.min(innerWidth, Math.max(...r.map((b) => b.right)) + 6) - x, height: Math.min(innerHeight, Math.max(...r.map((b) => b.bottom)) + 6) - y };
  };
  /** Where the mouse goes to hover a building that is in sight. */
  const spot = () => {
    for (const p of __jeu.session.state.placed) {
      const c = p.cells[0], at = c && __iso.scene.camera.screenOf({ x: c.x + 0.5, y: c.y + 0.5 }, 0.5);
      if (at && at.x > 300 && at.x < innerWidth - 300 && at.y > 150 && at.y < innerHeight - 150 && document.elementFromPoint(at.x, at.y)?.id === "world") return at;
    }
    throw new Error("aucun bâtiment en vue");
  };
  /** Cut texts, texts out of their panel, a panel out of the screen. */
  const check = (sel) => {
    const out = new Set(), say = (e) => e.textContent.trim().replace(/\s+/g, " ").slice(0, 50);
    for (const root of all(sel)) {
      const r = root.getBoundingClientRect();
      // wholly out of sight (the loupe keeps the bubbles of far buildings): nothing is cut
      if (r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) continue;
      if (r.right > innerWidth + 2 || r.bottom > innerHeight + 2 || r.left < -2 || r.top < -2) out.add("le panneau sort de l'écran");
      for (const e of [root, ...root.querySelectorAll("*")]) {
        if (!seen(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const s = getComputedStyle(e), cutX = e.clientWidth && e.scrollWidth > e.clientWidth + 2 && s.overflowX !== "visible" && s.overflowX !== "auto" && s.overflowX !== "scroll";
        const cutY = e.clientHeight && e.scrollHeight > e.clientHeight + 4 && s.overflowY === "hidden";
        if (cutX || cutY) out.add("texte coupé : « " + say(e) + " »");
        const b = e.getBoundingClientRect();
        let scrolls = false;
        for (let p = e.parentElement; p && p !== root.parentElement; p = p.parentElement) scrolls ||= getComputedStyle(p).overflowX !== "visible";
        if (!scrolls && b.width && b.right > r.right + 3 && r.width > 20) out.add("texte qui déborde : « " + say(e) + " »");
      }
    }
    return [...out].slice(0, 6);
  };
  const tabs = (sel) => all(sel).map((e, i) => ({ i, id: e.dataset.tab ?? e.dataset.tabId ?? e.dataset.cat ?? String(i), label: (e.textContent.trim() || e.title || e.getAttribute("aria-label") || "").replace(/\s+/g, " ") }));
  const pick = (sel, i) => all(sel)[i]?.click();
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
