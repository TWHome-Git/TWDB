
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const HOMEDB_DIR = process.env.HOMEDB_DIR || "";
export const HOMEDB_REF = process.env.HOMEDB_REF || "HEAD";
export const ETA_DIR = process.env.ETA_OUT_DIR || fileURLToPath(new URL("../data/eta/", import.meta.url));

export const etaPath = (...parts) => join(ETA_DIR, ...parts);

const stripBom = (text) => (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);

export async function readEtaJson(path) {
  return JSON.parse(stripBom(await readFile(path, "utf8")));
}

function gitShow(spec) {
  if (!HOMEDB_DIR) throw new Error("HOMEDB_DIR (TWHomeDB 체크아웃 폴더) 가 없습니다");
  return execFileSync("git", ["-C", HOMEDB_DIR, "show", spec], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

let indexCache = null;
export async function loadIndex() {
  indexCache ||= JSON.parse(stripBom(gitShow(`${HOMEDB_REF}:ranking_index.json`)));
  return indexCache;
}

export async function loadSnapshot(key) {
  return JSON.parse(stripBom(gitShow(`${key}:eta_ranking.json`)));
}
