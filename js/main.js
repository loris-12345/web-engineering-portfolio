/**
 * Entry point, loaded with <script type="module"> in index.html. Module
 * scripts run after the HTML is parsed, so every element already exists.
 * Each imported file handles one feature of the page.
 *
 * ?v= is the start of each file's SHA-256 hash, so browsers never combine
 * this file with an old cached module (update with: npm run hashes).
 */
import { initMobileNav, initActiveNavHighlighting } from "./navigation.js?v=1b0021f2";
import { initProjectDialogs } from "./project-dialogs.js?v=7567bc0c";
import { initTabs } from "./tabs.js?v=0842e990";
import { initProfile } from "./profile.js?v=c2f41d3e";
import { initRepositoryInsights } from "./repository-insights.js?v=8fce84cc";

import { initSafeSteps } from "./safesteps.js?v=0b50af34";
import { initAareBuddies } from "./aarebuddies.js?v=d6e286ac";

initMobileNav();
initActiveNavHighlighting();
initProjectDialogs();
initTabs();
initProfile();
initRepositoryInsights();

initAareBuddies();
initSafeSteps();
