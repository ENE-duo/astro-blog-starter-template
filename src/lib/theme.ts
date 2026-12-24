export const THEME_KEY = "dwo-theme";

export const THEME_IDS = ["paper", "moss", "clay", "tide", "night"] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const THEMES: { id: ThemeId; label: string; swatch: string }[] = [
	{ id: "paper", label: "纸面", swatch: "#efe8dc" },
	{ id: "moss", label: "苔绿", swatch: "#7d9a72" },
	{ id: "clay", label: "陶土", swatch: "#c4896a" },
	{ id: "tide", label: "潮汐", swatch: "#3d8fbf" },
	{ id: "night", label: "夜园", swatch: "#1c2420" },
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

export function persistTheme(theme: ThemeId) {
	applyTheme(theme);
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
