const REDUCE = "(prefers-reduced-motion: reduce)";
const MAGNET = 10;

let motionAbort: AbortController | null = null;

const reduced = () => window.matchMedia(REDUCE).matches;

function bindMagnetic(signal: AbortSignal) {
	if (reduced()) return;
	document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
		let shown = "";
		const release = () => {
			shown = "";
			el.style.transform = "";
			el.classList.remove("is-magnet");
		};
		el.addEventListener(
			"pointerenter",
			(event) => {
				if (event.pointerType !== "touch") el.classList.add("is-magnet");
			},
			{ signal },
		);
		el.addEventListener(
			"pointermove",
			(event) => {
				if (event.pointerType === "touch") return;
				el.classList.add("is-magnet");
				const box = el.getBoundingClientRect();
				const dx = event.clientX - (box.left + box.width / 2);
				const dy = event.clientY - (box.top + box.height / 2);
				const x = Math.max(-MAGNET, Math.min(MAGNET, dx * 0.28));
				const y = Math.max(-MAGNET, Math.min(MAGNET, dy * 0.28));
				const next = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
				if (next === shown) return;
				shown = next;
				el.style.transform = next;
			},
			{ signal },
		);
		el.addEventListener("pointerleave", release, { signal });
		el.addEventListener("blur", release, { signal });
	});
}

function revealMotto() {
	const motto = document.querySelector<HTMLElement>(".motto");
	if (!motto) return;
	if (reduced()) {
		motto.classList.add("is-revealed");
		return;
	}
	motto.classList.remove("is-revealed");
	window.requestAnimationFrame(() => motto.classList.add("is-revealed"));
}

export function bindGardenMotion() {
	motionAbort?.abort();
	motionAbort = new AbortController();
	bindMagnetic(motionAbort.signal);
	revealMotto();
}
