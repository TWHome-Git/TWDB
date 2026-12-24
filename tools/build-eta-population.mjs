import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { etaPath, loadIndex, loadSnapshot } from "./eta-store.mjs";

const OUT_PATH = etaPath("eta-population.json");
const IDS_PATH = etaPath("eta-lapis-ids.json");

const VERSION = 4;
const REDO_LAST = 2;
const BAND_TOPS = [20, 40, 60, 80, 90, 100];

const COST_LEVELS = [20, 40, 60, 80, 90];

function bandOf(level) {
  const index = BAND_TOPS.findIndex((top) => level <= top);
  return index < 0 ? BAND_TOPS.length - 1 : index;
}

function serverEntries(snapshot) {
  if (snapshot?.Servers && typeof snapshot.Servers === "object") return Object.entries(snapshot.Servers);
  return [["하이아칸", Array.isArray(snapshot?.Rankings) ? snapshot.Rankings : []]];
}

function countByCharacter(rows) {
  const counts = new Map();
  (rows || []).forEach((row) => {
    if (!String(row?.UserId ?? "").trim()) return;
    const code = Number(row.CharacterCode) || 0;
    if (!counts.has(code)) counts.set(code, new Array(BAND_TOPS.length).fill(0));
    counts.get(code)[bandOf(Number(row.Level) || 0)] += 1;
  });

  return Object.fromEntries(
    [...counts.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([code, bands]) => {
        let last = bands.length - 1;
        while (last > 0 && bands[last] === 0) last -= 1;
        return [code, bands.slice(0, last + 1)];
      }),
  );
}

function levelsByCharacter(rows) {
  const map = new Map();
  (rows || []).forEach((row) => {
    const userId = String(row?.UserId ?? "").trim();
    if (!userId) return;
    map.set(`${Number(row.CharacterCode) || 0}|${userId}`, Number(row.Level) || 0);
  });
  return map;
}

function countCrossings(prevRows, rows) {
  const prev = levelsByCharacter(prevRows);
  const counts = new Map();
  const ids = new Map();
  (rows || []).forEach((row) => {
    const userId = String(row?.UserId ?? "").trim();
    if (!userId) return;
    const code = Number(row.CharacterCode) || 0;
    const before = prev.get(`${code}|${userId}`);
    const now = Number(row.Level) || 0;
    if (before === undefined || now <= before) return;
    COST_LEVELS.forEach((level, index) => {
      if (before <= level && level < now) {
        if (!counts.has(code)) {
          counts.set(code, new Array(COST_LEVELS.length).fill(0));
          ids.set(code, COST_LEVELS.map(() => []));
        }
        counts.get(code)[index] += 1;
        ids.get(code)[index].push(userId);
      }
    });
  });
  const sortedCodes = [...counts.keys()].sort((a, b) => a - b);
  return {
    counts: Object.fromEntries(sortedCodes.map((code) => [code, counts.get(code)])),
    ids: Object.fromEntries(sortedCodes.map((code) => [code, ids.get(code)])),
  };
}

function crossingsBySnapshot(prevSnapshot, snapshot) {
  const prevServers = new Map(serverEntries(prevSnapshot));
  const counts = {};
  const ids = {};
  serverEntries(snapshot).forEach(([name, rows]) => {
    const found = countCrossings(prevServers.get(name), rows);
    if (Object.keys(found.counts).length) {
      counts[name] = found.counts;
      ids[name] = found.ids;
    }
  });
  return { counts, ids };
}

async function readExisting() {
  const empty = { days: {}, cost: {}, ids: {} };
  try {
    const payload = JSON.parse(await readFile(OUT_PATH, "utf8"));
    if (payload?.version !== VERSION) return empty;
    let ids = {};
    try {
      const idsPayload = JSON.parse(await readFile(IDS_PATH, "utf8"));
      if (idsPayload?.version === VERSION) ids = idsPayload.ids || {};
    } catch {
    }
    return { days: payload.days || {}, cost: payload.cost || {}, ids };
  } catch {
    return empty;
  }
}

export async function main() {
  const index = await loadIndex();
  const { days, cost, ids } = await readExisting();
  const all = Object.keys(index).sort();
  const missing = all.filter((date, i) => !days[date] || i >= all.length - REDO_LAST || (i > 0 && (!cost[date] || !ids[date])));

  if (!missing.length) {
    console.log(`추가할 날짜 없음 (보유 ${Object.keys(days).length}일)`);
    return;
  }

  const failed = [];
  let prevDate = null;
  let prevSnapshot = null;
  for (const date of missing) {
    const before = all[all.indexOf(date) - 1];
    try {
      if (before && prevDate !== before) {
        prevSnapshot = await loadSnapshot(index[before]);
        prevDate = before;
      }
      const snapshot = await loadSnapshot(index[date]);
      days[date] = Object.fromEntries(
        serverEntries(snapshot).map(([name, rows]) => [name, countByCharacter(rows)]),
      );
      if (prevSnapshot && prevDate === before) {
        const crossings = crossingsBySnapshot(prevSnapshot, snapshot);
        cost[date] = crossings.counts;
        ids[date] = crossings.ids;
      }
      prevSnapshot = snapshot;
      prevDate = date;
    } catch (error) {
      failed.push(`${date}: ${error.message}`);
      prevSnapshot = null;
      prevDate = null;
    }
  }

  const sorted = Object.fromEntries(Object.keys(days).sort().map((date) => [date, days[date]]));
  const sortedCost = Object.fromEntries(Object.keys(cost).sort().map((date) => [date, cost[date]]));
  const payload = {
    version: VERSION,
    generated: new Date().toISOString().slice(0, 10),
    bandTops: BAND_TOPS,
    costLevels: COST_LEVELS,
    days: sorted,
    cost: sortedCost,
  };
  await mkdir(dirname(OUT_PATH), { recursive: true });
  await writeFile(OUT_PATH, JSON.stringify(payload), "utf8");
  const sortedIds = Object.fromEntries(Object.keys(ids).sort().map((date) => [date, ids[date]]));
  await writeFile(IDS_PATH, JSON.stringify({ version: VERSION, generated: payload.generated, costLevels: COST_LEVELS, ids: sortedIds }), "utf8");

  const dates = Object.keys(sorted);
  console.log(`새로 받은 날짜: ${missing.length - failed.length}`);
  console.log(`전체 날짜: ${dates.length} (${dates[0]} ~ ${dates[dates.length - 1]})`);
  if (failed.length) {
    console.log(`실패 ${failed.length}건 — 다음 실행에서 다시 시도한다`);
    failed.forEach((line) => console.log(`  ${line}`));
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
