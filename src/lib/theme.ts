export const THEME_KEY = "dwo-theme";
export const INK_KEY = "dwo-ink";
export const FX_KEY = "dwo-fx";

export type InkMode = "plain" | "palette";
export type FxMode = "leaves" | "snow" | "off";

export const THEME_IDS = ["paper", "moss", "clay", "tide", "winter", "hearth", "night"] as const;
export const FX_MODES = ["leaves", "snow", "off"] as const;

const FX_LABEL: Record<FxMode, string> = {
	leaves: "落叶",
	snow: "雪",
	off: "静",
};

const FX_NEXT: Record<FxMode, FxMode> = {
	leaves: "snow",
	snow: "off",
	off: "leaves",
};

export type ThemeId = (typeof THEME_IDS)[number];

export const THEMES: { id: ThemeId; label: string; swatch: string }[] = [
	{ id: "paper", label: "纸面", swatch: "#efe8dc" },
	{ id: "moss", label: "苔藓", swatch: "#2a3518" },
	{ id: "clay", label: "陶土", swatch: "#7b2e0b" },
	{ id: "tide", label: "潮汐", swatch: "#0b3e76" },
	{ id: "winter", label: "冬雪", swatch: "#c2daf8" },
	{ id: "hearth", label: "炉边", swatch: "#d39858" },
	{ id: "night", label: "夜黑", swatch: "#111111" },
];

const FX_SET = new Set<string>(FX_MODES);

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
	root.style.colorScheme = theme === "night" || theme === "hearth" ? "dark" : "light";
}

export function readStoredInk(): InkMode {
	try {
		return localStorage.getItem(INK_KEY) === "palette" ? "palette" : "plain";
	} catch {
		return "plain";
	}
}

export function applyInk(mode: InkMode) {
	document.documentElement.setAttribute("data-ink", mode);
}

export function isFxMode(value: string | null | undefined): value is FxMode {
	return !!value && FX_SET.has(value);
}

export function readStoredFx(): FxMode {
	try {
		const stored = localStorage.getItem(FX_KEY);
		if (isFxMode(stored)) return stored;
	} catch {
		/* private mode */
	}
	return "leaves";
}

export function applyFx(mode: FxMode) {
	document.documentElement.setAttribute("data-fx", mode);
}

function syncFxToggles(mode: FxMode) {
	const label = FX_LABEL[mode];
	document.querySelectorAll<HTMLButtonElement>("[data-fx-toggle]").forEach((btn) => {
		const text = btn.querySelector("[data-fx-label]");
		if (text) text.textContent = label;
		btn.setAttribute("aria-label", `动画：${label}`);
		btn.dataset.fx = mode;
	});
}

function syncAmbientFx() {
	const host = window as Window & {
		__dwoLeaves?: { sync: () => void };
		__dwoSnow?: { sync: () => void };
	};
	host.__dwoLeaves?.sync();
	host.__dwoSnow?.sync();
}

export function persistFx(mode: FxMode) {
	applyFx(mode);
	try {
		localStorage.setItem(FX_KEY, mode);
	} catch {
		/* private mode */
	}
	syncFxToggles(mode);
	syncAmbientFx();
}

function syncInkToggles(mode: InkMode) {
	document.querySelectorAll<HTMLButtonElement>("[data-ink-toggle]").forEach((btn) => {
		btn.setAttribute("aria-pressed", mode === "palette" ? "true" : "false");
	});
}

export function persistInk(mode: InkMode) {
	const previous = document.documentElement.getAttribute("data-ink");
	if (previous && previous !== mode) markThemeSwitch();
	applyInk(mode);
	try {
		localStorage.setItem(INK_KEY, mode);
	} catch {
		/* private mode */
	}
	syncInkToggles(mode);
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

function syncThemeButtons(theme: ThemeId) {
	document.querySelectorAll<HTMLElement>("[data-theme-picker]").forEach((picker) => {
		picker.dataset.current = theme;
		picker.querySelectorAll<HTMLButtonElement>("[data-theme-id]").forEach((btn) => {
			const on = btn.dataset.themeId === theme;
			btn.setAttribute("aria-pressed", on ? "true" : "false");
		});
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
	syncThemeButtons(theme);
}

export function bootTheme() {
	const theme = readStoredTheme();
	const ink = readStoredInk();
	const fx = readStoredFx();
	applyTheme(theme);
	applyInk(ink);
	applyFx(fx);
	syncFxToggles(fx);
	syncInkToggles(ink);
	syncThemeButtons(theme);
	refreshThemeAccents();
}

export function bindThemePickers() {
	bootTheme();
	document.querySelectorAll<HTMLElement>("[data-theme-picker]").forEach((picker) => {
		if (picker.dataset.bound === "1") return;
		picker.dataset.bound = "1";
		picker.addEventListener("click", (event) => {
			const target = event.target as HTMLElement | null;
			const inkBtn = target?.closest<HTMLButtonElement>("[data-ink-toggle]");
			if (inkBtn && picker.contains(inkBtn)) {
				persistInk(document.documentElement.getAttribute("data-ink") === "palette" ? "plain" : "palette");
				return;
			}
			const fxBtn = target?.closest<HTMLButtonElement>("[data-fx-toggle]");
			if (fxBtn && picker.contains(fxBtn)) {
				const current = document.documentElement.getAttribute("data-fx");
				persistFx(FX_NEXT[isFxMode(current) ? current : "leaves"]);
				return;
			}
			const btn = target?.closest<HTMLButtonElement>("[data-theme-id]");
			if (!btn || !picker.contains(btn)) return;
			const next = btn.dataset.themeId;
			if (isThemeId(next)) persistTheme(next);
		});
	});
}
