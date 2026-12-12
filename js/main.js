/**
 * Entry point, loaded with <script type="module"> in index.html.
 *
 * Module scripts are deferred and run in strict mode automatically: this
 * file executes once the HTML is parsed, so every element already exists.
 *
 * ?v= in the import paths is the first 8 characters of the module's
 * SHA-256 hash (the same scheme as the stylesheets): update it whenever a
 * module changes, so browsers never combine this file with an old cached
 * module. Each feature lives in its own module under js/modules/; a future
 * data source (e.g. a GitHub API service) gets its own folder js/services/
 * and is imported here the same way.
 */
import { initMobileNav, initActiveNavHighlighting } from "./modules/navigation.js?v=7828489b";
import { initProjectDialogs } from "./modules/project-dialogs.js?v=ae036943";
import { initTabs } from "./modules/tabs.js?v=0842e990";
import { initHeroNetwork } from "./modules/hero-network.js?v=b0d0d203";

initMobileNav();
initActiveNavHighlighting();
initProjectDialogs();
initTabs();
initHeroNetwork();
