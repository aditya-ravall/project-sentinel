import { existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const roots = ["apps", "scripts", "tests"];
const files = [];

function walk(path) {
  for (const entry of readdirSync(join(root, path), { withFileTypes: true })) {
    const candidate = join(path, entry.name);
    if (entry.isDirectory()) walk(candidate);
    else if (entry.isFile() && /\.(?:js|mjs|cjs)$/.test(entry.name)) files.push(candidate);
  }
}

for (const path of roots) walk(path);

let jsFailures = 0;
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", join(root, file)], { encoding: "utf8" });
  if (result.error || result.status !== 0) {
    jsFailures += 1;
    process.stderr.write(`${file}\n${result.stderr ?? result.error?.message ?? "Syntax check failed"}`);
  }
}

const localTsc = join(root, "node_modules", "typescript", "bin", "tsc");
let typecheck;
if (existsSync(localTsc)) {
  typecheck = spawnSync(process.execPath, [localTsc, "-p", "packages/runtime/tsconfig.json", "--noEmit"], {
    cwd: root,
    stdio: "inherit"
  });
} else {
  typecheck = spawnSync("tsc", ["-p", "packages/runtime/tsconfig.json", "--noEmit"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32"
  });
}

const typecheckFailed = Boolean(typecheck.error) || typecheck.status !== 0;
if (typecheck.error) console.error(`Unable to start TypeScript: ${typecheck.error.message}`);
console.log(`JavaScript syntax: ${files.length - jsFailures}/${files.length} passed. TypeScript: ${typecheckFailed ? "FAILED" : "PASSED"}.`);
process.exitCode = jsFailures || typecheckFailed ? 1 : 0;
