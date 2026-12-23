import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const hash = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 10);

const indexFile = path.join(ROOT, "index.html");
const before = fs.readFileSync(indexFile, "utf8");
const index = before.replace(/(["'])\.\/(assets\/[^"'?]+)\?v=[^"']*\1/g, (all, q, rel) => {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) throw new Error(`index.html 이 가리키는 ${rel} 이 없습니다`);
  return `${q}./${rel}?v=${hash(file)}${q}`;
});
const title = (index.match(/<title>([^<]*)<\/title>/) || [])[1] || "";

const files = {
  "index.html": index,
  "eta/index.html": index.replace(/(href|src)="\.\//g, '$1="../'),
  "404.html": `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="robots" content="noindex" />
<title>${title}</title>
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
`,
  ".nojekyll": "",
};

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
