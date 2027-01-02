// Search and filters of the audit page.
const q = document.getElementById("q"), fam = document.getElementById("fam"), kind = document.getElementById("kind");
const cards = [...document.querySelectorAll(".card")];
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const texts = new Map(cards.map((c) => [c, plain(c.textContent)]));
function filter() {
  const words = plain(q.value).split(/\s+/).filter(Boolean);
  let n = 0;
  for (const c of cards) {
    const kinds = c.dataset.kinds.split(" ").filter(Boolean);
    const ok = words.every((w) => texts.get(c).includes(w)) && (!fam.value || c.dataset.family === fam.value) && (!kind.value || (kind.value === "*" ? kinds.length : kinds.includes(kind.value)));
    c.hidden = !ok;
    if (ok) n++;
  }
  for (const s of document.querySelectorAll(".family")) s.hidden = !s.querySelector(".card:not([hidden])");
  document.getElementById("count").textContent = `${n} / ${cards.length}`;
}
for (const e of [q, fam, kind]) e.addEventListener("input", filter);
// a link to a card shows it even when it is filtered out
addEventListener("hashchange", () => {
  const t = location.hash && document.querySelector(location.hash);
  if (t?.classList.contains("card") && t.hidden) q.value = fam.value = kind.value = "", filter(), t.scrollIntoView();
});
filter();
