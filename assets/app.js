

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
  etaServerTabs: $("#etaServerTabs"),
  etaRankingHead: $("#etaRankingHead"),
  etaSidebar: $("#etaSidebar"),
  etaCharacterList: $("#etaCharacterList"),
  etaRankingBody: $("#etaRankingBody"),
  etaListWrap: $(".eta-list-wrap"),
  etaHistoryModal: $("#etaHistoryModal"),
  etaHistoryTitle: $("#etaHistoryTitle"),
  etaHistoryNote: $("#etaHistoryNote"),
  etaHistoryBody: $("#etaHistoryBody"),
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

const SEARCH_LIVE = new Set();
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
  els.etaHistoryNote.textContent = "날짜별 에타 레벨과 그날 하루 획득 정수입니다 (다음 날 아침 집계 기준). 순위에 없던 날은 마지막으로 보인 값을 이어 씁니다. 처음 순위에 든 날은 그 전 기록이 없어 세지 않습니다. 획득 정수가 음수인 날은 보유 정수가 줄어든 날입니다.";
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
    let entry = loaded.entry;
    let chain;
    if (loaded.person) {
      const ids = loaded.person.ids;
      chain = { ids: ids.map(([id]) => id), edges: ids.slice(1).map(([id, slot], k) => [ids[k][0], id, etaHistory.dates[slot]]) };
    } else {
      chain = { code, ids: [userId], edges: [] };
    }
    if (chain.ids.length > 1) els.etaHistoryTitle.textContent = `${chain.ids.join(" → ")} · ${name} · ${server}`;
    if (!entry) {
      els.etaHistoryBody.innerHTML = `<p class="eta-history-empty">${escapeHtml(userId)} — 쌓인 기록이 없습니다. 집계는 매일 오전에 한 번 갱신됩니다.</p>`;
      return;
    }
    etaHistory.current = { server, userId, code, entry, chain };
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
  const markers = (cur.chain?.edges || []).map(([fromId, toId, seen]) => ({ index: allDates.indexOf(seen) - from, text: `→ ${toId}`, fromId, toId }))
    .filter((m) => m.index >= 0 && m.index < dates.length);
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
      ? [shownLevels, { kind: "line", color: "var(--accent)", label: "에타 레벨", axis: ETA_HISTORY_LEVEL_AXIS, markers, markerLabels: true }]
      : [shownGains, { kind: "bar", color: "var(--gold)", label: "획득 정수", axis: ETA_HISTORY_GAIN_AXIS, markers }];
    chartFit(wrap, (w) => {
      wrap.innerHTML = etaHistorySvg(w, dates, values, options);
      wireEtaHistoryHover(wrap, w, dates, values, options.label, markers);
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

function etaHistorySvg(w, dates, values, { kind, color, label, axis, markers = [], markerLabels = false }) {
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

  const marks = markers.map(({ index, text }) => {
    const mx = x(index).toFixed(1);
    const anchor = index > n * 0.8 || x(index) + 4 + text.length * 11 > w ? "end" : "start";
    const tx = (x(index) + (anchor === "end" ? -4 : 4)).toFixed(1);
    return `<line class="eta-history-rename" x1="${mx}" y1="${top}" x2="${mx}" y2="${top + plotH}" />`
      + (markerLabels ? `<text class="eta-history-rename-label" x="${tx}" y="${top + 11}" text-anchor="${anchor}">${escapeHtml(text)}</text>` : "");
  }).join("");

  return `
    <svg class="pop-svg eta-history-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label} 추이">
      ${ticks}
      ${xLabels}
      ${marks}
      ${body}
      <line class="pop-cursor" x1="0" y1="${top}" x2="0" y2="${top + plotH}" hidden />
      <rect class="pop-hit" x="${left}" y="${top}" width="${plotW}" height="${plotH}" fill="transparent" />
    </svg>
    <div class="pop-tooltip" hidden></div>`;
}

function wireEtaHistoryHover(wrap, w, dates, values, label, markers = []) {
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
    const renamed = markers.find((m) => m.index === index);
    tooltip.innerHTML = `<strong>${dates[index]}</strong><span class="pop-tip-row">${escapeHtml(label)}<b>${value == null ? "신규 진입" : value.toLocaleString("ko-KR")}</b></span>`
      + (renamed ? `<span class="pop-tip-row">아이디 변경<b>${escapeHtml(renamed.fromId)} → ${escapeHtml(renamed.toId)}</b></span>` : "");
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

const ETA_INFO_URL = siteUrl("assets/eta_info.json");
const etaInfo = { data: null, loading: false };

async function loadEtaInfo() {
  etaInfo.loading = true;
  try {
    const response = await fetch(assetUrl(ETA_INFO_URL));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    etaInfo.data = await response.json();
  } catch (error) {
    console.warn("에타 레벨표 로딩 실패", error);
  } finally {
    etaInfo.loading = false;
  }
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

  const visible = eta.query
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

  els.etaCompareSelect?.addEventListener("change", () => {
    eta.compareDays = Number(els.etaCompareSelect.value) || 1;
    loadEtaPreviousRankings(etaLoadSeq);
  });

  els.etaRankingHead?.addEventListener("click", (event) => {
    const head = event.target.closest("[data-eta-sort]");
    if (!head) return;
    if (head.dataset.etaSort === eta.sort) eta.sortDir = eta.sortDir === "asc" ? "desc" : "asc";
    else { eta.sort = head.dataset.etaSort; eta.sortDir = "desc"; }
    etaResetScroll();
    renderEtaRanking();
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
  addEventListener("popstate", modalPop);
}


const SUGGEST_SOURCES = {
  etaSearchInput: () => suggestUnique(etaCurrentRows().map((row) => ({ text: row.userId, sub: row.characterName }))),
};

wireTheme();
wireListPagers();
wireEta();
wireSuggest();
wireEtaAutoRefresh();
loadEtaRankings();
