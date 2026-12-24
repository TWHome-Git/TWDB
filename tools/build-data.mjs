
import { mkdir, rm, writeFile } from "node:fs/promises";
import { ETA_DIR, etaPath, loadIndex } from "./eta-store.mjs";
import { main as buildMoves } from "./build-eta-moves.mjs";
import { main as buildPopulation } from "./build-eta-population.mjs";
import { main as buildPeople } from "./build-eta-people.mjs";

const started = Date.now();
await rm(ETA_DIR, { recursive: true, force: true });
await mkdir(ETA_DIR, { recursive: true });

await buildMoves();
await buildPopulation();
await buildPeople();

const index = await loadIndex();
const dates = Object.keys(index).sort();
const last = dates[dates.length - 1];
await writeFile(etaPath("build.json"), JSON.stringify({
  generated: new Date().toISOString(),
  dates: dates.length,
  first: dates[0],
  last,
  lastSha: index[last],
}) + "\n", "utf8");

console.log(`집계 끝: ${dates[0]} ~ ${last} (${dates.length}일), ${Math.round((Date.now() - started) / 1000)}초`);
