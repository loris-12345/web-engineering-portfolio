# web-engineering-portfolio
Personal portfolio developed as part of the  Web Engineering module at BFH.

## Cache busting (asset hashes)

Browsers keep stylesheets and scripts in their cache for a while (GitHub Pages
allows 10 minutes). Without a precaution, a visitor could get the new
`index.html` together with an old cached `project-dialog.css` or module.
Every local CSS and JavaScript reference therefore carries a version: the
first 8 hex characters of the file's SHA-256 hash.

```html
<link rel="stylesheet" href="css/base/tokens.css?v=17e48134">
```

When a file changes, its hash and therefore its URL change, and the browser
loads the new file. Unchanged files keep their URL and stay cached.

The hashes are maintained by a script (Node.js, no dependencies; only a
development tool, the published site has no build step):

```sh
node scripts/update-asset-hashes.mjs           # update all hashes
node scripts/update-asset-hashes.mjs --check   # only check, change nothing
node --test                                    # run the script's tests
```

`--check` exits with code 1 if a hash is outdated and 2 on an error (missing
file, circular import), so it can later run in a CI workflow. The script can
be run from any folder.

### Dependencies between JavaScript modules

The import paths are part of a module's content, so a changed file also
changes the hash of every file that imports it:

```text
index.html
├── css/**/*.css (16 stylesheets)
└── js/main.js
    ├── js/modules/navigation.js
    ├── js/modules/project-dialogs.js
    ├── js/modules/tabs.js
    ├── js/modules/hero-network.js
    └── js/modules/repository-insights.js
        ├── js/config/repositories.js
        └── js/services/github-api.js
```

A change in `github-api.js` updates `repository-insights.js`, then `main.js`,
then `index.html`. The script reads the references from `index.html` (HTML
comments are skipped) and from relative `import`/`export … from` statements,
follows them depth-first and hashes each file only after the files it
references. External URLs and references with other query parameters are
left unchanged.
