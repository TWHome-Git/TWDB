import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const hash = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 10);
const escAttr = (s) => String(s).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const escText = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;");

const appJs = fs.readFileSync(path.join(ROOT, "assets", "app.js"), "utf8");
const routesSrc = appJs.match(/const ETA_ROUTES = (\{[\s\S]*?\n\});/);
if (!routesSrc) throw new Error("assets/app.js 에서 ETA_ROUTES 표를 찾지 못했습니다");
const ETA_ROUTES = Function(`"use strict"; return (${routesSrc[1]});`)();

const indexFile = path.join(ROOT, "index.html");
const template = fs.readFileSync(indexFile, "utf8").replace(/(["'])\.\/(assets\/[^"'?]+)\?v=[^"']*\1/g, (all, q, rel) => {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) throw new Error(`index.html 이 가리키는 ${rel} 이 없습니다`);
  return `${q}./${rel}?v=${hash(file)}${q}`;
});

const tabLabel = (key) => {
  const m = template.match(new RegExp(`data-eta-tab="${key}">([^<]*)</button>`));
  if (!m) throw new Error(`index.html 에 ${key} 탭 단추가 없습니다`);
  return m[1].trim();
};

function pageFor(key, depth) {
  const meta = ETA_ROUTES[key];
  const prefix = depth ? "../".repeat(depth) : "./";
  return template
    .replace(/<title>[^<]*<\/title>/, `<title>${escText(meta.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escAttr(meta.desc)}" />`)
    .replace(/<p id="pageTitle" class="page-title">[^<]*<\/p>/, `<p id="pageTitle" class="page-title">${escText(tabLabel(key))}</p>`)
    .replace(/<button class="db-subtab( is-active)?" type="button" data-eta-tab="([\w-]+)">/g,
      (all, on, tab) => `<button class="db-subtab${tab === key ? " is-active" : ""}" type="button" data-eta-tab="${tab}">`)
    .replace(/<div data-eta-panel="([\w-]+)"( hidden)?>/g,
      (all, panel) => `<div data-eta-panel="${panel}"${panel === key ? "" : " hidden"}>`)
    .replace(/(href|src)="\.\//g, `$1="${prefix}`);
}

const files = { "index.html": pageFor("ranking", 0) };
for (const [key, meta] of Object.entries(ETA_ROUTES)) {
  files[`${meta.path}index.html`] = pageFor(key, meta.path.split("/").filter(Boolean).length);
}

const ALIASES = { "info/eta/": "eta/info/", "calculator/eta/": "eta/calc/" };
for (const [from, to] of Object.entries(ALIASES)) {
  const target = `${"../".repeat(from.split("/").filter(Boolean).length)}${to}`;
  const meta = Object.values(ETA_ROUTES).find((route) => route.path === to);
  files[`${from}index.html`] = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="robots" content="noindex" />
<meta http-equiv="refresh" content="0; url=${target}" />
<link rel="canonical" href="${target}" />
<title>${escText(meta.title)}</title>
</head>
<body><p><a href="${target}">${escText(meta.title)}</a> 로 옮겼습니다.</p></body>
</html>
`;
}

files["404.html"] = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="robots" content="noindex" />
<title>${escText(ETA_ROUTES.ranking.title)}</title>
<script>
  (function () {
    var parts = location.pathname.split("/").filter(Boolean);
    var root = /\\.github\\.io$/.test(location.hostname) && parts.length ? "/" + parts[0] + "/" : "/";
    if (root !== location.pathname) location.replace(root);
  })();
</script>
</head>
<body><p>없는 주소입니다. <a href="/">처음으로</a></p></body>
</html>
`;
files[".nojekyll"] = "";

const stale = [];
for (const [rel, text] of Object.entries(files)) {
  const file = path.join(ROOT, rel);
  const now = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  if (now === text) continue;
  stale.push(rel);
  if (!CHECK) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
}
if (CHECK && stale.length) {
  console.error(`다시 만들어야 하는 파일: ${stale.join(", ")} (node tools/build-pages.mjs)`);
  process.exit(1);
}
console.log(stale.length ? `고쳐 씀: ${stale.join(", ")}` : "고칠 것 없음");
