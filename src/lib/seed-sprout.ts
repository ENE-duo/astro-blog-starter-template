/**
 * Seed sprout: charge progress 0–1 grows roots, stem and leaves out of the axis seed.
 *   0.00–0.25 swell (seed stretches + tremble) · 0.25–0.65 roots & stem draw ·
 *   0.65–1.00 leaves unfold and tint grey → sprout green
 * A spring follows the target so release retracts everything with a little elasticity.
 * Lengths are measured once; frames only write dashoffset/opacity and a few CSS variables
 * on the host (--seed-swell, --seed-tremble, --leaf-open, --sprout-pct).
 */
import { clamp01, easeOutCubic } from "./garden-vt";

export type SeedSproutController = {
	updateProgress: (progress: number) => void;
	/** Full-charge bounce (CSS animation on the host). */
	pop: () => void;
	reset: () => void;
	destroy: () => void;
};

const SWELL_END = 0.25;
const GROW: readonly [number, number] = [0.25, 0.65];
const LEAVES: readonly [number, number] = [0.65, 1];
/** Within a layer, later strokes start later — spread of start offsets. */
const STAGGER = 0.4;
/** Seed stretch at full swell (scaleY on the pre-rotation long axis) and tremble amplitude. */
const SWELL_MAX = 0.1;
const TREMBLE_DEG = 1.4;
const STIFFNESS = 0.16;
const DAMPING = 0.68;
const SETTLE = 0.0008;

const span = (p: number, [a, b]: readonly [number, number]) => clamp01((p - a) / (b - a));

export const createSeedSprout = (host: HTMLElement): SeedSproutController | null => {
	const svg = host.querySelector<SVGSVGElement>("[data-sprout]");
	if (!svg) return null;

	// layer 1: roots + stem (draw over GROW) · layer 2: fibrils (draw in the back half of GROW)
	const strokes = ["1", "2"].flatMap((layer) => {
		const els = [...svg.querySelectorAll<SVGGeometryElement>(`[data-layer="${layer}"]`)];
		return els.map((el, i) => {
			const len = el.getTotalLength();
			el.style.strokeDasharray = `${len} ${len}`;
			el.style.strokeDashoffset = `${len}`;
			return { el, len, layer, delay: els.length > 1 ? (i / (els.length - 1)) * STAGGER : 0 };
		});
	});

	let target = 0;
	let shown = 0;
	let velocity = 0;
	let raf = 0;
	let lastTs = 0;

	const paint = (p: number) => {
		const grow = span(p, GROW);
		for (const s of strokes) {
			const base = s.layer === "2" ? clamp01((grow - 0.4) / 0.6) : grow;
			const t = clamp01((base - s.delay) / (1 - STAGGER));
			s.el.style.strokeDashoffset = `${s.len * (1 - t)}`;
		}

		const swell = easeOutCubic(p / SWELL_END);
		const leaves = easeOutCubic(span(p, LEAVES));
		host.style.setProperty("--seed-swell", `${1 + SWELL_MAX * swell}`);
		// Tremble lives in the swell phase only: sin of progress keeps it deterministic, fades once roots start
		host.style.setProperty("--seed-tremble", `${Math.sin(p * 90) * TREMBLE_DEG * swell * (1 - grow)}deg`);
		host.style.setProperty("--leaf-open", `${leaves}`);
		host.style.setProperty("--sprout-pct", `${(leaves * 100).toFixed(1)}%`);
		svg.style.opacity = p > GROW[0] ? "1" : "0";
	};

	const tick = (now: number) => {
		const dt = Math.min(3, Math.max(0.5, (now - lastTs) / 16.67));
		lastTs = now;
		velocity = (velocity + (target - shown) * STIFFNESS * dt) * DAMPING ** dt;
		shown += velocity * dt;
		if (Math.abs(target - shown) < SETTLE && Math.abs(velocity) < SETTLE) {
			shown = target;
			velocity = 0;
			raf = 0;
		} else {
			raf = window.requestAnimationFrame(tick);
		}
		paint(clamp01(shown));
	};

	const stop = () => {
		if (raf) window.cancelAnimationFrame(raf);
		raf = 0;
	};

	paint(0);
	return {
		updateProgress(progress) {
			target = clamp01(progress);
			if (!raf) {
				lastTs = performance.now();
				raf = window.requestAnimationFrame(tick);
			}
		},
		pop() {
			host.classList.remove("is-pop");
			void host.offsetWidth; // restart the CSS animation
			host.classList.add("is-pop");
		},
		reset() {
			stop();
			target = shown = velocity = 0;
			host.classList.remove("is-pop");
			paint(0);
		},
		destroy: stop,
	};
};
