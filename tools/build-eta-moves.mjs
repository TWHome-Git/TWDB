import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { etaPath, loadIndex, loadSnapshot } from "./eta-store.mjs";

const OUT_PATH = etaPath("eta-moves.json");

const VERSION = 2;
const REDO_LAST = 2;

function serverEntries(snapshot) {
  if (snapshot?.Servers && typeof snapshot.Servers === "object") return Object.entries(snapshot.Servers);
  return [["하이아칸", Array.isArray(snapshot?.Rankings) ? snapshot.Rankings : []]];
}

function rowsOf(snapshot) {
  return Object.fromEntries(
    serverEntries(snapshot).map(([name, rows]) => [
      name,
      (rows || []).filter((row) => String(row?.UserId ?? "").trim()),
    ]),
  );
}

function movesBetween(current, previous) {
  const codesOf = (rows) => new Set(rows.map((row) => Number(row.CharacterCode) || 0));
  const currentCodes = codesOf(current);
  const previousCodes = codesOf(previous);

  const skipped = new Set();
  for (const code of new Set([...currentCodes, ...previousCodes])) {
    if (currentCodes.has(code) !== previousCodes.has(code)) skipped.add(code);
  }

  const kept = (row) => !skipped.has(Number(row.CharacterCode) || 0);
  const person = (row) => `${row.UserId}\u0001${Number(row.CharacterCode) || 0}`;
  const pick = (row) => ({ userId: row.UserId, code: Number(row.CharacterCode) || 0 });
  const currentPeople = new Set(current.map(person));
  const previousPeople = new Set(previous.map(person));

  return {
    entered: current.filter((row) => kept(row) && !previousPeople.has(person(row))).map(pick),
    left: previous.filter((row) => kept(row) && !currentPeople.has(person(row))).map(pick),
  };
}

async function readExisting() {
  try {
    const payload = JSON.parse(await readFile(OUT_PATH, "utf8"));
    if (payload?.version !== VERSION) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function main() {
  const index = await loadIndex();
  const allDates = Object.keys(index).sort();

  const existing = await readExisting();
  const done = new Set(existing?.dates || []);
  const targets = allDates.slice(1).filter((date, i, list) => !done.has(date) || i >= list.length - REDO_LAST);

  if (!targets.length) {
    console.log(`추가할 날짜 없음 (보유 ${done.size}일)`);
    return;
  }

  const snapshots = new Map();
  const load = async (date) => {
    if (!snapshots.has(date)) snapshots.set(date, rowsOf(await loadSnapshot(index[date])));
    return snapshots.get(date);
  };

  const moves = new Map();
  const failed = [];
  for (const date of targets) {
    const previousDate = allDates[allDates.indexOf(date) - 1];
    try {
      const [current, previous] = [await load(date), await load(previousDate)];
      const perServer = {};
      for (const name of new Set([...Object.keys(current), ...Object.keys(previous)])) {
        perServer[name] = movesBetween(current[name] || [], previous[name] || []);
      }
      moves.set(date, perServer);
    } catch (error) {
      failed.push(`${date}: ${error.message}`);
    }
    snapshots.delete(previousDate);
  }

  const dates = [...new Set([...(existing?.dates || []), ...moves.keys()])].sort();
  const dateSlot = new Map(dates.map((date, i) => [date, i]));
  const servers = {};

  const put = (server, userId, code, kind, slot) => {
    const people = ((servers[server] ||= {})[userId] ||= []);
    let entry = people.find((p) => p.c === code);
    if (!entry) people.push((entry = { c: code, i: [], o: [] }));
    entry[kind].push(slot);
  };

  for (const [server, bag] of Object.entries(existing?.servers || {})) {
    for (const [userId, people] of Object.entries(bag)) {
      for (const entry of people) {
        for (const kind of ["i", "o"]) {
          for (const oldSlot of entry[kind] || []) {
            const date = existing.dates[oldSlot];
            if (dateSlot.has(date) && !moves.has(date)) put(server, userId, entry.c, kind, dateSlot.get(date));
          }
        }
      }
    }
  }

  for (const [date, perServer] of moves) {
    const slot = dateSlot.get(date);
    for (const [server, { entered, left }] of Object.entries(perServer)) {
      entered.forEach(({ userId, code }) => put(server, userId, code, "i", slot));
      left.forEach(({ userId, code }) => put(server, userId, code, "o", slot));
    }
  }

  const first = (p) => Math.min(...p.i, ...p.o);
  for (const bag of Object.values(servers)) {
    for (const [userId, people] of Object.entries(bag)) {
      bag[userId] = people.sort((a, b) => first(a) - first(b)).map((entry) => {
        const next = { c: entry.c };
        if (entry.i.length) next.i = [...new Set(entry.i)].sort((a, b) => a - b);
        if (entry.o.length) next.o = [...new Set(entry.o)].sort((a, b) => a - b);
        return next;
      });
    }
  }

  const payload = { version: VERSION, generated: new Date().toISOString().slice(0, 10), dates, servers };
  await mkdir(dirname(OUT_PATH), { recursive: true });
  await writeFile(OUT_PATH, JSON.stringify(payload), "utf8");

  const ids = Object.values(servers).reduce((sum, bag) => sum + Object.keys(bag).length, 0);
  const people = Object.values(servers).reduce((sum, bag) => sum + Object.values(bag).reduce((n, p) => n + p.length, 0), 0);
  console.log(`새로 판정한 날짜: ${targets.length - failed.length}`);
  console.log(`전체 날짜: ${dates.length} (${dates[0]} ~ ${dates[dates.length - 1]}), 아이디 ${ids} · 사람(아이디 + 캐릭터) ${people}`);
  if (failed.length) {
    console.log(`실패 ${failed.length}건 — 다음 실행에서 다시 시도한다`);
    failed.forEach((line) => console.log(`  ${line}`));
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
