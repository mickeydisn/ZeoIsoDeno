// the arrows: seen from the card clicked, blue comes in (its direct parents), orange goes out (its direct children)
const cards = [...document.querySelectorAll(".c")], links = document.getElementById("links"), NS = "http://www.w3.org/2000/svg", IN = "#4cc9f0", OUT = "#ff9f43";
let pinned = null;
const near = (id, edges) => new Set([id, ...edges.filter((e) => e[1] === id).map((e) => e[0]), ...edges.filter((e) => e[0] === id).map((e) => e[1])]);
const make = (name, set, into) => { const x = document.createElementNS(NS, name); for (const k in set) x.setAttribute(k, set[k]); into.appendChild(x); return x; };
function showCards(id) {
  const at = new Map(cards.map((c) => [c.dataset.id, c])), edges = cards.flatMap((c) => c.dataset.needs.split(" ").filter((n) => at.has(n)).map((n) => [n, c.dataset.id]));
  const on = id ? near(id, edges) : null, box = links.parentElement, o = box.getBoundingClientRect(), dx = box.scrollLeft - o.left, dy = box.scrollTop - o.top;
  cards.forEach((c) => { c.classList.toggle("off", !!on && !on.has(c.dataset.id)); c.classList.toggle("hot", c.dataset.id === id); });
  links.setAttribute("width", box.offsetWidth); links.setAttribute("height", box.offsetHeight); links.replaceChildren(); links.classList.toggle("top", !!on);
  edges.forEach(([a, b]) => {
    if (!id || a !== id && b !== id) return;
    const p = at.get(a).getBoundingClientRect(), q = at.get(b).getBoundingClientRect(), color = b === id ? IN : OUT;
    const px = p.left + p.width / 2 + dx, py = p.top + p.height / 2 + dy, qx = q.left + q.width / 2 + dx, qy = q.top + q.height / 2 + dy;
    // from edge to edge: down or up when one card is above the other, else sideways
    const tall = q.top >= p.bottom || p.top >= q.bottom, way = tall ? Math.sign(qy - py) : Math.sign(qx - px) || 1;
    const x1 = tall ? px : px + way * p.width / 2, y1 = tall ? py + way * p.height / 2 : py, x2 = tall ? qx : qx - way * q.width / 2, y2 = tall ? qy - way * q.height / 2 : qy;
    const bend = way * Math.min(60, Math.max(6, (tall ? Math.abs(y2 - y1) : Math.abs(x2 - x1)) / 2));
    make("path", { d: tall ? `M${x1},${y1}C${x1},${y1 + bend} ${x2},${y2 - bend} ${x2},${y2}` : `M${x1},${y1}C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`, stroke: color }, links);
    make("path", { d: tall ? `M${x2},${y2}l-5,${-9 * way}h10z` : `M${x2},${y2}l${-9 * way},-5v10z`, class: "tip", fill: color }, links);
  });
}
if (links) {
  links.parentElement.addEventListener("click", (e) => { const c = e.target.closest(".c"); pinned = c && pinned !== c.dataset.id ? c.dataset.id : null; showCards(pinned); });
  new ResizeObserver(() => showCards(pinned)).observe(links.parentElement);
}
// the chain of the workshops
document.querySelectorAll("svg.chain").forEach((chain) => {
  let node = null;
  chain.addEventListener("click", (e) => {
  const n = e.target.closest("g.n"), paths = [...chain.querySelectorAll("path.e")];
  node = n && node !== n.dataset.id ? n.dataset.id : null;
  const on = node ? near(node, paths.map((p) => [p.dataset.a, p.dataset.b])) : null;
  chain.querySelectorAll("g.n").forEach((g) => { g.classList.toggle("off", !!on && !on.has(g.dataset.id)); g.classList.toggle("hot", g.dataset.id === node); });
  paths.forEach((p) => { p.classList.toggle("in", !!node && p.dataset.b === node); p.classList.toggle("out", !!node && p.dataset.a === node); p.classList.toggle("off", !!node && p.dataset.a !== node && p.dataset.b !== node); });
});
});
const find = document.getElementById("find");
if (find) find.addEventListener("input", () => { const q = find.value.toLowerCase(); document.querySelectorAll("tbody tr").forEach((r) => r.hidden = !r.textContent.toLowerCase().includes(q)); });
// only what is new at this age: the rows, blocks and workshops of the older ages go away, on every page once ticked
const only = document.getElementById("only"), pageAge = Number(document.body.dataset.age);
function showOnly() {
  const on = !!only?.checked;
  document.body.classList.toggle("only", on);
  document.querySelectorAll("[data-a]").forEach((e) => e.classList.toggle("old", on && Number(e.dataset.a) < pageAge));
  document.querySelectorAll("table").forEach((t) => { const rows = [...t.querySelectorAll("tbody tr")]; t.classList.toggle("empty", on && rows.length > 0 && rows.every((r) => r.classList.contains("old"))); });
}
if (only) {
  try { only.checked = localStorage.getItem("seulement-cet-age") === "1"; } catch { /* no storage: not kept */ }
  only.addEventListener("change", () => { try { localStorage.setItem("seulement-cet-age", only.checked ? "1" : "0"); } catch { /* not kept */ } showOnly(); });
  showOnly();
}
// the tabs of an age: one section at a time; the next age opens on the same tab
const tabs = [...document.querySelectorAll("nav.tabs a")], bar = document.querySelector("nav.tabs");
function openTab(id, into) {
  document.querySelectorAll("section.tab").forEach((s) => s.classList.toggle("on", s.dataset.tab === id));
  tabs.forEach((a) => { a.classList.toggle("on", a.dataset.tab === id); if (a.dataset.tab === id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  try { localStorage.setItem("onglet", id); } catch { /* not kept */ }
  if (into) return into.scrollIntoView();
  // read far down, the bar is stuck to the top: the new section starts right under it
  const top = document.querySelector("section.tab.on").getBoundingClientRect().top - bar.getBoundingClientRect().bottom;
  if (top < 0) scrollBy(0, top);
}
function fromHash() {
  const e = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))), s = e?.closest("section.tab");
  if (s) openTab(s.dataset.tab, e.matches("h2") ? null : e);
  return !!s;
}
if (bar) {
  document.body.classList.add("tabbed");
  bar.style.top = `${document.querySelector("header").offsetHeight}px`;
  addEventListener("resize", () => bar.style.top = `${document.querySelector("header").offsetHeight}px`);
  addEventListener("click", (e) => { const a = e.target.closest('a[href^="#"]'), id = a?.getAttribute("href").slice(1); if (!a || !tabs.some((t) => t.dataset.tab === id)) return; e.preventDefault(); history.replaceState(null, "", `#${id}`); openTab(id); });
  addEventListener("hashchange", fromHash);
  let last = null;
  try { last = localStorage.getItem("onglet"); } catch { /* the first one */ }
  if (!fromHash()) openTab(tabs.some((t) => t.dataset.tab === last) ? last : tabs[0].dataset.tab);
}
