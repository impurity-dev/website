/**
 * The page's half of `render-audio.mjs`: each stage of the visit, scheduled all at once into an
 * `OfflineAudioContext` as `SoundEngine` would play it, and handed back as a WAV.
 */
import { Synth } from '/src/lib/kit/audio/synth.ts';
import {
	DROP_STEP,
	STEPS_PER_BAR,
	STRAYS,
	stepEvents,
	stepSeconds
} from '/src/lib/kit/audio/groove.ts';
import { chordSeconds, nextChord, strays } from '/src/lib/kit/audio/score.ts';
import { stepAfter } from '/src/lib/kit/audio/jukebox.ts';
import { LOCALES, streetRoom } from '/src/lib/visit/street/sounds.ts';
import { arcadeRoom } from '/src/lib/visit/arcade/sounds.ts';
import { SPOTS } from '/src/lib/visit/arcade/room/room.ts';

export const STAGES = [
	{ name: '01-breakin', scene: 'groove', seconds: 80 },
	{ name: '01-breakin-scan', scene: 'groove', seconds: 36, scanUntil: 12 },
	{ name: '02-street', scene: 'calm', seconds: 40 },
	{ name: '03-arcade', scene: 'arcade', track: 1, seconds: 20 },
	{ name: '04-notice', scene: 'falter', seconds: 30, tension: 0.2 },
	{ name: '05-chase', scene: 'chase', seconds: 30, tension: 0.5 },
	{ name: '06-safehouse', scene: 'eerie', seconds: 40 },
	{ name: '07-horror', scene: 'horror', seconds: 45, tension: 0.5 },
	// the way down in one piece, switched as `SoundEngine` switches: on bar lines
	{
		name: '08-street-to-chase',
		scene: 'calm',
		seconds: 40,
		then: [
			[8, 'falter'],
			[24, 'chase']
		]
	},
	{ name: '09-safehouse-to-horror', scene: 'eerie', seconds: 30, then: [[10, 'horror']] }
];

// the beds of each place, alone (the arcade at each of its spots), and each family of big sounds
// one after another, three seconds apart
STAGES.push(
	...LOCALES.map((locale) => ({
		name: `10-locale-${locale}`,
		scene: 'calm',
		seconds: 8,
		room: streetRoom(locale)
	})),
	...SPOTS.map((spot) => ({
		name: `11-arcade-${spot}`,
		scene: 'arcade',
		seconds: 8,
		room: arcadeRoom(spot)
	})),
	...[
		['explosion', ['crack', 'flood', 'blast']],
		['attack', ['swoop', 'grab', 'intercept', 'seen']],
		['glitch', ['error', 'traced', 'glitch']]
	].map(([family, effects]) => ({
		name: `12-big-${family}`,
		scene: 'calm',
		seconds: 3 * effects.length + 3,
		effects
	}))
);

const RATE = 44100;
const VOLUME = 0.7;

const seeded = (seed) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const render = async ({
	scene,
	seconds,
	track = 1,
	tension = 0,
	scanUntil = 0,
	then: changes = [],
	room,
	effects
}) => {
	const random = seeded(7);
	const context = new OfflineAudioContext(2, RATE * seconds, RATE);
	const synth = new Synth(context, context.destination, random);
	synth.setVolume(VOLUME);
	synth.setMood({ tension, heart: 0, closeness: tension }, 0);
	if (room || effects) {
		// no music: only the room's own sound, or the effects one by one
		synth.setRoom(room, 0);
		effects?.forEach((effect, i) => synth.play(effect, 0.5 + i * 3));
		return context.startRendering();
	}
	synth.setArrangement(scene, 0, true);
	let chord = 0;
	for (let at = chordSeconds(tension); at < seconds; at += chordSeconds(tension))
		synth.setChord((chord = nextChord(chord, random)), at);
	if (STRAYS[scene])
		for (let at = 1; at < seconds; at++)
			for (const event of strays(tension, random)) synth.stray(event, at + random());
	const next = [...changes];
	let scanning = scanUntil > 0;
	for (let step = 0, at = 0.1; at < seconds; step++) {
		// let in: the drop, on a bar line (as `SoundEngine.setScanning`)
		if (scanning && at >= scanUntil && step % STEPS_PER_BAR === 0) {
			scanning = false;
			step = DROP_STEP;
			synth.play('granted', at - 0.9);
		}
		let breath = false;
		if (next.length) {
			// the bar line the change lands on, and the climb and breath before it
			const [when, to] = next[0];
			const left = (STEPS_PER_BAR - (step % STEPS_PER_BAR)) % STEPS_PER_BAR;
			const landing = at + left * stepSeconds(scene);
			if (left === 0 && at >= when) {
				scene = to;
				step = 0;
				synth.setArrangement(scene, at);
				next.shift();
			} else if (landing >= when) {
				if (left === STEPS_PER_BAR - 1)
					synth.grooveStep({ kind: 'riser', steps: left }, at, stepSeconds(scene));
				breath = left > 0 && left <= 4;
			}
		}
		const length = scene === 'arcade' ? stepAfter(track, step) : stepSeconds(scene);
		if (!breath)
			for (const event of stepEvents(step, scene, track, { scanning }))
				synth.grooveStep(event, at, length);
		at += length;
	}
	return context.startRendering();
};

const wav = (buffer) => {
	const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
	const bytes = buffer.length * 4;
	const view = new DataView(new ArrayBuffer(44 + bytes));
	const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
	text(0, 'RIFF');
	view.setUint32(4, 36 + bytes, true);
	text(8, 'WAVEfmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 2, true);
	view.setUint32(24, RATE, true);
	view.setUint32(28, RATE * 4, true);
	view.setUint16(32, 4, true);
	view.setUint16(34, 16, true);
	text(36, 'data');
	view.setUint32(40, bytes, true);
	let peak = 0;
	let sum = 0;
	for (let i = 0; i < buffer.length; i++)
		for (let c = 0; c < 2; c++) {
			const s = channels[c][i];
			peak = Math.max(peak, Math.abs(s));
			sum += s * s;
			view.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, s)) * 32767, true);
		}
	return { view, peak, rms: Math.sqrt(sum / (buffer.length * 2)) };
};

const base64 = (view) => {
	const bytes = new Uint8Array(view.buffer);
	let out = '';
	for (let i = 0; i < bytes.length; i += 0x8000)
		out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(out);
};

export const audition = async (name) => {
	const { view, peak, rms } = wav(await render(STAGES.find((s) => s.name === name)));
	return { data: base64(view), peak, rms };
};
