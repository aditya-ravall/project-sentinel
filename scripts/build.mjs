import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = process.argv[2] ?? "all";
const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const version = packageJson.version;
const distRoot = join(root, "dist");
const runtimeDist = join(root, "packages", "runtime", "dist");

if (!["all", "pwa", "extension"].includes(target)) {
  throw new Error(`Unknown build target: ${target}`);
}

function runTypeScript() {
  const localTsc = join(root, "node_modules", "typescript", "bin", "tsc");
  let result;
  if (existsSync(localTsc)) {
    result = spawnSync(process.execPath, [localTsc, "-p", "packages/runtime/tsconfig.json"], {
      cwd: root,
      stdio: "inherit"
    });
  } else {
    // Global TypeScript fallback. The shell is only enabled on Windows to
    // support the tsc.cmd shim; arguments are fixed by this build script.
    result = spawnSync("tsc", ["-p", "packages/runtime/tsconfig.json"], {
      cwd: root,
      stdio: "inherit",
      shell: process.platform === "win32"
    });
  }
  if (result.error) throw new Error(`Unable to start TypeScript compiler: ${result.error.message}`);
  if (result.status !== 0) process.exit(result.status ?? 1);
  if (!existsSync(join(runtimeDist, "index.js"))) {
    throw new Error("TypeScript runtime build did not emit packages/runtime/dist/index.js");
  }
}

function buildDirectory(source, destination, requiredFile) {
  if (!existsSync(join(source, requiredFile))) {
    throw new Error(`Required build input is missing: ${join(source, requiredFile)}`);
  }
  rmSync(destination, { recursive: true, force: true });
  cpSync(source, destination, { recursive: true });
  rmSync(join(destination, "runtime"), { recursive: true, force: true });
  cpSync(runtimeDist, join(destination, "runtime"), { recursive: true });
  console.log(`Built ${relative(root, destination)}.`);
}

// Minimal ZIP implementation using Node core modules. This avoids depending
// on the Unix-only `zip` executable and works on Windows, macOS and Linux.
const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function walkFiles(directory, prefix = "") {
  const entries = readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  const files = [];
  for (const entry of entries) {
    const absolute = join(directory, entry.name);
    const archivePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink()) throw new Error(`Refusing to package symbolic link: ${absolute}`);
    if (entry.isDirectory()) files.push(...walkFiles(absolute, archivePath));
    else if (entry.isFile()) files.push({ absolute, archivePath });
  }
  return files;
}

function writeZip(sourceDirectory, destination) {
  const files = walkFiles(sourceDirectory);
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  // Use a fixed DOS timestamp for byte-for-byte reproducible archives.
  const dosTime = 0;
  const dosDate = 0x21; // 1980-01-01

  for (const file of files) {
    const name = Buffer.from(file.archivePath.replaceAll("\\", "/"), "utf8");
    const original = readFileSync(file.absolute);
    const compressed = deflateRawSync(original, { level: 9 });
    const checksum = crc32(original);
    if (compressed.length > 0xffffffff || original.length > 0xffffffff || offset > 0xffffffff) {
      throw new Error("ZIP64-sized files are not supported in this release bundle.");
    }

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // DEFLATE
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(original.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0314, 4); // Unix, ZIP 2.0
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(original.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);
    offset += local.length + name.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const localData = Buffer.concat(localParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(localData.length, 16);
  end.writeUInt16LE(0, 20);
  writeFileSync(destination, Buffer.concat([localData, centralDirectory, end]));
  console.log(`Packaged ${relative(root, destination)} (${files.length} files).`);
}

function listFiles(directory) {
  return walkFiles(directory).map(({ absolute, archivePath }) => ({ absolute, archivePath }));
}

console.log(`PROJECT SENTINEL ${version} — release build`);
runTypeScript();
mkdirSync(distRoot, { recursive: true });

// Remove outdated archives for build targets so dist/ never mixes releases.
const staleArchivePrefixes = [];
if (target === "all" || target === "pwa") staleArchivePrefixes.push("sentinel-pwa-");
if (target === "all" || target === "extension") staleArchivePrefixes.push("sentinel-chromium-extension-");
for (const entry of readdirSync(distRoot, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith(".zip") && staleArchivePrefixes.some((prefix) => entry.name.startsWith(prefix))) {
    rmSync(join(distRoot, entry.name), { force: true });
  }
}

if (target === "all" || target === "pwa") {
  buildDirectory(join(root, "apps", "pwa"), join(distRoot, "pwa"), "index.html");
  writeFileSync(join(distRoot, "pwa", ".nojekyll"), "", "utf8");
  writeZip(join(distRoot, "pwa"), join(distRoot, `sentinel-pwa-${version}.zip`));
}

if (target === "all" || target === "extension") {
  buildDirectory(join(root, "apps", "extension-chromium"), join(distRoot, "chromium-extension"), "manifest.json");
  writeZip(join(distRoot, "chromium-extension"), join(distRoot, `sentinel-chromium-extension-${version}.zip`));
}

const manifestTargets = [];
for (const path of [join(distRoot, "pwa"), join(distRoot, "chromium-extension")]) {
  if (existsSync(path)) manifestTargets.push(...listFiles(path).map(({ absolute, archivePath }) => ({
    path: `${basename(path)}/${archivePath}`,
    sha256: createHash("sha256").update(readFileSync(absolute)).digest("hex")
  })));
}
for (const entry of readdirSync(distRoot, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith(".zip")) {
    const absolute = join(distRoot, entry.name);
    manifestTargets.push({
      path: entry.name,
      sha256: createHash("sha256").update(readFileSync(absolute)).digest("hex")
    });
  }
}
manifestTargets.sort((a, b) => a.path.localeCompare(b.path));
writeFileSync(join(distRoot, "RELEASE-MANIFEST.json"), `${JSON.stringify({
  product: "PROJECT SENTINEL",
  version,
  generatedAt: new Date().toISOString(),
  artifacts: manifestTargets
}, null, 2)}\n`);
console.log(`Release manifest written (${manifestTargets.length} SHA-256 entries).`);
console.log("Release build completed successfully.");
