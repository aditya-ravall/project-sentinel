import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve("dist");
const read = (path) => readFileSync(resolve(root, path), "utf8");

test("PWA manifest and complete offline app shell are emitted", () => {
  const manifest = JSON.parse(read("pwa/manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.scope, "./");
  assert.match(read("pwa/index.html"), /brand-version\">v0\.1\.4/);
  assert.ok(manifest.icons.length > 0);
  const sw = read("pwa/sw.js");
  const match = sw.match(/const APP_SHELL = (\[[^;]+\]);/s);
  assert.ok(match, "service worker declares an explicit app shell");
  const resources = JSON.parse(match[1]);
  for (const resource of resources) {
    const relative = resource === "./" ? "pwa/index.html" : `pwa/${resource.replace(/^\.\//, "")}`;
    assert.ok(existsSync(resolve(root, relative)), `offline resource exists: ${relative}`);
  }
});

test("PWA and install guide use only local scripts and styles", () => {
  for (const page of ["pwa/index.html", "pwa/installation.html"]) {
    const html = read(page);
    assert.doesNotMatch(html, /<script[^>]+src=["']https?:/i, `${page} must not load a remote script`);
    assert.doesNotMatch(html, /<link[^>]+stylesheet[^>]+href=["']https?:/i, `${page} must not load remote stylesheets`);
  }
  assert.ok(existsSync(resolve(root, "pwa/installation.html")));
  const installPage = read("pwa/installation.html");
  assert.doesNotMatch(installPage, /<style\b/i, "installation guide must not require unsafe-inline styles");
  assert.match(installPage, /assets\/installation\.css/, "installation guide uses its local stylesheet");
  assert.ok(existsSync(resolve(root, "pwa/assets/installation.css")));
});

test("Chromium extension is a least-privilege MV3 package with required pages", () => {
  const manifest = JSON.parse(read("chromium-extension/manifest.json"));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual([...manifest.permissions].sort(), ["declarativeNetRequest", "storage"]);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.version, "0.1.4");
  assert.equal(manifest.background.service_worker, "service-worker.js");
  for (const path of ["options.html", "options.js", "service-worker.js", "popup.html", "popup.js", "founder.html", "founder.css", "runtime/index.js"]) {
    assert.ok(existsSync(resolve(root, "chromium-extension", path)), `extension file exists: ${path}`);
  }
});



test("release archives and SHA-256 manifest match the staged build", () => {
  const manifest = JSON.parse(read("RELEASE-MANIFEST.json"));
  assert.equal(manifest.product, "PROJECT SENTINEL");
  assert.equal(manifest.version, "0.1.4");
  assert.ok(manifest.artifacts.length >= 50);
  const archives = manifest.artifacts.filter((artifact) => artifact.path.endsWith(".zip"));
  assert.deepEqual(archives.map((artifact) => artifact.path).sort(), [
    "sentinel-chromium-extension-0.1.4.zip",
    "sentinel-pwa-0.1.4.zip"
  ]);
  for (const artifact of manifest.artifacts) {
    const bytes = readFileSync(resolve(root, artifact.path));
    const digest = createHash("sha256").update(bytes).digest("hex");
    assert.equal(digest, artifact.sha256, `hash matches: ${artifact.path}`);
  }
  for (const archive of ["sentinel-pwa-0.1.4.zip", "sentinel-chromium-extension-0.1.4.zip"]) {
    const bytes = readFileSync(resolve(root, archive));
    assert.equal(bytes.readUInt32LE(0), 0x04034b50, `${archive} has a ZIP local-file header`);
    assert.equal(bytes.readUInt32LE(bytes.length - 22), 0x06054b50, `${archive} has a ZIP end-of-central-directory record`);
  }
});

test("creator attribution and founder story are bundled in both applications", () => {
  const packageJson = JSON.parse(readFileSync(resolve("package.json"), "utf8"));
  assert.equal(packageJson.author, "Aditya Raval");
  assert.equal(packageJson.homepage, "https://adityaraval.in");
  const pwaFounder = read("pwa/founder.html");
  const extensionFounder = read("chromium-extension/founder.html");
  for (const page of [pwaFounder, extensionFounder]) {
    assert.match(page, /Aditya Raval/);
    assert.match(page, /Founder &amp; CEO/);
    assert.match(page, /adityaraval\.in/);
  }
  assert.match(read("pwa/sw.js"), /founder\.html/);
  assert.match(read("pwa/sw.js"), /assets\/aditya-raval\.jpg/);
  assert.ok(existsSync(resolve(root, "pwa/assets/aditya-raval.jpg")), "founder portrait is included in PWA output");
  assert.ok(existsSync(resolve(root, "chromium-extension/assets/aditya-raval.jpg")), "founder portrait is included in extension output");
  const pwaIndex = read("pwa/index.html");
  assert.match(pwaIndex, /FOUNDER[\s\S]*?data-route="founder"[^>]*>.*?Aditya Raval/);
  assert.match(pwaIndex, /data-view="founder"/);
  assert.match(pwaIndex, /founder-profile-photo[^>]+aditya-raval\.jpg/);
  assert.match(pwaIndex, /WHY I STARTED PROJECT SENTINEL|Why I started Project Sentinel/i);
  assert.match(pwaIndex, /FOUNDER &amp; CEO .*ADITYA RAVAL/);
  assert.match(pwaIndex, /https:\/\/adityaraval\.in/);
  assert.match(read("chromium-extension/options.html"), /href="founder\.html"/);
  assert.match(read("chromium-extension/options.html"), /https:\/\/adityaraval\.in/);
  assert.match(read("chromium-extension/popup.html"), /https:\/\/adityaraval\.in/);
});
