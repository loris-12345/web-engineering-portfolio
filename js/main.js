/**
 * Entry point, loaded with <script type="module"> in index.html. Module
 * scripts run after the HTML is parsed, so every element already exists.
 * Each imported file handles one feature of the page.
 *
 * ?v= is the start of each file's SHA-256 hash, so browsers never combine
 * this file with an old cached module (update with: npm run hashes).
 */
import { initMobileNav, initActiveNavHighlighting } from "./navigation.js?v=bbd2cc37";
import { initProjectDialogs } from "./project-dialogs.js?v=d192295a";
import { initTabs } from "./tabs.js?v=0842e990";
import { initHeroNetwork } from "./hero-network.js?v=1074f429";
import { initRepositoryInsights } from "./repository-insights.js?v=41595e03";

initMobileNav();
initActiveNavHighlighting();
initProjectDialogs();
initTabs();
initHeroNetwork();
initRepositoryInsights();
