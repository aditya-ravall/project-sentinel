import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

async function availablePort() {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const address = probe.address();
  const port = address.port;
  await new Promise((resolveClose, reject) => probe.close((error) => error ? reject(error) : resolveClose()));
  return port;
}

test("Windows-safe static server serves app assets, rejects traversal and rejects missing assets", async (t) => {
  const port = await availablePort();
  const child = spawn(process.execPath, ["scripts/dev-server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let output = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  t.after(() => { if (!child.killed) child.kill(); });

  const deadline = Date.now() + 7000;
  while (!output.includes(`localhost:${port}`) && Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Development server exited early: ${output}`);
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
  }
  assert.ok(output.includes(`localhost:${port}`), `server should start; output: ${output}`);

  const base = `http://127.0.0.1:${port}`;
  const home = await fetch(base, { headers: { Accept: "text/html" } });
  assert.equal(home.status, 200);
  assert.match(home.headers.get("content-type"), /text\/html/);
  assert.equal(home.headers.get("x-content-type-options"), "nosniff");
  assert.match(await home.text(), /Project Sentinel/);

  const app = await fetch(`${base}/app.js`);
  assert.equal(app.status, 200);
  assert.match(app.headers.get("content-type"), /javascript/);

  const founderPortrait = await fetch(`${base}/assets/aditya-raval.jpg`);
  assert.equal(founderPortrait.status, 200);
  assert.match(founderPortrait.headers.get("content-type"), /image\/jpeg/);
  assert.ok((await founderPortrait.arrayBuffer()).byteLength > 50000, "founder portrait is served as a real image asset");

  const missing = await fetch(`${base}/missing-chunk.js`);
  assert.equal(missing.status, 404);

  const traversal = await fetch(`${base}/..%2f..%2fpackage.json`);
  assert.equal(traversal.status, 403);

  const post = await fetch(base, { method: "POST" });
  assert.equal(post.status, 405);
});
