import { describe, expect, it } from 'vitest';
import { LAMP_COUNT } from '#lib/engine/effects/light/lamps';
import { FIXED_LIGHTS, lightsAt, strengthAt, trainLights } from './street-lights';

describe('strengthAt, how bright a moving light is', () => {
    it('is steady for one that does not move', () => {
        expect(strengthAt(undefined, 3, 12.3)).toBe(1);
    });

    it('breathes between about four fifths and the whole', () => {
        for (let t = 0; t < 10; t += 0.37) {
            const v = strengthAt('breathe', 2, t);
            expect(v).toBeGreaterThanOrEqual(0.64 - 1e-9);
            expect(v).toBeLessThanOrEqual(1 + 1e-9);
        }
    });

    it('stutters: most of the time on, now and then half, now and then nearly out', () => {
        const seen = new Set<number>();
        for (let t = 0; t < 200; t += 0.09) seen.add(strengthAt('stutter', 1, t));

        expect([...seen].sort()).toEqual([0.08, 0.55, 1]);
    });
});

describe('trainLights', () => {
    it('is none between trains', () => {
        expect(trainLights(undefined)).toEqual([]);
    });

    it('is a light under each car that is near the street, and none for those far along', () => {
        const near = trainLights(0);
        const far = trainLights(5000);

        expect(near.length).toBeGreaterThan(0);
        expect(far).toEqual([]);
        expect(new Set(near.map((l) => l.at[0])).size).toBe(near.length);
    });
});

describe('lightsAt', () => {
    const eye: [number, number, number] = [0, 5, 100];

    it('lights no more than the shader can walk, the train’s and the passing first', () => {
        const passing = [{ at: [1, 2, 3] as [number, number, number], radius: 9, colour: [1, 1, 1] as [number, number, number] }];
        const lit = lightsAt({ time: 1, eye, train: 0, passing });

        expect(lit.length).toBeLessThanOrEqual(LAMP_COUNT);
        expect(lit.at(-1)).toBeDefined();
        expect(lit[trainLights(0).length]).toBe(passing[0]);
    });

    it('takes the standing lights nearest the eye, brightened', () => {
        const lit = lightsAt({ time: 0, eye, steady: true });
        const nearest = [...FIXED_LIGHTS].sort(
            (a, b) => Math.hypot(a.at[0] - eye[0], a.at[1] - eye[1], a.at[2] - eye[2]) - a.radius - (Math.hypot(b.at[0] - eye[0], b.at[1] - eye[1], b.at[2] - eye[2]) - b.radius)
        )[0];

        expect(lit[0].at).toEqual(nearest.at);
        expect(lit[0].colour[0]).toBeGreaterThan(nearest.colour[0]);
    });

    it('does not stutter or breathe when less motion is asked for', () => {
        const a = lightsAt({ time: 1.1, eye, steady: true });
        const b = lightsAt({ time: 9.7, eye, steady: true });

        expect(a).toEqual(b);
        expect(lightsAt({ time: 1.1, eye })).not.toEqual(lightsAt({ time: 9.7, eye }));
    });
});
