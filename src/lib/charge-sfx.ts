/**
 * Garden charge SFX (Web Audio, no assets).
 * Pull: electronic square blips.
 * Jump: organic triangle/sine “life bloom” per zone (Zelda / ACNH feel).
 *
 * AudioContext starts suspended until a user gesture — we unlock early on
 * pointer/key/wheel so the first charge tick / jump is not delayed.
 */

export type ZoneTarget = "home" | "root" | "sprout" | "grow";

let ctx: AudioContext | null = null;
let unlockPromise: Promise<AudioContext | null> | null = null;
let unlocked = false;
let unlockBound = false;
let lastTickAt = 0;
let lastTickRatio = -1;
let muted = false;

const createAudioContext = (): AudioContext | null => {
	if (typeof window === "undefined") return null;
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		muted = true;
		return null;
	}
	const AudioCtx =
		window.AudioContext ||
		(window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
	if (!AudioCtx) return null;
	return new AudioCtx();
};

/** Resume + silent buffer — required on Chrome/Safari before audible output. */
export const unlockGardenAudio = (): Promise<AudioContext | null> => {
	if (muted) return Promise.resolve(null);
	if (unlocked && ctx?.state === "running") return Promise.resolve(ctx);

	if (!unlockPromise) {
		unlockPromise = (async () => {
			if (!ctx) ctx = createAudioContext();
			if (!ctx) return null;

			if (ctx.state === "suspended") {
				try {
					await ctx.resume();
				} catch {
					return ctx;
				}
			}

			/* iOS / strict autoplay: play a zero-length buffer inside the gesture turn */
			try {
				const buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
				const source = ctx.createBufferSource();
				source.buffer = buffer;
				source.connect(ctx.destination);
				source.start(0);
			} catch {
				/* ignore */
			}

			unlocked = ctx.state === "running";
			return ctx;
		})().finally(() => {
			unlockPromise = null;
		});
	}
	return unlockPromise;
};

const bindAudioUnlock = () => {
	if (unlockBound || typeof window === "undefined") return;
	unlockBound = true;
	const warm = () => {
		void unlockGardenAudio();
	};
	for (const type of ["pointerdown", "touchstart", "keydown", "wheel"] as const) {
		window.addEventListener(type, warm, { passive: true, capture: true });
	}
};

bindAudioUnlock();

const getRunningAudio = (): AudioContext | null => {
	if (muted) return null;
	if (!ctx) ctx = createAudioContext();
	if (!ctx) return null;
	if (ctx.state === "suspended") {
		void unlockGardenAudio();
		return null;
	}
	return ctx;
};

/** Organic note with soft attack + natural decay (no click pops) */
const playOrganicNote = (
	audio: AudioContext,
	freq: number,
	startTime: number,
	duration: number,
	options: {
		type?: OscillatorType;
		volume?: number;
		detune?: number;
		lowpassFreq?: number;
	} = {},
) => {
	const { type = "triangle", volume = 0.12, detune = 0, lowpassFreq } = options;
	const osc = audio.createOscillator();
	const gain = audio.createGain();

	osc.type = type;
	osc.frequency.setValueAtTime(freq, startTime);
	if (detune) osc.detune.setValueAtTime(detune, startTime);

	gain.gain.setValueAtTime(0.0001, startTime);
	gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
	gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

	if (lowpassFreq) {
		const filter = audio.createBiquadFilter();
		filter.type = "lowpass";
		filter.frequency.setValueAtTime(lowpassFreq, startTime);
		osc.connect(filter);
		filter.connect(gain);
	} else {
		osc.connect(gain);
	}

	gain.connect(audio.destination);
	osc.start(startTime);
	osc.stop(startTime + duration + 0.02);
};

/** Square blip for charge ticks only */
const playSquareBlip = (
	audio: AudioContext,
	freq: number,
	duration: number,
	gain: number,
	slideTo?: number,
) => {
	const t0 = audio.currentTime;
	const osc = audio.createOscillator();
	const amp = audio.createGain();
	osc.type = "square";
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

const scheduleLifeBloom = (audio: AudioContext, target: ZoneTarget) => {
	const now = audio.currentTime;

	switch (target) {
		case "root": {
			const notes = [261.63, 196.0, 130.81];
			notes.forEach((freq, i) => {
				playOrganicNote(audio, freq, now + i * 0.065, 0.45, {
					type: "triangle",
					volume: 0.14,
					lowpassFreq: 680,
				});
			});
			break;
		}
		case "sprout": {
			const popOsc = audio.createOscillator();
			const popGain = audio.createGain();
			popOsc.type = "sine";
			popOsc.frequency.setValueAtTime(240, now);
			popOsc.frequency.exponentialRampToValueAtTime(400, now + 0.045);
			popGain.gain.setValueAtTime(0.001, now);
			popGain.gain.linearRampToValueAtTime(0.07, now + 0.01);
			popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
			popOsc.connect(popGain);
			popGain.connect(audio.destination);
			popOsc.start(now);
			popOsc.stop(now + 0.055);

			const gMaj9 = [
				{ f: 196.0, v: 0.055, t: 0.03 },
				{ f: 246.94, v: 0.07, t: 0.065 },
				{ f: 293.66, v: 0.08, t: 0.1 },
				{ f: 349.23, v: 0.075, t: 0.13 },
				{ f: 440.0, v: 0.065, t: 0.16 },
			];
			gMaj9.forEach((n) => {
				const t = now + n.t;
				playOrganicNote(audio, n.f, t, 0.58, {
					type: "sine",
					volume: n.v,
					detune: -4,
					lowpassFreq: n.f < 220 ? 1100 : undefined,
				});
				playOrganicNote(audio, n.f, t, 0.62, {
					type: "triangle",
					volume: n.v * 0.55,
					detune: 4,
					lowpassFreq: 2200,
				});
			});
			const dMaj7 = [
				{ f: 293.66, v: 0.06, t: 0.3 },
				{ f: 369.99, v: 0.07, t: 0.33 },
				{ f: 440.0, v: 0.065, t: 0.36 },
				{ f: 554.37, v: 0.05, t: 0.39 },
			];
			dMaj7.forEach((n) => {
				const t = now + n.t;
				playOrganicNote(audio, n.f, t, 0.55, {
					type: "sine",
					volume: n.v,
					detune: -3,
				});
				playOrganicNote(audio, n.f, t, 0.58, {
					type: "triangle",
					volume: n.v * 0.45,
					detune: 3,
					lowpassFreq: 2600,
				});
			});
			break;
		}
		case "grow": {
			const popOsc = audio.createOscillator();
			const popGain = audio.createGain();
			popOsc.type = "sine";
			popOsc.frequency.setValueAtTime(300, now);
			popOsc.frequency.exponentialRampToValueAtTime(520, now + 0.055);
			popGain.gain.setValueAtTime(0.001, now);
			popGain.gain.linearRampToValueAtTime(0.085, now + 0.012);
			popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
			popOsc.connect(popGain);
			popGain.connect(audio.destination);
			popOsc.start(now);
			popOsc.stop(now + 0.08);

			const em9 = [
				{ f: 329.63, v: 0.085, d: 0.78 },
				{ f: 392.0, v: 0.09, d: 0.75 },
				{ f: 493.88, v: 0.088, d: 0.72 },
				{ f: 587.33, v: 0.075, d: 0.7 },
				{ f: 739.99, v: 0.055, d: 0.65 },
			];
			em9.forEach((n, i) => {
				playOrganicNote(audio, n.f, now + 0.04 + i * 0.038, n.d, {
					type: i === 0 ? "triangle" : "sine",
					volume: n.v,
				});
			});
			const aAdd9 = [
				{ f: 440.0, v: 0.07, t: 0.32 },
				{ f: 554.37, v: 0.075, t: 0.36 },
				{ f: 659.25, v: 0.065, t: 0.4 },
				{ f: 493.88, v: 0.05, t: 0.44 },
			];
			aAdd9.forEach((n) => {
				playOrganicNote(audio, n.f, now + n.t, 0.85, {
					type: "sine",
					volume: n.v,
					detune: n.f > 500 ? 3 : -2,
				});
			});
			playOrganicNote(audio, 659.25, now + 0.72, 0.7, {
				type: "sine",
				volume: 0.035,
				detune: -3,
			});
			playOrganicNote(audio, 880.0, now + 0.78, 0.75, {
				type: "triangle",
				volume: 0.028,
				detune: 3,
				lowpassFreq: 2400,
			});
			break;
		}
		case "home": {
			const notes = [783.99, 659.25, 523.25];
			notes.forEach((freq, i) => {
				playOrganicNote(audio, freq, now + i * 0.06, 0.38, {
					type: "sine",
					volume: 0.09,
				});
			});
			break;
		}
	}
};

/** 蓄力：偏电子/机械方波，音高随进度爬升 */
export const playChargeTick = (ratio: number) => {
	if (muted) return;
	const audio = getRunningAudio();
	if (!audio) return;

	const r = Math.min(1, Math.max(0, ratio));
	const now = performance.now();
	const step = Math.floor(r * 12);
	if (step === Math.floor(lastTickRatio * 12) && now - lastTickAt < 55) return;
	if (now - lastTickAt < 42) return;
	lastTickAt = now;
	lastTickRatio = r;

	const base = 220 + r * 420;
	playSquareBlip(audio, base, 0.055, (0.028 + r * 0.018) * 1.15, base * 1.06);
};

/**
 * 满格跳转：音色立刻切到三角波 + 正弦泛音的「生命绽放」
 * Root 扎根 / Sprout 破土 / Grow 舒展 / Home 归种
 */
export const playLifeTransitionSound = (target: ZoneTarget) => {
	lastTickRatio = -1;
	void unlockGardenAudio().then((audio) => {
		if (!audio || audio.state !== "running") return;
		scheduleLifeBloom(audio, target);
	});
};

/** @deprecated alias — prefer playLifeTransitionSound(target) */
export const playChargeConfirm = (target: ZoneTarget = "home") => {
	playLifeTransitionSound(target);
};

export const resetChargeSfx = () => {
	lastTickRatio = -1;
};

/** Map navigate URL → life-transition target */
export const targetFromUrl = (url: string): ZoneTarget => {
	if (!url || url === "/") return "home";
	if (url.includes("/grow")) return "grow";
	if (url.includes("/sprout")) return "sprout";
	if (url.includes("/root")) return "root";
	return "home";
};
