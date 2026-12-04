/**
 * VT direction + scroll lock + active-frame freeze.
 * — rail: Seed↔zone (axis morph + manifesto fade)
 * — up/down: zone↔zone (compositor cover slide)
 * Unlock ONLY after viewTransition.finished — never on after-swap.
 */

export type GardenVtDir = "up" | "down" | "rail";

const STACK = ["grow", "sprout", "root"] as const;
const ACTIVE = "is-garden-vt-active";

export const zoneFromPath = (pathname: string): string => {
	if (!pathname || pathname === "/") return "home";
	const hit = pathname.match(/^\/(grow|sprout|root)\/?/i);
	return hit ? hit[1].toLowerCase() : "home";
};

/** Seed↔zone → rail; Grow→…→Seed stack → up/down. */
export const gardenNavDir = (from: string, to: string): GardenVtDir | null => {
	if (!from || !to || from === to) return null;
	if (from === "home" || to === "home") return "rail";
	const order = [...STACK, "home"] as const;
	const fi = (order as readonly string[]).indexOf(from);
	const ti = (order as readonly string[]).indexOf(to);
	if (fi < 0 || ti < 0) return null;
	return ti > fi ? "down" : "up";
};

export const setGardenVt = (dir: GardenVtDir | null) => {
	if (dir) document.documentElement.dataset.gardenVt = dir;
	else delete document.documentElement.dataset.gardenVt;
};

export const clearGardenVt = () => setGardenVt(null);

/** Freeze live filters/loops before VT capture — huge paint win. */
export const markGardenVtActive = () => {
	document.documentElement.classList.add(ACTIVE);
};

export const clearGardenVtActive = () => {
	document.documentElement.classList.remove(ACTIVE);
};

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
};
