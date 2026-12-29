/**
 * VT direction + scroll lock + active-frame freeze.
 * — rail: Seed↔zone (axis morph + manifesto fade)
 * — up/down: zone↔zone (compositor cover slide)
 * Unlock ONLY after viewTransition.finished — never on after-swap.
 */

export type GardenVtDir = "up" | "down" | "rail";

const STACK = ["grow", "sprout", "root"] as const;
const GARDEN_ZONES = new Set<string>(["home", "grow", "sprout", "root"]);
const ACTIVE = "is-garden-vt-active";
/** If VT never finishes (cancelled click / hung nav), unstick freeze styles */
const FREEZE_FAILSAFE_MS = 6000;

let freezeFailsafe = 0;

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Run now, then once per swapped page. Initial `astro:page-load` waits for window load. */
export const onEachPage = (run: () => void) => {
	let body: HTMLElement | null = null;
	const once = () => {
		if (body === document.body) return;
		body = document.body;
		run();
	};
	once();
	document.addEventListener("astro:page-load", once);
};

export const easeOutCubic = (t: number) => 1 - (1 - clamp01(t)) ** 3;

/**
 * Map pathname → garden zone id.
 * Unknown routes return "other" (never pretend to be home — avoids false rail VT).
 */
export const zoneFromPath = (pathname: string): string => {
	if (!pathname || pathname === "/") return "home";
	const hit = pathname.match(/^\/(grow|sprout|root)\/?/i);
	return hit ? hit[1].toLowerCase() : "other";
};

/** Seed↔zone → rail; Grow→…→Seed stack → up/down. Unknown routes → null. */
export const gardenNavDir = (from: string, to: string): GardenVtDir | null => {
	if (!from || !to || from === to) return null;
	if (!GARDEN_ZONES.has(from) || !GARDEN_ZONES.has(to)) return null;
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

const armFreezeFailsafe = () => {
	if (typeof window === "undefined") return;
	if (freezeFailsafe) window.clearTimeout(freezeFailsafe);
	freezeFailsafe = window.setTimeout(() => {
		freezeFailsafe = 0;
		document.documentElement.classList.remove(ACTIVE);
	}, FREEZE_FAILSAFE_MS);
};

/** Freeze live filters/loops before VT capture — huge paint win. */
export const markGardenVtActive = () => {
	document.documentElement.classList.add(ACTIVE);
	armFreezeFailsafe();
};

export const clearGardenVtActive = () => {
	document.documentElement.classList.remove(ACTIVE);
	if (freezeFailsafe) {
		window.clearTimeout(freezeFailsafe);
		freezeFailsafe = 0;
	}
};

/**
 * Freeze viewport for VT capture.
 * Once locked, do NOT refresh Y — under position:fixed, scrollY reads 0 and
 * overwriting --garden-lock-top would flash the old page back to its top
 * (Sprout bottom → Root regression).
 */
export const lockGardenScroll = () => {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	if (root.classList.contains("is-garden-vt-lock")) return;
	const y = window.scrollY;
	root.style.setProperty("--garden-lock-top", `${-y}px`);
	root.classList.add("is-garden-vt-lock");
};

export const unlockGardenScroll = () => {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	if (!root.classList.contains("is-garden-vt-lock")) return;
	root.classList.remove("is-garden-vt-lock");
	root.style.removeProperty("--garden-lock-top");
};

/** Wall-clock decay matching legacy 28 units / 32ms (refresh-rate independent). */
export const CHARGE_DECAY_PER_MS = 28 / 32;

/** If client navigate hangs/rejects while still on stayPath, disarm UI locks. */
export const recoverStuckNavigation = (
	stayPath: string,
	isArmed: () => boolean,
	disarm: () => void,
) => {
	window.setTimeout(() => {
		if (!isArmed()) return;
		if (location.pathname !== stayPath) return;
		disarm();
		unlockGardenScroll();
		clearGardenVt();
		clearGardenVtActive();
	}, 8000);
};
