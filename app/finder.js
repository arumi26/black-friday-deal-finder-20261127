// Bargain Beacon — deal finder logic: verdicts, search, filters, sorting,
// cross-store comparison and the per-deal detail view. No network calls:
// every deal comes from deals.js, which ships with the site.

import { deals, CATEGORIES, STORES, CHECKED_LABEL } from "./deals.js";

const money = (n) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const pctOff = (d) => Math.round((1 - d.price / d.was) * 100);
const saved = (d) => d.was - d.price;

// The "really a deal" verdict, from the discount against the usual price.
// Tiers are deliberately conservative: a small cut on a new model is called
// routine, not a bargain.
export function verdictFor(d) {
  const p = pctOff(d);
  if (p >= 50) return { level: "standout", label: "Standout deal", why: `${p}% off the usual price — a deep cut, not a token discount.` };
  if (p >= 40) return { level: "strong", label: "Strong deal", why: `${p}% off the usual price — well below what this usually sells for.` };
  if (p >= 30) return { level: "good", label: "Good deal", why: `${p}% off the usual price — a real saving.` };
  if (p >= 20) return { level: "fair", label: "Fair saving", why: `${p}% off the usual price — worth it if you wanted it anyway.` };
  return { level: "routine", label: "Routine sale", why: `Only ${p}% off the usual price — check the price at checkout before you buy.` };
}

// Same product at another store on this board, for the price comparison.
export function sameProductElsewhere(d) {
  return deals.filter((x) => x.id !== d.id && x.title === d.title);
}

const state = {
  query: "",
  category: "All",
  store: "All",
  minDiscount: 0,
  sort: "discount",
};

// A filtered view can be shared as a link: ?q=airpods&cat=Audio&store=Amazon&mind=40&sort=discount
{
  const params = new URLSearchParams(location.search);
  const q = params.get("q");
  if (q) state.query = q;
  const cat = params.get("cat");
  if (cat && CATEGORIES.includes(cat)) state.category = cat;
  const store = params.get("store");
  if (store && STORES.includes(store)) state.store = store;
  const mind = Number(params.get("mind"));
  if ([20, 30, 40, 50].includes(mind)) state.minDiscount = mind;
  const sort = params.get("sort");
  if (["discount", "savings", "price-low", "price-high", "name"].includes(sort)) state.sort = sort;
}

function applyFilters(list) {
  const q = state.query.trim().toLowerCase();
  return list.filter((d) => {
    if (state.category !== "All" && d.category !== state.category) return false;
    if (state.store !== "All" && d.store !== state.store) return false;
    if (pctOff(d) < state.minDiscount) return false;
    if (q && !(d.title + " " + d.store + " " + d.category).toLowerCase().includes(q)) return false;
    return true;
  });
}

function applySort(list) {
  const arr = [...list];
  if (state.sort === "discount") arr.sort((a, b) => pctOff(b) - pctOff(a) || saved(b) - saved(a));
  else if (state.sort === "savings") arr.sort((a, b) => saved(b) - saved(a));
  else if (state.sort === "price-low") arr.sort((a, b) => a.price - b.price);
  else if (state.sort === "price-high") arr.sort((a, b) => b.price - a.price);
  else if (state.sort === "name") arr.sort((a, b) => a.title.localeCompare(b.title));
  return arr;
}

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function dealCard(d) {
  const v = verdictFor(d);
  const others = sameProductElsewhere(d);
  const cheaper = others.find((o) => o.price < d.price);
  const pricier = others.find((o) => o.price > d.price);
  return `<article class="card" data-id="${d.id}">
    <div class="card-top">
      <span class="store">${esc(d.store)}</span>
      <span class="cat">${esc(d.category)}</span>
      <span class="verdict ${v.level}">${v.label}</span>
    </div>
    <h3><a href="#/deal/${d.id}">${esc(d.title)}</a></h3>
    <p class="prices"><span class="sale">${money(d.price)}</span>
      <span class="was">${money(d.was)}</span>
      <span class="off">${pctOff(d)}% off</span></p>
    <p class="save">You save ${money(saved(d))}</p>
    <p class="note">${esc(d.note)}</p>
    ${cheaper ? `<p class="compare">Cheaper at ${esc(cheaper.store)}: ${money(cheaper.price)}</p>` : ""}
    ${!cheaper && pricier ? `<p class="compare good">Lowest price on this board for this product.</p>` : ""}
    <p class="checked">Checked ${CHECKED_LABEL} · Source: ${esc(d.source)}</p>
    <p class="actions"><a class="btn" href="${esc(d.url)}" target="_blank" rel="noopener">View at ${esc(d.store)} ↗</a>
    <a class="btn ghost" href="#/deal/${d.id}">Details</a></p>
  </article>`;
}

function renderList() {
  const list = applySort(applyFilters(deals));
  const grid = document.getElementById("grid");
  const count = document.getElementById("count");
  count.textContent = `${list.length} of ${deals.length} deals`;
  grid.innerHTML = list.length
    ? list.map(dealCard).join("")
    : `<p class="empty">No deals match those filters. Try clearing the search or lowering the minimum discount.</p>`;
}

function renderDetail(id) {
  const d = deals.find((x) => x.id === id);
  const main = document.getElementById("main");
  if (!d) {
    main.innerHTML = `<p class="empty">That deal is not on this board. <a href="#/">Back to all deals</a></p>`;
    return;
  }
  const v = verdictFor(d);
  const others = sameProductElsewhere(d);
  main.innerHTML = `<section class="detail">
    <p><a href="#/">← All deals</a></p>
    <div class="card-top">
      <span class="store">${esc(d.store)}</span>
      <span class="cat">${esc(d.category)}</span>
      <span class="verdict ${v.level}">${v.label}</span>
    </div>
    <h2>${esc(d.title)}</h2>
    <p class="prices big"><span class="sale">${money(d.price)}</span>
      <span class="was">${money(d.was)}</span>
      <span class="off">${pctOff(d)}% off</span></p>
    <p class="save">You save ${money(saved(d))} off the usual price of ${money(d.was)}.</p>
    <h3>Is it really a deal?</h3>
    <p>${v.why} ${esc(d.note)}</p>
    ${others.length ? `<h3>Same product at other stores</h3>
      <ul class="compare-list">${others.map((o) => `<li>${esc(o.store)}: <strong>${money(o.price)}</strong> (${pctOff(o)}% off) — <a href="${esc(o.url)}" target="_blank" rel="noopener">view ↗</a></li>`).join("")}</ul>
      <p>${d.price <= Math.min(...others.map((o) => o.price)) ? "This is the lowest price for this product on this board." : "Another store on this board sells it cheaper — check there first."}</p>` : `<p>No other store on this board lists this exact product.</p>`}
    <h3>Where the price was checked</h3>
    <p>Price checked ${CHECKED_LABEL}. Source: ${esc(d.source)}. Prices can change by the hour — confirm the price in your cart before you pay.</p>
    <p class="actions"><a class="btn" href="${esc(d.url)}" target="_blank" rel="noopener">View at ${esc(d.store)} ↗</a></p>
  </section>`;
}

function renderHome() {
  document.getElementById("main").innerHTML = `
    <section class="stats" id="stats"></section>
    <section class="controls" id="controls"></section>
    <p class="count" id="count"></p>
    <section class="grid" id="grid"></section>`;
  buildStats();
  buildControls();
  renderList();
}

function buildStats() {
  const best = [...deals].sort((a, b) => pctOff(b) - pctOff(a))[0];
  const avg = Math.round(deals.reduce((s, d) => s + pctOff(d), 0) / deals.length);
  const totalSaved = deals.reduce((s, d) => s + saved(d), 0);
  document.getElementById("stats").innerHTML = `
    <div class="stat"><strong>${deals.length}</strong><span>verified deals</span></div>
    <div class="stat"><strong>${new Set(deals.map((d) => d.store)).size}</strong><span>stores</span></div>
    <div class="stat"><strong>${new Set(deals.map((d) => d.category)).size}</strong><span>categories</span></div>
    <div class="stat"><strong>${pctOff(best)}% off</strong><span>biggest cut</span></div>
    <div class="stat"><strong>${avg}%</strong><span>average discount</span></div>
    <div class="stat"><strong>${money(totalSaved)}</strong><span>total savings if you bought one of each</span></div>`;
}

function buildControls() {
  const c = document.getElementById("controls");
  c.innerHTML = `
    <label class="search">Search <input id="q" type="search" placeholder="Try “airpods”, “TV”, “lego”…" value="${esc(state.query)}"></label>
    <label>Category <select id="cat">${CATEGORIES.map((x) => `<option ${x === state.category ? "selected" : ""}>${x}</option>`).join("")}</select></label>
    <label>Store <select id="store">${STORES.map((x) => `<option ${x === state.store ? "selected" : ""}>${x}</option>`).join("")}</select></label>
    <label>Min. discount <select id="mind">
      ${[0, 20, 30, 40, 50].map((n) => `<option value="${n}" ${n === state.minDiscount ? "selected" : ""}>${n === 0 ? "Any discount" : n + "% off or more"}</option>`).join("")}
    </select></label>
    <label>Sort <select id="sort">
      <option value="discount" ${state.sort === "discount" ? "selected" : ""}>Biggest discount first</option>
      <option value="savings" ${state.sort === "savings" ? "selected" : ""}>Biggest $ saving first</option>
      <option value="price-low" ${state.sort === "price-low" ? "selected" : ""}>Lowest price first</option>
      <option value="price-high" ${state.sort === "price-high" ? "selected" : ""}>Highest price first</option>
      <option value="name" ${state.sort === "name" ? "selected" : ""}>Name A–Z</option>
    </select></label>`;
  document.getElementById("q").addEventListener("input", (e) => { state.query = e.target.value; renderList(); });
  document.getElementById("cat").addEventListener("change", (e) => { state.category = e.target.value; renderList(); });
  document.getElementById("store").addEventListener("change", (e) => { state.store = e.target.value; renderList(); });
  document.getElementById("mind").addEventListener("change", (e) => { state.minDiscount = Number(e.target.value); renderList(); });
  document.getElementById("sort").addEventListener("change", (e) => { state.sort = e.target.value; renderList(); });
}

function route() {
  const m = location.hash.match(/^#\/deal\/([\w-]+)$/);
  if (m) renderDetail(m[1]);
  else renderHome();
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", route);
route();
