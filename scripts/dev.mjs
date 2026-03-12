import http from "node:http";
import path from "node:path";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import { build } from "./build.mjs";

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, "dist");
const PORT = Number(process.env.PORT) || 3000;

await build();

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url || "/", `http://${req.headers.host}`);
    let pathname = decodeURIComponent(requestUrl.pathname);
    if (pathname.endsWith("/")) {
      pathname += "index.html";
    }

    const filePath = path.normalize(path.join(DIST_DIR, pathname));
    if (!filePath.startsWith(DIST_DIR)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    const file = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": contentType(filePath) });
    res.end(file);
  } catch (error) {
    res.writeHead(404);
    res.end("Not Found");
  }
});

const activePort = await listenWithRetry(server, PORT, 15);
console.log(`Dev server running at http://localhost:${activePort}`);

const watchTargets = [
  path.join(ROOT, "content"),
  path.join(ROOT, "public"),
];

let rebuildTimer = null;
const scheduleRebuild = () => {
  if (rebuildTimer) clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(async () => {
    try {
      await build();
      console.log("Rebuilt.");
    } catch (error) {
      console.error("Build failed.", error);
    }
  }, 150);
};

for (const target of watchTargets) {
  if (!fsSync.existsSync(target)) continue;
  fsSync.watch(target, { recursive: true }, scheduleRebuild);
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".js":
      return "text/javascript; charset=utf-8";
    case ".xml":
      return "application/xml; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    case ".svg":
      return "image/svg+xml";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".ico":
      return "image/x-icon";
    case ".txt":
      return "text/plain; charset=utf-8";
    default:
      return "application/octet-stream";
  }
}

function listenWithRetry(serverInstance, startPort, attempts) {
  return new Promise((resolve, reject) => {
    let port = startPort;
    let tries = 0;
    let triedEphemeral = false;

    const tryListen = () => {
      serverInstance.listen(port, () => {
        const address = serverInstance.address();
        if (address && typeof address === "object" && typeof address.port === "number") {
          resolve(address.port);
          return;
        }
        resolve(port);
      });
    };

    serverInstance.on("error", (error) => {
      if (error && error.code === "EADDRINUSE" && tries < attempts) {
        tries += 1;
        port += 1;
        setTimeout(tryListen, 50);
        return;
      }
      if (error && error.code === "EADDRINUSE" && !triedEphemeral) {
        triedEphemeral = true;
        port = 0;
        setTimeout(tryListen, 50);
        return;
      }
      reject(error);
    });

    tryListen();
  });
}
