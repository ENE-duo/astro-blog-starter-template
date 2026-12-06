/**
 * Charge-bar botanical growth: progress 0–1 → staggered stroke growth in 3 layers.
 *   L1 0.00–0.35 · L2 0.35–0.75 · L3 0.75–1.00 (hairs, nodes, riso offset)
 * A spring follows the target so release retracts roots with a little elasticity.
 * Lengths are measured once per variant; frames only write dashoffset/opacity.
 */
import { clamp01 } from "./garden-vt";

export type BotanicalKey = "root" | "sprout" | "grow";

export type BotanicalController = {
	updateProgress: (progress: number, transitionKey: BotanicalKey) => void;
	reset: () => void;
	destroy: () => void;
};

const BANDS: ReadonlyArray<readonly [number, number]> = [
	[0, 0.35],
	[0.35, 0.75],
	[0.75, 1],
];
/** Within a layer, later strokes start later — spread of start offsets. */
const STAGGER = 0.45;
const STIFFNESS = 0.16;
const DAMPING = 0.68;
const SETTLE = 0.0008;

type Stroke = { el: SVGGeometryElement; len: number; layer: number; delay: number };
type Node = { el: SVGElement; at: number };
type Variant = { g: SVGGElement; strokes: Stroke[]; nodes: Node[]; riso: SVGElement | null };

const band = (p: number, layer: number) => {
	const [a, b] = BANDS[layer - 1];
	return clamp01((p - a) / (b - a));
};

const measure = (g: SVGGElement): Variant => {
	const strokes: Stroke[] = [];
	for (const layer of [1, 2, 3]) {
		const els = [...g.querySelectorAll<SVGGeometryElement>(`[data-layer="${layer}"]`)];
		els.forEach((el, i) => {
			const len = el.getTotalLength();
			el.style.strokeDasharray = `${len} ${len}`;
			el.style.strokeDashoffset = `${len}`;
			strokes.push({ el, len, layer, delay: els.length > 1 ? (i / (els.length - 1)) * STAGGER : 0 });
		});
	}
	const nodeEls = [...g.querySelectorAll<SVGElement>("[data-node]")];
	const nodes = nodeEls.map((el, i) => ({ el, at: 0.1 + (i / Math.max(1, nodeEls.length)) * 0.75 }));
	return { g, strokes, nodes, riso: g.querySelector<SVGElement>("[data-riso]") };
};

export const createBotanical = (svg: SVGSVGElement): BotanicalController => {
	const halo = svg.querySelector<SVGElement>("[data-halo]");
	const variants = new Map<BotanicalKey, Variant>();
	let active: Variant | null = null;
	let target = 0;
	let shown = 0;
	let velocity = 0;
	let raf = 0;
	let lastTs = 0;

	const select = (key: BotanicalKey) => {
		let v = variants.get(key);
		if (!v) {
			const g = svg.querySelector<SVGGElement>(`[data-variant="${key}"]`);
			if (!g) return null;
			v = measure(g);
			variants.set(key, v);
		}
		if (active !== v) {
			active?.g.setAttribute("visibility", "hidden");
			v.g.removeAttribute("visibility");
			active = v;
		}
		return v;
	};

	const paint = (p: number) => {
		if (!active) return;
		const sub = [band(p, 1), band(p, 2), band(p, 3)];
		for (const s of active.strokes) {
			const t = clamp01((sub[s.layer - 1] - s.delay) / (1 - STAGGER));
			s.el.style.strokeDashoffset = `${s.len * (1 - t)}`;
		}
		const p3 = sub[2];
		for (const n of active.nodes) {
			const t = clamp01((p3 - n.at) / 0.18);
			n.el.style.opacity = `${t}`;
			n.el.style.transform = `scale(${0.4 + 0.6 * t})`;
		}
		if (active.riso) active.riso.style.opacity = `${0.15 * p3}`;
		if (halo) halo.style.opacity = `${Math.min(1, p * 2.5)}`;
		svg.style.opacity = p > 0.004 ? "1" : "0";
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

	return {
		updateProgress(progress, transitionKey) {
			if (!select(transitionKey)) return;
			target = clamp01(progress);
			if (!raf) {
				lastTs = performance.now();
				raf = window.requestAnimationFrame(tick);
			}
		},
		reset() {
			if (raf) window.cancelAnimationFrame(raf);
			raf = 0;
			target = shown = velocity = 0;
			paint(0);
		},
		destroy() {
			if (raf) window.cancelAnimationFrame(raf);
			raf = 0;
			variants.clear();
			active = null;
		},
	};
};
