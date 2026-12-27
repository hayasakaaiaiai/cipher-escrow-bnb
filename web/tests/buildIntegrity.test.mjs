import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, "..");
const distDir = path.join(webDir, "dist");

test("Build artifact exists and uses clean relative ./assets/ paths for GitHub Pages subpath", () => {
  const indexHtmlPath = path.join(distDir, "index.html");
  assert.equal(fs.existsSync(indexHtmlPath), true, "web/dist/index.html must exist");

  const html = fs.readFileSync(indexHtmlPath, "utf8");
  assert.match(html, /\.\/assets\/.+\.js/, "Must reference relative ./assets/*.js bundle");
  assert.match(html, /\.\/assets\/.+\.css/, "Must reference relative ./assets/*.css bundle");
  assert.doesNotMatch(html, /src="\/assets\//, "Must NOT use root-absolute /assets/ paths");
  assert.doesNotMatch(html, /href="\/assets\//, "Must NOT use root-absolute /assets/ paths");
});

test("Zero external CDN, font, or third-party script dependencies in built web/dist", () => {
  const filesToScan = [path.join(distDir, "index.html")];
  const assetsDir = path.join(distDir, "assets");
  assert.equal(fs.existsSync(assetsDir), true, "web/dist/assets/ must exist");

  for (const name of fs.readdirSync(assetsDir)) {
    if (name.endsWith(".js") || name.endsWith(".css")) {
      filesToScan.push(path.join(assetsDir, name));
    }
  }

  const forbiddenPatterns = [
    /fonts\.googleapis\.com/i,
    /fonts\.gstatic\.com/i,
    /cdn\.jsdelivr\.net/i,
    /unpkg\.com/i,
    /cdnjs\.cloudflare\.com/i,
    /tailwindcss\.com/i
  ];

  for (const file of filesToScan) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.doesNotMatch(
        content,
        pattern,
        `Found forbidden external CDN reference ${pattern} in ${path.basename(file)}`
      );
    }
  }
});
