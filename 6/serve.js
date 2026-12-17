const { createServer } = require("node:http");
const { createReadStream, statSync } = require("node:fs");
const { resolve, extname, sep } = require("node:path");

const port = Number(process.argv[2] || 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".jpg": "image/jpeg"
};

createServer((request, response) => {
  if (!["GET", "HEAD"].includes(request.method)) {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  try {
    const url = new URL(request.url, "http://127.0.0.1");
    const name = decodeURIComponent(url.pathname).slice(1) || "index.html";
    const file = resolve(__dirname, name);
    const extension = extname(file);
    const isPage = /^[a-z-]+\.html$/.test(name);
    const isAsset = /^(css|js|assets)\/[a-z0-9./-]+$/i.test(name);
    if ((!isPage && !isAsset) || !types[extension] || !file.startsWith(__dirname + sep) || !statSync(file).isFile()) {
      response.writeHead(404).end("Not found");
      return;
    }
    response.writeHead(200, { "Content-Type": types[extension], "Cache-Control": "no-cache" });
    if (request.method === "HEAD") response.end();
    else createReadStream(file).on("error", () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port + "/"));
