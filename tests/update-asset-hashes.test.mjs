/**
 * Tests for scripts/update-asset-hashes.mjs. Run with: node --test
 *
 * Every test works on a temporary copy of the site (index.html, css/, js/,
 * scripts/) and runs the copied script from a different working directory,
 * so the repository itself is never modified.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Copies the site into a temporary folder that is removed after the test. */
function copySite(t) {
    const dir = mkdtempSync(join(tmpdir(), "asset-hashes-"));
    for (const entry of ["index.html", "css", "js", "scripts"]) {
        cpSync(join(REPO, entry), join(dir, entry), { recursive: true });
    }
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    return dir;
}

/** Runs the copied script from the system temp folder; returns code and output. */
function run(dir, ...args) {
    try {
        const stdout = execFileSync(process.execPath, [join(dir, "scripts/update-asset-hashes.mjs"), ...args], {
            cwd: tmpdir(),
            encoding: "utf8",
            stdio: "pipe",
        });
        return { code: 0, output: stdout };
    } catch (error) {
        return { code: error.status, output: error.stdout + error.stderr };
    }
}

/** Contents of all files of the copy, keyed by relative path. */
function snapshot(dir) {
    const files = {};
    const walk = (folder) => {
        for (const name of readdirSync(folder)) {
            const path = join(folder, name);
            if (statSync(path).isDirectory()) {
                walk(path);
            } else {
                files[relative(dir, path)] = readFileSync(path, "utf8");
            }
        }
    };
    walk(dir);
    return files;
}

const changedFiles = (before, after) => Object.keys(after).filter((file) => before[file] !== after[file]).sort();
const hashOf = (dir, file) => createHash("sha256").update(readFileSync(join(dir, file))).digest("hex").slice(0, 8);
const read = (dir, file) => readFileSync(join(dir, file), "utf8");

test("all hashes of the current site are correct", (t) => {
    const dir = copySite(t);
    const result = run(dir, "--check");
    assert.equal(result.code, 0, result.output);
    // Count all local stylesheets and modules independently of the import graph.
    // Adding a new demo should keep the test meaningful even with more files.
    const assets = Object.keys(snapshot(dir)).filter((path) => /\.(css|js)$/.test(path));
    assert.equal(result.output.trim(), `Alle Hashes sind aktuell (${assets.length} Dateien geprüft).`);
});

test("a changed stylesheet updates only its line in index.html", (t) => {
    const dir = copySite(t);
    appendFileSync(join(dir, "css/sections.css"), "\n/* changed */\n");
    const before = snapshot(dir);

    assert.equal(run(dir).code, 0);

    const after = snapshot(dir);
    assert.deepEqual(changedFiles(before, after), ["index.html"]);
    assert.ok(after["index.html"].includes(`css/sections.css?v=${hashOf(dir, "css/sections.css")}"`));
    const oldLines = before["index.html"].split("\n");
    assert.equal(after["index.html"].split("\n").filter((line, i) => line !== oldLines[i]).length, 1);
});

test("a changed nested module updates the import chain; check mode writes nothing; a second run changes nothing", (t) => {
    const dir = copySite(t);
    appendFileSync(join(dir, "js/github-api.js"), "\n// changed\n");
    const before = snapshot(dir);

    assert.equal(run(dir, "--check").code, 1);
    assert.deepEqual(snapshot(dir), before);

    const result = run(dir);
    assert.equal(result.code, 0, result.output);
    // written along the dependencies, index.html last
    assert.match(result.output, /aktualisiert in: js\/repository-insights\.js, js\/main\.js, index\.html$/m);
    const after = snapshot(dir);
    assert.deepEqual(changedFiles(before, after), ["index.html", "js/main.js", "js/repository-insights.js"]);
    assert.ok(after["js/repository-insights.js"].includes(`./github-api.js?v=${hashOf(dir, "js/github-api.js")}"`));
    assert.ok(after["js/main.js"].includes(`./repository-insights.js?v=${hashOf(dir, "js/repository-insights.js")}"`));
    assert.ok(after["index.html"].includes(`js/main.js?v=${hashOf(dir, "js/main.js")}"`));

    assert.match(run(dir).output, /Alle Hashes sind aktuell/);
    assert.deepEqual(snapshot(dir), after);
});

test("a wrong or missing version is reported and corrected", (t) => {
    const dir = copySite(t);
    const correct = read(dir, "index.html");
    writeFileSync(
        join(dir, "index.html"),
        correct.replace(/base\.css\?v=\w+/, "base.css?v=deadbeef").replace(/layout\.css\?v=\w+/, "layout.css"),
    );

    const check = run(dir, "--check");
    assert.equal(check.code, 1);
    assert.match(check.output, /base\.css \?v=deadbeef ->/);
    assert.match(check.output, /layout\.css ohne \?v= ->/);

    assert.equal(run(dir).code, 0);
    assert.equal(read(dir, "index.html"), correct);
});

test("a missing file or a circular import stops the script without writing", (t) => {
    const dir = copySite(t);
    appendFileSync(join(dir, "css/sections.css"), "\n/* changed */\n");
    rmSync(join(dir, "js/tabs.js"));
    let before = snapshot(dir);

    let result = run(dir);
    assert.equal(result.code, 2);
    assert.match(result.output, /Datei nicht gefunden: js\/tabs\.js \(referenziert in js\/main\.js\)/);
    assert.deepEqual(snapshot(dir), before);

    cpSync(join(REPO, "js/tabs.js"), join(dir, "js/tabs.js"));
    appendFileSync(join(dir, "js/github-api.js"), '\nimport "./main.js?v=00000000";\n');
    before = snapshot(dir);

    result = run(dir);
    assert.equal(result.code, 2);
    assert.match(result.output, /Zirkulärer Import: js\/main\.js -> js\/repository-insights\.js -> js\/github-api\.js -> js\/main\.js/);
    assert.deepEqual(snapshot(dir), before);
});

test("comments, external URLs and other parameters stay untouched", (t) => {
    const dir = copySite(t);
    const extra = [
        '<!-- <link rel="stylesheet" href="css/old.css?v=11111111"> -->',
        '<script src="https://cdn.example.com/lib.js?v=22222222"></script>',
        '<script src="//cdn.example.com/lib.js"></script>',
        '<link rel="stylesheet" href="css/base.css?media=print">',
        "</head>",
    ].join("\n");
    writeFileSync(join(dir, "index.html"), read(dir, "index.html").replace("</head>", extra));
    appendFileSync(join(dir, "js/main.js"), '\n/* import "./old.js?v=33333333"; */\n// import "./old.js";\n');
    // the hash of main.js changed, so update once, then nothing may change
    assert.equal(run(dir).code, 0);
    const before = snapshot(dir);

    assert.equal(run(dir, "--check").code, 0);
    for (const line of extra.split("\n")) {
        assert.ok(before["index.html"].includes(line), line);
    }
});

test("an unknown option is rejected", (t) => {
    const dir = copySite(t);
    const result = run(dir, "--chek");
    assert.equal(result.code, 2);
    assert.match(result.output, /Unbekannte Option: --chek/);
});
