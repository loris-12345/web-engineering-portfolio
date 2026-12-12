/**
 * Hero network: its CSS animations only run while the hero is visible,
 * which saves CPU and battery once the visitor has scrolled on.
 * The class .is-paused sets animation-play-state: paused
 * (css/sections/hero.css).
 */
export function initHeroNetwork() {
    const network = document.querySelector(".hero__network");

    if (!network || !("IntersectionObserver" in window)) {
        return;
    }

    const observer = new IntersectionObserver(([entry]) => {
        network.classList.toggle("is-paused", !entry.isIntersecting);
    });

    observer.observe(network);
}
