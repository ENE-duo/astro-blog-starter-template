/**
 * Nintendo-ish UI chirps for overscroll charge (Web Audio, no assets).
 * Pull ticks rise in pitch with progress; full charge plays a short confirm.
 */

let ctx: AudioContext | null = null;
let lastTickAt = 0;
let lastTickRatio = -1;
let muted = false;

const ensureCtx = () => {
	if (typeof window === "undefined") return null;
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		muted = true;
		return null;
	}
	if (!ctx) {
		const AC =
			window.AudioContext ||
			(window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
		ctx = new AC();
	}
	if (ctx.state === "suspended") void ctx.resume();
	return ctx;
};

const tone = (
	audio: AudioContext,
	{
		freq,
		duration,
		type = "square",
		gain = 0.04,
		slideTo,
		when = 0,
	}: {
		freq: number;
		duration: number;
		type?: OscillatorType;
		gain?: number;
		slideTo?: number;
		when?: number;
	},
) => {
	const t0 = audio.currentTime + when;
	const osc = audio.createOscillator();
	const amp = audio.createGain();
	osc.type = type;
	osc.frequency.setValueAtTime(freq, t0);
	if (slideTo != null) {
		osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + duration);
	}
	amp.gain.setValueAtTime(0.0001, t0);
	amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
	amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
	osc.connect(amp);
	amp.connect(audio.destination);
	osc.start(t0);
	osc.stop(t0 + duration + 0.02);
};

/** Soft stepped blip while damping — pitch climbs with charge ratio */
export const playChargeTick = (ratio: number) => {
	if (muted) return;
	const audio = ensureCtx();
	if (!audio) return;

	const r = Math.min(1, Math.max(0, ratio));
	const now = performance.now();
	const step = Math.floor(r * 12);
	if (step === Math.floor(lastTickRatio * 12) && now - lastTickAt < 55) return;
	if (now - lastTickAt < 42) return;
	lastTickAt = now;
	lastTickRatio = r;

	const base = 220 + r * 420;
	tone(audio, {
		freq: base,
		slideTo: base * 1.06,
		duration: 0.055,
		type: "square",
		gain: (0.028 + r * 0.018) * 1.15,
	});
};

/** Short Nintendo-like confirm when charge completes */
export const playChargeConfirm = () => {
	if (muted) return;
	const audio = ensureCtx();
	if (!audio) return;
	lastTickRatio = -1;

	tone(audio, { freq: 660, duration: 0.07, type: "square", gain: 0.045 });
	tone(audio, { freq: 880, duration: 0.1, type: "square", gain: 0.038, when: 0.055 });
	tone(audio, {
		freq: 1174.66,
		slideTo: 1318.5,
		duration: 0.14,
		type: "triangle",
		gain: 0.032,
		when: 0.11,
	});
};

export const resetChargeSfx = () => {
	lastTickRatio = -1;
};
