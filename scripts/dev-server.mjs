import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, relative, resolve, sep, dirname, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(projectRoot, "dist", "pwa");
const indexFile = join(root, "index.html");

if (!existsSync(indexFile)) {
  throw new Error("PWA build missing. Run npm run build:pwa first.");
}

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".manifest": "text/cache-manifest",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8"
};

const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
};

function sendText(response, status, message, method = "GET") {
  response.writeHead(status, {
    ...securityHeaders,
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(message)
  });
  response.end(method === "HEAD" ? undefined : message);
}

const server = createServer((request, response) => {
  const method = request.method ?? "GET";
  if (method !== "GET" && method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    sendText(response, 405, "Method not allowed", method);
    return;
  }
  if (!request.url) {
    sendText(response, 400, "Bad request", method);
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    sendText(response, 400, "Invalid URL", method);
    return;
  }

  const relativeRequest = pathname.replace(/^[/\\]+/, "");
  const candidate = resolve(root, relativeRequest || "index.html");
  const relativeCandidate = relative(root, candidate);
  if (relativeCandidate === ".." || relativeCandidate.startsWith(`..${sep}`) || isAbsolute(relativeCandidate)) {
    sendText(response, 403, "Forbidden", method);
    return;
  }

  let filepath = candidate;
  if (existsSync(filepath) && statSync(filepath).isDirectory()) filepath = join(filepath, "index.html");

  if (!existsSync(filepath) || !statSync(filepath).isFile()) {
    // Hash-based app navigation is served at /; unknown asset requests remain 404.
    const wantsHtml = (request.headers.accept ?? "").includes("text/html");
    const isExtensionless = !extname(pathname);
    if (wantsHtml && isExtensionless) filepath = indexFile;
    else {
      sendText(response, 404, "Not found", method);
      return;
    }
  }

  const headers = {
    ...securityHeaders,
    "Content-Type": contentTypes[extname(filepath).toLowerCase()] ?? "application/octet-stream",
    "Cache-Control": filepath === indexFile || filepath.endsWith("sw.js") ? "no-cache" : "no-store"
  };
  response.writeHead(200, headers);
  if (method === "HEAD") response.end();
  else createReadStream(filepath).on("error", () => {
    if (!response.headersSent) sendText(response, 500, "Internal server error");
    else response.destroy();
  }).pipe(response);
});

const port = Number(process.env.PORT || 4173);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("PORT must be an integer from 0 to 65535.");
server.listen(port, "0.0.0.0", () => {
  const address = server.address();
  const activePort = typeof address === "object" && address ? address.port : port;
  console.log(`Project Sentinel PWA: http://localhost:${activePort}`);
  console.log(`Static root: ${root}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
