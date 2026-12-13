// Starts the Beach, Please! and NIBIRU apps and the admin panel on this computer. Needs only Node.js 20 or newer; nothing to install, no internet.
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (Number(process.versions.node.split(".")[0]) < 20) { console.error(`This needs Node.js 20 or newer (you have ${process.versions.node}). Get it from nodejs.org.`); process.exit(1); }
const here = path.dirname(fileURLToPath(import.meta.url));
process.chdir(path.join(here, "admin")); // safety reports are kept in admin/data
const { middlewares } = await import("./admin/reports.mjs");
const { beacons } = await import("./admin/beacons.mjs"); // the meetup lights
middlewares.unshift(beacons);
const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".json": "application/json", ".ico": "image/x-icon",
  ".mp4": "video/mp4", ".glb": "model/gltf-binary", ".bin": "application/octet-stream", ".wasm": "application/wasm" };

function files(root, index) {
  return (req, res) => {
    let file;
    try { file = path.join(root, decodeURIComponent((req.url ?? "/").split("?")[0])); } catch { res.writeHead(400).end(); return; }
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    try { if (statSync(file).isDirectory()) file = path.join(file, index); statSync(file); } catch { res.writeHead(404).end("Not found"); return; }
    const type = TYPE[path.extname(file)] ?? "application/octet-stream", size = statSync(file).size;
    // byte ranges: Safari plays the onboarding videos only when the server answers them
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
    if (m && (m[1] || m[2])) {
      let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
      if (start >= size || start > end) { res.writeHead(416, { "content-range": `bytes */${size}` }).end(); return; }
      res.writeHead(206, { "content-type": type, "content-length": end - start + 1, "content-range": `bytes ${start}-${end}/${size}`, "accept-ranges": "bytes", "cache-control": "no-cache" });
      if (req.method === "HEAD") res.end(); else createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { "content-type": type, "content-length": size, "accept-ranges": "bytes", "cache-control": "no-cache" });
    if (req.method === "HEAD") res.end(); else createReadStream(file).pipe(res);
  };
}
function serve(port, handler) {
  return new Promise((ok) => {
    const s = createServer(handler);
    s.on("error", (e) => { console.error(e.code === "EADDRINUSE" ? `\nPort ${port} is already in use. The apps may already be running: close the other window, then start again.` : e.message); process.exit(1); });
    s.listen(port, "127.0.0.1", ok);
  });
}
const appSite = files(path.join(here, "app"), "banda.html");
const site = files(path.join(here, "admin", "site"), "index.html");
const admin = (req, res) => { let i = 0; const next = () => (i < middlewares.length ? middlewares[i++](req, res, next) : site(req, res)); next(); };
await serve(5190, (req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0];
  if (urlPath === "/admin" || urlPath === "/admin/") { req.url = "/index.html"; return site(req, res); }
  if (urlPath.startsWith("/live/") || urlPath.startsWith("/assets/") || urlPath.startsWith("/cv/") || urlPath.startsWith("/fonts/") || urlPath === "/brand/bp-logo.webp") return admin(req, res);
  return appSite(req, res);
});
await serve(5180, admin);

const links = [["Beach, Please! app", "http://localhost:5190/"], ["NIBIRU app", "http://localhost:5190/?app=nibiru"], ["Beach, Please! admin panel", "http://localhost:5180/#/bp/vision"], ["NIBIRU admin panel", "http://localhost:5180/#/nb/vision"]];
console.log("\nBeach, Please! and NIBIRU are running. Keep this window open.\n\n" + links.map(([n, u]) => `  ${n.padEnd(28)}${u}`).join("\n") + "\n\nTo stop it, press Ctrl+C or close this window.\n");
if (!process.argv.includes("--no-open")) for (const [, u] of [links[0], links[2]]) {
  const [cmd, args] = process.platform === "darwin" ? ["open", [u]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", u]] : ["xdg-open", [u]];
  spawn(cmd, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}
