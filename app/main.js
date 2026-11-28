// Rendering, search, filters and sorting for the deal board.
// The deals live in data.js; this file turns them into cards and keeps
// the controls (search box, category chips, store and discount filters,
// sort order) in sync with what is shown.

import { CHECKED_AT, CHECKED_NOTE, CATEGORIES, DEALS, STORES, VERDICTS, discountOf, savedOf } from "./data.js";

const money = (n) =>
  "$" +
  n.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });

const VERDICT_ORDER = { "new-low": 0, strong: 1, good: 2, modest: 3 };

const state = {
  query: "",
  category: "All",
  store: "All",
  minDiscount: 0,
  verdict: "All",
  sort: "discount",
  openId: null,
};

const board = document.getElementById("board");
const countLine = document.getElementById("count-line");
const emptyBox = document.getElementById("empty");

function verdictPill(deal) {
  const v = VERDICTS[deal.verdict];
  return `<span class="pill pill-${deal.verdict}" title="${v.blurb}">${v.label}</span>`;
}

function cardHtml(deal) {
  const pct = discountOf(deal);
  const open = state.openId === deal.id;
  return `
  <article class="card${open ? " open" : ""}" data-id="${deal.id}">
    <button class="card-main" type="button" aria-expanded="${open}">
      <span class="card-top">
        <span class="store">${deal.store}</span>
        <span class="cat">${deal.category}</span>
      </span>
      <span class="name">${deal.name}</span>
      <span class="prices">
        <span class="sale">${money(deal.sale)}</span>
        <span class="usual">${money(deal.usual)}</span>
        <span class="off">-${pct}%</span>
      </span>
      <span class="card-foot">
        ${verdictPill(deal)}
        <span class="saved">Save ${money(savedOf(deal))}</span>
      </span>
    </button>
    <div class="detail" ${open ? "" : "hidden"}>
      <p class="why">${deal.note}</p>
      <p class="meta">Checked ${CHECKED_AT} &middot; Source: ${deal.source}</p>
      <p class="meta">Store links go to the store's own search for this product, verified Nov 28, 2026.</p>
      <a class="buy" href="${deal.link}" target="_blank" rel="noopener">View at ${deal.store} &nearr;</a>
    </div>
  </article>`;
}

function sortedDeals(list) {
  const copy = [...list];
  switch (state.sort) {
    case "discount":
      return copy.sort((a, b) => discountOf(b) - discountOf(a) || savedOf(b) - savedOf(a));
    case "saved":
      return copy.sort((a, b) => savedOf(b) - savedOf(a));
    case "price-asc":
      return copy.sort((a, b) => a.sale - b.sale);
    case "price-desc":
      return copy.sort((a, b) => b.sale - a.sale);
    case "verdict":
      return copy.sort(
        (a, b) => VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict] || discountOf(b) - discountOf(a),
      );
    default:
      return copy;
  }
}

function filteredDeals() {
  const q = state.query.trim().toLowerCase();
  return DEALS.filter((d) => {
    if (state.category !== "All" && d.category !== state.category) return false;
    if (state.store !== "All" && d.store !== state.store) return false;
    if (discountOf(d) < state.minDiscount) return false;
    if (state.verdict !== "All" && d.verdict !== state.verdict) return false;
    if (q && !(d.name + " " + d.store + " " + d.category + " " + d.note).toLowerCase().includes(q)) return false;
    return true;
  });
}

function render() {
  const list = sortedDeals(filteredDeals());
  board.innerHTML = list.map(cardHtml).join("");
  const total = DEALS.length;
  countLine.textContent =
    list.length === total
      ? `Showing all ${total} deals`
      : `Showing ${list.length} of ${total} deals`;
  emptyBox.hidden = list.length !== 0;
}

function renderStats() {
  const totalSaved = DEALS.reduce((s, d) => s + savedOf(d), 0);
  const avg = Math.round(DEALS.reduce((s, d) => s + discountOf(d), 0) / DEALS.length);
  const lows = DEALS.filter((d) => d.verdict === "new-low").length;
  document.getElementById("stat-deals").textContent = DEALS.length;
  document.getElementById("stat-saved").textContent = money(Math.round(totalSaved));
  document.getElementById("stat-avg").textContent = avg + "%";
  document.getElementById("stat-lows").textContent = lows;
  document.getElementById("checked-line").textContent = "Prices checked " + CHECKED_AT + ".";
  document.getElementById("method-note").textContent = CHECKED_NOTE;
}

function renderTopPicks() {
  const picks = [...DEALS]
    .sort((a, b) => discountOf(b) - discountOf(a) || savedOf(b) - savedOf(a))
    .slice(0, 3);
  document.getElementById("top-picks").innerHTML = picks
    .map(
      (d, i) => `
    <button class="pick${i === 0 ? " pick-featured" : ""}" type="button" data-id="${d.id}">
      <span class="pick-rank">#${i + 1}</span>
      <span class="pick-name">${d.name}</span>
      <span class="pick-price">${money(d.sale)} <s>${money(d.usual)}</s> <b>-${discountOf(d)}%</b></span>
      <span class="pick-store">${d.store} &middot; ${VERDICTS[d.verdict].label}</span>
    </button>`,
    )
    .join("");
}

function buildChips() {
  const box = document.getElementById("category-chips");
  const all = ["All", ...CATEGORIES];
  box.innerHTML = all
    .map(
      (c) =>
        `<button type="button" class="chip${state.category === c ? " active" : ""}" data-cat="${c}">${c}</button>`,
    )
    .join("");
}

function buildStoreOptions() {
  const sel = document.getElementById("store-filter");
  sel.innerHTML =
    `<option value="All">All stores</option>` +
    STORES.map((s) => `<option value="${s}">${s}</option>`).join("");
}

function buildDiscountOptions() {
  const sel = document.getElementById("discount-filter");
  sel.innerHTML = [0, 20, 30, 40, 50, 60]
    .map((p) => `<option value="${p}">${p === 0 ? "Any discount" : p + "% off or more"}</option>`)
    .join("");
}

function buildVerdictOptions() {
  const sel = document.getElementById("verdict-filter");
  sel.innerHTML =
    `<option value="All">All verdicts</option>` +
    Object.entries(VERDICTS)
      .map(([key, v]) => `<option value="${key}">${v.label}</option>`)
      .join("");
}

function focusDeal(id) {
  state.openId = id;
  render();
  const el = board.querySelector(`[data-id="${id}"]`);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
}

document.getElementById("search").addEventListener("input", (e) => {
  state.query = e.target.value;
  render();
});

document.getElementById("category-chips").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-cat]");
  if (!btn) return;
  state.category = btn.dataset.cat;
  buildChips();
  render();
});

document.getElementById("store-filter").addEventListener("change", (e) => {
  state.store = e.target.value;
  render();
});

document.getElementById("discount-filter").addEventListener("change", (e) => {
  state.minDiscount = Number(e.target.value);
  render();
});

document.getElementById("verdict-filter").addEventListener("change", (e) => {
  state.verdict = e.target.value;
  render();
});

document.getElementById("sort").addEventListener("change", (e) => {
  state.sort = e.target.value;
  render();
});

board.addEventListener("click", (e) => {
  const main = e.target.closest(".card-main");
  if (!main) return;
  const id = main.closest(".card").dataset.id;
  state.openId = state.openId === id ? null : id;
  render();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.openId) {
    state.openId = null;
    render();
  }
});

document.getElementById("top-picks").addEventListener("click", (e) => {
  const pick = e.target.closest("[data-id]");
  if (!pick) return;
  focusDeal(pick.dataset.id);
});

document.getElementById("reset").addEventListener("click", () => {
  state.query = "";
  state.category = "All";
  state.store = "All";
  state.minDiscount = 0;
  state.verdict = "All";
  state.sort = "discount";
  state.openId = null;
  document.getElementById("search").value = "";
  document.getElementById("store-filter").value = "All";
  document.getElementById("discount-filter").value = "0";
  document.getElementById("verdict-filter").value = "All";
  document.getElementById("sort").value = "discount";
  buildChips();
  render();
});

buildChips();
buildStoreOptions();
buildDiscountOptions();
buildVerdictOptions();
renderStats();
renderTopPicks();
render();
