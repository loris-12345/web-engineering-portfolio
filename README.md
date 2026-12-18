# Loris Yaw – Portfolio

Personal portfolio website for the Web Engineering module at the Bern
University of Applied Sciences (BFH): background, competencies and selected
projects on one responsive page.

**Live website: https://loris-12345.github.io/web-engineering-portfolio/**

## Features

- Responsive layout from small phones to large screens, collapsible mobile
  navigation, highlighting of the current section
- Work experience and education with expandable details about the Medtronic role
- Interactive SafeSteps route comparison with an enlarged map view,
  markers, zoom, playback and keyboard controls
- AareBuddies activity filter with illustrative meetups in the overview tab
- Keyboard-accessible tabs in native `<dialog>` elements for SafeSteps,
  AareBuddies, Social Cooking App and Portfolio Website
- Language shares in percentages or bytes for Portfolio and SafeSteps.
  The technology tabs of these two projects also show the last GitHub push.
- Expandable examples of professional and academic skills, with links
  to the corresponding project dialogs
- Light and dark themes follow the OS until a manual choice is made.
  When storage is available, `portfolio-theme` remembers that choice.
- A local illustration of Bern and a clock in the Europe/Zurich time zone
- The profile, skills, project summaries and goals work without JavaScript

## Technologies

HTML, inline SVG, CSS (custom properties, Grid, Flexbox) and JavaScript
(ES modules, no framework), hosted on GitHub Pages. Node.js, Playwright
and axe-core are used for development and testing only.

## Project Structure

```text
index.html     page content and project dialogs
assets/        local Bern skyline, map and fonts (only DM Sans is loaded)
licences/      SIL Open Font License texts for DM Sans and Caveat
css/           base (tokens), layout, components, profile, sections, SafeSteps, theme
js/            theme.js applies the theme before the first paint
               main.js starts the feature modules after HTML parsing
               github-api.js handles requests, validation and caching
scripts/       cache-busting hash script
tests/         hash script unit tests, Playwright browser tests (tests/e2e/)
```

## AI assistance

OpenAI Codex helped draft and revise text, generated HTML, CSS and JavaScript
for the layout and interactive demos, wrote and ran tests, and assisted with
debugging, documentation and deployment. An image generator produced the
Bern skyline. The published website makes no requests to AI services.

## Demo data

The SafeSteps demo compares two prepared walks in Bern. Travel times are
estimates and the traffic notes are fictional. It does not provide safety
advice or use geolocation. AareBuddies uses fictional events only.

The locally stored map was rendered from [OpenFreeMap](https://openfreemap.org/)
vector data using the [OpenMapTiles](https://openmaptiles.org/) schema.
Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/).

## GitHub API

The comparison and the two technology tabs use the GitHub REST API for
`loris-12345/web-engineering-portfolio` and `Gideon-py/safe-steps`.
The browser uses `fetch` to read repository metadata and language totals
from `/repos/{owner}/{repo}` and `/repos/{owner}/{repo}/languages`. Each chart
loads when it becomes visible or its dialog opens. The percentage is the
number of bytes GitHub reports for a language divided by the total reported
for that repository. The unit switch uses the same data. The SafeSteps chart
covers the whole team repository. These values describe code, not proficiency.

Both requests run without a token (60 requests per hour and IP). Answers
are validated, shown with `textContent` only and cached in `localStorage`
for 15 minutes. A memory cache takes over if storage is blocked.
Requests time out after 8 seconds. On failure, the page shows older cached
data when available and offers a retry for temporary errors.

## Development

From the repository root, start the included local server with Node.js.
It needs no package installation or build step.

```sh
node tests/e2e/static-server.mjs
```

Open http://127.0.0.1:4173/ in a browser. Stop the server with Ctrl+C.

The test dependencies require Node.js 22.12.0 or newer.

```sh
npm ci && npx playwright install   # dependencies and test browsers
npm test                           # unit tests and browser tests
npm run hashes                     # update the ?v= hashes after a change
```

Every CSS and JavaScript reference carries `?v=` plus the first 8 characters
of the file's SHA-256 hash, so browsers load a changed file immediately.
`npm run hashes:check` verifies them without changing files. The browser
tests mock the GitHub API. Chromium runs the full suite, including the API
and responsive layout tests. Firefox, WebKit and an emulated iPhone also
run the page, demo and accessibility tests. Accessibility checks include
keyboard navigation and automated axe-core rules through WCAG 2.2 AA.
The mobile browser tests use emulation. Physical devices and screen reader
output require separate manual checks.

Author: Loris Yaw · [GitHub](https://github.com/loris-12345)
