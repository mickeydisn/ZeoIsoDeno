// Run inside a page: what is visible, its box, cut or overflowing texts, tabs. Shared by the audits of the panels (inpage.js)
// and of the dungeon games (../dungeon/audit/). Output: window.Look.
window.Look = (() => {
  const seen = (e) => !e.closest("[hidden]") && e.getClientRects().length > 0 && e.offsetWidth > 0 && e.offsetHeight > 0 && getComputedStyle(e).visibility !== "hidden";
  const all = (sel) => [...document.querySelectorAll(sel)].filter(seen);
  const box = (sel) => {
    const r = all(sel).map((e) => e.getBoundingClientRect()).filter((b) => b.right > 0 && b.bottom > 0 && b.left < innerWidth && b.top < innerHeight);
    if (!r.length) return null;
    const x = Math.max(0, Math.min(...r.map((b) => b.left)) - 6), y = Math.max(0, Math.min(...r.map((b) => b.top)) - 6);
    return { x, y, width: Math.min(innerWidth, Math.max(...r.map((b) => b.right)) + 6) - x, height: Math.min(innerHeight, Math.max(...r.map((b) => b.bottom)) + 6) - y };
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
  return { seen, all, box, check, tabs, pick };
})();
