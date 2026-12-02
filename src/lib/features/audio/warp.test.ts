import { describe, expect, it } from 'vitest';
import { seededRandom } from '$lib/test/random';
import { PEAK, warpCues, type Cue, type Moments } from './warp';

const M: Moments = { gathered: 0.9, formed: 1.5, swap: 1.9, cut: 3, total: 4.2 };
const cues = (direction: 'in' | 'out', seed = 1) => warpCues(direction, M, seededRandom(seed));
const tones = (list: Cue[]) => list.filter((c): c is Cue & { what: 'tone' } => c.what === 'tone');
const bursts = (list: Cue[]) =>
	list.filter((c): c is Cue & { what: 'burst' } => c.what === 'burst');
const strikes = (list: Cue[]) =>
	bursts(list).filter((c) => c.band === 'highpass' && c.length < 0.2 && c.attack === 0.002);

describe('the warp score', () => {
	it('is the same for the same seed, and not for another', () => {
		expect(cues('in', 1)).toEqual(cues('in', 1));
		expect(cues('in', 1)).not.toEqual(cues('in', 2));
	});

	it('starts with the trip, and nothing waits longer than the trip lasts to begin', () => {
		for (const direction of ['in', 'out'] as const) {
			const list = cues(direction);
			expect(Math.min(...list.map((c) => c.at))).toBeLessThan(0.1);
			expect(Math.max(...list.map((c) => c.at))).toBeLessThan(M.total);
			for (const c of list) {
				expect(c.length).toBeGreaterThan(0);
				expect(c.level).toBeGreaterThan(0);
				expect(c.level).toBeLessThanOrEqual(PEAK);
			}
		}
	});

	it('lands a great low boom exactly as the light fills the view, and nothing is louder', () => {
		for (const direction of ['in', 'out'] as const) {
			const list = cues(direction);
			const boom = tones(list).find((c) => c.at === M.cut && c.level === PEAK)!;
			expect(boom).toBeDefined();
			expect(boom.from).toBeLessThan(120);
			expect(boom.to).toBeLessThan(40);
			expect(Math.max(...list.map((c) => c.level))).toBe(PEAK);
		}
	});

	it('cracks lightning only while the wormhole is open, a handful of times, across the stereo field', () => {
		for (const direction of ['in', 'out'] as const) {
			const list = strikes(cues(direction));
			expect(list.length).toBeGreaterThanOrEqual(7);
			expect(list.length).toBeLessThanOrEqual(11);
			for (const c of list) {
				expect(c.at).toBeGreaterThanOrEqual(M.formed);
				expect(c.at).toBeLessThan(M.cut);
			}
			expect(new Set(list.map((c) => Math.sign(c.pan ?? 0))).size).toBeGreaterThan(1);
		}
	});

	it('climbs going in and falls coming out: the wind and the drive turn opposite ways', () => {
		const wind = (direction: 'in' | 'out') =>
			bursts(cues(direction)).find((c) => c.band === 'bandpass' && c.q === 2.4)!;
		expect(wind('in').to!).toBeGreaterThan(wind('in').from);
		expect(wind('out').to!).toBeLessThan(wind('out').from);
		const drive = (direction: 'in' | 'out') =>
			tones(cues(direction)).find((c) => c.type === 'sawtooth' && c.length > 1 && c.at > 0.5)!;
		expect(drive('in').to!).toBeGreaterThan(drive('in').from);
		expect(drive('out').to!).toBeLessThan(drive('out').from);
	});

	it('breaks apart in a scatter of cracks coming out, and charges up going in', () => {
		const early = (direction: 'in' | 'out') =>
			bursts(cues(direction)).filter((c) => c.at < M.formed - 0.2 && c.q === 3);
		expect(early('out').length).toBeGreaterThanOrEqual(14);
		expect(early('in').length).toBe(0);
		// the charge rises
		const charge = tones(cues('in')).find((c) => c.at === 0 && c.type === 'sawtooth')!;
		expect(charge.to!).toBeGreaterThan(charge.from);
	});

	it('brings a light up that climbs between the swap and the arrival', () => {
		const rise = tones(cues('in')).find((c) => c.at === M.swap && c.length === M.cut - M.swap)!;
		expect(rise.from).toBeLessThan(rise.to!);
		expect(rise.to!).toBeGreaterThan(3000);
	});
});
