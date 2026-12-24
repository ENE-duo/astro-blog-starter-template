export const THEME_KEY = "dwo-theme";

export const THEME_IDS = ["paper", "moss", "clay", "tide", "night"] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const THEMES: { id: ThemeId; label: string; swatch: string }[] = [
	{ id: "paper", label: "纸面", swatch: "#efe8dc" },
	{ id: "moss", label: "苔绿", swatch: "#7a8924" },
	{ id: "clay", label: "陶土", swatch: "#7b2e0b" },
	{ id: "tide", label: "潮汐", swatch: "#0b3e76" },
	{ id: "night", label: "夜黑", swatch: "#111111" },
];

const THEME_SET = new Set<string>(THEME_IDS);

export function isThemeId(value: string | null | undefined): value is ThemeId {
	return !!value && THEME_SET.has(value);
}

export function readStoredTheme(): ThemeId {
	try {
		const stored = localStorage.getItem(THEME_KEY);
		if (isThemeId(stored)) return stored;
	} catch {
		/* private mode */
	}
	return "paper";
}

export function applyTheme(theme: ThemeId) {
	const root = document.documentElement;
	root.setAttribute("data-theme", theme);
	root.style.colorScheme = theme === "night" ? "dark" : "light";
}

let themeSwitchTimer = 0;

function markThemeSwitch() {
	if (typeof window === "undefined") return;
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
	const root = document.documentElement;
	root.classList.add("theme-switching");
	window.clearTimeout(themeSwitchTimer);
	themeSwitchTimer = window.setTimeout(() => {
		themeSwitchTimer = 0;
		root.classList.remove("theme-switching");
	}, 240);
}

function refreshThemeAccents() {
	const zoneShell = document.querySelector<HTMLElement>("[data-zone-shell]");
	const zone = zoneShell?.dataset.activeZone;
	if (zoneShell && zone) zoneShell.style.setProperty("--zoneAccent", `var(--${zone}Accent)`);
	document.querySelector<HTMLElement>(".garden")?.style.setProperty("--zoneAccent", "var(--seedAccent)");
	const styles = getComputedStyle(document.documentElement);
	const token = zone ? `--${zone}Accent` : "--seedAccent";
	const tone = styles.getPropertyValue(token).trim();
	if (!tone) return;
	document.querySelectorAll<HTMLElement>(".axis-sap").forEach((sap) => {
		sap.style.setProperty("--sap-accent", tone);
	});
	document.querySelectorAll<HTMLElement>("[data-growth-axis]").forEach((axis) => {
		axis.style.setProperty("--activeAccent", tone);
	});
}

export function persistTheme(theme: ThemeId) {
	const previous = document.documentElement.getAttribute("data-theme");
	if (previous && previous !== theme) markThemeSwitch();
	applyTheme(theme);
	refreshThemeAccents();
	try {
		localStorage.setItem(THEME_KEY, theme);
	} catch {
		/* private mode */
	}
	document.querySelectorAll<HTMLElement>("[data-theme-picker]").forEach((picker) => {
		picker.dataset.current = theme;
		picker.querySelectorAll<HTMLButtonElement>("[data-theme-id]").forEach((btn) => {
			const on = btn.dataset.themeId === theme;
			btn.setAttribute("aria-pressed", on ? "true" : "false");
		});
	});
}

export function bootTheme() {
	applyTheme(readStoredTheme());
}

export function bindThemePickers() {
	bootTheme();
	document.querySelectorAll<HTMLElement>("[data-theme-picker]").forEach((picker) => {
		if (picker.dataset.bound === "1") return;
		picker.dataset.bound = "1";
		picker.addEventListener("click", (event) => {
			const btn = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-theme-id]");
			if (!btn || !picker.contains(btn)) return;
			const next = btn.dataset.themeId;
			if (isThemeId(next)) persistTheme(next);
		});
	});
	persistTheme(readStoredTheme());
}
