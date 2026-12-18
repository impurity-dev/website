import { describe, expect, it } from 'vitest';
import { TOLD_BY_ATTACK, TOLD_BY_BEAT, TOLD_SECONDS, aheadOf, diveShaft, droneAt, droneCells, eyeShaft, sweepShaft, toldPhase, waveCells, type Along, type Told } from './told';

const eye: [number, number, number] = [-975, 12, 160];
const along: Along = { eye, ahead: aheadOf(eye, [-624, 5.6, -8]) };
const kinds = Object.keys(TOLD_SECONDS) as Told[];

describe('told beats drawn', () => {
    it('begins at 0 and ends before its time is out, once', () => {
        for (const k of kinds) {
            expect(toldPhase(k, -0.1)).toBeUndefined();
            expect(toldPhase(k, 0)).toBe(0);
            expect(toldPhase(k, TOLD_SECONDS[k] / 2)).toBeCloseTo(0.5);
            expect(toldPhase(k, TOLD_SECONDS[k])).toBeUndefined();
        }
    });

    it('keeps the causeway attacks inside their four-second quick-time event', () => {
        for (const k of ['wave', 'drones', 'beam'] as const) expect(TOLD_SECONDS[k]).toBeLessThanOrEqual(4);
    });

    it('names the beats and attacks it draws', () => {
        expect(TOLD_BY_BEAT).toEqual({ round: 'sweep', drone: 'dive' });
        expect(Object.values(TOLD_BY_ATTACK).sort()).toEqual(['beam', 'drones', 'wave']);
    });

    it('is dark at both ends: nothing lit before or after', () => {
        for (const shape of [sweepShaft(0), sweepShaft(1), diveShaft(0, [0, 9, -20]), eyeShaft(0, along, [-700, 210, 0])]) expect(shape.power).toBeCloseTo(0);
        expect(eyeShaft(1, along, [-700, 210, 0]).power).toBeCloseTo(0);
    });

    it('sweeps the light across the room', () => {
        expect(sweepShaft(0.9).tip[0]).toBeGreaterThan(sweepShaft(0.1).tip[0]);
        expect(sweepShaft(0.5).power).toBeGreaterThan(0.3);
    });

    it('stops each drone short of the eyes', () => {
        for (let i = 0; i < 3; i++) {
            const [x, y, z] = droneAt(i, 1, along);
            expect(Math.hypot(x - eye[0], y - eye[1], z - eye[2])).toBeGreaterThan(3);
        }
    });

    it('is the same every time', () => {
        expect(waveCells(0.6, along)).toEqual(waveCells(0.6, along));
        expect(droneCells(0.4, along)).toEqual(droneCells(0.4, along));
    });

    it('raises the wave, and has it lean toward the way', () => {
        const side = (phase: number) => {
            const cells = waveCells(phase, along);
            return {
                count: cells.length,
                top: Math.max(...cells.map((c) => c.at[1]))
            };
        };
        expect(side(0.1).count).toBeLessThan(side(0.6).count);
        expect(side(0.6).top).toBeGreaterThan(side(0.1).top);
        expect(new Set(waveCells(0.8, along).map((c) => c.at.join())).size).toBe(waveCells(0.8, along).length);
    });
});
