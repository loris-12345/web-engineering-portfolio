#!/usr/bin/env node
/**
 * Updates or checks the cache-busting hashes (?v=) of the site's local
 * stylesheets and JavaScript modules.
 *
 *   node scripts/update-asset-hashes.mjs           update the hashes
 *   node scripts/update-asset-hashes.mjs --check   only check, write nothing
 *
 * A version is the first 8 hex characters of the referenced file's SHA-256
 * hash, e.g. css/base/tokens.css?v=17e48134.
 *
 * References are found in
 * - index.html: href/src attributes that point to a local .css or .js file
 *   (HTML comments are skipped),
 * - JavaScript files: relative static imports, `import ... from "./x.js"`,
 *   `import "./x.js"` and `export ... from "./x.js"` at the start of a line.
 *
 * A module's hash covers its own import paths, so the hash of a changed
 * service changes the module that imports it, which changes main.js, which
 * changes index.html. The script therefore walks the dependency graph
 * depth-first and hashes every file only after the files it references.
 *
 * Exit codes: 0 all hashes correct (or updated), 1 outdated hashes found in
 * --check mode, 2 error (missing file, circular import, unknown option).
 * Runs only as a development tool; the published site needs no build step.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// The site root is the parent of this script's folder, wherever it is run from.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENTRY = join(ROOT, "index.html");
const HASH_LENGTH = 8;

// Groups: 1 text before the quote, 2 quote, 3 path, 4 current version.
// The path is a local .css/.js file (no scheme, query or fragment),
// optionally followed by ?v=. A path with other query parameters does not
// match and stays untouched.
const VERSION = String.raw`(?:\?v=([\w-]*))?`;
const HTML_REFERENCE = new RegExp(
    String.raw`(\s(?:href|src)=)(["'])([^"'?#:\s]+\.(?:css|js))${VERSION}\2`,
    "g",
);
// Only relative specifiers ("./", "../"); a statement must start its line,
// which skips commented-out imports in JSDoc (" * import ...") and "//".
const JS_REFERENCE = new RegExp(
    String.raw`(^[ \t]*(?:import|export)\b[^;]*?\bfrom\s*|^[ \t]*import\s*)(["'])(\.{1,2}/[^"'?#:\s]+\.(?:css|js))${VERSION}\2`,
    "gm",
);
const HTML_COMMENT = /<!--[\s\S]*?-->/g;

class AssetError extends Error {}

const sha = (text) => createHash("sha256").update(text).digest("hex").slice(0, HASH_LENGTH);
const show = (file) => relative(ROOT, file).split(sep).join("/");

/** Character ranges of all HTML comments, so references inside them are skipped. */
function commentRanges(text) {
    return [...text.matchAll(HTML_COMMENT)].map((m) => [m.index, m.index + m[0].length]);
}

/**
 * Replaces every reference in a file's text by calling update(path, version)
 * and returns the new text. Paths are resolved relative to the file.
 */
function rewriteReferences(file, text, update) {
    const isHtml = file.endsWith(".html");
    const pattern = isHtml ? HTML_REFERENCE : JS_REFERENCE;
    const comments = isHtml ? commentRanges(text) : [];

    return text.replace(pattern, (match, prefix, quote, path, version, offset) => {
        const inComment = comments.some(([start, end]) => offset >= start && offset < end);
        if (inComment || path.startsWith("//")) {
            return match;
        }
        const target = resolve(dirname(file), path.startsWith("/") ? join(ROOT, path) : path);
        const hash = update(target, path, version);
        return `${prefix}${quote}${path}?v=${hash}${quote}`;
    });
}

/**
 * Computes the new text and hash of a file and of everything it references
 * (depth-first). Results are kept in `files`; `changes` lists every
 * reference whose version differs from the correct hash.
 */
function processFile(file, state, trail = []) {
    const known = state.files.get(file);
    if (known?.hash) {
        return known.hash;
    }
    if (known) {
        const cycle = [...trail.slice(trail.indexOf(file)), file].map(show).join(" -> ");
        throw new AssetError(`Zirkulärer Import: ${cycle}. Die Hashes dieser Dateien hängen voneinander ab und lassen sich nicht berechnen.`);
    }
    if (!existsSync(file)) {
        const from = trail.length ? ` (referenziert in ${show(trail.at(-1))})` : "";
        throw new AssetError(`Datei nicht gefunden: ${show(file)}${from}`);
    }

    const entry = { original: readFileSync(file, "utf8") };
    state.files.set(file, entry); // marks the file as "in progress" for cycle detection

    entry.text = rewriteReferences(file, entry.original, (target, path, version) => {
        const hash = processFile(target, state, [...trail, file]);
        if (version !== hash) {
            state.changes.push({ file, path, from: version, to: hash });
        }
        return hash;
    });
    entry.hash = sha(entry.text);
    state.order.push(file); // post-order: dependencies first, index.html last
    return entry.hash;
}

function main(args) {
    const unknown = args.filter((arg) => arg !== "--check");
    if (unknown.length) {
        throw new AssetError(`Unbekannte Option: ${unknown.join(" ")}. Erlaubt ist nur --check.`);
    }
    const check = args.includes("--check");

    const state = { files: new Map(), order: [], changes: [] };
    processFile(ENTRY, state);
    const referenced = state.order.length - 1;

    for (const { file, path, from, to } of state.changes) {
        const before = from === undefined ? "ohne ?v=" : `?v=${from || "(leer)"}`;
        console.log(`${show(file)}: ${path} ${before} -> ?v=${to}`);
    }

    if (!state.changes.length) {
        console.log(`Alle Hashes sind aktuell (${referenced} Dateien geprüft).`);
        return 0;
    }
    if (check) {
        console.error(`${state.changes.length} veraltete Hashes. Aktualisieren mit: node scripts/update-asset-hashes.mjs`);
        return 1;
    }

    // Everything was computed without errors: only now write, in dependency
    // order, so index.html is written last.
    const written = state.order.filter((file) => {
        const { original, text } = state.files.get(file);
        if (text !== original) {
            writeFileSync(file, text);
            return true;
        }
        return false;
    });
    console.log(`${state.changes.length} Hashes aktualisiert in: ${written.map(show).join(", ")}`);
    return 0;
}

try {
    process.exitCode = main(process.argv.slice(2));
} catch (error) {
    if (!(error instanceof AssetError)) {
        throw error;
    }
    console.error(`Fehler: ${error.message}`);
    process.exitCode = 2;
}
