import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { PEAK, warpCues, type Cue, type Moments } from './warp';

const M: Moments = { gathered: 0.6, emptied: 0.95, formed: 1.5, lightOn: 1.9, cut: 3, total: 4.2 };
const cues = (direction: 'in' | 'out', seed = 1) => warpCues(direction, M, seededRandom(seed));
const tones = (list: Cue[]) => list.filter((c): c is Cue & { what: 'tone' } => c.what === 'tone');
const bursts = (list: Cue[]) => list.filter((c): c is Cue & { what: 'burst' } => c.what === 'burst');
const strikes = (list: Cue[]) => bursts(list).filter((c) => c.band === 'highpass' && c.length < 0.2 && c.attack === 0.002);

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
            const boom = tones(list).find((c) => c.at === M.cut && c.level === PEAK && c.from === 72)!;
            expect(boom).toBeDefined();
            expect(boom.from).toBeLessThan(120);
            expect(boom.to).toBeLessThan(30);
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
        const wind = (direction: 'in' | 'out') => bursts(cues(direction)).find((c) => c.band === 'bandpass' && c.q === 2.4)!;
        expect(wind('in').to!).toBeGreaterThan(wind('in').from);
        expect(wind('out').to!).toBeLessThan(wind('out').from);
        const drive = (direction: 'in' | 'out') => tones(cues(direction)).find((c) => c.type === 'sawtooth' && c.length > 1 && c.at > 0.5)!;
        expect(drive('in').to!).toBeGreaterThan(drive('in').from);
        expect(drive('out').to!).toBeLessThan(drive('out').from);
    });

    it('breaks apart in a scatter of cracks coming out, and charges up going in', () => {
        const early = (direction: 'in' | 'out') => bursts(cues(direction)).filter((c) => c.at < M.emptied && c.q === 3);
        expect(early('out').length).toBeGreaterThanOrEqual(20);
        // going in, the blocks stream into the door: the cracks rise, not fall
        const streaming = early('in');
        expect(streaming.length).toBeGreaterThanOrEqual(14);
        for (const c of streaming) expect(c.to!).toBeGreaterThan(c.from);
        for (const c of early('out')) expect(c.to!).toBeLessThan(c.from);
        // the charge rises
        const charge = tones(cues('in')).find((c) => c.at === 0 && c.type === 'sawtooth')!;
        expect(charge.to!).toBeGreaterThan(charge.from);
    });

    it('brings a light up that climbs from when it comes on to just before the arrival', () => {
        const rise = tones(cues('in')).find((c) => c.at === M.lightOn && c.from === 440)!;
        expect(rise.from).toBeLessThan(rise.to!);
        expect(rise.to!).toBeGreaterThan(3000);
        expect(rise.at + rise.length).toBeLessThan(M.cut);
        expect(rise.at + rise.length).toBeGreaterThan(M.cut - 0.2);
    });

    it('goes quiet for a breath before the arrival: nothing that builds runs on into it', () => {
        for (const direction of ['in', 'out'] as const) {
            const building = cues(direction).filter((c) => c.at >= M.emptied && c.at < M.cut - 0.3 && c.length > 0.5);
            expect(building.length).toBeGreaterThan(4);
            for (const c of building) expect(c.at + c.length, `${c.what} at ${c.at}`).toBeLessThanOrEqual(M.cut - 0.1 + 1e-9);
            for (const c of strikes(cues(direction))) expect(c.at).toBeLessThan(M.cut - 0.2);
        }
    });

    it('then lands everything at once: far more than has played in the build-up, and nothing quiet about it', () => {
        for (const direction of ['in', 'out'] as const) {
            const list = cues(direction);
            const loudest = (from: number, to: number) => Math.max(...list.filter((c) => c.at >= from && c.at < to).map((c) => c.level));
            expect(loudest(M.cut, M.cut + 0.2)).toBe(PEAK);
            expect(loudest(M.emptied, M.cut - 0.12)).toBeLessThan(PEAK * 0.8);
            // layers: a sub, a body, a crash low and high, a chord, a voice, a bell
            const landing = list.filter((c) => c.at >= M.cut && c.at < M.cut + 0.3);
            expect(landing.length).toBeGreaterThanOrEqual(18);
            expect(tones(landing).filter((c) => c.type === 'sawtooth').length).toBeGreaterThanOrEqual(8);
            expect(bursts(landing).filter((c) => c.band === 'lowpass').length).toBeGreaterThanOrEqual(1);
            expect(bursts(landing).filter((c) => c.band === 'highpass').length).toBeGreaterThanOrEqual(1);
            // a second hit as the echo comes back
            expect(tones(list).some((c) => c.at === M.cut + 0.55 && c.to! < 40)).toBe(true);
            // the whole of it rings on well after the hit
            expect(Math.max(...landing.map((c) => c.length))).toBeGreaterThan(3);
        }
    });

    it('thumps as the old world goes, and the world is gone by then in both directions', () => {
        for (const direction of ['in', 'out'] as const) {
            const thump = tones(cues(direction)).find((c) => c.at === M.emptied && c.from === 150);
            expect(thump).toBeDefined();
        }
    });
});
