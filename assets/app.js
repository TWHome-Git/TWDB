

const SITE_ROOT = new URL("../", import.meta.url);
const siteUrl = (path) => new URL(path, SITE_ROOT).href;

const HOMEDB_RAW = "https://raw.githubusercontent.com/TWHome-Git/TWHomeDB/";
const HOMEDB_BRANCH = "main";

const ETA_DATA = siteUrl("data/eta/");

const ETA_CHAR_IMAGE_BASE = siteUrl("assets/images/etachar/");
const SIM_IMG_BASE = siteUrl("assets/images/items/");
const ETC_IMAGE_V = "";
const assetUrl = (url) => url;

const ETA_RANKING_URL = `${HOMEDB_RAW}${HOMEDB_BRANCH}/eta_ranking.json`;
const ETA_INDEX_URL = `${HOMEDB_RAW}${HOMEDB_BRANCH}/ranking_index.json`;
const ETA_META_URL = `${HOMEDB_RAW}${HOMEDB_BRANCH}/eta_meta.json`;
const etaSnapshotUrl = (sha) => `${HOMEDB_RAW}${encodeURIComponent(sha)}/eta_ranking.json`;
const ETA_CHARACTER_BY_CODE = {
  0: "루시안", 1: "보리스", 2: "막시민", 3: "시벨린", 4: "조슈아",
  5: "란지에", 6: "이자크", 7: "밀라", 8: "티치엘", 9: "이스핀",
  10: "나야트레이", 11: "아나이스", 12: "클로에", 13: "벤야", 14: "이솔렛",
  15: "로아미니", 16: "녹턴", 17: "리체", 18: "예프넨",
};
const etaCharImageUrl = (code) => `${ETA_CHAR_IMAGE_BASE}${encodeURIComponent(ETA_CHARACTER_BY_CODE[code] || code)}.png${ETC_IMAGE_V}`;

const eta = {
  servers: {},
  server: "",
  collectDate: null,
  lastUpdate: null,
  prevServers: null,
  prevDate: null,
  compareDays: 1,
  category: "전체",
  query: "",
  sort: "rank",
  sortDir: "desc",
  loaded: false,
  loading: false,
  index: null,
  date: "",
  visible: [],
  shown: 0,
  prevMap: null,
  deltaTitle: "",
};

function etaCurrentRows() {
  return eta.servers[eta.server] || [];
}

const $ = (sel) => document.querySelector(sel);
const els = {
  etaSearchInput: $("#etaSearchInput"),
  etaDateSelect: $("#etaDateSelect"),
  etaCount: $("#etaCount"),
  etaUpdatedDate: $("#etaUpdatedDate"),
  etaLapisUse: $("#etaLapisUse"),
  etaCompareSelect: $("#etaCompareSelect"),
  etaTabButtons: document.querySelectorAll("[data-eta-tab]"),
  etaPanels: document.querySelectorAll("[data-eta-panel]"),
  etaCalcFrom: $("#etaCalcFrom"),
  etaCalcTo: $("#etaCalcTo"),
  etaCalcResult: $("#etaCalcResult"),
  etaCalcSourceList: $("#etaCalcSourceList"),
  etaSummaryTable: $("#etaSummaryTable"),
  etaLevelTable: $("#etaLevelTable"),
  etaServerTabs: $("#etaServerTabs"),
  etaRankingHead: $("#etaRankingHead"),
  popRangeButtons: $("#popRangeButtons"),
  popBandButtons: $("#popBandButtons"),
  popModeButtons: $("#popModeButtons"),
  popFromDate: $("#popFromDate"),
  popToDate: $("#popToDate"),
  popServerTabs: $("#popServerTabs"),
  popTotal: $("#popTotal"),
  popRangeLabel: $("#popRangeLabel"),
  popLapisUse: $("#popLapisUse"),
  brkRangeButtons: $("#brkRangeButtons"),
  brkFromDate: $("#brkFromDate"),
  brkToDate: $("#brkToDate"),
  brkLevelButtons: $("#brkLevelButtons"),
  brkCodeButtons: $("#brkCodeButtons"),
  brkServerTabs: $("#brkServerTabs"),
  brkTotal: $("#brkTotal"),
  brkRangeLabel: $("#brkRangeLabel"),
  brkLapis: $("#brkLapis"),
  brkBody: $("#brkBody"),
  brkSearch: $("#brkSearch"),
  popChart: $("#popChart"),
  popEmpty: $("#popEmpty"),
  popLegend: $("#popLegend"),
  popLegendTotal: $("#popLegendTotal"),
  popSelectAll: $("#popSelectAll"),
  popSelectNone: $("#popSelectNone"),
  etaSidebar: $("#etaSidebar"),
  etaCharacterList: $("#etaCharacterList"),
  etaRankingBody: $("#etaRankingBody"),
  etaHistoryModal: $("#etaHistoryModal"),
  etaHistoryTitle: $("#etaHistoryTitle"),
  etaHistoryNote: $("#etaHistoryNote"),
  etaHistoryBody: $("#etaHistoryBody"),
  etaNewDateSelect: $("#etaNewDateSelect"),
  etaMoveSearch: $("#etaMoveSearch"),
  etaMoveResult: $("#etaMoveResult"),
  etaNewServerTabs: $("#etaNewServerTabs"),
  etaNewRange: $("#etaNewRange"),
  etaNewGroups: $("#etaNewGroups"),
  etaListWrap: $(".eta-list-wrap"),
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("ko-KR");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function clean(value) {
  return String(value ?? "").trim();
}

function listPlaceholderRow(colspan, isLoaded, emptyTitle, emptyHint) {
  const inner = isLoaded
    ? `<strong>${emptyTitle}</strong><span>${emptyHint}</span>`
    : `<div class="loading-spinner" role="status" aria-label="불러오는 중"></div><span>데이터를 불러오는 중입니다.</span>`;
  return `
    <tr><td colspan="${colspan}">
      <div class="empty-state${isLoaded ? "" : " is-loading"}">${inner}</div>
    </td></tr>
  `;
}

const modalNav = { open: null };

function modalShow(el) {
  if (!el || !el.hidden) return;
  el.hidden = false;
  history.pushState({ twModal: true }, "", location.href);
  modalNav.open = el;
}

function modalHide(el) {
  if (!el || el.hidden) return;
  el.hidden = true;
  el.dispatchEvent(new Event("tw-modal-hide"));
  if (modalNav.open === el) {
    modalNav.open = null;
    if (history.state?.twModal) history.back();
  }
}

function modalPop() {
  const el = modalNav.open;
  if (!el) return;
  modalNav.open = null;
  el.hidden = true;
  el.dispatchEvent(new Event("tw-modal-hide"));
}

function pageTitleSync() {
  const title = document.getElementById("pageTitle");
  const panel = document.querySelector(".main-panel.is-active");
  if (!title || !panel) return;
  const tab = panel.querySelector(":scope > .db-subtabs > .db-subtab.is-active")
    || document.querySelector(`[data-main-tab="${CSS.escape(panel.dataset.mainPanel)}"]`);
  const name = tab?.textContent.trim() || "";
  if (title.textContent === name) return;
  title.textContent = name;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  title.animate?.([{ opacity: 0, transform: "translateX(-18px)" }, {}], { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
}

function themeCurrent() {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function themeSync() {
  const dark = themeCurrent() === "dark";
  const button = document.getElementById("themeToggle");
  if (!button) return;
  button.setAttribute("aria-label", dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기");
  const label = button.querySelector(".theme-toggle-label");
  if (label) label.textContent = dark ? "라이트 모드" : "다크 모드";
}

function wireTheme() {
  themeSync();
  document.getElementById("themeToggle")?.addEventListener("click", () => {
    const next = themeCurrent() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("tw-theme", next); } catch {}
    themeSync();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", themeSync);
}

const SUGGEST_MAX = 10;
const SUGGEST_CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const suggestSquash = (text) => String(text).toLowerCase().replace(/[\s\u2000-\u2bff\u3000-\u303f()[\]\-_·.,]/g, "");
const suggestInitials = (text) => [...text].map((ch) => {
  const code = ch.charCodeAt(0) - 0xac00;
  return code >= 0 && code < 11172 ? SUGGEST_CHO[Math.floor(code / 588)] : ch;
}).join("");
const suggestKeyCache = new Map();
function suggestKeys(text) {
  let keys = suggestKeyCache.get(text);
  if (!keys) {
    const squashed = suggestSquash(text);
    keys = [squashed, suggestInitials(squashed)];
    if (suggestKeyCache.size > 50000) suggestKeyCache.clear();
    suggestKeyCache.set(text, keys);
  }
  return keys;
}
function suggestRank(text, query) {
  const [squashed, initials] = suggestKeys(text);
  if (squashed.startsWith(query)) return 0;
  if (squashed.includes(query)) return 1;
  if (/^[ㄱ-ㅎ]+$/.test(query)) {
    if (initials.startsWith(query)) return 0;
    if (initials.includes(query)) return 1;
  }
  return -1;
}

function suggestUnique(list) {
  const seen = new Set();
  return list.filter((item) => item.text && !seen.has(item.text) && seen.add(item.text));
}

const SEARCH_LIVE = new Set(["etaWatchSearch"]);
const SEARCH_HINT = " (Enter)";
let suggestAttach = () => {};

function wireSuggest() {
  const sources = new Map();
  const box = document.createElement("div");
  box.className = "site-suggest";
  box.hidden = true;
  box.setAttribute("role", "listbox");
  document.body.appendChild(box);
  let input = null;
  let rows = [];
  let chosen = -1;

  const close = () => { box.hidden = true; box.innerHTML = ""; rows = []; chosen = -1; };
  const place = () => {
    if (!input) return;
    const rect = input.getBoundingClientRect();
    box.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - Math.max(rect.width, 240) - 8))}px`;
    box.style.top = `${rect.bottom + 4}px`;
    box.style.width = `${Math.max(rect.width, 240)}px`;
  };
  const mark = () => box.querySelectorAll(".site-suggest-row").forEach((row, index) => row.classList.toggle("is-active", index === chosen));
  const pick = (row) => {
    const target = input;
    close();
    if (!target) return;
    target.value = row.text;
    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.blur();
  };
  const open = (target) => {
    input = target;
    const query = suggestSquash(target.value.trim());
    if (!query) { close(); return; }
    let list = [];
    try { list = sources.get(target)?.() || []; } catch (error) { list = []; }
    const found = [];
    for (const item of list) {
      const rank = suggestRank(item.text, query);
      if (rank >= 0) found.push([rank, item]);
    }
    if (!found.length || (found.length === 1 && suggestSquash(found[0][1].text) === query)) { close(); return; }
    found.sort((a, b) => a[0] - b[0] || a[1].text.length - b[1].text.length || a[1].text.localeCompare(b[1].text, "ko"));
    rows = found.slice(0, SUGGEST_MAX).map(([, item]) => item);
    chosen = -1;
    box.innerHTML = rows.map((row, index) =>
      `<div class="site-suggest-row" role="option" data-index="${index}"><span>${escapeHtml(row.text)}</span>${row.sub ? `<em>${escapeHtml(row.sub)}</em>` : ""}</div>`).join("");
    box.hidden = false;
    place();
  };

  box.addEventListener("pointerdown", (event) => {
    const row = event.target.closest(".site-suggest-row");
    if (!row) return;
    event.preventDefault();
    pick(rows[Number(row.dataset.index)]);
  });
  suggestAttach = (target, source) => {
    if (!target || sources.has(target)) return;
    sources.set(target, source);
    target.addEventListener("input", (event) => { if (event.isTrusted) open(target); });
    target.addEventListener("focus", () => { if (target.value.trim()) open(target); });
    target.addEventListener("blur", () => setTimeout(() => { if (input === target) close(); }, 150));
    target.addEventListener("keydown", (event) => {
      if (box.hidden || input !== target) return;
      if (event.key === "Escape") { close(); return; }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const n = rows.length + 1;
        chosen = ((chosen + 1 + (event.key === "ArrowDown" ? 1 : -1)) % n + n) % n - 1;
        mark();
      } else if (event.key === "Enter" && chosen >= 0) {
        event.preventDefault();
        pick(rows[chosen]);
      }
    });
  };
  for (const [id, source] of Object.entries(SUGGEST_SOURCES)) suggestAttach(document.getElementById(id), source);
  const gated = (el) => el instanceof HTMLInputElement && el.type === "search" && !SEARCH_LIVE.has(el.id) && !el.classList.contains("pretty-search");
  const hint = (el) => {
    if (gated(el) && el.placeholder && !el.placeholder.endsWith(SEARCH_HINT)) el.placeholder += SEARCH_HINT;
  };
  document.querySelectorAll('input[type="search"]').forEach(hint);
  document.addEventListener("input", (event) => {
    const target = event.target;
    if (!event.isTrusted || !gated(target) || !target.value.trim()) return;
    event.stopImmediatePropagation();
    open(target);
  }, true);
  document.addEventListener("keydown", (event) => {
    const target = event.target;
    if (event.key !== "Enter" || event.defaultPrevented || !gated(target)) return;
    setTimeout(() => { if (input === target) close(); target.dispatchEvent(new Event("input", { bubbles: true })); }, 0);
  });
  document.addEventListener("focusin", (event) => hint(event.target));
  addEventListener("resize", () => { if (!box.hidden) place(); });
  addEventListener("scroll", () => { if (!box.hidden) place(); }, true);
}

function scrollFade(el) {
  if (!el) return () => {};
  if (el._fadeEdges) return el._fadeEdges;
  const edges = () => {
    const max = el.scrollWidth - el.clientWidth;
    el.classList.toggle("has-more-left", max > 2 && el.scrollLeft > 2);
    el.classList.toggle("has-more-right", max > 2 && el.scrollLeft < max - 2);
  };
  el.addEventListener("scroll", edges, { passive: true });
  new MutationObserver(() => requestAnimationFrame(edges)).observe(el, { childList: true });
  requestAnimationFrame(edges);
  el._fadeEdges = edges;
  return edges;
}

const SWIPE_ROWS = ".db-subtabs, .calc-chips, .pop-lapis-chars, .soul-nav";
let swipeRowsQueued = false;
function swipeRowsScan() {
  swipeRowsQueued = false;
  document.querySelectorAll(SWIPE_ROWS).forEach((el) => scrollFade(el)());
}
new MutationObserver(() => {
  if (swipeRowsQueued) return;
  swipeRowsQueued = true;
  requestAnimationFrame(swipeRowsScan);
}).observe(document.body, { childList: true, subtree: true });
swipeRowsScan();
addEventListener("resize", () => { if (!swipeRowsQueued) { swipeRowsQueued = true; requestAnimationFrame(swipeRowsScan); } }, { passive: true });

new MutationObserver((list) => {
  for (const m of list) {
    const tab = m.target;
    if (!tab.classList?.contains("db-subtab") || !tab.classList.contains("is-active")) continue;
    pageTitleSync();
    const nav = tab.parentElement;
    if (!nav || nav.scrollWidth <= nav.clientWidth) continue;
    const a = tab.getBoundingClientRect();
    const b = nav.getBoundingClientRect();
    if (a.left < b.left + 24 || a.right > b.right - 48) {
      nav.scrollTo({ left: nav.scrollLeft + (a.left - b.left) - (b.width - a.width) / 2 });
    }
  }
}).observe(document.body, { attributes: true, attributeFilter: ["class"], subtree: true });

function makeJumpNav(nav, body) {
  let current = "";
  let lockKey = "";
  let lockTimer = 0;

  function mark(key) {
    if (!key || key === current) return;
    current = key;
    nav.querySelectorAll("[data-jump]").forEach((b) => {
      const on = b.dataset.jump === key;
      b.classList.toggle("is-active", on);
      if (on && nav.scrollWidth > nav.clientWidth) {
        nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
      }
    });
  }

  function update() {
    if (!body.offsetParent) return;
    const secs = [...body.querySelectorAll("[data-jump-section]")];
    if (!secs.length) return;
    const line = nav.getBoundingClientRect().bottom + 24;
    let cur = secs[0];
    secs.forEach((sec) => { if (sec.getBoundingClientRect().top <= line) cur = sec; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = secs[secs.length - 1];
    mark(cur.dataset.jumpSection);
  }

  function releaseLater(ms) {
    clearTimeout(lockTimer);
    lockTimer = setTimeout(() => { lockKey = ""; }, ms);
  }

  nav.addEventListener("click", (event) => {
    const key = event.target.closest("[data-jump]")?.dataset.jump;
    if (!key) return;
    mark(key);
    lockKey = key;
    releaseLater(600);
    body.querySelector(`[data-jump-section="${CSS.escape(key)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  addEventListener("scroll", () => {
    if (lockKey) { releaseLater(150); return; }
    update();
  }, { passive: true });

  const edges = scrollFade(nav);

  return { reset: () => { current = ""; update(); edges(); } };
}

const LIST_PAGE_SIZE = 20;
const listPagers = {};

const listResetKey = (list, id) => `${list.length}|${list.length ? id(list[0]) : ""}|${list.length ? id(list[list.length - 1]) : ""}`;

function listPageSlice(key, list, resetKey, size = LIST_PAGE_SIZE) {
  const st = listPagers[key] || (listPagers[key] = { page: 0 });
  if (st.reset !== resetKey) { st.reset = resetKey; st.page = 0; }
  st.pages = Math.max(1, Math.ceil(list.length / size));
  st.page = Math.min(Math.max(0, st.page), st.pages - 1);
  const from = st.page * size;
  return { rows: list.slice(from, from + size), from };
}

function listPagerNumbers(page, pages) {
  const want = new Set([0, pages - 1]);
  for (let i = page - 2; i <= page + 2; i++) if (i >= 0 && i < pages) want.add(i);
  const list = [...want].sort((a, b) => a - b);
  const out = [];
  list.forEach((n, i) => {
    if (i && n - list[i - 1] > 1) out.push('<span class="list-pager-gap" aria-hidden="true">…</span>');
    out.push(n === page
      ? `<span class="list-pager-num is-current" aria-current="page">${n + 1}</span>`
      : `<button type="button" class="list-pager-num" data-pager-page="${n}">${n + 1}</button>`);
  });
  return out.join("");
}

function listPagerHtml(key) {
  const st = listPagers[key];
  if (!st || st.pages <= 1) return "";
  return `<nav class="list-pager" data-pager="${key}" aria-label="쪽 넘기기">
    <button type="button" class="list-pager-btn" data-pager-go="-1"${st.page <= 0 ? " disabled" : ""}><span aria-hidden="true">‹</span>이전</button>
    <span class="list-pager-nums">${listPagerNumbers(st.page, st.pages)}</span>
    <button type="button" class="list-pager-btn" data-pager-go="1"${st.page >= st.pages - 1 ? " disabled" : ""}>다음<span aria-hidden="true">›</span></button>
  </nav>`;
}

function listPagerAfter(key, anchor, rerender) {
  if (!anchor) return;
  let slot = anchor.nextElementSibling;
  if (!slot?.classList.contains("list-pager-slot")) {
    slot = document.createElement("div");
    slot.className = "list-pager-slot";
    anchor.after(slot);
  }
  slot.innerHTML = listPagerHtml(key);
  Object.assign(listPagers[key], { rerender, anchor });
}

function listPagerClear(anchor) {
  const slot = anchor?.nextElementSibling;
  if (slot?.classList.contains("list-pager-slot")) slot.innerHTML = "";
}

function listPagerGo(key, page) {
  const st = listPagers[key];
  if (!st?.rerender) return;
  st.page = Math.min(Math.max(0, page), st.pages - 1);
  st.rerender();
  const top = st.anchor?.getBoundingClientRect().top;
  if (top != null && top < 0) scrollTo({ top: Math.max(0, scrollY + top - 12) });
}

function wireListPagers() {
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-pager-go], [data-pager-page]");
    if (!button) return;
    const key = button.closest("[data-pager]")?.dataset.pager;
    const st = listPagers[key];
    if (!st) return;
    listPagerGo(key, button.dataset.pagerPage != null ? Number(button.dataset.pagerPage) : st.page + Number(button.dataset.pagerGo));
  });
}

const ETA_LATEST_CACHE_KEY = "tw-eta-latest-cache-v2";
const ETA_PREV_CACHE_KEY = "tw-eta-prev-cache-v1";
const ETA_SNAPSHOT_CACHE_KEY = "tw-eta-snapshot-cache-v1";

async function etaFetchCollectDate() {
  try {
    const response = await fetch(ETA_META_URL, { cache: "no-store" });
    if (!response.ok) return null;
    const meta = await response.json();
    return clean(meta?.CollectDate || "").slice(0, 10) || null;
  } catch {
    return null;
  }
}

function etaReadCache(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

function etaWriteCache(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
  }
}

const etaPinnedInflight = new Map();
let etaLatestSeen = null;
let etaLatestInflight = null;
const etaIsPinned = (url) => url.startsWith(HOMEDB_RAW) && !url.startsWith(`${HOMEDB_RAW}${HOMEDB_BRANCH}/`);
function etaPinnedFromLatest(url) {
  const sha = etaLatestSeen && eta.index?.[etaLatestSeen.collectDate];
  return sha && etaSnapshotUrl(sha) === url ? etaLatestSeen.payload : null;
}
async function etaFetchJson(url, mode, signal) {
  const response = await fetch(url, { cache: mode, signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
function etaFetchPinned(url) {
  if (!etaPinnedInflight.has(url)) {
    etaPinnedInflight.set(url, etaFetchJson(url, "force-cache").finally(() => etaPinnedInflight.delete(url)));
  }
  return etaPinnedInflight.get(url);
}

async function fetchEtaPayload(url, cacheSlot) {
  const pinned = etaIsPinned(url);
  if (pinned) {
    if (etaLatestInflight) await etaLatestInflight.catch(() => {});
    const same = etaPinnedFromLatest(url);
    if (same) return same;
  }
  if (cacheSlot === "latest") {
    const job = etaFetchLatest(url);
    etaLatestInflight = job;
    try { return await job; } finally { if (etaLatestInflight === job) etaLatestInflight = null; }
  }
  return etaFetchSlot(url, cacheSlot, pinned);
}

async function etaFetchLatest(url) {
  const cached = etaReadCache(ETA_LATEST_CACHE_KEY);
  if (cached?.payload) {
    const collectDate = await etaFetchCollectDate();
    if (!collectDate || collectDate === cached.collectDate) {
      etaLatestSeen = { collectDate: cached.collectDate, payload: cached.payload };
      return cached.payload;
    }
  }
  const payload = await etaFetchJson(url, "no-store");
  const collectDate = clean(payload?.CollectDate || payload?.Date || "").slice(0, 10);
  if (collectDate) {
    etaWriteCache(ETA_LATEST_CACHE_KEY, { collectDate, payload });
    etaLatestSeen = { collectDate, payload };
  }
  return payload;
}

async function etaFetchSlot(url, cacheSlot, pinned) {
  if (cacheSlot) {
    const key = cacheSlot === "prev" ? ETA_PREV_CACHE_KEY : ETA_SNAPSHOT_CACHE_KEY;
    const cached = etaReadCache(key);
    if (cached?.url === url && cached.payload) return cached.payload;
  }

  const payload = pinned ? await etaFetchPinned(url) : await etaFetchJson(url, "no-store");

  if (cacheSlot) {
    const key = cacheSlot === "prev" ? ETA_PREV_CACHE_KEY : ETA_SNAPSHOT_CACHE_KEY;
    etaWriteCache(key, { url, payload });
  }

  return payload;
}

function etaResetScroll() {
  if (els.etaListWrap) els.etaListWrap.scrollTop = 0;
  eta.shown = 0;
}

let etaLoadSeq = 0;

async function loadEtaRankings(url = ETA_RANKING_URL) {
  const seq = ++etaLoadSeq;
  eta.loading = true;
  renderEtaRanking();
  loadEtaIndex();
  if (!etaInfo.data) ensureEtaInfo().then(() => { if (seq === etaLoadSeq) renderEtaRanking(); });

  try {
    const payload = await fetchEtaPayload(url, url === ETA_RANKING_URL ? "latest" : "snapshot");
    if (seq !== etaLoadSeq) return;
    applyEtaPayload(payload);
    eta.loaded = true;
    loadEtaPreviousRankings(seq);
  } catch (error) {
    console.warn("에타 순위 로딩 실패", error);
    if (!eta.loaded && seq === etaLoadSeq) {
      els.etaRankingBody.innerHTML = `
        <tr><td colspan="6">
          <div class="empty-state"><strong>에타 순위를 불러오지 못했습니다</strong><span>잠시 후 페이지를 새로고침해주세요.</span></div>
        </td></tr>
      `;
    }
  } finally {
    if (seq === etaLoadSeq) {
      eta.loading = false;
      renderEtaServerTabs();
      renderEtaSidebar();
      renderEtaRanking();
      els.etaUpdatedDate.textContent = etaUpdatedLabel();
      els.etaUpdatedDate.title = eta.lastUpdate ? `넥슨 에타 랭킹 Last Update ${eta.lastUpdate} (수집일 ${eta.collectDate || "-"})` : "";
    }
  }
}

let etaIndexPromise = null;

async function etaCheckFresh() {
  if (!eta.loaded || eta.loading || eta.date) return;
  const collectDate = await etaFetchCollectDate();
  if (!collectDate || collectDate === eta.collectDate) return;
  eta.index = null;
  etaIndexPromise = null;
  loadEtaRankings();
}

const ETA_FRESH_WINDOW = { from: 8, to: 11 };
const ETA_FRESH_EVERY = 10 * 60 * 1000;
function etaKstHour(now = new Date()) {
  return (now.getUTCHours() + 9) % 24;
}
function etaKstToday(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
function wireEtaAutoRefresh() {
  setInterval(() => {
    const hour = etaKstHour();
    if (hour < ETA_FRESH_WINDOW.from || hour >= ETA_FRESH_WINDOW.to) return;
    if (document.hidden) return;
    if (ACTIVE_SUB.eta === "calc" || ACTIVE_SUB.eta === "info") return;
    if (eta.collectDate === etaKstToday()) return;
    etaCheckFresh();
  }, ETA_FRESH_EVERY);
}

function loadEtaIndex() {
  if (eta.index) return Promise.resolve();
  if (!etaIndexPromise) {
    etaIndexPromise = (async () => {
      try {
        const response = await fetch(ETA_INDEX_URL, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        eta.index = await response.json();
        renderEtaDateSelect();
      } catch (error) {
        console.warn("에타 날짜 인덱스 로딩 실패", error);
        etaIndexPromise = null;
      }
    })();
  }
  return etaIndexPromise;
}

function renderEtaDateSelect() {
  if (!els.etaDateSelect) return;
  const dates = eta.index ? Object.keys(eta.index).sort().reverse() : [];
  els.etaDateSelect.innerHTML = [
    `<option value=""${eta.date === "" ? " selected" : ""}>최신</option>`,
    ...dates.map((d) => `<option value="${d}"${d === eta.date ? " selected" : ""}>${etaShowDate(d)}</option>`),
  ].join("");
  els.etaDateSelect.disabled = !dates.length;
}

function parseEtaServers(payload) {
  const serverMap = payload?.Servers && typeof payload.Servers === "object"
    ? payload.Servers
    : { "하이아칸": Array.isArray(payload?.Rankings) ? payload.Rankings : [] };

  const servers = {};
  Object.entries(serverMap).forEach(([serverName, rows]) => {
    if (!Array.isArray(rows)) return;
    servers[serverName] = rows
      .filter((row) => clean(row.UserId))
      .map((row, index) => {
        const code = Number(row.CharacterCode) || 0;
        return {
          code,
          characterName: ETA_CHARACTER_BY_CODE[code] || `코드${code}`,
          userId: clean(row.UserId),
          level: Number(row.Level) || 0,
          essence: Number(row.Essence) || 0,
          order: index,
        };
      });
  });
  return servers;
}

function applyEtaPayload(payload) {
  eta.servers = parseEtaServers(payload);

  if (!eta.servers[eta.server]) {
    eta.server = Object.keys(eta.servers)[0] || "";
  }
  eta.collectDate = clean(payload?.CollectDate || payload?.Date || "").slice(0, 10) || null;
  eta.lastUpdate = clean(payload?.LastUpdate || "") || null;
}

function etaUpdatedLabel() {
  if (eta.lastUpdate) return `갱신: ${eta.lastUpdate.slice(0, 16)}`;
  return `갱신일: ${eta.collectDate || "-"}`;
}

function etaPrevIndexDate(baseDate) {
  if (!eta.index || !baseDate) return null;
  const base = new Date(`${baseDate}T00:00:00`);
  if (Number.isNaN(base.getTime())) return null;
  base.setDate(base.getDate() - eta.compareDays);
  const pad = (value) => String(value).padStart(2, "0");
  const target = `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}`;
  const dates = Object.keys(eta.index).filter((d) => d <= target).sort();
  if (dates.length) return dates[dates.length - 1];
  eta.prevShort = true;
  const older = Object.keys(eta.index).filter((d) => d < baseDate).sort();
  return older[0] || null;
}

async function loadEtaPreviousRankings(seq) {
  eta.prevServers = null;
  eta.prevDate = null;
  eta.prevShort = false;

  try {
    await loadEtaIndex();
    const baseDate = eta.date || eta.collectDate;
    const prevDate = etaPrevIndexDate(baseDate);
    if (!prevDate) return;

    const sha = eta.index[prevDate];
    const payload = await fetchEtaPayload(etaSnapshotUrl(sha), "prev");
    if (seq !== etaLoadSeq) return;

    eta.prevServers = parseEtaServers(payload);
    eta.prevDate = prevDate;
  } catch (error) {
    console.warn("에타 순위 비교 데이터 로딩 실패", error);
  } finally {
    if (seq === etaLoadSeq) renderEtaRanking();
  }
}

const ETA_LEVEL_COST = {
  20: { lapis: 1 },
  40: { lapis: 3 },
  60: { lapis: 3 },
  80: { lapis: 3 },
  90: { lapis: 5, ring: 1 },
};

function etaLevelCost(from, to) {
  let lapis = 0;
  let ring = 0;
  for (let level = from; level < to; level += 1) {
    const cost = ETA_LEVEL_COST[level];
    if (!cost) continue;
    lapis += cost.lapis || 0;
    ring += cost.ring || 0;
  }
  return { lapis, ring };
}

function etaPrevRankMap() {
  const prevRows = eta.prevServers?.[eta.server];
  if (!prevRows || !prevRows.length) return null;

  const rows = eta.category === "전체"
    ? [...prevRows]
    : prevRows.filter((row) => row.characterName === eta.category);
  rows.sort((a, b) => b.level - a.level || b.essence - a.essence || a.order - b.order);

  const map = new Map();
  rows.forEach((row, index) => {
    map.set(`${row.code}|${row.userId}`, { rank: index + 1, level: row.level, essence: row.essence });
  });
  return map;
}

const etaNew = {
  date: "",
  baseDate: null,
  prevDate: null,
  base: null,
  prev: null,
  loading: false,
  seq: 0,
  cache: new Map(),
  highlight: "",
  scrollTo: false,
};

const ETA_NEW_CACHE_LIMIT = 6;

async function etaNewSnapshot(date) {
  if (etaNew.cache.has(date)) return etaNew.cache.get(date);
  const sha = eta.index?.[date];
  if (!sha) return null;
  const payload = await fetchEtaPayload(etaSnapshotUrl(sha));
  const servers = parseEtaServers(payload);
  etaNew.cache.set(date, servers);
  while (etaNew.cache.size > ETA_NEW_CACHE_LIMIT) {
    etaNew.cache.delete(etaNew.cache.keys().next().value);
  }
  return servers;
}

async function loadEtaNewcomerData() {
  const seq = ++etaNew.seq;
  etaNew.loading = true;
  renderEtaNewcomers();

  try {
    await loadEtaIndex();
    const dates = eta.index ? Object.keys(eta.index).sort() : [];
    if (!dates.length) return;

    renderEtaNewDateSelect(dates);

    const baseDate = etaNew.date || dates[dates.length - 1];
    const index = dates.indexOf(baseDate);
    const prevDate = index > 0 ? dates[index - 1] : null;

    const [base, prev] = await Promise.all([
      etaNewSnapshot(baseDate),
      prevDate ? etaNewSnapshot(prevDate) : Promise.resolve(null),
    ]);
    if (seq !== etaNew.seq) return;

    etaNew.baseDate = baseDate;
    etaNew.prevDate = prevDate;
    etaNew.base = base;
    etaNew.prev = prev;
  } catch (error) {
    console.warn("신규 진입 데이터 로딩 실패", error);
  } finally {
    if (seq === etaNew.seq) {
      etaNew.loading = false;
      renderEtaNewcomers();
    }
  }
}

function renderEtaNewDateSelect(dates) {
  if (!els.etaNewDateSelect) return;
  const ordered = [...dates].reverse();
  els.etaNewDateSelect.innerHTML = ordered
    .map((d, i) => {
      const label = i === 0 ? `${etaHistoryDayBefore(d)} (최신)` : etaHistoryDayBefore(d);
      return `<option value="${d}"${d === etaNew.date ? " selected" : ""}>${label}</option>`;
    })
    .join("");
  if (!etaNew.date && ordered.length) els.etaNewDateSelect.value = ordered[0];
  els.etaNewDateSelect.disabled = !ordered.length;
}

function etaNewcomerGroups() {
  const current = etaNew.base?.[eta.server] || [];
  const previous = etaNew.prev?.[eta.server];
  if (!current.length || !previous || !previous.length) return null;

  const codesOf = (rows) => new Set(rows.map((row) => row.code));
  const currentCodes = codesOf(current);
  const previousCodes = codesOf(previous);

  const skippedCodes = new Set();
  for (const code of new Set([...currentCodes, ...previousCodes])) {
    if (currentCodes.has(code) !== previousCodes.has(code)) skippedCodes.add(code);
  }

  const kept = (row) => !skippedCodes.has(row.code);
  const person = (row) => `${row.userId}\u0001${row.code}`;
  const prevPeople = new Set(previous.map(person));
  const currentPeople = new Set(current.map(person));
  const entered = current.filter((row) => kept(row) && !prevPeople.has(person(row)));
  const left = previous.filter((row) => kept(row) && !currentPeople.has(person(row)));

  const byRank = (a, b) => b.level - a.level || b.essence - a.essence;

  return {
    entered: entered.sort(byRank),
    left: left.sort(byRank),
  };
}

const ETA_MOVES_URL = ETA_DATA + "eta-moves.json";

const etaMoves = {
  data: null,
  loading: false,
  query: "",
};

async function loadEtaMoves() {
  if (etaMoves.data || etaMoves.loading) return etaMoves.data;
  etaMoves.loading = true;
  try {
    const response = await fetch(ETA_MOVES_URL, { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    etaMoves.data = await response.json();
  } catch (error) {
    console.warn("드나든 기록 파일 로딩 실패", error);
  } finally {
    etaMoves.loading = false;
  }
  return etaMoves.data;
}

function etaMoveMatches(query) {
  const bag = etaMoves.data?.servers?.[eta.server];
  if (!bag) return [];
  const needle = query.toLowerCase();
  const exact = [];
  const partial = [];
  for (const userId of Object.keys(bag)) {
    const lower = userId.toLowerCase();
    if (lower === needle) exact.push(userId);
    else if (lower.includes(needle)) partial.push(userId);
  }
  return [...exact, ...partial.sort()];
}

const etaMovePeople = (entry) => (Array.isArray(entry) ? entry : entry ? [{ c: 0, ...entry }] : []);

function etaMoveRowsHtml({ userId, code }) {
  const dates = etaMoves.data.dates;
  const people = etaMovePeople((etaMoves.data.servers[eta.server] || {})[userId]);
  const charName = code ? ETA_CHARACTER_BY_CODE[code] || "" : "";
  const shared = people.length > 1;
  const entry = people.find((p) => p.c === code);
  const events = [];
  for (const [kind, label] of [["i", "진입"], ["o", "이탈"]]) {
    for (const slot of entry?.[kind] || []) events.push({ date: dates[slot], kind: label });
  }
  events.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
  const count = (kind) => events.filter((event) => event.kind === kind).length;

  return `
    <section class="eta-move-card">
      <div class="eta-move-card-head">
        <b>${code ? `<img class="eta-move-char" src="${etaCharImageUrl(code)}" alt="" loading="lazy" decoding="async" />` : ""}${escapeHtml(userId)}${charName ? `<small class="eta-move-char-name">${escapeHtml(charName)}</small>` : ""}</b>
        <span>${["진입", "이탈"].map((kind) => `${kind} ${formatNumber(count(kind))}회`).join(" · ")}</span>
      </div>
      ${shared ? `<p class="eta-move-shared">같은 아이디를 다른 캐릭터도 썼습니다. 캐릭터가 다르면 다른 사람으로 따로 보입니다.</p>` : ""}
      <ul class="eta-move-dates">
        ${events.map((event) => `
          <li><button type="button" class="eta-move-jump" data-eta-move-date="${escapeHtml(event.date)}" data-eta-move-user="${escapeHtml(userId)}" title="${escapeHtml(etaHistoryDayBefore(event.date))} 진입·이탈 표로 이동"><span class="eta-move-kind ${event.kind === "진입" ? "in" : "out"}">${event.kind}</span>${escapeHtml(etaHistoryDayBefore(event.date))}</button></li>
        `).join("")}
      </ul>
    </section>
  `;
}

const ETA_MOVE_LIMIT = 20;

function renderEtaMoveSearch() {
  const box = els.etaMoveResult;
  if (!box) return;

  const query = etaMoves.query;
  if (!query) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }

  box.hidden = false;
  if (!etaMoves.data) {
    box.innerHTML = `<p class="eta-move-empty">${etaMoves.loading ? "기록을 불러오는 중입니다" : "기록을 불러오지 못했습니다"}</p>`;
    return;
  }

  const bag = etaMoves.data.servers[eta.server] || {};
  const matches = etaMoveMatches(query)
    .flatMap((userId) => etaMovePeople(bag[userId]).map((person) => ({ userId, code: person.c })));
  if (!matches.length) {
    box.innerHTML = `<p class="eta-move-empty">${escapeHtml(query)} — 드나든 기록이 없습니다. 계속 순위에 있었거나 집계 기간 밖입니다.</p>`;
    return;
  }

  const shown = matches.slice(0, ETA_MOVE_LIMIT);
  const rest = matches.length - shown.length;
  const period = `${etaHistoryDayBefore(etaMoves.data.dates[0])} ~ ${etaHistoryDayBefore(etaMoves.data.dates[etaMoves.data.dates.length - 1])}`;
  box.innerHTML = `
    <div class="eta-move-head">${escapeHtml(period)} 기록에서 ${formatNumber(matches.length)}건</div>
    <div class="eta-move-cards">${shown.map(etaMoveRowsHtml).join("")}</div>
    ${rest > 0 ? `<p class="eta-move-empty">그 밖에 ${formatNumber(rest)}개 더 있습니다. 아이디를 더 적어 좁혀보세요.</p>` : ""}
  `;
}

function etaNewGroupHtml(title, hint, rows, extraClass = "", emptyText = "해당하는 아이디가 없습니다") {
  const body = rows.length
    ? rows.map((row) => `
      <tr${etaNew.highlight && row.userId === etaNew.highlight ? ' class="is-highlight"' : ""}>
        <td class="eta-newcomer-id">${escapeHtml(row.userId)}</td>
        <td>${escapeHtml(row.characterName)}</td>
        <td>${formatNumber(row.level)}</td>
        <td>${formatNumber(row.essence)}</td>
      </tr>
    `).join("")
    : `<tr><td colspan="4" class="eta-newcomer-empty">${escapeHtml(emptyText)}</td></tr>`;

  return `
    <section class="eta-newcomer-group${extraClass}">
      <div class="eta-newcomer-group-head">
        <h3>${escapeHtml(title)}</h3>
        <strong>${formatNumber(rows.length)}명</strong>
      </div>
      ${hint ? `<p class="eta-newcomer-hint">${escapeHtml(hint)}</p>` : ""}
      <div class="equip-list-wrap eta-newcomer-list-wrap">
        <table class="equip-list eta-newcomer-list">
          <thead><tr><th>아이디</th><th>캐릭터</th><th>에타레벨</th><th>정수</th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    </section>
  `;
}

function renderEtaNewcomers() {
  if (!els.etaNewGroups) return;

  renderEtaNewServerTabs();

  els.etaNewRange.textContent = etaNew.baseDate
    ? (etaNew.prevDate
        ? `${etaHistoryDayBefore(etaNew.prevDate)} → ${etaHistoryDayBefore(etaNew.baseDate)}`
        : `${etaHistoryDayBefore(etaNew.baseDate)} (이전 날짜 없음)`)
    : "날짜를 불러오는 중입니다";

  const groups = etaNewcomerGroups();
  if (!groups) {
    els.etaNewGroups.innerHTML = `<p class="eta-newcomer-empty-state">${
      etaNew.loading
        ? "데이터를 불러오는 중입니다."
        : etaNew.baseDate && !etaNew.prevDate
          ? "가장 오래된 날짜라 비교할 이전 데이터가 없습니다."
          : "비교할 데이터를 불러오지 못했습니다."
    }</p>`;
    return;
  }

  els.etaNewGroups.innerHTML = [
    etaNewGroupHtml(
      "순위 진입",
      "전날 순위에 없다가 진입한 아이디입니다. 처음 시작한 사람과 돌아온 사람입니다.",
      groups.entered,
    ),
    etaNewGroupHtml(
      "순위 이탈",
      "전날 순위에 있다가 이탈한 아이디입니다.",
      groups.left,
    ),
  ].join("");

  if (etaNew.scrollTo && !etaNew.loading) {
    etaNew.scrollTo = false;
    const row = els.etaNewGroups.querySelector("tr.is-highlight");
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function renderEtaNewServerTabs() {
  if (!els.etaNewServerTabs) return;
  const names = Object.keys(etaNew.base || eta.servers);
  els.etaNewServerTabs.innerHTML = names.map((name) => `
    <button class="eta-server-tab${name === eta.server ? " is-active" : ""}" type="button" role="radio" aria-checked="${name === eta.server}" data-eta-server="${escapeHtml(name)}">${escapeHtml(name)}</button>
  `).join("");
}

const ETA_HISTORY_BASE = ETA_DATA + "eta-history/";
const ETA_HISTORY_SHARDS = 64;
const ETA_HISTORY_RANGES = [
  { key: "all", label: "전체", days: 0 },
  { key: "30", label: "최근 30일", days: 30 },
  { key: "7", label: "최근 7일", days: 7 },
];
const etaHistory = {
  dates: null,
  version: 0,
  people: null,
  shards: new Map(),
  range: "30",
  current: null,
  seq: 0,
};

function etaHistoryShard(userId) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < userId.length; i += 1) {
    hash ^= userId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % ETA_HISTORY_SHARDS;
}

async function etaHistoryFetch(name) {
  const response = await fetch(`${ETA_HISTORY_BASE}${name}`, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${name} ${response.status}`);
  return response.json();
}

function etaPersonOf(server, userId, code) {
  const st = etaHistory.people?.servers?.[server];
  if (!st) return null;
  let best = null;
  let bestSlot = -1;
  for (const n of st.byId?.[userId] || []) {
    const person = st.people[n];
    if (!person || person.c !== code) continue;
    const slot = Math.max(...person.ids.filter(([id]) => id === userId).map(([, at]) => at));
    if (slot > bestSlot) { best = n; bestSlot = slot; }
  }
  return best;
}

async function etaHistoryLoad(server, userId, code) {
  if (!etaHistory.dates) {
    const index = await etaHistoryFetch("index.json");
    etaHistory.dates = Array.isArray(index?.dates) ? index.dates : [];
    etaHistory.version = Number(index?.version) || 1;
  }
  let shardNo;
  let key = userId;
  let person = null;
  if (etaHistory.version >= 2) {
    if (!etaHistory.people) {
      const response = await fetch(ETA_DATA + "eta-people.json", { cache: "no-cache" });
      if (!response.ok) throw new Error(`eta-people.json ${response.status}`);
      etaHistory.people = await response.json();
    }
    const n = etaPersonOf(server, userId, code);
    if (n == null) return { entry: null, person: null };
    shardNo = n % ETA_HISTORY_SHARDS;
    key = String(n);
    person = etaHistory.people.servers[server].people[n];
  } else {
    shardNo = etaHistoryShard(userId);
  }
  if (!etaHistory.shards.has(shardNo)) {
    etaHistory.shards.set(shardNo, await etaHistoryFetch(`${String(shardNo).padStart(2, "0")}.json`));
  }
  return { entry: etaHistory.shards.get(shardNo)?.servers?.[server]?.[key] || null, person };
}

async function openEtaHistory(server, userId, code) {
  if (!els.etaHistoryModal) return;
  const seq = ++etaHistory.seq;
  const name = ETA_CHARACTER_BY_CODE[code] || "";
  els.etaHistoryTitle.textContent = `${userId} · ${name} · ${server}`;
  els.etaHistoryNote.textContent = `날짜별 에타 레벨과 그날 하루 획득 정수입니다 (다음 날 아침 집계 기준). 순위에 없던 날은 마지막으로 보인 값을 이어 씁니다. 처음 순위에 든 날은 그 전 기록이 없어 세지 않습니다. 획득 정수가 음수인 날은 보유 정수가 줄어든 날입니다.`;
  els.etaHistoryBody.innerHTML = `
    <div class="overlay-loading">
      <div class="loading-spinner" role="status" aria-label="불러오는 중"></div>
      <span>기록을 불러오는 중입니다.</span>
    </div>`;
  modalShow(els.etaHistoryModal);
  etaHistory.current = null;

  try {
    const [loaded] = await Promise.all([etaHistoryLoad(server, userId, code), ensureEtaInfo()]);
    if (seq !== etaHistory.seq) return;
    const entry = loaded.entry;
    if (!entry) {
      els.etaHistoryBody.innerHTML = `<p class="eta-history-empty">${escapeHtml(userId)} — 쌓인 기록이 없습니다. 집계는 매일 오전에 한 번 갱신됩니다.</p>`;
      return;
    }
    etaHistory.current = { server, userId, code, entry };
    renderEtaHistory();
  } catch (error) {
    if (seq !== etaHistory.seq) return;
    console.warn("에타 기록을 불러오지 못했습니다.", error);
    els.etaHistoryBody.innerHTML = `<p class="eta-history-empty">기록을 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.</p>`;
  }
}

function etaHistoryFilled(entry) {
  const levels = [];
  const essences = [];
  let level = null;
  let essence = null;
  for (let i = 0; i < entry.l.length; i += 1) {
    if (entry.l[i] != null && entry.e[i] != null) {
      level = entry.l[i];
      essence = entry.e[i];
    }
    levels.push(level ?? 0);
    essences.push(essence ?? 0);
  }
  return { levels, essences };
}

function etaHistorySeries(entry) {
  const cum = etaEssenceCumulative();
  const { levels, essences } = etaHistoryFilled(entry);
  const total = (i) => (cum?.[levels[i]] || 0) + essences[i];
  const firstSeen = entry.l.findIndex((level, i) => level != null && entry.e[i] != null);
  const gains = levels.map((_, i) => {
    if (i === 0 || i === firstSeen) return null;
    return total(i) - total(i - 1);
  });
  return { levels, gains, firstSeen };
}

function etaHistoryDayBefore(date) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

const etaShowDate = (date) => (date ? etaHistoryDayBefore(date) : "");
function etaPickDate(date) {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

function renderEtaHistory() {
  const cur = etaHistory.current;
  if (!cur || !els.etaHistoryBody) return;
  const allDates = etaHistory.dates || [];
  const range = ETA_HISTORY_RANGES.find((r) => r.key === etaHistory.range) || ETA_HISTORY_RANGES[0];
  const from = range.days ? Math.max(0, allDates.length - range.days) : 0;
  const dates = allDates.slice(from).map(etaHistoryDayBefore);
  const { levels, gains } = etaHistorySeries(cur.entry);
  const shownLevels = levels.slice(from);
  const shownGains = gains.slice(from);

  const present = dates.filter((_, i) => cur.entry.l[from + i] != null).length;
  const gainSum = shownGains.reduce((sum, value) => sum + (value ?? 0), 0);
  const first = shownLevels[0];
  const last = shownLevels[shownLevels.length - 1];

  els.etaHistoryBody.innerHTML = `
    <div class="eta-history-controls">
      <div class="pop-range-buttons" role="radiogroup" aria-label="기간">
        ${ETA_HISTORY_RANGES.map((r) => `<button class="pop-range-btn${r.key === etaHistory.range ? " is-active" : ""}" type="button" role="radio" aria-checked="${r.key === etaHistory.range}" data-eta-history-range="${r.key}">${r.label}</button>`).join("")}
      </div>
      <span class="eta-history-summary">${dates.length ? `${escapeHtml(dates[0])} ~ ${escapeHtml(dates[dates.length - 1])}` : ""} · 순위에 든 날 ${formatNumber(present)}일 · 획득 정수 합 <b>${formatNumber(gainSum)}</b>${dates.length ? ` · 레벨 ${formatNumber(first)} → <b>${formatNumber(last)}</b>` : ""}</span>
    </div>
    <section class="eta-history-chart">
      <h3>에타 레벨</h3>
      <div class="pop-chart-wrap" data-eta-history-chart="level"></div>
    </section>
    <section class="eta-history-chart">
      <h3>획득 정수 <small>(하루)</small></h3>
      <div class="pop-chart-wrap" data-eta-history-chart="gain"></div>
    </section>`;

  els.etaHistoryBody.querySelectorAll("[data-eta-history-chart]").forEach((wrap) => {
    const [values, options] = wrap.dataset.etaHistoryChart === "level"
      ? [shownLevels, { kind: "line", color: "var(--accent)", label: "에타 레벨", axis: ETA_HISTORY_LEVEL_AXIS }]
      : [shownGains, { kind: "bar", color: "var(--gold)", label: "획득 정수", axis: ETA_HISTORY_GAIN_AXIS }];
    chartFit(wrap, (w) => {
      wrap.innerHTML = etaHistorySvg(w, dates, values, options);
      wireEtaHistoryHover(wrap, w, dates, values, options.label);
    });
  });
}

const CHART_FALLBACK_W = 900;
const chartDraws = new WeakMap();
const chartObserver = new ResizeObserver((entries) => entries.forEach(({ target }) => {
  const chart = chartDraws.get(target);
  const w = target.clientWidth;
  if (!chart || !w || w === chart.w) return;
  chart.w = w;
  chart.draw(w);
}));
function chartFit(el, draw) {
  const w = el.clientWidth || CHART_FALLBACK_W;
  chartDraws.set(el, { draw, w });
  draw(w);
  chartObserver.observe(el);
}

const CHART_DATE_W = 40;
function chartDateLabels(dates, x, plotW, y) {
  const last = dates.length - 1;
  const step = Math.max(1, Math.ceil(dates.length / Math.min(6, Math.max(1, Math.floor(plotW / CHART_DATE_W)))));
  return dates.map((date, i) => i !== last && (i % step !== 0 || x(last) - x(i) < CHART_DATE_W) ? ""
    : `<text class="pop-axis-x" x="${x(i)}" y="${y}">${date.slice(5)}</text>`).join("");
}

const ETA_HISTORY_VIEW = { h: 150, left: 52, right: 16, top: 12, bottom: 24 };
const ETA_HISTORY_LEVEL_AXIS = { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] };
const ETA_HISTORY_GAIN_AXIS = { min: 0, max: 500, ticks: [0, 100, 200, 300, 400, 500] };

function etaHistorySvg(w, dates, values, { kind, color, label, axis }) {
  const { h, left, right, top, bottom } = ETA_HISTORY_VIEW;
  const plotW = w - left - right;
  const plotH = h - top - bottom;
  const n = dates.length;
  const { min, max } = axis;
  const tickValues = axis.ticks;
  const stepX = n > 1 ? plotW / (n - 1) : 0;
  const x = (i) => left + (n > 1 ? i * stepX : plotW / 2);
  const y = (v) => top + plotH - ((clamp(v, min, max) - min) / (max - min)) * plotH;

  const ticks = tickValues.map((value) => {
    const py = y(value);
    return `<line class="pop-grid" x1="${left}" y1="${py}" x2="${w - right}" y2="${py}" /><text class="pop-axis-y" x="${left - 8}" y="${py + 4}">${value.toLocaleString("ko-KR")}</text>`;
  }).join("");
  const xLabels = chartDateLabels(dates, x, plotW, h - 8);

  let body = "";
  if (kind === "bar") {
    const barW = n > 1 ? Math.max(1.5, Math.min(18, stepX * 0.6)) : 18;
    const zero = y(0);
    body = values.map((v, i) => {
      if (v == null) return "";
      const bx = (x(i) - barW / 2).toFixed(1);
      if (v < 0) {
        return `<rect class="eta-history-bar is-minus" x="${bx}" y="${(zero - 4).toFixed(1)}" width="${barW.toFixed(1)}" height="4" fill="#b4443c" />`;
      }
      const py = y(v);
      const height = Math.max(0.6, zero - py);
      const clipped = v > max;
      return `<rect class="eta-history-bar" x="${bx}" y="${py.toFixed(1)}" width="${barW.toFixed(1)}" height="${height.toFixed(1)}" fill="${color}" />`
        + (clipped ? `<rect class="eta-history-clip" x="${bx}" y="${(top + 3).toFixed(1)}" width="${barW.toFixed(1)}" height="2" fill="#fff" />` : "");
    }).join("");
  } else {
    const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
    body = `<path class="pop-line" d="${d}" stroke="${color}" />`;
    if (n <= 40) body += values.map((v, i) => `<circle class="eta-history-dot" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.5" fill="${color}" />`).join("");
  }

  return `
    <svg class="pop-svg eta-history-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label} 추이">
      ${ticks}
      ${xLabels}
      ${body}
      <line class="pop-cursor" x1="0" y1="${top}" x2="0" y2="${top + plotH}" hidden />
      <rect class="pop-hit" x="${left}" y="${top}" width="${plotW}" height="${plotH}" fill="transparent" />
    </svg>
    <div class="pop-tooltip" hidden></div>`;
}

function wireEtaHistoryHover(wrap, w, dates, values, label) {
  const svg = wrap.querySelector(".pop-svg");
  const cursor = wrap.querySelector(".pop-cursor");
  const tooltip = wrap.querySelector(".pop-tooltip");
  if (!svg || !cursor || !tooltip || !dates.length) return;
  const { left, right } = ETA_HISTORY_VIEW;
  const plotW = w - left - right;
  const hide = () => { cursor.setAttribute("hidden", ""); tooltip.hidden = true; };
  const move = (event) => {
    const box = svg.getBoundingClientRect();
    const point = event.touches?.[0] || event;
    const vx = ((point.clientX - box.left) / box.width) * w;
    const ratio = clamp((vx - left) / plotW, 0, 1);
    const index = Math.round(ratio * (dates.length - 1));
    if (!Number.isFinite(index)) return;
    const px = left + (dates.length > 1 ? (index / (dates.length - 1)) * plotW : plotW / 2);
    cursor.setAttribute("x1", px);
    cursor.setAttribute("x2", px);
    cursor.removeAttribute("hidden");
    const value = values[index];
    tooltip.innerHTML = `<strong>${dates[index]}</strong><span class="pop-tip-row">${escapeHtml(label)}<b>${value == null ? "신규 진입" : value.toLocaleString("ko-KR")}</b></span>`;
    tooltip.hidden = false;
    const leftPx = (px / w) * box.width;
    tooltip.style.left = `${leftPx}px`;
    tooltip.classList.toggle("is-left", leftPx > box.width * 0.6);
  };
  svg.addEventListener("mousemove", move);
  svg.addEventListener("touchmove", move, { passive: true });
  svg.addEventListener("touchstart", move, { passive: true });
  svg.addEventListener("mouseleave", hide);
  svg.addEventListener("touchend", hide);
}

function wireEtaHistoryModal() {
  const modal = els.etaHistoryModal;
  if (!modal) return;
  modal.addEventListener("click", (event) => {
    if (event.target.closest("[data-eta-history-close]")) {
      modalHide(modal);
      return;
    }
    const range = event.target.closest("[data-eta-history-range]")?.dataset.etaHistoryRange;
    if (range && range !== etaHistory.range) {
      etaHistory.range = range;
      renderEtaHistory();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) modalHide(modal);
  });
}

let etaEssenceCumulativeCache = null;

function etaEssenceCumulative() {
  if (etaEssenceCumulativeCache) return etaEssenceCumulativeCache;
  const levels = etaInfo.data?.levels;
  if (!Array.isArray(levels) || !levels.length) return null;
  const cost = new Map();
  levels.forEach((row) => {
    const lv = Number(row?.lv);
    const water = Number(String(row?.water ?? "").replace(/[^\d]/g, ""));
    if (lv > 0 && Number.isFinite(water)) cost.set(lv, water);
  });
  const maxLevel = Math.max(100, ...cost.keys());
  const cum = [0, 0];
  for (let lv = 2; lv <= maxLevel + 1; lv += 1) cum[lv] = cum[lv - 1] + (cost.get(lv - 1) || 0);
  etaEssenceCumulativeCache = cum;
  return cum;
}

let etaInfoPromise = null;

function ensureEtaInfo() {
  if (etaInfo.data) return Promise.resolve();
  if (!etaInfoPromise) {
    etaInfoPromise = loadEtaInfo().finally(() => {
      if (!etaInfo.data) etaInfoPromise = null;
    });
  }
  return etaInfoPromise;
}

const ETA_POPULATION_URL = ETA_DATA + "eta-population.json";

const POP_RANGES = [
  { key: "1d", label: "1일", days: 1 },
  { key: "1w", label: "1주일", days: 7 },
  { key: "1m", label: "1개월", days: 30 },
  { key: "3m", label: "3개월", days: 90 },
  { key: "6m", label: "6개월", days: 182 },
  { key: "1y", label: "1년", days: 365 },
  { key: "all", label: "전체", days: 0 },
];

const POP_COLORS = [
  "#0f6f63", "#c2410c", "#2563eb", "#b45309", "#7c3aed",
  "#059669", "#db2777", "#0891b2", "#65a30d", "#e11d48",
  "#4f46e5", "#ca8a04", "#0d9488", "#9333ea", "#dc2626",
  "#0284c7", "#16a34a", "#a16207", "#be123c",
];

const POP_BAND_TOPS = [20, 40, 60, 80, 90, 100];
const POP_BAND_LABELS = POP_BAND_TOPS.map((top, index) => `${(POP_BAND_TOPS[index - 1] || 0) + 1}-${top}`);

const POP_ALL_SERVERS = "통합";

const etaPop = {
  days: null,
  cost: null,
  loading: false,
  server: "",
  range: "1d",
  from: "",
  to: "",
  bands: new Set(POP_BAND_TOPS.map((_, index) => index)),
  hidden: new Set(),
  mode: "count",
};

const POP_MODES = [
  { key: "count", label: "인원" },
  { key: "delta", label: "증감" },
];

const ETA_INFO_URL = siteUrl("assets/eta_info.json");
const etaInfo = { data: null, loading: false };

const etaGuideJumps = {};
function etaGuideJump(id) {
  const body = document.getElementById(id);
  const nav = body?.querySelector(".soul-nav");
  if (!body || !nav) return;
  if (!etaGuideJumps[id]) etaGuideJumps[id] = makeJumpNav(nav, body);
  else etaGuideJumps[id].reset();
}

function activateEtaTab(key) {
  if (!ETA_ROUTES[key]) key = "ranking";
  ACTIVE_SUB.eta = key;
  els.etaTabButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.etaTab === key);
  });
  els.etaPanels.forEach((panel) => {
    panel.hidden = panel.dataset.etaPanel !== key;
  });
  if (key !== "calc" && key !== "info") {
    if (!eta.loaded && !eta.loading) loadEtaRankings();
    else etaCheckFresh();
  }
  if (key === "newcomers") {
    if (etaNew.base) renderEtaNewcomers();
    else loadEtaNewcomerData();
  } else if (key === "population") {
    if (etaPop.days) renderEtaPopulation();
    else loadEtaPopulation();
    etaGuideJump("popGuide");
  } else if (key === "watch") {
    etaWatchRender();
  } else if (key === "breakthrough") {
    if (etaBreak.ids) renderEtaBreak();
    else loadEtaBreak();
    etaGuideJump("brkGuide");
  } else if (key === "calc") {
    if (!etaInfo.data && !etaInfo.loading) loadEtaInfo();
    else renderEtaCalc();
  } else if (key === "info") {
    openEtaInfo();
  }

  routeWrite();
}

function wireEtaPopulation() {
  els.popRangeButtons?.addEventListener("click", (event) => {
    const key = event.target.closest("[data-pop-range]")?.dataset.popRange;
    if (!key) return;
    etaPop.range = key;
    etaPop.from = "";
    etaPop.to = "";
    renderEtaPopulation();
  });

  els.popModeButtons?.addEventListener("click", (event) => {
    const key = event.target.closest("[data-pop-mode]")?.dataset.popMode;
    if (!key || key === etaPop.mode) return;
    etaPop.mode = key;
    renderEtaPopulation();
  });

  els.popBandButtons?.addEventListener("click", (event) => {
    const value = event.target.closest("[data-pop-band]")?.dataset.popBand;
    if (value === undefined) return;
    const index = Number(value);
    if (etaPop.bands.has(index)) etaPop.bands.delete(index);
    else etaPop.bands.add(index);
    renderEtaPopulation();
  });

  const applyCustom = () => {
    etaPop.from = etaPickDate(els.popFromDate.value);
    etaPop.to = etaPickDate(els.popToDate.value);
    renderEtaPopulation();
  };
  els.popFromDate?.addEventListener("change", applyCustom);
  els.popToDate?.addEventListener("change", applyCustom);

  els.popServerTabs?.addEventListener("click", (event) => {
    const name = event.target.closest("[data-pop-server]")?.dataset.popServer;
    if (!name || name === etaPop.server) return;
    etaPop.server = name;
    renderEtaPopulation();
  });

  els.popLegend?.addEventListener("click", (event) => {
    const code = event.target.closest("[data-pop-code]")?.dataset.popCode;
    if (code === undefined) return;
    const key = Number(code);
    if (etaPop.hidden.has(key)) etaPop.hidden.delete(key);
    else etaPop.hidden.add(key);
    renderEtaPopulation();
  });

  const focusFrom = (event) => {
    const code = event.target.closest?.("[data-pop-code]")?.dataset.popCode;
    popFocus(code === undefined ? null : Number(code));
  };
  els.popLegend?.addEventListener("pointerover", focusFrom);
  els.popLegend?.addEventListener("focusin", focusFrom);
  els.popLegend?.addEventListener("pointerleave", () => popFocus(null));
  els.popLegend?.addEventListener("focusout", () => popFocus(null));

  els.popSelectAll?.addEventListener("click", () => {
    etaPop.hidden.clear();
    renderEtaPopulation();
  });

  els.popSelectNone?.addEventListener("click", () => {
    popSeries(popVisibleDates()).forEach((series) => etaPop.hidden.add(series.code));
    renderEtaPopulation();
  });
}

let etaPopPromise = null;

function loadEtaPopulation() {
  if (etaPop.days) return Promise.resolve();
  if (etaPopPromise) return etaPopPromise;
  etaPop.loading = true;
  etaPopPromise = (async () => {
    try {
      const response = await fetch(ETA_POPULATION_URL, { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      etaPop.days = payload?.days || {};
      etaPop.cost = payload?.cost || null;
      if (!etaPop.server) etaPop.server = popServerNames()[0] || "";
      renderEtaPopulation();
    } catch (error) {
      console.warn("에타 인구 통계 로딩 실패", error);
      if (els.popChart) {
        els.popChart.innerHTML = `<div class="empty-state"><strong>인구 통계를 불러오지 못했습니다</strong><span>잠시 후 다시 시도해주세요.</span></div>`;
      }
    } finally {
      etaPop.loading = false;
      if (!etaPop.days) etaPopPromise = null;
    }
  })();
  return etaPopPromise;
}

function popServerNames() {
  const names = new Set();
  Object.values(etaPop.days || {}).forEach((byServer) => {
    Object.keys(byServer).forEach((name) => names.add(name));
  });
  return [...names];
}

function popAllDates() {
  return Object.keys(etaPop.days || {}).sort();
}

function popDateHasServer(date) {
  const day = etaPop.days[date] || {};
  if (etaPop.server !== POP_ALL_SERVERS) return Boolean(day[etaPop.server]);
  const names = popServerNames();
  return names.length > 0 && names.every((name) => day[name]);
}

function popActiveServers() {
  return etaPop.server === POP_ALL_SERVERS ? popServerNames() : [etaPop.server];
}

function popVisibleDates() {
  const dates = popAllDates().filter(popDateHasServer);
  if (!dates.length) return [];

  if (etaPop.from || etaPop.to) {
    const from = etaPop.from || dates[0];
    const to = etaPop.to || dates[dates.length - 1];
    return dates.filter((date) => date >= from && date <= to);
  }

  const range = POP_RANGES.find((item) => item.key === etaPop.range);
  if (!range || !range.days) return dates;

  const last = new Date(`${dates[dates.length - 1]}T00:00:00`);
  last.setDate(last.getDate() - range.days);
  const pad = (value) => String(value).padStart(2, "0");
  const start = `${last.getFullYear()}-${pad(last.getMonth() + 1)}-${pad(last.getDate())}`;
  return dates.filter((date) => date >= start);
}

function popCountAt(date, code) {
  const day = etaPop.days[date];
  if (!day) return null;
  let sum = null;
  popActiveServers().forEach((name) => {
    const bands = day[name]?.[code];
    if (bands) sum = (sum ?? 0) + popSumBands(bands);
  });
  return sum;
}

function popSeries(dates) {
  if (!dates.length) return [];
  const codes = new Set();
  dates.forEach((date) => {
    popActiveServers().forEach((name) => {
      Object.keys(etaPop.days[date]?.[name] || {}).forEach((code) => codes.add(Number(code)));
    });
  });

  return [...codes]
    .map((code) => {
      let carried = null;
      const values = dates.map((date) => {
        const count = popCountAt(date, code);
        if (count !== null) carried = count;
        return carried;
      });
      return {
        code,
        name: ETA_CHARACTER_BY_CODE[code] || `코드${code}`,
        color: POP_COLORS[code % POP_COLORS.length],
        values,
      };
    })
    .sort((a, b) => popLastValue(b) - popLastValue(a));
}

function popSumBands(bands) {
  let sum = 0;
  for (let i = 0; i < bands.length; i += 1) {
    if (etaPop.bands.has(i)) sum += bands[i];
  }
  return sum;
}

function popLastValue(series) {
  for (let i = series.values.length - 1; i >= 0; i -= 1) {
    if (series.values[i] !== null) return series.values[i];
  }
  return 0;
}

function popFirstValue(series) {
  return series.values.find((value) => value !== null) ?? 0;
}

function renderEtaPopulation() {
  if (!els.popChart || !etaPop.days) return;

  renderPopRangeButtons();
  renderPopBandButtons();
  renderPopModeButtons();
  renderPopServerTabs();

  const dates = popVisibleDates();
  const all = popSeries(dates);
  const shown = all.filter((series) => !etaPop.hidden.has(series.code));

  renderPopLegend(all);

  renderPopLegendTotal(shown);

  const reason = !dates.length ? "데이터 없음"
    : !etaPop.bands.size ? "레벨 구간을 선택해주세요"
    : !shown.length ? "캐릭터를 선택해주세요"
    : "";
  els.popEmpty.hidden = !reason;
  els.popChart.hidden = Boolean(reason);
  if (reason) {
    els.popTotal.textContent = "0명";
    els.popRangeLabel.textContent = reason;
    if (els.popLapisUse) els.popLapisUse.hidden = true;
    return;
  }

  const lastTotal = shown.reduce((sum, series) => sum + popLastValue(series), 0);
  els.popTotal.textContent = `${lastTotal.toLocaleString("ko-KR")}명`;
  const clipped = etaPop.server === POP_ALL_SERVERS && dates[0] > popAllDates()[0];
  els.popRangeLabel.textContent = `${etaShowDate(dates[0])} ~ ${etaShowDate(dates[dates.length - 1])} · ${formatNumber(Math.max(1, dates.length - 1))}일`
    + (clipped ? " · 서버가 모두 수집된 날부터" : "");

  renderPopLapisUse(dates, shown);
  const plotted = popPlotSeries(shown);
  const shownDates = dates.map(etaShowDate);
  chartFit(els.popChart, (w) => {
    els.popChart.innerHTML = popChartSvg(w, shownDates, plotted);
    wirePopChartHover(w, shownDates, plotted);
    popFocus(etaPop.focus ?? null);
  });
}

const POP_COST_ITEMS = [{ lapis: 1 }, { lapis: 3 }, { lapis: 3 }, { lapis: 3 }, { lapis: 5, ring: 1 }];

function renderPopLapisUse(dates, shown) {
  const box = els.popLapisUse;
  if (!box) return;
  const cost = etaPop.cost;
  const span = (dates.length > 1 ? dates.slice(1) : dates).filter((date) => cost?.[date]);
  if (!cost || !span.length || !shown.length) {
    box.hidden = true;
    return;
  }
  const codes = shown.map((series) => String(series.code));
  let lapis = 0;
  let ring = 0;
  span.forEach((date) => {
    popActiveServers().forEach((name) => {
      const server = cost[date]?.[name];
      if (!server) return;
      codes.forEach((code) => {
        const counts = server[code];
        if (!counts) return;
        counts.forEach((people, index) => {
          if (!people || !etaPop.bands.has(index + 1)) return;
          lapis += people * POP_COST_ITEMS[index].lapis;
          ring += people * (POP_COST_ITEMS[index].ring || 0);
        });
      });
    });
  });
  const icon = (file) => `<img class="eta-lapis-icon" src="${SIM_IMG_BASE}${encodeURIComponent(file)}${ETC_IMAGE_V}" alt="" width="16" height="16" loading="lazy" />`;
  box.hidden = false;
  box.title = `${span[0]} ~ ${span[span.length - 1]} 레벨업에 쓴 양`;
  box.innerHTML = `이 기간 소모 ${icon("에오니스_라피스.png")}라피스 <b>${formatNumber(lapis)}개</b>`
    + ` · ${icon("설계자의_반지.png")}설계자의 반지 <b>${formatNumber(ring)}개</b>`;
}

const ETA_LAPIS_IDS_URL = ETA_DATA + "eta-lapis-ids.json";
const etaBreak = {
  ids: null,
  loading: false,
  server: "",
  range: "1d",
  from: "",
  to: "",
  level: "all",
  code: "all",
  query: "",
};

async function loadEtaBreak() {
  if (etaBreak.loading) return;
  etaBreak.loading = true;
  if (els.brkBody) els.brkBody.innerHTML = `
    <div class="overlay-loading">
      <div class="loading-spinner" role="status" aria-label="불러오는 중"></div>
      <span>기록을 불러오는 중입니다.</span>
    </div>`;
  try {
    const response = await fetch(ETA_LAPIS_IDS_URL, { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    etaBreak.ids = payload?.ids || {};
    if (!etaBreak.server) etaBreak.server = brkServerNames()[0] || POP_ALL_SERVERS;
    renderEtaBreak();
  } catch (error) {
    console.warn("에타 돌파 기록 로딩 실패", error);
    if (els.brkBody) els.brkBody.innerHTML = `<p class="eta-history-empty">기록을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>`;
  } finally {
    etaBreak.loading = false;
  }
}

const BRK_SERVER_ORDER = ["하이아칸", "네냐플"];
function brkServerNames() {
  const names = new Set();
  Object.values(etaBreak.ids || {}).forEach((byServer) => Object.keys(byServer).forEach((name) => names.add(name)));
  const rank = (name) => { const i = BRK_SERVER_ORDER.indexOf(name); return i < 0 ? BRK_SERVER_ORDER.length : i; };
  return [...names].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "ko"));
}

function brkActiveServers() {
  return etaBreak.server === POP_ALL_SERVERS ? brkServerNames() : [etaBreak.server];
}

function brkVisibleDates() {
  const dates = Object.keys(etaBreak.ids || {}).sort();
  if (!dates.length) return [];
  if (etaBreak.from || etaBreak.to) {
    const from = etaBreak.from || dates[0];
    const to = etaBreak.to || dates[dates.length - 1];
    return dates.filter((date) => date >= from && date <= to);
  }
  const range = POP_RANGES.find((item) => item.key === etaBreak.range);
  if (!range || !range.days) return dates;
  const last = dates[dates.length - 1];
  const [y, m, d] = last.split("-").map(Number);
  const cut = new Date(Date.UTC(y, m - 1, d - (range.days - 1)));
  const cutStr = `${cut.getUTCFullYear()}-${String(cut.getUTCMonth() + 1).padStart(2, "0")}-${String(cut.getUTCDate()).padStart(2, "0")}`;
  return dates.filter((date) => date >= cutStr);
}

function brkCollect(dates, servers) {
  const byCode = new Map();
  dates.forEach((date) => {
    servers.forEach((server) => {
      const perCode = etaBreak.ids[date]?.[server];
      if (!perCode) return;
      Object.entries(perCode).forEach(([code, lists]) => {
        lists.forEach((people, index) => {
          if (!people?.length) return;
          const level = POP_BAND_TOPS[index];
          people.forEach((userId) => {
            if (!byCode.has(code)) byCode.set(code, new Map());
            const bag = byCode.get(code);
            const key = `${server}|${userId}`;
            if (!bag.has(key)) bag.set(key, { userId, server, steps: [] });
            bag.get(key).steps.push({ date, level });
          });
        });
      });
    });
  });
  return [...byCode.entries()]
    .map(([code, bag]) => ({ code: Number(code), name: ETA_CHARACTER_BY_CODE[code] || `캐릭터 ${code}`, people: [...bag.values()] }))
    .sort((a, b) => a.code - b.code);
}

const brkCostOf = (level) => POP_COST_ITEMS[POP_BAND_TOPS.indexOf(level)] || { lapis: 0 };

function brkHighlight(userId, query) {
  if (!query) return escapeHtml(userId);
  const at = userId.toLowerCase().indexOf(query);
  if (at < 0) return escapeHtml(userId);
  return `${escapeHtml(userId.slice(0, at))}<mark class="brk-hit">${escapeHtml(userId.slice(at, at + query.length))}</mark>${escapeHtml(userId.slice(at + query.length))}`;
}

function renderEtaBreak() {
  if (!els.brkBody || !etaBreak.ids) return;
  const dates = brkVisibleDates();
  const servers = brkActiveServers();
  const { level, code, query } = etaBreak;
  const all = brkCollect(dates, servers)
    .map((group) => ({ ...group, people: query ? group.people.filter((person) => person.userId.toLowerCase().includes(query)) : group.people }))
    .filter((group) => group.people.length);

  const filtered = all
    .filter((group) => code === "all" || group.code === Number(code))
    .map((group) => {
      const people = group.people
        .map((person) => {
          const steps = level === "all" ? person.steps : person.steps.filter((step) => step.level === Number(level));
          if (!steps.length) return null;
          return {
            ...person,
            steps,
            lapis: steps.reduce((sum, step) => sum + brkCostOf(step.level).lapis, 0),
            ring: steps.reduce((sum, step) => sum + (brkCostOf(step.level).ring || 0), 0),
          };
        })
        .filter(Boolean)
        .sort((x, y) => y.lapis - x.lapis || x.userId.localeCompare(y.userId, "ko"));
      return { ...group, people, lapis: people.reduce((sum, q) => sum + q.lapis, 0), ring: people.reduce((sum, q) => sum + q.ring, 0) };
    })
    .filter((group) => group.people.length);

  const custom = Boolean(etaBreak.from || etaBreak.to);
  els.brkRangeButtons.innerHTML = POP_RANGES.map((range) => `
    <button class="pop-range-btn${!custom && range.key === etaBreak.range ? " is-active" : ""}" type="button" data-brk-range="${range.key}">${range.label}</button>`).join("");
  const allDates = Object.keys(etaBreak.ids).sort();
  [els.brkFromDate, els.brkToDate].forEach((input) => {
    if (!input) return;
    input.min = etaShowDate(allDates[0]);
    input.max = etaShowDate(allDates[allDates.length - 1]);
  });
  if (els.brkFromDate) els.brkFromDate.value = etaShowDate(etaBreak.from || (custom ? "" : dates[0] || ""));
  if (els.brkToDate) els.brkToDate.value = etaShowDate(etaBreak.to || (custom ? "" : dates[dates.length - 1] || ""));

  const byCode = all.filter((group) => code === "all" || group.code === Number(code));
  const levelCount = (top) => byCode.reduce((sum, group) => sum + group.people.filter((person) => person.steps.some((step) => step.level === top)).length, 0);
  els.brkLevelButtons.innerHTML = [["all", "전체", byCode.reduce((sum, group) => sum + group.people.length, 0)]]
    .concat(POP_COST_ITEMS.map((_, index) => [String(POP_BAND_TOPS[index]), String(POP_BAND_TOPS[index] + 1), levelCount(POP_BAND_TOPS[index])]))
    .map(([key, label, count]) => `<button class="pop-range-btn${key === level ? " is-active" : ""}" type="button" data-brk-level="${key}"${count ? "" : " disabled"}>${label} <small>${formatNumber(count)}</small></button>`)
    .join("");

  const codeCount = (group) => group.people.filter((person) => level === "all" || person.steps.some((step) => step.level === Number(level))).length;
  const groupByCode = new Map(all.map((group) => [group.code, group]));
  const everyCode = Object.keys(ETA_CHARACTER_BY_CODE).map(Number).sort((a, b) => a - b)
    .map((c) => groupByCode.get(c) || { code: c, name: ETA_CHARACTER_BY_CODE[c], people: [] });
  els.brkCodeButtons.innerHTML = [`<button class="pop-range-btn${code === "all" ? " is-active" : ""}" type="button" data-brk-code="all">전체</button>`]
    .concat(everyCode.map((group) => {
      const count = codeCount(group);
      return `<button class="pop-range-btn pop-lapis-char${String(group.code) === String(code) ? " is-active" : ""}" type="button" data-brk-code="${group.code}"${count ? "" : " disabled"}><img src="${etaCharImageUrl(group.code)}" alt="" loading="lazy" decoding="async" />${escapeHtml(group.name)} <small>${formatNumber(count)}</small></button>`;
    }))
    .join("");

  const names = [POP_ALL_SERVERS, ...brkServerNames()];
  els.brkServerTabs.innerHTML = names.map((name) => `
    <button class="eta-server-tab${name === etaBreak.server ? " is-active" : ""}" type="button" role="radio" aria-checked="${name === etaBreak.server}" data-brk-server="${escapeHtml(name)}">${escapeHtml(name)}</button>`).join("");

  const total = filtered.reduce((sum, group) => sum + group.people.length, 0);
  const lapis = filtered.reduce((sum, group) => sum + group.lapis, 0);
  const ring = filtered.reduce((sum, group) => sum + group.ring, 0);
  els.brkTotal.textContent = `${formatNumber(total)}명`;
  els.brkRangeLabel.textContent = dates.length ? `${etaShowDate(dates[0])} ~ ${etaShowDate(dates[dates.length - 1])} · ${formatNumber(dates.length)}일` : "-";
  const icon = (file) => `<img class="eta-lapis-icon" src="${SIM_IMG_BASE}${encodeURIComponent(file)}${ETC_IMAGE_V}" alt="" width="16" height="16" loading="lazy" />`;
  els.brkLapis.hidden = false;
  els.brkLapis.innerHTML = `${icon("에오니스_라피스.png")}라피스 <b>${formatNumber(lapis)}개</b> · ${icon("설계자의_반지.png")}설계자의 반지 <b>${formatNumber(ring)}개</b>`;

  const showServer = servers.length > 1;
  const levelTops = POP_BAND_TOPS.slice(0, POP_COST_ITEMS.length);
  const jump = document.getElementById("brkJump");
  if (jump) {
    jump.hidden = filtered.length < 2;
    jump.innerHTML = filtered.map((group, i) => `<button class="pop-range-btn pop-lapis-char${i === 0 ? " is-active" : ""}" type="button" data-jump="brk-${group.code}"><img src="${etaCharImageUrl(group.code)}" alt="" loading="lazy" decoding="async" />${escapeHtml(group.name)} <small>${formatNumber(group.people.length)}</small></button>`).join("");
  }
  const head = `<thead><tr><th class="is-id">아이디</th>${levelTops.map((top) => `<th class="is-level${String(top) === level ? " is-picked" : ""}">${top + 1}</th>`).join("")}<th class="is-cost">라피스</th></tr></thead>`;
  els.brkBody.innerHTML = filtered.length ? `
        ${filtered.map((group) => `
          <section class="soul-section brk-section" data-jump-section="brk-${group.code}">
            <h3 class="guide-h brk-h">
              <span class="eta-char-thumb"><img src="${etaCharImageUrl(group.code)}" alt="" loading="lazy" decoding="async" /></span>
              <b>${escapeHtml(group.name)}</b>
              <span class="pop-lapis-group-meta">${formatNumber(group.people.length)}명 · 라피스 ${formatNumber(group.lapis)}개${group.ring ? ` · 반지 ${formatNumber(group.ring)}개` : ""}</span>
            </h3>
            <div class="pop-lapis-table-wrap">
            <table class="pop-lapis-table">
            ${head}
            <tbody>
            ${group.people.map((person) => {
              const byLevel = new Map(person.steps.map((step) => [step.level, step.date]));
              return `<tr>
                <td class="is-id">${brkHighlight(person.userId, query)}${showServer ? `<small>${escapeHtml(person.server)}</small>` : ""}</td>
                ${levelTops.map((top) => {
                  const date = etaShowDate(byLevel.get(top));
                  return `<td class="is-level${String(top) === level ? " is-picked" : ""}">${date ? `<span class="pop-lapis-day" title="${date}">${date.slice(5)}</span>` : `<span class="pop-lapis-none">·</span>`}</td>`;
                }).join("")}
                <td class="is-cost">${formatNumber(person.lapis)}${person.ring ? `<small>반지 ${formatNumber(person.ring)}</small>` : ""}</td>
              </tr>`;
            }).join("")}
            </tbody>
            </table>
            </div>
          </section>`).join("")}` : `<p class="eta-history-empty">${query ? `"${escapeHtml(els.brkSearch?.value.trim() || query)}"에 맞는 아이디가 없습니다.` : "이 조건에서 구간을 넘은 사람이 없습니다."}</p>`;
  etaGuideJumps.brkGuide?.reset();
}

function wireEtaBreak() {
  scrollFade(els.brkCodeButtons);
  els.brkRangeButtons?.addEventListener("click", (event) => {
    const key = event.target.closest("[data-brk-range]")?.dataset.brkRange;
    if (!key) return;
    etaBreak.range = key;
    etaBreak.from = "";
    etaBreak.to = "";
    renderEtaBreak();
  });
  const onDate = () => {
    etaBreak.from = etaPickDate(els.brkFromDate?.value || "");
    etaBreak.to = etaPickDate(els.brkToDate?.value || "");
    if (etaBreak.from && etaBreak.to && etaBreak.from > etaBreak.to) [etaBreak.from, etaBreak.to] = [etaBreak.to, etaBreak.from];
    renderEtaBreak();
  };
  els.brkFromDate?.addEventListener("change", onDate);
  els.brkToDate?.addEventListener("change", onDate);
  els.brkLevelButtons?.addEventListener("click", (event) => {
    const key = event.target.closest("[data-brk-level]")?.dataset.brkLevel;
    if (!key) return;
    etaBreak.level = key;
    renderEtaBreak();
  });
  els.brkCodeButtons?.addEventListener("click", (event) => {
    const key = event.target.closest("[data-brk-code]")?.dataset.brkCode;
    if (!key) return;
    etaBreak.code = key;
    renderEtaBreak();
  });
  els.brkServerTabs?.addEventListener("click", (event) => {
    const name = event.target.closest("[data-brk-server]")?.dataset.brkServer;
    if (!name) return;
    etaBreak.server = name;
    renderEtaBreak();
  });
  let brkSearchTimer = null;
  els.brkSearch?.addEventListener("input", () => {
    clearTimeout(brkSearchTimer);
    brkSearchTimer = setTimeout(() => {
      etaBreak.query = els.brkSearch.value.trim().toLowerCase();
      renderEtaBreak();
    }, 200);
  });
}

function renderPopRangeButtons() {
  if (!els.popRangeButtons) return;
  const custom = Boolean(etaPop.from || etaPop.to);
  els.popRangeButtons.innerHTML = POP_RANGES.map((range) => `
    <button class="pop-range-btn${!custom && range.key === etaPop.range ? " is-active" : ""}" type="button" data-pop-range="${range.key}">${range.label}</button>
  `).join("");
  const dates = popVisibleDates();
  const all = popAllDates();
  [els.popFromDate, els.popToDate].forEach((input) => {
    if (!input) return;
    input.min = etaShowDate(all[0]);
    input.max = etaShowDate(all[all.length - 1]);
  });
  if (els.popFromDate) els.popFromDate.value = etaShowDate(etaPop.from || (custom ? "" : dates[0] || ""));
  if (els.popToDate) els.popToDate.value = etaShowDate(etaPop.to || (custom ? "" : dates[dates.length - 1] || ""));
}

function renderPopBandButtons() {
  if (!els.popBandButtons) return;
  els.popBandButtons.innerHTML = POP_BAND_LABELS.map((label, index) => {
    const on = etaPop.bands.has(index);
    return `<button class="pop-range-btn${on ? " is-active" : ""}" type="button" data-pop-band="${index}" aria-pressed="${on}">${label}</button>`;
  }).join("");
}

function renderPopModeButtons() {
  if (!els.popModeButtons) return;
  els.popModeButtons.innerHTML = POP_MODES.map((mode) => `
    <button class="pop-range-btn${mode.key === etaPop.mode ? " is-active" : ""}" type="button" role="radio" aria-checked="${mode.key === etaPop.mode}" data-pop-mode="${mode.key}">${mode.label}</button>
  `).join("");
}

function renderPopServerTabs() {
  if (!els.popServerTabs) return;
  const names = popServerNames();
  const options = names.length > 1 ? [POP_ALL_SERVERS, ...names] : names;
  els.popServerTabs.innerHTML = options.map((name) => `
    <button class="eta-server-tab${name === etaPop.server ? " is-active" : ""}" type="button" role="radio" aria-checked="${name === etaPop.server}" data-pop-server="${escapeHtml(name)}">${escapeHtml(name)}</button>
  `).join("");
}

function renderPopLegendTotal(shown) {
  if (!els.popLegendTotal) return;
  if (!shown.length) {
    els.popLegendTotal.innerHTML = "";
    return;
  }

  const now = shown.reduce((sum, series) => sum + popLastValue(series), 0);
  const diff = now - shown.reduce((sum, series) => sum + popFirstValue(series), 0);
  const sign = diff > 0 ? "+" : "";
  const tone = diff > 0 ? " is-up" : diff < 0 ? " is-down" : "";
  els.popLegendTotal.innerHTML = `
    총 <b>${now.toLocaleString("ko-KR")}명</b>
    <span class="pop-legend-diff${tone}">${diff === 0 ? "변화 없음" : `${sign}${diff.toLocaleString("ko-KR")}명`}</span>
  `;
}

function renderPopLegend(series) {
  if (!els.popLegend) return;
  els.popLegend.innerHTML = series.map((item) => {
    const off = etaPop.hidden.has(item.code);
    const now = popLastValue(item);
    const first = popFirstValue(item);
    const diff = now - first;
    const sign = diff > 0 ? "+" : "";
    const rate = first ? `${sign}${(Math.round((diff / first) * 1000) / 10).toLocaleString("ko-KR")}%` : "";
    return `
      <button class="pop-legend-item pop-card${off ? " is-off" : ""}" type="button" data-pop-code="${item.code}" aria-pressed="${!off}">
        <span class="pop-card-head">
          <span class="pop-swatch" style="background:${item.color}"></span>
          <span class="pop-legend-name">${escapeHtml(item.name)}</span>
          <span class="pop-legend-value">${now.toLocaleString("ko-KR")}</span>
        </span>
        ${popSparkSvg(item.values, item.color)}
        <span class="pop-card-foot">
          <span class="pop-legend-diff${diff > 0 ? " is-up" : diff < 0 ? " is-down" : ""}">${diff === 0 ? "변화 없음" : `${sign}${diff.toLocaleString("ko-KR")}명`}</span>
          ${diff !== 0 && rate ? `<span class="pop-card-rate">${rate}</span>` : ""}
        </span>
      </button>
    `;
  }).join("");
}

function popFocus(code) {
  etaPop.focus = code;
  const chart = els.popChart;
  if (!chart) return;
  const on = code !== null && chart.querySelector(`[data-pop-line="${code}"]`);
  chart.classList.toggle("has-focus", Boolean(on));
  chart.querySelectorAll("[data-pop-line], [data-pop-label]").forEach((el) => {
    el.classList.toggle("is-focus", String(el.dataset.popLine ?? el.dataset.popLabel) === String(code));
  });
  if (on) chart.querySelector(".pop-cursor")?.before(on);
}

function popSparkSvg(values, color) {
  const w = 120, h = 32, pad = 3;
  const list = values.filter((value) => value !== null);
  if (list.length < 2) return `<svg class="pop-spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"></svg>`;
  let lo = Math.min(...list), hi = Math.max(...list);
  if (lo === hi) { lo -= 1; hi += 1; }
  const x = (i) => (values.length > 1 ? (i / (values.length - 1)) * w : w / 2);
  const y = (v) => pad + (h - pad * 2) * (1 - (v - lo) / (hi - lo));
  const pts = values.map((v, i) => (v === null ? null : [x(i).toFixed(1), y(v).toFixed(1)])).filter(Boolean);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0]} ${h} L${pts[0][0]} ${h} Z`;
  return `<svg class="pop-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    <path class="pop-spark-area" d="${area}" fill="${color}" />
    <path class="pop-spark-line" d="${line}" stroke="${color}" />
  </svg>`;
}

const POP_VIEW = { h: 340, left: 52, right: 70, top: 16, bottom: 28 };

const POP_MIN_AXIS = 10;

function popNiceMax(value) {
  if (value <= POP_MIN_AXIS) return POP_MIN_AXIS;
  const exponent = Math.floor(Math.log10(value));
  const base = 10 ** exponent;
  const step = [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8, 10].find((multiple) => value <= multiple * base) || 10;
  return step * base;
}

function popNiceStep(rough) {
  if (!(rough > 1)) return 1;
  const exponent = Math.floor(Math.log10(rough));
  const base = 10 ** exponent;
  const multiples = exponent >= 1 ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10];
  const step = multiples.find((multiple) => rough <= multiple * base) || 10;
  return step * base;
}

function popPlotSeries(series) {
  if (etaPop.mode !== "delta") return series;
  return series.map((item) => {
    const base = popFirstValue(item);
    return {
      ...item,
      raw: item.values,
      values: item.values.map((value) => (value === null ? null : value - base)),
    };
  });
}

function popValueText(value) {
  const text = value.toLocaleString("ko-KR");
  return etaPop.mode === "delta" && value > 0 ? `+${text}` : text;
}

function popAxis(values) {
  if (etaPop.mode !== "delta") {
    const lo = Math.min(...values);
    const hi = Math.max(...values, 1);
    let step = popNiceStep(Math.max(hi - lo, 4) / 5);
    while (Math.ceil(hi / step) - Math.floor(lo / step) > 6) step = popNiceStep(step * 1.5);
    let min = Math.max(0, Math.floor(lo / step) * step);
    let max = Math.ceil(hi / step) * step;
    while ((max - min) / step < 4) {
      max += step;
      if ((max - min) / step < 4 && min - step >= 0) min -= step;
    }
    const count = Math.round((max - min) / step);
    return { min, max, ticks: Array.from({ length: count + 1 }, (_, index) => min + index * step) };
  }

  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  let step = popNiceStep((hi - lo) / 6);
  while (Math.ceil(hi / step) - Math.floor(lo / step) > 6) step = popNiceStep(step * 1.5);
  let min = Math.floor(lo / step) * step;
  let max = Math.ceil(hi / step) * step;
  if (min === max) {
    min -= step;
    max += step;
  }
  const count = Math.round((max - min) / step);
  return { min, max, ticks: Array.from({ length: count + 1 }, (_, index) => min + index * step) };
}

function popChartSvg(w, dates, series) {
  const { h, left, right, top, bottom } = POP_VIEW;
  const plotW = w - left - right;
  const plotH = h - top - bottom;
  const axis = popAxis(series.flatMap((item) => item.values.filter((value) => value !== null)));
  const stepX = dates.length > 1 ? plotW / (dates.length - 1) : 0;
  const x = (index) => left + (dates.length > 1 ? index * stepX : plotW / 2);
  const y = (value) => top + plotH - ((value - axis.min) / (axis.max - axis.min)) * plotH;

  const ticks = axis.ticks.map((value) => {
    const py = y(value);
    const zero = etaPop.mode === "delta" && value === 0;
    return `
      <line class="pop-grid${zero ? " is-zero" : ""}" x1="${left}" y1="${py}" x2="${w - right}" y2="${py}" />
      <text class="pop-axis-y" x="${left - 8}" y="${py + 4}">${popValueText(value)}</text>
    `;
  }).join("");

  const xLabels = chartDateLabels(dates, x, plotW, h - 8);

  const lines = series.map((item) => {
    let pen = "M";
    const d = item.values.map((value, index) => {
      if (value === null) {
        pen = "M";
        return "";
      }
      const segment = `${pen}${x(index).toFixed(1)} ${y(value).toFixed(1)}`;
      pen = "L";
      return segment;
    }).filter(Boolean).join(" ");
    return `<path class="pop-line" d="${d}" stroke="${item.color}" data-pop-line="${item.code}" />`;
  }).join("");

  const gap = 12;
  const placed = [];
  const labels = series.map((item) => {
    let i = item.values.length - 1;
    while (i >= 0 && item.values[i] === null) i -= 1;
    if (i < 0) return "";
    const ly = y(item.values[i]);
    const crowded = placed.some((py) => Math.abs(py - ly) < gap);
    if (!crowded) placed.push(ly);
    return `<text class="pop-end-label${crowded ? " is-crowded" : ""}" x="${w - right + 6}" y="${(ly + 4).toFixed(1)}" fill="${item.color}" data-pop-label="${item.code}">${escapeHtml(item.name)}</text>`;
  }).join("");

  return `
    <svg class="pop-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="캐릭터별 에타 인원 추이">
      ${ticks}
      ${xLabels}
      ${lines}
      ${labels}
      <line class="pop-cursor" x1="0" y1="${top}" x2="0" y2="${top + plotH}" hidden />
      <rect class="pop-hit" x="${left}" y="${top}" width="${plotW}" height="${plotH}" fill="transparent" />
    </svg>
    <div class="pop-tooltip" hidden></div>
  `;
}

function wirePopChartHover(w, dates, series) {
  const svg = els.popChart.querySelector(".pop-svg");
  const cursor = els.popChart.querySelector(".pop-cursor");
  const tooltip = els.popChart.querySelector(".pop-tooltip");
  if (!svg || !cursor || !tooltip) return;

  const { left, right } = POP_VIEW;
  const plotW = w - left - right;

  const hide = () => {
    cursor.setAttribute("hidden", "");
    tooltip.hidden = true;
  };

  const move = (event) => {
    const box = svg.getBoundingClientRect();
    const point = event.touches?.[0] || event;
    const vx = ((point.clientX - box.left) / box.width) * w;
    const ratio = clamp((vx - left) / plotW, 0, 1);
    const index = Math.round(ratio * (dates.length - 1));
    if (!Number.isFinite(index)) return;

    const px = left + (dates.length > 1 ? (index / (dates.length - 1)) * plotW : plotW / 2);
    cursor.setAttribute("x1", px);
    cursor.setAttribute("x2", px);
    cursor.removeAttribute("hidden");

    const rows = series
      .map((item) => ({ name: item.name, color: item.color, value: item.values[index], raw: item.raw?.[index] ?? null }))
      .sort((a, b) => (b.value === null ? -Infinity : b.value) - (a.value === null ? -Infinity : a.value))
      .slice(0, 12);
    tooltip.innerHTML = `
      <strong>${dates[index]}</strong>
      ${rows.map((row) => `
        <span class="pop-tip-row">
          <i style="background:${row.color}"></i>${escapeHtml(row.name)}
          <b>${row.value === null ? "-" : popValueText(row.value)}${row.value !== null && row.raw !== null ? `<em>${row.raw.toLocaleString("ko-KR")}</em>` : ""}</b>
        </span>
      `).join("")}
    `;
    tooltip.hidden = false;
    tooltip.classList.toggle("is-left", ratio > 0.6);
    tooltip.style.left = `${(px / w) * 100}%`;
  };

  svg.addEventListener("pointermove", move);
  svg.addEventListener("pointerleave", hide);
  svg.addEventListener("touchmove", move, { passive: true });
  svg.addEventListener("touchend", hide);
}

async function loadEtaInfo() {
  etaInfo.loading = true;
  try {
    const response = await fetch(assetUrl(ETA_INFO_URL));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    etaInfo.data = await response.json();
    renderEtaInfo();
    renderEtaCalc();
  } catch (error) {
    console.warn("에타 정보 로딩 실패", error);
    els.etaSummaryTable.innerHTML = `<tr><td>에타 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</td></tr>`;
  } finally {
    etaInfo.loading = false;
  }
}

const ETA_SUB_ORDER = [
  "루이나 라피스",
  "루이나 젬마",
  "제네로 젬마",
  "에오니스 라피스",
  "레이티아의 시든 꽃",
  "설계자의 반지",
];

const ETA_SOURCES = [
  { key: "will", name: "에타의 의지", daily: { "루이나 라피스": 10, "루이나 젬마": 2, "제네로 젬마": 2 } },
  { key: "box", name: "에타의 의지 레벨업 상자", daily: { "루이나 라피스": 10, "루이나 젬마": 2, "제네로 젬마": 2 } },
  { key: "golgoda", name: "골고다의 협곡", daily: { "루이나 젬마": 2, "제네로 젬마": 2 } },
  { key: "quest", name: "의뢰서", daily: { "루이나 라피스": 10, "루이나 젬마": 2, "제네로 젬마": 2 }, tp: 1000 },
  { key: "questTp", name: "의뢰서 TP 교환", daily: { "루이나 라피스": 10, "루이나 젬마": 2, "제네로 젬마": 2 }, tp: 1000 },
];

const etaCalcChecked = new Set(["will", "box"]);

function etaSubRank(name) {
  const i = ETA_SUB_ORDER.indexOf(name);
  return i < 0 ? ETA_SUB_ORDER.length : i;
}

function renderEtaCalcSources() {
  if (!els.etaCalcSourceList) return;
  els.etaCalcSourceList.innerHTML = ETA_SOURCES.map((s) => `${s.key === "quest" ? '<span class="calc-chips-break" aria-hidden="true"></span>' : ""}
    <label class="calc-toggle">
      <input type="checkbox" data-eta-source="${s.key}"${etaCalcChecked.has(s.key) ? " checked" : ""} />
      <span>${escapeHtml(s.name)}</span>
    </label>
  `).join("");
}

function etaDailyTotals() {
  const daily = new Map();
  ETA_SOURCES.forEach((s) => {
    if (!etaCalcChecked.has(s.key)) return;
    Object.entries(s.daily).forEach(([name, n]) => daily.set(name, (daily.get(name) || 0) + n));
  });
  return daily;
}

function etaCalcDays(subs, spans) {
  const daily = etaDailyTotals();
  const rows = [];
  const unknown = [];
  subs.forEach(([name, need]) => {
    const per = daily.get(name) || 0;
    const span = spans.get(name) || { first: 0, last: 0 };
    if (per > 0) rows.push({ name, need, per, days: Math.ceil(need / per), ...span });
    else unknown.push(name);
  });

  const groups = [];
  rows.slice().sort((a, b) => a.first - b.first || a.last - b.last).forEach((r) => {
    const g = groups[groups.length - 1];
    if (g && r.first <= g.last) {
      g.items.push(r);
      g.last = Math.max(g.last, r.last);
      g.days = Math.max(g.days, r.days);
    } else {
      groups.push({ items: [r], first: r.first, last: r.last, days: r.days });
    }
  });
  return { groups, unknown, total: groups.reduce((sum, g) => sum + g.days, 0) };
}

function etaCalcNum(value) {
  const m = String(value ?? "").trim().match(/^([\d,.]+)\s*(억|개)?$/);
  return m ? Number(m[1].replace(/,/g, "")) || 0 : 0;
}

function etaCalcSubs(value) {
  return String(value ?? "")
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^(.*?)\s+([\d,]+)\s*개?$/);
      return m ? [m[1].trim(), Number(m[2].replace(/,/g, "")) || 0] : null;
    })
    .filter(Boolean);
}

function etaCalcTotals(from, to) {
  const levels = etaInfo.data?.levels || [];
  const totals = { exp: 0, seed: 0, water: 0, subs: new Map(), spans: new Map() };
  levels.forEach((row) => {
    if (row.lv < from || row.lv >= to) return;
    totals.exp += etaCalcNum(row.exp);
    totals.seed += etaCalcNum(row.seed);
    totals.water += etaCalcNum(row.water);
    etaCalcSubs(row.sub).forEach(([name, count]) => {
      totals.subs.set(name, (totals.subs.get(name) || 0) + count);
      const span = totals.spans.get(name);
      if (span) span.last = row.lv;
      else totals.spans.set(name, { first: row.lv, last: row.lv });
    });
  });
  return totals;
}

const etaCalcFmt = (n) => n.toLocaleString("ko-KR");

const ETA_MAT_ICONS = new Set(["경험의 정수", "루이나 라피스", "루이나 젬마", "제네로 젬마", "에오니스 라피스", "레이티아의 시든 꽃", "설계자의 반지"]);
const etaMatIcon = (name) => (ETA_MAT_ICONS.has(name)
  ? `<img class="eta-mat-icon" src="${SIM_IMG_BASE}${encodeURIComponent(name.replace(/ /g, "_"))}.png${ETC_IMAGE_V}" alt="" width="24" height="24" loading="lazy" decoding="async" />`
  : "");

const ETA_CALC_QUICK = [21, 41, 61, 81, 91, 100];

function renderEtaCalcQuick() {
  const box = document.querySelector("#etaCalcQuick");
  if (!box) return;
  const to = Number(els.etaCalcTo?.value);
  box.innerHTML = ETA_CALC_QUICK.map((lv) => `<button type="button" class="calc-chip${lv === to ? " is-on" : ""}" data-eta-quick="${lv}">${lv}</button>`).join("");
}

function renderEtaCalc() {
  if (!els.etaCalcResult) return;
  renderEtaCalcQuick();
  const levels = etaInfo.data?.levels || [];
  if (!levels.length) return;

  const max = levels[levels.length - 1].lv;
  const raw = (el) => (el && el.value !== "" ? Number(el.value) : null);
  const from = raw(els.etaCalcFrom);
  const to = raw(els.etaCalcTo);
  const empty = (step, text, warn) => `
    <p class="calc-guide${warn ? " is-warn" : ""}"><span class="calc-step-no">${step}</span>${text}</p>
    <div class="calc-hero is-empty">
      <p class="calc-hero-title">에타 레벨 누적 재료</p>
      <div class="calc-hero-main"><div><p class="calc-hero-label">예상 소요</p><p class="calc-hero-value">—</p></div></div>
    </div>`;

  if (from === null || to === null) {
    els.etaCalcResult.innerHTML = empty(1, `현재 레벨과 목표 레벨을 넣으면 필요한 재료를 합쳐서 보여줍니다. (1~${max})`);
    return;
  }
  if (!Number.isFinite(from) || !Number.isFinite(to) || from < 1 || to < 1 || from > max || to > max) {
    els.etaCalcResult.innerHTML = empty(1, `레벨은 1~${max} 사이로 넣어 주세요.`, true);
    return;
  }
  if (to <= from) {
    els.etaCalcResult.innerHTML = empty(1, "목표 레벨이 현재 레벨보다 높아야 합니다.", true);
    return;
  }

  const t = etaCalcTotals(from, to);
  const subs = [...t.subs.entries()].sort((a, b) => etaSubRank(a[0]) - etaSubRank(b[0]));
  const days = subs.length && etaCalcChecked.size ? etaCalcDays(subs, t.spans) : null;
  const title = `<p class="calc-hero-title">에타 <b>${from}</b> → <b>${to}</b></p>`;

  let hero;
  if (!subs.length) {
    hero = `
      <div class="calc-hero">${title}
        <div class="calc-hero-main"><div><p class="calc-hero-label">예상 소요</p><p class="calc-hero-value is-text">부재료 없음</p></div></div>
        <p class="calc-hero-sub">이 구간은 경험치 · Seed · 정수만 듭니다.</p>
      </div>`;
  } else if (!days || !days.groups.length) {
    hero = `
      <p class="calc-guide"><span class="calc-step-no">2</span>${etaCalcChecked.size
        ? `이 구간의 재료는 고른 획득처에서 나오지 않습니다${days?.unknown.length ? ` (${escapeHtml(days.unknown.join(", "))})` : ""}.`
        : "획득처를 고르면 며칠이 걸리는지 함께 보여줍니다."}</p>
      <div class="calc-hero is-empty">${title}
        <div class="calc-hero-main"><div><p class="calc-hero-label">예상 소요</p><p class="calc-hero-value">—</p></div></div>
      </div>`;
  } else {
    const items = days.groups.flatMap((g) => g.items.map((r) => ({ ...r, group: g })));
    const color = new Map(items.map((r, i) => [r.name, i % 6]));
    const share = (d) => (days.total ? (d / days.total) * 100 : 0);
    const tpDaily = ETA_SOURCES.reduce((sum, src) => sum + (etaCalcChecked.has(src.key) ? src.tp || 0 : 0), 0);
    hero = `
      <div class="calc-hero">${title}
        <div class="calc-hero-main"><div>
          <p class="calc-hero-label">예상 소요 · 고른 획득처 ${formatNumber(etaCalcChecked.size)}곳</p>
          <p class="calc-hero-value">${etaCalcFmt(days.total)}일</p>
        </div></div>
        <div class="encrypt-opt-split">
          <div class="encrypt-opt-split-bar">
            ${days.groups.map((g) => `<i data-i="${color.get(g.items.find((r) => r.days === g.days).name)}" style="width:${share(g.days).toFixed(2)}%"></i>`).join("")}
          </div>
          ${tpDaily ? `<div class="encrypt-opt-facts eta-tp-facts">
            <span class="encrypt-opt-pill"><em>필요 TP</em><b>${etaCalcFmt(tpDaily * days.total)}</b></span>
            <span class="encrypt-opt-pill"><em>하루</em><b>${etaCalcFmt(tpDaily)} TP × ${etaCalcFmt(days.total)}일</b></span>
          </div>` : ""}
          <ul class="encrypt-opt-legend eta-days-legend">
            ${items.map((r) => `
              <li data-i="${color.get(r.name)}"${r.group.items.length > 1 && r.days !== r.group.days ? ' class="is-parallel"' : ""}>
                <span><i></i>${etaMatIcon(r.name)}${escapeHtml(r.name)}<small>Lv ${r.first}~${r.last} · ${etaCalcFmt(r.need)}개 ÷ 하루 ${etaCalcFmt(r.per)}개</small></span>
                <b>${etaCalcFmt(r.days)}일</b>
                <em>${r.group.items.length > 1 && r.days !== r.group.days ? "동시" : `${Math.round(share(r.days))}%`}</em>
              </li>`).join("")}
          </ul>
        </div>
      </div>`;
  }

  const main = [["경험의 정수", `${etaCalcFmt(t.water)}개`]];
  els.etaCalcResult.innerHTML = `
    ${hero}
    <div class="calc-table-wrap">
      <table class="ok-steps">
        <thead><tr><th>${from} → ${to} 누적 재료</th><th>필요량</th></tr></thead>
        <tbody>
          ${main.map(([k, v]) => `<tr class="is-main"><td>${etaMatIcon(k)}${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join("")}
          ${subs.map(([k, v]) => `<tr><td>${etaMatIcon(k)}${escapeHtml(k)}</td><td>${etaCalcFmt(v)}개</td></tr>`).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function wireEtaCalc() {
  [els.etaCalcFrom, els.etaCalcTo].forEach((el) => el?.addEventListener("input", renderEtaCalc));
  document.querySelector("#etaCalcQuick")?.addEventListener("click", (event) => {
    const lv = event.target.closest("[data-eta-quick]")?.dataset.etaQuick;
    if (!lv || !els.etaCalcTo) return;
    els.etaCalcTo.value = lv;
    renderEtaCalc();
  });
  renderEtaCalcSources();
  els.etaCalcSourceList?.addEventListener("change", (event) => {
    const box = event.target.closest("[data-eta-source]");
    if (!box) return;
    if (box.checked) etaCalcChecked.add(box.dataset.etaSource);
    else etaCalcChecked.delete(box.dataset.etaSource);
    renderEtaCalc();
  });
}

function etaSubHtml(sub) {
  const text = String(sub || "").trim();
  if (!text) return "";
  return text
    .split(/\s*\+\s*/)
    .map((part) => `<span class="eta-sub-item">${escapeHtml(part)}</span>`)
    .join(' <span class="eta-sub-plus">+</span> ');
}

function renderEtaInfo() {
  const { summary, levels } = etaInfo.data;

  const [summaryHead, ...summaryRows] = summary;
  els.etaSummaryTable.innerHTML = `
    <thead><tr>${summaryHead.map((cell) => `<th>${escapeHtml(cell)}</th>`).join("")}</tr></thead>
    <tbody>
      ${summaryRows.map((row) => `
        <tr>
          <th>${escapeHtml(row[0])}</th>
          ${row.slice(1, 10).map((cell, i) => `<td data-label="${escapeHtml(summaryHead[i + 1] || "")}">${escapeHtml(cell || "-")}</td>`).join("")}
          <td class="eta-info-note" data-label="${escapeHtml(summaryHead[10] || "")}">${row[10] ? `<img loading="lazy" class="eta-note-icon" src="${SIM_IMG_BASE}${encodeURIComponent("경험의_정수.png")}" alt="경험의 정수" title="누적 경험의 정수" decoding="async" /> - ${escapeHtml(row[10])}` : ""}</td>
        </tr>
      `).join("")}
    </tbody>
  `;

  const hasNext = (row) => row.exp && row.exp !== "-";
  els.etaLevelTable.innerHTML = `
    <thead>
      <tr>
        <th rowspan="2">LV</th>
        <th colspan="4" class="eta-info-group">다음 레벨까지 필요</th>
        <th colspan="5" class="eta-info-group">현재 레벨 최대 능력치</th>
      </tr>
      <tr>
        <th>경험치</th><th>SEED</th><th>부재료</th><th>경험의 정수</th>
        <th>대미지</th><th>HP</th><th>방어력</th><th>스탯</th><th>각성</th>
      </tr>
    </thead>
    <tbody>
      ${levels.map((row) => `
        <tr>
          <th class="eta-info-lv">${hasNext(row) ? `${row.lv} <span class="eta-info-arrow">→</span> ${row.lv + 1}` : `${row.lv}`}</th>
          <td data-label="필요 경험치">${escapeHtml(row.exp)}</td>
          <td data-label="필요 SEED">${escapeHtml(row.seed)}</td>
          <td class="eta-info-sub" data-label="부재료">${etaSubHtml(row.sub)}</td>
          <td data-label="경험의 정수">${escapeHtml(row.water)}</td>
          <td data-label="최대 대미지">${escapeHtml(row.dmg)}</td>
          <td data-label="최대 HP">${escapeHtml(row.hp)}</td>
          <td data-label="최대 방어력">${escapeHtml(row.def)}</td>
          <td data-label="최대 스탯">${escapeHtml(row.stat)}</td>
          <td data-label="각성 대미지">${escapeHtml(row.awaken)}</td>
        </tr>
      `).join("")}
    </tbody>
  `;
}

function renderEtaServerTabs() {
  const names = Object.keys(eta.servers);
  els.etaServerTabs.innerHTML = names.map((name) => `
    <button class="eta-server-tab${name === eta.server ? " is-active" : ""}" type="button" role="radio" aria-checked="${name === eta.server}" data-eta-server="${escapeHtml(name)}">${escapeHtml(name)}</button>
  `).join("");
}

function renderEtaSidebar() {
  const names = [...new Set(etaCurrentRows().map((row) => row.characterName))]
    .sort((a, b) => a.localeCompare(b, "ko"));
  els.etaCharacterList.innerHTML = names
    .map((name) => `<button class="eta-cat eta-subcat${eta.category === name ? " is-active" : ""}" type="button" data-eta-category="${escapeHtml(name)}">${escapeHtml(name)}</button>`)
    .join("");
  els.etaSidebar.querySelector('[data-eta-category="전체"]')
    ?.classList.toggle("is-active", eta.category === "전체");
}

function renderEtaRanking() {
  etaWatchRenderIfShown();
  const source = etaCurrentRows();
  const rows = eta.category === "전체"
    ? [...source]
    : source.filter((row) => row.characterName === eta.category);

  rows.sort((a, b) => b.level - a.level || b.essence - a.essence || a.order - b.order);

  const prevMap = etaPrevRankMap();
  const cum = etaEssenceCumulative();
  let ranked = rows.map((row, index) => {
    const prev = prevMap?.get(`${row.code}|${row.userId}`);
    const gain = prev && cum
      ? ((cum[row.level] || 0) + row.essence) - ((cum[prev.level] || 0) + prev.essence)
      : null;
    return { ...row, rank: index + 1, prev, gain };
  });

  if (eta.sort === "gain") {
    ranked.sort((a, b) => {
      if (a.gain == null || b.gain == null) return (a.gain == null) - (b.gain == null);
      return b.gain - a.gain || a.rank - b.rank;
    });
    ranked = ranked.map((row, index) => ({ ...row, rank: index + 1 }));
  }
  if (eta.sort === "essence") {
    ranked.sort((a, b) => b.essence - a.essence || a.rank - b.rank);
    ranked = ranked.map((row, index) => ({ ...row, rank: index + 1 }));
  }
  if (eta.sort === "level") {
    ranked.sort((a, b) => b.level - a.level || a.rank - b.rank);
    ranked = ranked.map((row, index) => ({ ...row, rank: index + 1 }));
  }
  if (eta.sortDir === "asc") {
    const tail = eta.sort === "gain" ? ranked.filter((row) => row.gain == null) : [];
    ranked = ranked.slice(0, ranked.length - tail.length).reverse().concat(tail);
  }
  els.etaRankingHead?.querySelectorAll("[data-eta-sort]").forEach((head) => {
    const on = head.dataset.etaSort === eta.sort;
    head.classList.toggle("is-sorted", on);
    if (on) head.dataset.dir = eta.sortDir; else delete head.dataset.dir;
  });

  let visible = eta.query
    ? ranked.filter((row) => row.userId.toLowerCase().includes(eta.query) || row.characterName.toLowerCase().includes(eta.query))
    : ranked;

  els.etaCount.textContent = `${visible.length.toLocaleString("ko-KR")}명`;
  renderEtaLapisUse(ranked, prevMap);

  if (!visible.length) {
    els.etaRankingBody.innerHTML = `
      ${listPlaceholderRow(6, eta.loaded, "표시할 순위가 없습니다", "조건을 조금 넓혀보세요.")}
    `;
    listPagerClear(els.etaListWrap);
    return;
  }

  eta.visible = visible;
  eta.prevMap = prevMap;
  eta.deltaTitle = eta.prevDate ? ` title="${escapeHtml(etaShowDate(eta.prevDate))} 대비"` : "";
  const pg = listPageSlice("eta", visible, `${eta.sort}|${eta.sortDir}|${listResetKey(visible, (row) => row.userId)}`);
  eta.shown = pg.rows.length;
  els.etaRankingBody.innerHTML = etaRowsHtml(pg.rows);
  listPagerAfter("eta", els.etaListWrap, renderEtaRanking);
}

function etaRowsHtml(rows) {
  const prevMap = eta.prevMap;
  const deltaTitle = eta.deltaTitle;
  const reranked = eta.sort !== "rank";

  return rows.map((row) => {
    const deltaBadge = (diff) => diff > 0
      ? `<span class="eta-delta up"${deltaTitle}>▲${formatNumber(diff)}</span>`
      : diff < 0
        ? `<span class="eta-delta down"${deltaTitle}>▼${formatNumber(-diff)}</span>`
        : `<span class="eta-delta same"${deltaTitle}>-</span>`;

    let deltaHtml = "";
    let newHtml = "";
    let levelDeltaHtml = "";
    let essenceDeltaHtml = "";
    if (prevMap) {
      const prev = row.prev;
      if (!prev) {
        newHtml = `<span class="eta-new"${deltaTitle}>NEW</span>`;
      } else {
        if (!reranked) deltaHtml = deltaBadge(prev.rank - row.rank);
        levelDeltaHtml = deltaBadge(row.level - prev.level);
        essenceDeltaHtml = deltaBadge(row.essence - prev.essence);
      }
    }
    const gainHtml = row.gain == null ? "-" : formatNumber(row.gain);
    return `
      <tr class="eta-row" data-eta-user="${escapeHtml(row.userId)}" data-eta-code="${row.code}" title="누르면 날짜별 에타 레벨·획득 정수를 봅니다">
        <td class="eta-rank">${row.rank}${deltaHtml}</td>
        <td><span class="eta-char-thumb"><img src="${etaCharImageUrl(row.code)}" alt="${escapeHtml(row.characterName)}" title="${escapeHtml(row.characterName)}" loading="lazy" decoding="async" /></span></td>
        <td class="eta-userid">${escapeHtml(row.userId)}${newHtml}</td>
        <td class="eta-level">${formatNumber(row.level)}${levelDeltaHtml}</td>
        <td class="eta-essence">${formatNumber(row.essence)}${essenceDeltaHtml}</td>
        <td class="eta-gain"${deltaTitle}>${gainHtml}</td>
      </tr>
    `;
  }).join("");
}

function renderEtaLapisUse(rows, prevMap) {
  const box = els.etaLapisUse;
  if (!box) return;
  if (!prevMap) {
    box.hidden = true;
    return;
  }
  let lapis = 0;
  let ring = 0;
  rows.forEach((row) => {
    if (!row.prev || row.level <= row.prev.level) return;
    const cost = etaLevelCost(row.prev.level, row.level);
    lapis += cost.lapis;
    ring += cost.ring;
  });
  box.hidden = false;
  box.title = eta.prevDate ? `${etaShowDate(eta.prevDate)} 대비 레벨업에 쓴 양` : "";
  const icon = (file) => `<img class="eta-lapis-icon" src="${SIM_IMG_BASE}${encodeURIComponent(file)}${ETC_IMAGE_V}" alt="" width="16" height="16" loading="lazy" />`;
  const spanText = { 1: "최근 하루", 7: "최근 1주일", 30: "최근 1달" }[eta.compareDays] || `최근 ${eta.compareDays}일`;
  const label = eta.prevShort ? `${etaShowDate(eta.prevDate)} 이후` : spanText;
  box.innerHTML = `${label} 소모 ${icon("에오니스_라피스.png")}라피스 <b>${formatNumber(lapis)}개</b>`
    + ` · ${icon("설계자의_반지.png")}설계자의 반지 <b>${formatNumber(ring)}개</b>`;
}

const ETA_WATCH_KEY = "tw-eta-watch-v1";
const ETA_WATCH_RANGE_KEY = "tw-eta-watch-range-v1";
const ETA_WATCH_MAX = 300;
const ETA_WATCH_ID_MAX_LEN = 40;
const ETA_WATCH_CACHE_LIMIT = 4;
const ETA_WATCH_LOAD_DELAY = 300;
const ETA_WATCH_SORTS = ["list", "id", "level", "essence", "gain", "rank"];

const etaWatch = {
  lists: null,
  storageOk: true,
  range: null,
  from: "",
  to: "",
  inputError: false,
  cache: new Map(),
  loads: new Map(),
  failed: new Set(),
  queuedKey: "",
  timer: 0,
  sort: "list",
  dir: "desc",
  rows: [],
  view: null,
  msg: "",
};

function etaWatchLists() {
  if (etaWatch.lists) return etaWatch.lists;
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(ETA_WATCH_KEY) || "null");
  } catch {
    etaWatch.storageOk = false;
  }
  const lists = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [server, ids] of Object.entries(raw)) {
      if (!Array.isArray(ids)) continue;
      lists[server] = etaWatchNormalize(ids.filter((id) => typeof id === "string"), []).ids;
    }
  }
  etaWatch.lists = lists;
  return lists;
}

function etaWatchSave() {
  try {
    localStorage.setItem(ETA_WATCH_KEY, JSON.stringify(etaWatch.lists || {}));
    etaWatch.storageOk = true;
  } catch {
    etaWatch.storageOk = false;
  }
}

function etaWatchList(server = eta.server) {
  return etaWatchLists()[server] || [];
}

function etaWatchSplit(text) {
  return String(text || "").split(/\s+/).map((token) => token.trim()).filter(Boolean);
}

function etaWatchNormalize(tokens, existing, rows = null) {
  const actual = new Map((rows || []).map((row) => [row.userId.toLowerCase(), row.userId]));
  const ids = [...existing];
  const seen = new Set(ids.map((id) => id.toLowerCase()));
  let dup = 0;
  let over = 0;
  let skipped = 0;
  const missing = [];
  for (const token of tokens) {
    const trimmed = token.trim();
    if (!trimmed || trimmed.length > ETA_WATCH_ID_MAX_LEN) { if (trimmed) skipped += 1; continue; }
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) { dup += 1; continue; }
    if (rows && !actual.has(lower)) {
      if (!missing.some((item) => item.toLowerCase() === lower)) missing.push(trimmed);
      continue;
    }
    if (ids.length >= ETA_WATCH_MAX) { over += 1; continue; }
    const id = actual.get(lower) || trimmed;
    seen.add(lower);
    ids.push(id);
  }
  return { ids, added: ids.length - existing.length, dup, over, skipped, missing };
}

function etaWatchKnownRows() {
  const dates = etaWatchIndexDates();
  const latest = dates[dates.length - 1] || (eta.loaded && !eta.date ? eta.collectDate : null);
  const lists = [...new Set([latest, etaWatchPeriod().to])]
    .map((date) => etaWatchServersFor(date))
    .filter(Boolean)
    .map((servers) => servers[eta.server] || []);
  return lists.length ? lists.flat() : null;
}

function etaWatchAdd(text) {
  const tokens = etaWatchSplit(text);
  if (!tokens.length) return "empty";
  const rows = etaWatchKnownRows();
  if (!rows) {
    etaWatch.msg = "순위를 아직 받는 중입니다. 잠깐 뒤 다시 넣어 주세요";
    return "wait";
  }
  const lists = etaWatchLists();
  const result = etaWatchNormalize(tokens, lists[eta.server] || [], rows);
  etaWatch.lists = { ...lists, [eta.server]: result.ids };
  etaWatchSave();
  etaWatch.msg = "";
  return "done";
}

function etaWatchRemove(id) {
  const lists = etaWatchLists();
  const lower = id.toLowerCase();
  etaWatch.lists = { ...lists, [eta.server]: (lists[eta.server] || []).filter((item) => item.toLowerCase() !== lower) };
  etaWatch.msg = "";
  etaWatchSave();
}

function etaWatchClear() {
  const lists = etaWatchLists();
  if (!(lists[eta.server] || []).length) return;
  if (!confirm(`${eta.server} 목록의 아이디 ${lists[eta.server].length}개를 모두 지울까요?`)) return;
  etaWatch.lists = { ...lists, [eta.server]: [] };
  etaWatch.msg = "목록을 비웠습니다";
  etaWatchSave();
}

const etaWatchIndexCache = new WeakMap();
function etaWatchIndex(rows) {
  if (!rows) return null;
  let hit = etaWatchIndexCache.get(rows);
  if (hit) return hit;
  const sorted = [...rows].sort((a, b) => b.level - a.level || b.essence - a.essence || a.order - b.order);
  hit = { byKey: new Map(), byLower: new Map(), codes: new Set() };
  sorted.forEach((row, index) => {
    const entry = { row, rank: index + 1 };
    hit.codes.add(row.code);
    hit.byKey.set(`${row.code}|${row.userId}`, entry);
    hit.byLower.set(row.userId.toLowerCase(), entry);
  });
  etaWatchIndexCache.set(rows, hit);
  return hit;
}

function etaWatchRange() {
  if (!etaWatch.range) {
    let saved = "";
    try { saved = localStorage.getItem(ETA_WATCH_RANGE_KEY) || ""; } catch { saved = ""; }
    etaWatch.range = POP_RANGES.some((range) => range.key === saved) ? saved : "1d";
  }
  return etaWatch.range;
}

function etaWatchIndexDates() {
  return eta.index ? Object.keys(eta.index).sort() : [];
}

function etaWatchAtOrBefore(dates, date) {
  let hit = null;
  for (const d of dates) {
    if (d > date) break;
    hit = d;
  }
  return hit;
}

function etaWatchDaysBefore(date, days) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - days));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

function etaWatchPeriod() {
  const dates = etaWatchIndexDates();
  if (!dates.length) return { from: eta.prevDate || null, to: eta.collectDate || null };
  const last = dates[dates.length - 1];
  const to = (etaWatch.to && etaWatchAtOrBefore(dates, etaWatch.to)) || last;
  const older = dates.filter((d) => d < to);
  if (etaWatch.from) {
    const from = etaWatchAtOrBefore(older, etaWatch.from) || older[0] || null;
    return { from, to, custom: true };
  }
  const range = POP_RANGES.find((item) => item.key === etaWatchRange()) || POP_RANGES[0];
  if (!range.days) return { from: older[0] || null, to };
  const from = etaWatchAtOrBefore(older, etaWatchDaysBefore(to, range.days));
  return from ? { from, to } : { from: older[0] || null, to, short: true };
}

function etaWatchServersFor(date) {
  if (!date) return null;
  if (eta.loaded && date === eta.collectDate) return eta.servers;
  if (date === eta.prevDate && eta.prevServers) return eta.prevServers;
  return etaWatch.cache.get(date) || etaNew.cache.get(date) || null;
}

function etaWatchKeep(date, servers, keep) {
  etaWatch.cache.delete(date);
  etaWatch.cache.set(date, servers);
  for (const old of etaWatch.cache.keys()) {
    if (etaWatch.cache.size <= ETA_WATCH_CACHE_LIMIT) break;
    if (!keep.includes(old)) etaWatch.cache.delete(old);
  }
}

function etaWatchFromBrowserCache(date, url) {
  const latest = etaReadCache(ETA_LATEST_CACHE_KEY);
  if (latest?.collectDate === date && latest.payload) return latest.payload;
  for (const key of [ETA_PREV_CACHE_KEY, ETA_SNAPSHOT_CACHE_KEY]) {
    const cached = etaReadCache(key);
    if (cached?.url === url && cached.payload) return cached.payload;
  }
  return null;
}

function etaWatchQueueLoad(need) {
  for (const [date, ctrl] of etaWatch.loads) {
    if (!need.includes(date)) { ctrl.abort(); etaWatch.loads.delete(date); }
  }
  const missing = need.filter((date) => !etaWatch.loads.has(date) && !etaWatch.failed.has(date));
  const key = missing.join("|");
  if (key === etaWatch.queuedKey) return;
  clearTimeout(etaWatch.timer);
  etaWatch.queuedKey = key;
  if (!missing.length) return;
  etaWatch.timer = setTimeout(() => {
    etaWatch.queuedKey = "";
    missing.forEach((date) => etaWatchLoad(date, need));
  }, ETA_WATCH_LOAD_DELAY);
}

async function etaWatchLoad(date, need) {
  if (etaWatchServersFor(date) || etaWatch.loads.has(date)) return;
  const file = eta.index?.[date];
  if (!file) return;
  const url = etaSnapshotUrl(file);
  const local = etaWatchFromBrowserCache(date, url);
  if (local) {
    etaWatchKeep(date, parseEtaServers(local), need);
    etaWatchRenderIfShown();
    return;
  }
  const ctrl = new AbortController();
  etaWatch.loads.set(date, ctrl);
  try {
    const response = await fetch(url, { cache: etaIsPinned(url) ? "force-cache" : "no-store", signal: ctrl.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    etaWatchKeep(date, parseEtaServers(payload), need);
  } catch (error) {
    if (error?.name !== "AbortError") {
      console.warn("성장 추적: 순위를 받지 못했습니다", date, error);
      etaWatch.failed.add(date);
    }
  } finally {
    if (etaWatch.loads.get(date) === ctrl) etaWatch.loads.delete(date);
    if (!ctrl.signal.aborted) etaWatchRenderIfShown();
  }
}

function etaWatchRenderRange(period) {
  const box = document.getElementById("etaWatchRangeButtons");
  const custom = Boolean(etaWatch.from || etaWatch.to);
  if (box) {
    box.innerHTML = POP_RANGES.map((range) => `
    <button class="pop-range-btn${!custom && range.key === etaWatchRange() ? " is-active" : ""}" type="button" data-watch-range="${range.key}">${range.label}</button>`).join("");
  }
  const dates = etaWatchIndexDates();
  const fromInput = document.getElementById("etaWatchFrom");
  const toInput = document.getElementById("etaWatchTo");
  [fromInput, toInput].forEach((input) => {
    if (!input) return;
    input.min = dates.length ? etaShowDate(dates[0]) : "";
    input.max = dates.length ? etaShowDate(dates[dates.length - 1]) : "";
  });
  if (etaWatch.inputError) return;
  if (fromInput) fromInput.value = etaShowDate(period.from || "");
  if (toInput) toInput.value = etaShowDate(period.to || "");
}

function etaWatchRenderServerTabs() {
  const box = document.getElementById("etaWatchServerTabs");
  if (!box) return;
  box.innerHTML = Object.keys(eta.servers).map((name) => `
    <button class="eta-server-tab${name === eta.server ? " is-active" : ""}" type="button" role="radio" aria-checked="${name === eta.server}" data-eta-server="${escapeHtml(name)}">${escapeHtml(name)}</button>
  `).join("");
}

function etaWatchRow(id, index, cur, base, ctx) {
  const lower = id.toLowerCase();
  const now = cur?.byLower.get(lower) || null;
  let prev = null;
  if (now && base) {
    prev = base.byKey.get(`${now.row.code}|${now.row.userId}`) || null;
  }
  const gone = !now && base ? base.byLower.get(lower) || null : null;
  const isNew = Boolean(now && base && !prev);
  const fromZero = isNew && base.codes.has(now.row.code);
  const total = (row) => (ctx.cum[row.level] || 0) + row.essence;
  const gain = now && ctx.cum && (prev || fromZero) ? total(now.row) - (prev ? total(prev.row) : 0) : null;
  let note = "";
  if (!now) note = gone ? "끝일 순위에 없음 (시작일엔 있음)" : "순위에 없음";
  else if (fromZero) note = "NEW (시작일 순위에 없음 · 변동은 0 에서부터)";
  else if (isNew) note = "NEW (시작일 자료에 이 캐릭터가 없어 견주지 못함)";
  return {
    index,
    id: now?.row.userId || id,
    character: (now || gone)?.row.characterName || "",
    code: (now || gone)?.row.code ?? null,
    level: now?.row.level ?? null,
    essence: now?.row.essence ?? null,
    rank: now?.rank ?? null,
    prevLevel: (prev || gone)?.row.level ?? null,
    prevEssence: (prev || gone)?.row.essence ?? null,
    prevRank: (prev || gone)?.rank ?? null,
    gain,
    found: Boolean(now),
    isNew,
    fromZero,
    note,
  };
}

function etaWatchSortRows(rows) {
  const { sort, dir } = etaWatch;
  const value = {
    list: (row) => -row.index,
    id: null,
    level: (row) => (row.level == null ? null : row.level * 1e9 + row.essence),
    essence: (row) => row.essence,
    gain: (row) => row.gain,
    rank: (row) => (row.rank == null ? null : -row.rank),
  }[sort];
  const sign = dir === "asc" ? -1 : 1;
  const out = [...rows];
  out.sort((a, b) => {
    if (sort === "id") return sign * a.id.localeCompare(b.id, "ko") || a.index - b.index;
    const va = value(a);
    const vb = value(b);
    if (va == null || vb == null) return (va == null) - (vb == null) || a.index - b.index;
    return sign * (vb - va) || a.index - b.index;
  });
  return out;
}

const etaWatchDelta = (diff) => {
  if (diff == null) return "";
  if (diff > 0) return `<span class="eta-delta up">▲${formatNumber(diff)}</span>`;
  if (diff < 0) return `<span class="eta-delta down">▼${formatNumber(-diff)}</span>`;
  return `<span class="eta-delta same">-</span>`;
};
const etaWatchNum = (value) => (value == null ? "-" : formatNumber(value));

function etaWatchRowsHtml(rows) {
  return rows.map((row) => {
    const levelHtml = row.level == null
      ? `<span class="eta-watch-was">${etaWatchNum(row.prevLevel)} → -</span>`
      : row.prevLevel == null
        ? `${etaWatchNum(row.level)}${row.fromZero ? etaWatchDelta(row.level) : ""}`
        : `<span class="eta-watch-was">${etaWatchNum(row.prevLevel)} →</span> ${etaWatchNum(row.level)}${etaWatchDelta(row.level - row.prevLevel)}`;
    const essenceHtml = row.essence == null
      ? `<span class="eta-watch-was">${etaWatchNum(row.prevEssence)} → -</span>`
      : row.prevEssence == null
        ? etaWatchNum(row.essence)
        : `<span class="eta-watch-was">${etaWatchNum(row.prevEssence)} →</span> ${etaWatchNum(row.essence)}`;
    const rankHtml = row.rank == null
      ? "-"
      : `${formatNumber(row.rank)}${row.prevRank != null && row.found && !row.isNew ? etaWatchDelta(row.prevRank - row.rank) : ""}`;
    const badge = row.isNew ? `<span class="eta-new">NEW</span>` : "";
    const missing = row.found ? "" : `<small class="eta-watch-missing">${escapeHtml(row.note)}</small>`;
    return `
      <tr class="eta-row${row.found ? "" : " is-missing"}"${row.found ? ` data-eta-user="${escapeHtml(row.id)}" data-eta-code="${row.code}" title="누르면 날짜별 에타 레벨·획득 정수를 봅니다"` : ` title="${escapeHtml(row.note)}"`}>
        <td class="eta-watch-no">${row.index + 1}</td>
        <td class="eta-userid"><span class="eta-watch-id${row.found ? "" : " is-gone"}">${escapeHtml(row.id)}</span>${badge}${missing}</td>
        <td class="eta-watch-char">${row.code == null ? "-" : escapeHtml(row.character)}</td>
        <td class="eta-level">${levelHtml}</td>
        <td class="eta-essence">${essenceHtml}</td>
        <td class="eta-gain">${row.gain == null ? "-" : formatNumber(row.gain)}</td>
        <td class="eta-rank">${rankHtml}</td>
        <td><button class="eta-watch-x" type="button" data-watch-remove="${escapeHtml(row.id)}" title="목록에서 빼기" aria-label="${escapeHtml(row.id)} 빼기">×</button></td>
      </tr>`;
  }).join("");
}

function etaWatchSummaryText(rows) {
  const found = rows.filter((row) => row.found);
  const compared = found.filter((row) => row.gain != null);
  const gainSum = compared.reduce((sum, row) => sum + row.gain, 0);
  const levelUp = compared.filter((row) => (row.fromZero ? row.level > 0 : row.prevLevel != null && row.level > row.prevLevel)).length;
  const parts = [`인원 <b>${formatNumber(rows.length)}명</b>`];
  if (found.length !== rows.length) parts.push(`순위에 있음 ${formatNumber(found.length)} · 없음 ${formatNumber(rows.length - found.length)}`);
  const newCount = found.filter((row) => row.isNew).length;
  if (newCount) parts.push(`NEW ${formatNumber(newCount)}`);
  if (compared.length) {
    parts.push(`획득 정수 합 <b>${formatNumber(gainSum)}</b>`);
    parts.push(`레벨이 오른 사람 <b>${formatNumber(levelUp)}명</b>`);
  }
  return parts.join(" · ");
}

function etaWatchShown() {
  return ACTIVE_SUB.eta === "watch" && !document.getElementById("etaView")?.hidden;
}

function etaWatchRenderIfShown() {
  if (etaWatchShown()) etaWatchRender();
}

function etaWatchRender() {
  const body = document.getElementById("etaWatchBody");
  if (!body) return;
  const ids = etaWatchList();
  const period = etaWatchPeriod();
  etaWatchRenderServerTabs();
  etaWatchRenderRange(period);
  const count = document.getElementById("etaWatchCount");
  if (count) count.textContent = `${formatNumber(ids.length)}명`;

  const msg = document.getElementById("etaWatchMsg");
  const msgText = [etaWatch.msg, etaWatch.storageOk ? "" : "이 브라우저는 저장이 막혀 있어 새로 고치면 목록이 사라집니다"].filter(Boolean).join(" · ");
  msg.textContent = msgText;
  msg.hidden = !msgText;

  const range = document.getElementById("etaWatchRange");
  range.textContent = period.from
    ? `${etaShowDate(period.from)} 대비 ${etaShowDate(period.to)} · ${eta.server}${period.short ? " (자료가 그만큼 없어 가장 오래된 날과 견줌)" : ""}`
    : `${etaShowDate(period.to) || "-"} · ${eta.server} (견줄 날 없음)`;

  document.getElementById("etaWatchHead")?.querySelectorAll("[data-watch-sort]").forEach((head) => {
    const on = head.dataset.watchSort === etaWatch.sort;
    head.classList.toggle("is-sorted", on);
    if (on) head.dataset.dir = etaWatch.dir; else delete head.dataset.dir;
  });

  const toServers = etaWatchServersFor(period.to);
  const fromServers = etaWatchServersFor(period.from);
  const need = ids.length && eta.index ? [period.from, period.to].filter((date) => date && !etaWatchServersFor(date)) : [];
  etaWatchQueueLoad(need);

  const csv = document.getElementById("etaWatchCsv");
  const summary = document.getElementById("etaWatchSummary");
  const failed = need.filter((date) => etaWatch.failed.has(date));
  let waitText = "";
  if (!eta.loaded || (ids.length && !eta.index && !toServers)) waitText = "순위를 불러오는 중입니다.";
  else if (failed.length) waitText = `${failed.map(etaShowDate).join(" · ")} 순위를 받지 못했습니다. 기간을 다시 골라 주세요.`;
  else if (need.length) waitText = `${need.map(etaShowDate).join(" · ")} 순위를 받는 중입니다.`;

  if (!ids.length || waitText) {
    etaWatch.rows = [];
    etaWatch.view = null;
    csv.disabled = true;
    summary.innerHTML = "";
    const empty = (title, text) => `<tr><td colspan="8"><div class="empty-state"><strong>${title}</strong><span>${escapeHtml(text)}</span></div></td></tr>`;
    if (failed.length) body.innerHTML = empty("순위를 받지 못했습니다", waitText);
    else if (waitText) {
      body.innerHTML = listPlaceholderRow(8, false, "", "");
      body.querySelector(".empty-state span").textContent = waitText;
    } else body.innerHTML = empty("목록이 비어 있습니다", "위에 아이디를 붙여 넣거나 찾아 담으세요.");
    return;
  }

  const ctx = { server: eta.server, baseDate: period.from, viewDate: period.to, cum: etaEssenceCumulative() };
  const cur = etaWatchIndex(toServers?.[eta.server]);
  const base = etaWatchIndex(fromServers?.[eta.server]);
  const rows = ids.map((id, index) => etaWatchRow(id, index, cur, base, ctx));
  etaWatch.rows = etaWatchSortRows(rows);
  etaWatch.view = { server: eta.server, baseDate: period.from, viewDate: period.to };
  summary.innerHTML = etaWatchSummaryText(rows);
  body.innerHTML = etaWatchRowsHtml(etaWatch.rows);
  csv.disabled = false;
}

function etaWatchCsvCell(value) {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let text = String(value);
  if (/^[=+\-@＠＝＋－\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const etaWatchCsvDate = (date) => (date ? `${date.slice(2, 4)}.${date.slice(5, 7)}.${date.slice(8, 10)}` : "");

function etaWatchCsv() {
  const view = etaWatch.view;
  if (!view || !etaWatch.rows.length) return null;
  const b = view.baseDate ? etaShowDate(view.baseDate) : "";
  const v = etaShowDate(view.viewDate);
  const bd = etaWatchCsvDate(b);
  const vd = etaWatchCsvDate(v);
  const diff = (x, y) => (x == null || y == null ? null : x - y);
  const columns = [
    ["번호", view.server], ["아이디", ""], ["캐릭터", ""],
    ["레벨", bd], ["레벨", vd], ["레벨 변동", ""],
    ["정수", bd], ["정수", vd], ["정수 변동", ""],
    ["획득 정수", ""],
    ["순위", bd], ["순위", vd], ["순위 변동", ""],
    ["비고", ""],
  ];
  const lines = etaWatch.rows.map((row) => {
    const compared = row.found && !row.isNew;
    return [
      row.index + 1, row.id, row.character,
      row.prevLevel, row.level, compared ? diff(row.level, row.prevLevel) : row.fromZero ? row.level : null,
      row.prevEssence, row.essence, compared ? diff(row.essence, row.prevEssence) : row.fromZero ? row.essence : null,
      row.gain,
      row.prevRank, row.rank, compared ? diff(row.prevRank, row.rank) : null,
      row.note,
    ];
  });
  const table = [columns.map(([, date]) => date), columns.map(([name]) => name), ...lines];
  const text = table.map((cells) => cells.map(etaWatchCsvCell).join(",")).join("\r\n");
  const safe = (s) => String(s || "").replace(/[\\/:*?"<>|\s]+/g, "_");
  return { text: `\uFEFF${text}\r\n`, name: `에타_${safe(view.server)}_${safe(b || "기준없음")}_${safe(v)}.csv` };
}

function etaWatchDownload() {
  const file = etaWatchCsv();
  if (!file) return;
  const url = URL.createObjectURL(new Blob([file.text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function wireEtaWatch() {
  const panel = document.querySelector('[data-eta-panel="watch"]');
  if (!panel) return;
  const paste = document.getElementById("etaWatchPaste");
  const search = document.getElementById("etaWatchSearch");
  const addFrom = (...inputs) => {
    const filled = inputs.filter((input) => input?.value.trim());
    if (!filled.length) return;
    const result = etaWatchAdd(filled.map((input) => input.value).join(" "));
    if (result === "done") filled.forEach((input) => { input.value = ""; });
    etaWatchRender();
  };

  document.getElementById("etaWatchAdd")?.addEventListener("click", () => addFrom(search, paste));
  paste?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    addFrom(paste);
  });
  suggestAttach(search, () => suggestUnique((etaWatchKnownRows() || etaCurrentRows()).map((row) => ({ text: row.userId, sub: row.characterName }))));
  search?.addEventListener("input", (event) => { if (!event.isTrusted && search.value.trim()) addFrom(search); });
  search?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    addFrom(search);
  });
  document.getElementById("etaWatchClear")?.addEventListener("click", () => { etaWatchClear(); etaWatchRender(); });

  panel.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-watch-remove]");
    if (remove) {
      event.stopPropagation();
      etaWatchRemove(remove.dataset.watchRemove);
      etaWatchRender();
      return;
    }
    const head = event.target.closest("[data-watch-sort]");
    if (head && ETA_WATCH_SORTS.includes(head.dataset.watchSort)) {
      if (head.dataset.watchSort === etaWatch.sort) etaWatch.dir = etaWatch.dir === "asc" ? "desc" : "asc";
      else { etaWatch.sort = head.dataset.watchSort; etaWatch.dir = "desc"; }
      etaWatchRender();
      return;
    }
    const row = event.target.closest("#etaWatchBody tr[data-eta-user]");
    if (row) openEtaHistory(eta.server, row.dataset.etaUser, Number(row.dataset.etaCode));
  });

  document.getElementById("etaWatchServerTabs")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-eta-server]");
    if (!button || button.dataset.etaServer === eta.server) return;
    eta.server = button.dataset.etaServer;
    eta.category = "전체";
    etaWatch.msg = "";
    etaResetScroll();
    renderEtaServerTabs();
    renderEtaSidebar();
    renderEtaRanking();
    renderEtaNewcomers();
  });

  document.getElementById("etaWatchRangeButtons")?.addEventListener("click", (event) => {
    const key = event.target.closest("[data-watch-range]")?.dataset.watchRange;
    if (!key || !POP_RANGES.some((range) => range.key === key)) return;
    etaWatch.range = key;
    etaWatch.from = "";
    etaWatch.to = "";
    etaWatch.inputError = false;
    etaWatch.failed.clear();
    etaWatch.msg = "";
    try { localStorage.setItem(ETA_WATCH_RANGE_KEY, key); } catch {  }
    etaWatchRender();
  });

  const fromInput = document.getElementById("etaWatchFrom");
  const toInput = document.getElementById("etaWatchTo");
  const applyDates = () => {
    const dates = etaWatchIndexDates();
    if (!dates.length) return;
    const from = etaPickDate(fromInput.value);
    const to = etaPickDate(toInput.value);
    const first = dates[0];
    const last = dates[dates.length - 1];
    let problem = "";
    if (!from || !to) problem = "시작일과 끝일을 모두 고르세요";
    else if (from < first || to > last || to < first || from > last) problem = `${etaShowDate(first)} ~ ${etaShowDate(last)} 사이에서 고르세요`;
    else if (from >= to) problem = "시작일은 끝일보다 앞서야 합니다";
    if (problem) {
      etaWatch.inputError = true;
      etaWatch.msg = `${problem} (지금 표는 바꾸기 전 기간 그대로)`;
      etaWatchRender();
      return;
    }
    etaWatch.from = from;
    etaWatch.to = to;
    etaWatch.inputError = false;
    etaWatch.failed.clear();
    etaWatch.msg = "";
    etaWatchRender();
  };
  fromInput?.addEventListener("change", applyDates);
  toInput?.addEventListener("change", applyDates);

  document.getElementById("etaWatchCsv")?.addEventListener("click", etaWatchDownload);
}

let etaInfoJump = null;
function openEtaInfo() {
  if (!etaInfo.data && !etaInfo.loading) loadEtaInfo();
  const body = document.getElementById("etaInfoBody");
  if (!etaInfoJump && body) etaInfoJump = makeJumpNav(body.querySelector(".soul-nav"), body);
  else etaInfoJump?.reset();
}

function wireEta() {
  let etaSearchTimer = null;
  els.etaSearchInput?.addEventListener("input", () => {
    clearTimeout(etaSearchTimer);
    etaSearchTimer = setTimeout(() => {
      eta.query = els.etaSearchInput.value.trim().toLowerCase();
      etaResetScroll();
      renderEtaRanking();
    }, 250);
  });

  els.etaDateSelect?.addEventListener("change", () => {
    eta.date = els.etaDateSelect.value;
    const sha = eta.date ? eta.index?.[eta.date] : null;
    etaResetScroll();
    loadEtaRankings(sha ? etaSnapshotUrl(sha) : ETA_RANKING_URL);
  });

  els.etaTabButtons.forEach((button) => {
    button.addEventListener("click", () => activateEtaTab(button.dataset.etaTab));
  });
  wireEtaCalc();
  wireEtaPopulation();

  els.etaCompareSelect?.addEventListener("change", () => {
    eta.compareDays = Number(els.etaCompareSelect.value) || 1;
    loadEtaPreviousRankings(etaLoadSeq);
  });

  els.etaNewDateSelect?.addEventListener("change", () => {
    etaNew.date = els.etaNewDateSelect.value;
    etaNew.highlight = "";
    loadEtaNewcomerData();
  });

  els.etaMoveResult?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-eta-move-date]");
    if (!button) return;
    etaNew.date = button.dataset.etaMoveDate;
    etaNew.highlight = button.dataset.etaMoveUser || "";
    etaNew.scrollTo = true;
    if (els.etaNewDateSelect) els.etaNewDateSelect.value = etaNew.date;
    els.etaMoveResult.querySelectorAll(".eta-move-jump.is-active").forEach((el) => el.classList.remove("is-active"));
    button.classList.add("is-active");
    loadEtaNewcomerData();
  });

  let etaMoveTimer = null;
  els.etaMoveSearch?.addEventListener("input", () => {
    clearTimeout(etaMoveTimer);
    etaMoveTimer = setTimeout(async () => {
      etaMoves.query = els.etaMoveSearch.value.trim();
      if (etaMoves.query && !etaMoves.data) {
        renderEtaMoveSearch();
        await loadEtaMoves();
        if (etaMoves.query !== els.etaMoveSearch.value.trim()) return;
      }
      renderEtaMoveSearch();
    }, 250);
  });

  els.etaRankingHead?.addEventListener("click", (event) => {
    const head = event.target.closest("[data-eta-sort]");
    if (!head) return;
    if (head.dataset.etaSort === eta.sort) eta.sortDir = eta.sortDir === "asc" ? "desc" : "asc";
    else { eta.sort = head.dataset.etaSort; eta.sortDir = "desc"; }
    etaResetScroll();
    renderEtaRanking();
  });

  els.etaNewServerTabs?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-eta-server]");
    if (!button || button.dataset.etaServer === eta.server) return;
    eta.server = button.dataset.etaServer;
    eta.category = "전체";
    renderEtaServerTabs();
    renderEtaSidebar();
    renderEtaRanking();
    renderEtaNewcomers();
    renderEtaMoveSearch();
  });

  els.etaServerTabs?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-eta-server]");
    if (!button || button.dataset.etaServer === eta.server) return;
    eta.server = button.dataset.etaServer;
    eta.category = "전체";
    etaResetScroll();
    renderEtaServerTabs();
    renderEtaSidebar();
    renderEtaRanking();
    renderEtaNewcomers();
  });

  els.etaSidebar?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-eta-category]");
    if (!button) return;
    eta.category = button.dataset.etaCategory;
    els.etaSidebar.querySelectorAll("[data-eta-category]").forEach((item) => {
      item.classList.toggle("is-active", item === button);
    });
    etaResetScroll();
    renderEtaRanking();
  });

  els.etaRankingBody?.addEventListener("error", (event) => {
    if (event.target instanceof HTMLImageElement) event.target.hidden = true;
  }, true);
  els.etaRankingBody?.addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-eta-user]");
    if (!row) return;
    openEtaHistory(eta.server, row.dataset.etaUser, Number(row.dataset.etaCode));
  });
  wireEtaHistoryModal();
  wireEtaBreak();
}

const SUGGEST_SOURCES = {
  etaSearchInput: () => suggestUnique(etaCurrentRows().map((row) => ({ text: row.userId, sub: row.characterName }))),
  etaMoveSearch: () => {
    const bag = etaMoves.data?.servers?.[eta.server];
    return bag ? Object.keys(bag).map((userId) => ({ text: userId, sub: "" }))
      : suggestUnique(etaCurrentRows().map((row) => ({ text: row.userId, sub: row.characterName })));
  },
  brkSearch: () => {
    const ids = new Set();
    for (const byServer of Object.values(etaBreak.ids || {})) {
      for (const groups of Object.values(byServer?.[etaBreak.server] || {})) {
        for (const band of groups || []) for (const userId of band || []) ids.add(userId);
      }
    }
    return [...ids].map((userId) => ({ text: userId, sub: "" }));
  },
};

const ETA_ROUTES = {
  ranking: { path: "eta/", title: "테일즈위버 에타 순위", desc: "테일즈위버 에타 순위를 서버·캐릭터별로 보고, 전날·1주·1달 대비 레벨과 정수 변동을 확인합니다. 아이디를 누르면 날짜별 에타 레벨과 획득 정수 그래프가 열립니다." },
  watch: { path: "eta/watch/", title: "테일즈위버 에타 성장 추적", desc: "아이디를 여러 개 넣어 두고 그 사람들만 두 날짜 사이의 에타 레벨 · 보유 정수 · 획득 정수 변동을 한 표로 봅니다. 주 · 월 단위 비교와 엑셀(CSV) 내려받기를 지원합니다." },
  newcomers: { path: "eta/newcomers/", title: "테일즈위버 에타 순위 진입 · 이탈", desc: "테일즈위버 에타 순위에 새로 들어오거나 빠진 아이디를 날짜별로 확인하고, 아이디로 드나든 기록을 검색합니다." },
  population: { path: "eta/population/", title: "테일즈위버 에타 인구 통계", desc: "테일즈위버 에타 인구를 캐릭터별·레벨 구간별로 집계한 그래프입니다. 기간별 증감과 레벨업에 쓰인 라피스 양을 함께 봅니다." },
  breakthrough: { path: "eta/breakthrough/", title: "테일즈위버 에타 돌파", desc: "테일즈위버 에타 21·41·61·81·91 구간을 돌파한 사람을 날짜와 캐릭터별로 정리한 표입니다. 아이디 검색을 지원합니다." },
  calc: { path: "eta/calc/", title: "테일즈위버 에타 계산기", desc: "목표 에타 레벨까지 필요한 정수와 걸리는 기간을 계산합니다." },
  info: { path: "eta/info/", title: "테일즈위버 에타 정보", desc: "테일즈위버 에타 레벨별 필요 정수와 효과, 획득처를 정리한 조견표입니다." },
};
const ACTIVE_SUB = { eta: "ranking" };

function routeParse() {
  const root = SITE_ROOT.pathname;
  let rest = decodeURIComponent(location.pathname);
  rest = rest.startsWith(root) ? rest.slice(root.length) : rest.replace(/^\/+/, "");
  rest = rest.replace(/index\.html$/, "").replace(/\/+$/, "");
  if (!rest || rest === "eta") return "ranking";
  const sub = rest.startsWith("eta/") ? rest.slice(4) : "";
  return ETA_ROUTES[sub] && sub !== "ranking" ? sub : "ranking";
}

function routeWrite() {
  const key = ACTIVE_SUB.eta;
  const meta = ETA_ROUTES[key] || ETA_ROUTES.ranking;
  document.title = meta.title;
  document.querySelector('meta[name="description"]')?.setAttribute("content", meta.desc);
  pageTitleSync();
  if (key === routeParse()) return;
  history.pushState({ etaTab: key }, "", siteUrl(meta.path));
}

function wireRoute() {
  addEventListener("popstate", () => {
    if (modalNav.open) { modalPop(); return; }
    const key = routeParse();
    if (key !== ACTIVE_SUB.eta) activateEtaTab(key);
  });
  document.querySelectorAll("a[data-route]").forEach((link) => link.addEventListener("click", (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    activateEtaTab("ranking");
  }));
}

const etaBootKey = routeParse();
wireTheme();
wireListPagers();
wireEta();
wireRoute();
wireSuggest();
wireEtaWatch();
wireEtaAutoRefresh();
swipeRowsScan();
activateEtaTab(etaBootKey);

(async function checkScriptStatus() {
  const el = document.getElementById("scriptStatus");
  const dot = document.getElementById("scriptStatusDot");
  const text = document.getElementById("scriptStatusText");
  if (!el) return;
  try {
    const res = await fetch("https://api.github.com/repos/TWHome-Git/TWHomeDB/actions/runs?per_page=1", { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    const run = data.workflow_runs?.[0];
    if (!run) throw new Error("no runs");
    const name = run.name || "";
    const status = run.status;
    const conclusion = run.conclusion;
    const updatedAt = run.updated_at ? new Date(run.updated_at) : null;
    const timeStr = updatedAt ? updatedAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
    el.hidden = false;
    if (status === "completed" && conclusion === "success") {
      dot.className = "script-status-dot is-ok";
      text.textContent = `자동 업데이트 완료 (${timeStr})`;
    } else if (status === "in_progress" || status === "queued") {
      dot.className = "script-status-dot is-warn";
      text.textContent = `자동 업데이트 실행 중… (${timeStr})`;
    } else {
      dot.className = "script-status-dot is-error";
      text.textContent = `자동 업데이트 실패 (${timeStr})`;
    }
  } catch {
    el.hidden = false;
    dot.className = "script-status-dot is-error";
    text.textContent = "자동 업데이트 확인 실패";
  }
})();
