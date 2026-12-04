import { createHash } from "node:crypto";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../dist/", import.meta.url)),
  port = Number(process.env.PORT || 4949);
const launch = process.argv.includes("--open");
const identity = "silt49:" + createHash("sha256").update(path.resolve(root)).digest("hex");
function openBrowser(url) {
  import("node:child_process").then(({ spawn }) =>
    spawn("explorer.exe", [url], { detached: true, stdio: "ignore" }).unref());
}
let candidate = port;
const server = http.createServer(async (req, res) => {
    try {
      if (req.url === "/.silt-instance") {
        res.setHeader("Cache-Control", "no-store");
        res.end(identity);
        return;
      }
      res.setHeader("Cache-Control", "no-cache");
      let name =
        decodeURIComponent(new URL(req.url, "http://localhost").pathname).slice(
          1,
        ) || "index.html";
      let file = path.resolve(root, name);
      if (!file.startsWith(path.resolve(root) + path.sep)) throw Error();
      let data = await fs.readFile(file);
      res.setHeader(
        "Content-Type",
        {
          ".wasm": "application/wasm",
          ".js": "text/javascript",
          ".css": "text/css",
          ".html": "text/html",
          ".txt": "text/plain",
          ".png": "image/png",
        }[path.extname(file)] || "application/octet-stream",
      );
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
server.on("error", async (err) => {
  if (!launch || err.code !== "EADDRINUSE" || candidate >= port + 50) throw err;
  const url = "http://127.0.0.1:" + candidate + "/";
  try {
    const reply = await fetch(url + ".silt-instance", {signal: AbortSignal.timeout(900), redirect:"error"});
    if (reply.ok && (await reply.text()) === identity) {
      openBrowser(url);
      return;
    }
  } catch { /* Another local service owns this port. */ }
  server.listen(++candidate, "127.0.0.1");
});
server.on("listening", () => {
  const url = "http://127.0.0.1:" + server.address().port + "/";
  console.log("Poly Piglet at " + url);
  if (launch) openBrowser(url);
});
server.listen(candidate, "127.0.0.1");
