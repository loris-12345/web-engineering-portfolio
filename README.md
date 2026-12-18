# Loris Yaw – Portfolio

Personal portfolio website for the Web Engineering module at the Bern
University of Applied Sciences (BFH): background, competencies and selected
projects on one responsive page.

**Live website: https://loris-12345.github.io/web-engineering-portfolio/**

## Features

- Responsive layout from small phones to large screens, collapsible mobile
  navigation, highlighting of the current section
- Interactive SafeSteps route comparison with markers, zoom, playback and keyboard controls
- AareBuddies activity filter with illustrative meetups in the overview tab
- Project dialogs with tabs (native `<dialog>`, keyboard accessible)
- Language breakdowns by percentage or bytes for Portfolio and SafeSteps,
  plus the last code update in each project dialog
- Expandable examples of professional and academic skills, with links
  to the corresponding project dialogs
- Light and dark themes follow the OS until a manual choice is made.
  When storage is available, `portfolio-theme` remembers that choice.
- A local illustration of Bern and a clock in the Europe/Zurich time zone
- The profile, skills, project summaries and goals work without JavaScript

## Technologies

HTML, CSS (custom properties, Grid, Flexbox) and JavaScript (ES modules, no
framework), hosted on GitHub Pages. Node.js and Playwright are used for
development and testing only.

## Project Structure

```text
index.html     page content and project dialogs
assets/        locally hosted illustrations and fonts
licences/      SIL Open Font License texts for DM Sans and Caveat
css/           base (tokens), layout, components, sections, SafeSteps, theme
js/            main.js starts one module per feature; github-api.js handles
               requests, validation and caching
scripts/       cache-busting hash script
tests/         hash script unit tests, Playwright browser tests (tests/e2e/)
```

The Bern skyline was created for this site with an image generator.

## Demo data

The SafeSteps demo compares two prepared walks in Bern. Travel times are
estimates and the traffic notes are fictional. It does not provide safety
advice or use geolocation. AareBuddies uses fictional events only.

The locally stored map was rendered from [OpenFreeMap](https://openfreemap.org/)
vector data using the [OpenMapTiles](https://openmaptiles.org/) schema.
Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
under the Open Database License (ODbL).

## GitHub API

The comparison under Projects and the project dialogs share public data
from `/repos/{owner}/{repo}` and `/repos/{owner}/{repo}/languages`. Each chart
loads when it becomes visible or its dialog opens. The percentage is the
number of bytes GitHub reports for a language divided by the total reported
for that repository. The unit switch uses the same data. The SafeSteps chart
covers the whole team repository. These values describe code, not proficiency.

Both requests run without a token (60 requests per hour and IP). Answers
are validated, shown with `textContent` only and cached in `localStorage`
for 15 minutes. Requests time out after 8 seconds; on errors the page shows
older cached data or explains the problem and offers a retry where it helps.

## Development

The site has no build step; any static web server works.

```sh
npm ci && npx playwright install   # dependencies and test browsers
npm test                           # unit tests and browser tests
npm run hashes                     # update the ?v= hashes after a change
```

Every CSS and JavaScript reference carries `?v=` plus the first 8 characters
of the file's SHA-256 hash, so browsers load a changed file immediately.
`npm run hashes:check` verifies them without changing files. The browser
tests mock the GitHub API; Chromium runs all of them, Firefox, WebKit and an
emulated iPhone run the page and accessibility tests.

Author: Loris Yaw · [GitHub](https://github.com/loris-12345)
