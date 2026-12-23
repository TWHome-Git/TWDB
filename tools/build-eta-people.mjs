
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { etaPath, loadIndex, loadSnapshot, readEtaJson } from "./eta-store.mjs";

const PEOPLE_PATH = etaPath("eta-people.json");
const HISTORY_DIR = `${etaPath("eta-history")}/`;
const VERSION = 2;
const PEOPLE_VERSION = 1;
const SHARDS = 64;

const shardName = (n) => `${String(n).padStart(2, "0")}.json`;

function serverEntries(snapshot) {
  if (snapshot?.Servers && typeof snapshot.Servers === "object") return Object.entries(snapshot.Servers);
  return [["하이아칸", Array.isArray(snapshot?.Rankings) ? snapshot.Rankings : []]];
}

async function readRenames() {
  try {
    return await readEtaJson(etaPath("eta-renames.json"));
  } catch {
    return null;
  }
}

export async function main() {
  const index = await loadIndex();
  const dates = Object.keys(index).sort();
  const renames = await readRenames();

  const renamesOn = new Map();
  for (const [server, list] of Object.entries(renames?.servers || {})) {
    for (const [from, to, seen] of list) {
      const perServer = renamesOn.get(seen) || new Map();
      renamesOn.set(seen, perServer);
      (perServer.get(server) || perServer.set(server, []).get(server)).push([from, to]);
    }
  }

  const servers = {};
  const state = (server) => (servers[server] ||= {
    people: [],
    active: new Map(),
    last: new Map(),
    freed: new Set(),
  });
  const keyOf = (userId, code) => `${userId}\u0001${code}`;

  let lastKey = null;
  let rows = null;
  for (let slot = 0; slot < dates.length; slot += 1) {
    const date = dates[slot];
    if (index[date] !== lastKey) {
      rows = serverEntries(await loadSnapshot(index[date]));
      lastKey = index[date];
    }
    for (const [server, list] of rows) {
      const st = state(server);
      const today = new Map();
      const present = new Map((list || [])
        .map((row) => [String(row?.UserId ?? "").trim(), Number(row?.CharacterCode) || 0, row])
        .filter(([userId]) => userId)
        .map(([userId, code, row]) => [keyOf(userId, code), { userId, code, l: Number(row.Level) || 0, e: Number(row.Essence) || 0 }]));

      for (const [from, to] of renamesOn.get(date)?.get(server) || []) {
        for (const [key, n] of st.active) {
          const [userId, code] = [key.slice(0, key.indexOf("\u0001")), Number(key.slice(key.indexOf("\u0001") + 1))];
          if (userId !== from || present.has(key)) continue;
          const toKey = keyOf(to, code);
          if (!present.has(toKey) || today.has(toKey)) continue;
          today.set(toKey, n);
          st.people[n].ids.push([to, slot]);
          st.freed.add(key);
        }
      }

      for (const [key, row] of present) {
        if (today.has(key)) continue;
        let n;
        if (st.active.has(key)) n = st.active.get(key);
        else if (st.last.has(key) && !st.freed.has(key)) n = st.last.get(key);
        else {
          n = st.people.length;
          st.people.push({ c: row.code, ids: [[row.userId, slot]], l: [], e: [] });
          st.freed.delete(key);
        }
        today.set(key, n);
      }

      for (const [key, n] of today) {
        const row = present.get(key);
        st.last.set(key, n);
        const person = st.people[n];
        person.l[slot] = row.l;
        person.e[slot] = row.e;
      }
      st.active = today;
    }
  }

  const generated = new Date().toISOString().slice(0, 10);
  const peopleOut = { version: PEOPLE_VERSION, generated, dates, servers: {} };
  const shards = Array.from({ length: SHARDS }, () => ({ version: VERSION, servers: {} }));
  const fill = (arr) => Array.from({ length: dates.length }, (_, i) => (arr[i] ?? null));
  let total = 0;
  let renamed = 0;
  let reused = 0;
  for (const [server, st] of Object.entries(servers)) {
    const byId = {};
    st.people.forEach((person, n) => {
      for (const [userId] of person.ids) (byId[userId] ||= []).includes(n) || byId[userId].push(n);
      ((shards[n % SHARDS].servers[server] ||= {}))[n] = { l: fill(person.l), e: fill(person.e) };
      if (person.ids.length > 1) renamed += 1;
    });
    for (const list of Object.values(byId)) if (list.length > 1) reused += 1;
    peopleOut.servers[server] = { people: st.people.map(({ c, ids }) => ({ c, ids })), byId };
    total += st.people.length;
  }

  await mkdir(dirname(PEOPLE_PATH), { recursive: true });
  await writeFile(PEOPLE_PATH, JSON.stringify(peopleOut), "utf8");
  await mkdir(HISTORY_DIR, { recursive: true });
  for (let n = 0; n < SHARDS; n += 1) await writeFile(`${HISTORY_DIR}${shardName(n)}`, JSON.stringify(shards[n]), "utf8");
  await writeFile(`${HISTORY_DIR}index.json`, JSON.stringify({ version: VERSION, generated, dates }), "utf8");

  console.log(`날짜 ${dates.length} (${dates[0]} ~ ${dates[dates.length - 1]}), 사람 ${total}`);
  console.log(`  이름을 바꿔 이어 간 사람 ${renamed}, 여러 사람이 쓴 아이디 ${reused} (넥슨 변경 내역 ${renames?.checked ? "있음" : "없음"})`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
