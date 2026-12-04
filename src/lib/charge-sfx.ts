/**
 * Garden charge SFX (Web Audio, no assets).
 * Pull: Nintendo-ish rising ticks.
 * Confirm: sunny “break soil → grow toward light” motif.
 */

let ctx: AudioContext | null = null;
let lastTickAt = 0;
let lastTickRatio = -1;
let muted = false;

const VOL = 1.15;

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
		type = "sine",
		gain = 0.04,
		slideTo,
		when = 0,
		attack = 0.02,
	}: {
		freq: number;
		duration: number;
		type?: OscillatorType;
		gain?: number;
		slideTo?: number;
		when?: number;
		attack?: number;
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
	amp.gain.exponentialRampToValueAtTime(gain, t0 + attack);
	amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
	osc.connect(amp);
	amp.connect(audio.destination);
	osc.start(t0);
	osc.stop(t0 + duration + 0.04);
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
		slideTo: base * 1.05,
		duration: 0.055,
		type: "square",
		gain: (0.028 + r * 0.018) * VOL,
		attack: 0.01,
	});
};

/**
 * Sunny growth confirm:
 * soft soil push → rising major sparkle → warm light sustain.
 * Bright, gentle, no noise boom / no eerie fall.
 */
export const playChargeConfirm = () => {
	if (muted) return;
	const audio = ensureCtx();
	if (!audio) return;
	lastTickRatio = -1;

	/* 1) Soft “push through soil” — warm low pad, slight lift */
	tone(audio, {
		freq: 196,
		slideTo: 220,
		duration: 0.35,
		type: "sine",
		gain: 0.03,
		when: 0,
		attack: 0.05,
	});
	tone(audio, {
		freq: 293.66,
		slideTo: 329.63,
		duration: 0.28,
		type: "triangle",
		gain: 0.022,
		when: 0.06,
		attack: 0.04,
	});

	/* 2) Sprout climb — major pentatonic, sunny & clear */
	const climb = [
		{ f: 392.0, t: 0.18, g: 0.032 }, /* G */
		{ f: 440.0, t: 0.3, g: 0.034 }, /* A */
		{ f: 523.25, t: 0.42, g: 0.036 }, /* C */
		{ f: 587.33, t: 0.54, g: 0.034 }, /* D */
		{ f: 659.25, t: 0.66, g: 0.032 }, /* E */
		{ f: 783.99, t: 0.8, g: 0.03 }, /* G′ */
	];
	for (const [i, n] of climb.entries()) {
		tone(audio, {
			freq: n.f,
			slideTo: n.f * 1.02,
			duration: 0.22,
			type: i % 2 === 0 ? "triangle" : "sine",
			gain: n.g,
			when: n.t,
			attack: 0.025,
		});
		/* Soft square sparkle — Nintendo warmth, not harsh */
		if (i >= 2) {
			tone(audio, {
				freq: n.f * 2,
				duration: 0.12,
				type: "square",
				gain: n.g * 0.22,
				when: n.t + 0.02,
				attack: 0.01,
			});
		}
	}

	/* 3) Sunlight bloom — open major triad that hangs */
	tone(audio, {
		freq: 523.25,
		duration: 1.35,
		type: "sine",
		gain: 0.024,
		when: 0.88,
		attack: 0.1,
	});
	tone(audio, {
		freq: 659.25,
		duration: 1.45,
		type: "sine",
		gain: 0.02,
		when: 0.94,
		attack: 0.12,
	});
	tone(audio, {
		freq: 783.99,
		duration: 1.55,
		type: "triangle",
		gain: 0.018,
		when: 1.0,
		attack: 0.14,
	});
	tone(audio, {
		freq: 1046.5,
		duration: 1.2,
		type: "sine",
		gain: 0.012,
		when: 1.08,
		attack: 0.16,
	});

	/* 4) Gentle leaf shimmer — airy highs, no noise bed */
	tone(audio, {
		freq: 1174.7,
		duration: 0.85,
		type: "sine",
		gain: 0.01,
		when: 1.15,
		attack: 0.08,
	});
	tone(audio, {
		freq: 1318.5,
		duration: 0.95,
		type: "triangle",
		gain: 0.009,
		when: 1.28,
		attack: 0.1,
	});
	tone(audio, {
		freq: 1568.0,
		duration: 0.75,
		type: "sine",
		gain: 0.007,
		when: 1.42,
		attack: 0.12,
	});
};

export const resetChargeSfx = () => {
	lastTickRatio = -1;
};
