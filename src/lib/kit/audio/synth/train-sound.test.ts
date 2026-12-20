import { describe, expect, it } from 'vitest';
import { departCues, DEPART_SECONDS, rideCues, passCues, PASS_SECONDS } from './train-sound';
import { PEAK } from './warp';

const moments = { brake: 32, stop: 35.5 };
const cues = rideCues(moments);

describe('the train, heard', () => {
    it('rolls, held at its level, all the way to the brakes', () => {
        const roll = cues.filter((c) => c.what === 'burst' && c.at === 0);
        expect(roll.length).toBeGreaterThan(1);
        for (const cue of roll) {
            expect(cue.release).toBeDefined();
            expect(cue.length).toBe(moments.brake);
        }
    });

    it('screeches only while it brakes, and is over once it stands', () => {
        const high = cues.filter((c) => c.what === 'tone' && c.from > 2000);
        expect(high.length).toBeGreaterThan(5);
        for (const cue of high) {
            expect(cue.at).toBeGreaterThanOrEqual(moments.brake);
            expect(cue.at + cue.length).toBeLessThanOrEqual(moments.stop);
        }
    });

    it('knocks over the joints further apart as it slows', () => {
        const knocks = cues.filter((c) => c.what === 'burst' && c.from === 1100).map((c) => c.at);
        const pairs = knocks.filter((_, i) => i % 2 === 0);
        const gaps = pairs.slice(1).map((t, i) => t - pairs[i]);
        expect(gaps.at(-1)!).toBeGreaterThan(gaps[0]);
        expect(Math.max(...knocks)).toBeLessThan(moments.stop);
    });

    it('asks nothing of the sky, going or coming', () => {
        for (const cue of [...cues, ...departCues()]) {
            expect(cue.level).toBeLessThanOrEqual(PEAK);
            expect(cue.length).toBeGreaterThan(cue.release ?? 0);
        }
        expect(Math.max(...departCues().map((c) => c.at))).toBeLessThan(DEPART_SECONDS);
    });
});

describe('a train going by', () => {
    it('swells, crosses from the side it comes from, and is over in its time', () => {
        for (const from of [-1, 1]) {
            const cues = passCues(from);
            const knocks = cues.filter((c) => c.pan !== undefined);
            expect(Math.sign(knocks[0].pan!)).toBe(from);
            expect(Math.sign(knocks.at(-1)!.pan!)).toBe(-from);
            for (const cue of cues) expect(cue.at + cue.length).toBeLessThanOrEqual(PASS_SECONDS + 0.5);
        }
    });
});
