/**
 * Freeze the current viewport before View Transition capture.
 * Prevents long pages (Sprout) from visually jumping to top mid-navigate.
 */

export const lockGardenScroll = () => {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	if (root.classList.contains("is-garden-vt-lock")) return;
	const y = window.scrollY;
	root.style.setProperty("--garden-lock-top", `${-y}px`);
	root.dataset.gardenLockY = String(y);
	root.classList.add("is-garden-vt-lock");
};

export const unlockGardenScroll = () => {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	if (!root.classList.contains("is-garden-vt-lock")) return;
	root.classList.remove("is-garden-vt-lock");
	root.style.removeProperty("--garden-lock-top");
	delete root.dataset.gardenLockY;
	/* New page scroll is owned by Astro (usually top); do not restore old Y */
};
