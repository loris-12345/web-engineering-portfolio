/**
 * Minimal static file server for the browser tests. Python's http.server
 * drops connections when many browsers load the page in parallel, so the
 * tests use this one: correct MIME types (ES modules need a JavaScript
 * type), 404 for unknown paths, no caching.
 *
 * Usage: node tests/e2e/static-server.mjs [port]
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const PORT = Number(process.argv[2] ?? 4173);
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".ico": "image/x-icon" };

createServer(async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const file = normalize(join(ROOT, pathname.endsWith("/") ? `${pathname}index.html` : pathname));
    try {
        // Only files inside the repository, never dotfiles or node_modules.
        if (!file.startsWith(ROOT + sep) || file.includes(`${sep}.`) || file.includes(`${sep}node_modules${sep}`)) {
            throw new Error("forbidden");
        }
        const body = await readFile(file);
        response.writeHead(200, { "Content-Type": `${TYPES[extname(file)] ?? "application/octet-stream"}; charset=utf-8`, "Cache-Control": "no-store" });
        response.end(body);
    } catch {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Not found");
    }
}).listen(PORT, "127.0.0.1");
