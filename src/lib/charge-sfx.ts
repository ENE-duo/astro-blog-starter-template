/**
 * Garden charge SFX (Web Audio, no assets).
 * Pull: electronic square blips.
 * Jump: organic triangle/sine “life bloom” per zone (Zelda / ACNH feel).
 */

export type ZoneTarget = "home" | "root" | "sprout" | "grow";

let ctx: AudioContext | null = null;
let lastTickAt = 0;
let lastTickRatio = -1;
let muted = false;

const getAudioContext = (): AudioContext | null => {
	if (typeof window === "undefined") return null;
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		muted = true;
		return null;
	}
	if (!ctx) {
		const AudioCtx =
			window.AudioContext ||
			(window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
		if (!AudioCtx) return null;
		ctx = new AudioCtx();
	}
	if (ctx.state === "suspended") void ctx.resume();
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

/** 蓄力：偏电子/机械方波，音高随进度爬升 */
export const playChargeTick = (ratio: number) => {
	if (muted) return;
	const audio = getAudioContext();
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
	const audio = getAudioContext();
	if (!audio) return;
	lastTickRatio = -1;

	const now = audio.currentTime;

	switch (target) {
		case "root": {
			/* 扎根：低八度纯五度下行 + 低通泥土感 */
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
			/*
			  破土：与 Root 同温区衔接（勿猛跳八度）。
			  先短 pop，再 Em9 → Aadd9 的内声部推进（爵士色彩，非民俗五声）。
			*/
			const popOsc = audio.createOscillator();
			const popGain = audio.createGain();
			popOsc.type = "sine";
			popOsc.frequency.setValueAtTime(220, now);
			popOsc.frequency.exponentialRampToValueAtTime(392, now + 0.05);
			popGain.gain.setValueAtTime(0.001, now);
			popGain.gain.linearRampToValueAtTime(0.07, now + 0.012);
			popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
			popOsc.connect(popGain);
			popGain.connect(audio.destination);
			popOsc.start(now);
			popOsc.stop(now + 0.06);

			/* Em9 close voicing: E3 B3 D4 F#4 G4 — mid, dewy */
			const em9 = [
				{ f: 164.81, v: 0.07, d: 0.48 },
				{ f: 246.94, v: 0.08, d: 0.46 },
				{ f: 293.66, v: 0.09, d: 0.44 },
				{ f: 369.99, v: 0.085, d: 0.42 },
				{ f: 392.0, v: 0.07, d: 0.4 },
			];
			em9.forEach((n, i) => {
				playOrganicNote(audio, n.f, now + 0.04 + i * 0.028, n.d, {
					type: i < 2 ? "triangle" : "sine",
					volume: n.v,
					lowpassFreq: i === 0 ? 900 : undefined,
				});
			});
			/* Resolve color: Aadd9 (A3 C#4 E4 B4) — soft bloom, still mid */
			const aAdd9 = [
				{ f: 220.0, v: 0.06, t: 0.22 },
				{ f: 277.18, v: 0.075, t: 0.24 },
				{ f: 329.63, v: 0.08, t: 0.26 },
				{ f: 493.88, v: 0.055, t: 0.28 },
			];
			aAdd9.forEach((n) => {
				playOrganicNote(audio, n.f, now + n.t, 0.5, {
					type: "sine",
					volume: n.v,
					detune: n.f > 400 ? 3 : -2,
				});
			});
			break;
		}
		case "grow": {
			/*
			  树冠：Gmaj9 → Dmaj7 开阔推进，中高区但不刺耳。
			  双振荡 ±4¢ 合唱，比五声琶音更「阳光却高级」。
			*/
			const gMaj9 = [
				{ f: 196.0, v: 0.055, t: 0 }, /* G3 foundation */
				{ f: 246.94, v: 0.07, t: 0.035 }, /* B3 */
				{ f: 293.66, v: 0.08, t: 0.07 }, /* D4 */
				{ f: 349.23, v: 0.075, t: 0.1 }, /* F#4 */
				{ f: 440.0, v: 0.065, t: 0.13 }, /* A4 (9) */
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
			/* Lift to Dmaj7 shell (D4 F#4 A4 C#5) — canopy open */
			const dMaj7 = [
				{ f: 293.66, v: 0.06, t: 0.28 },
				{ f: 369.99, v: 0.07, t: 0.31 },
				{ f: 440.0, v: 0.065, t: 0.34 },
				{ f: 554.37, v: 0.05, t: 0.37 },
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
		case "home": {
			/* 八音盒落定：三音下行 */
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
