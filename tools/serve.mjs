import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, def) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || "").split("=").slice(1).join("=") || def;
const PORT = Number(arg("port", "8140"));
const BASE = `/${arg("base", "/").replace(/^\/+|\/+$/g, "")}/`.replace(/^\/\/$/, "/");
const DIR = path.resolve(REPO, arg("dir", "."));

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
};

function send(res, status, file) {
  res.writeHead(status, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
  fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const pathname = decodeURIComponent(url.pathname);
  const notFound = () => send(res, 404, path.join(DIR, "404.html"));
  if (!pathname.startsWith(BASE)) {
    if (`${pathname}/` === BASE || pathname === "/") { res.writeHead(302, { Location: BASE }); res.end(); return; }
    notFound(); return;
  }
  const rel = pathname.slice(BASE.length);
  const file = path.join(DIR, rel);
  if (!file.startsWith(DIR)) { notFound(); return; }
  let stat = null;
  try { stat = fs.statSync(file); } catch {  }
  if (stat?.isDirectory()) {
    if (!pathname.endsWith("/")) { res.writeHead(301, { Location: `${pathname}/${url.search}` }); res.end(); return; }
    const index = path.join(file, "index.html");
    if (fs.existsSync(index)) { send(res, 200, index); return; }
    notFound(); return;
  }
  if (stat?.isFile()) { send(res, 200, file); return; }
  notFound();
}).listen(PORT, "127.0.0.1", () => console.log(`http://127.0.0.1:${PORT}${BASE} ← ${DIR}`));
