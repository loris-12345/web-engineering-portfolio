/**
 * Entry point, loaded with <script type="module"> in index.html.
 *
 * Module scripts are deferred and run in strict mode automatically: this
 * file executes once the HTML is parsed, so every element already exists.
 *
 * ?v= in the import paths is the first 8 characters of the module's
 * SHA-256 hash (the same scheme as the stylesheets), so browsers never
 * combine this file with an old cached module. The hashes are updated by
 * node scripts/update-asset-hashes.mjs (see README). Each feature lives in
 * its own module under js/modules/; data sources live in js/services/ and
 * are imported by the modules that use them.
 */
import { initMobileNav, initActiveNavHighlighting } from "./modules/navigation.js?v=7828489b";
import { initProjectDialogs } from "./modules/project-dialogs.js?v=f95ac3c5";
import { initTabs } from "./modules/tabs.js?v=0842e990";
import { initHeroNetwork } from "./modules/hero-network.js?v=b0d0d203";
import { initRepositoryInsights } from "./modules/repository-insights.js?v=b6f26875";

initMobileNav();
initActiveNavHighlighting();
initProjectDialogs();
initTabs();
initHeroNetwork();
initRepositoryInsights();
