const REDUCE = "(prefers-reduced-motion: reduce)";
const MAGNET = 10;

let motionAbort: AbortController | null = null;

const reduced = () => window.matchMedia(REDUCE).matches;

function springBack(el: HTMLElement) {
	el.style.transform = "";
}

function bindMagnetic(signal: AbortSignal) {
	if (reduced()) return;
	const nodes = document.querySelectorAll<HTMLElement>("[data-magnetic]");
	nodes.forEach((el) => {
		el.addEventListener(
			"pointermove",
			(event) => {
				if (!(event instanceof PointerEvent) || event.pointerType === "touch") return;
				const box = el.getBoundingClientRect();
				const dx = event.clientX - (box.left + box.width / 2);
				const dy = event.clientY - (box.top + box.height / 2);
				const x = Math.max(-MAGNET, Math.min(MAGNET, dx * 0.28));
				const y = Math.max(-MAGNET, Math.min(MAGNET, dy * 0.28));
				el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
			},
			{ signal },
		);
		el.addEventListener("pointerleave", () => springBack(el), { signal });
		el.addEventListener("blur", () => springBack(el), { signal });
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
