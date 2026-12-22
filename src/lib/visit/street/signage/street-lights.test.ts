import { describe, expect, it } from 'vitest';
import { LAMP_COUNT } from '#lib/engine/effects/light/lamps';
import { FIXED_LIGHTS, lightsAt, strengthAt, trainLights } from './street-lights';
import { FIRST_LANE, SECOND_LANE, lampOf } from '#lib/visit/street/buildings/side-alleys';
import { LAMPS_AFTER, LAMPS_BEFORE } from '#lib/visit/street/folk/walk';
import { streetPoint } from '#lib/visit/street/layout';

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

describe('the first walk’s two lamps', () => {
    const lamps = [FIRST_LANE, SECOND_LANE].map((a) => {
        const [u, y, s] = lampOf(a);
        return streetPoint(s, u, y - 0.75);
    });
    const [first, second] = lamps;
    const eye = (at: number[]) => [at[0], at[1], at[2]] as [number, number, number];
    const near = (lit: ReturnType<typeof lightsAt>, at: number[]) => lit.find((l) => Math.hypot(l.at[0] - at[0], l.at[1] - at[1], l.at[2] - at[2]) < 0.01);

    it('are in the list once each, lit by the walk and never by the clock', () => {
        expect(FIXED_LIGHTS.filter((l) => l.lane !== undefined).map((l) => l.lane)).toEqual([0, 1]);
        expect(FIXED_LIGHTS.filter((l) => l.lane !== undefined).every((l) => l.moves === undefined)).toBe(true);
        for (const [i, at] of lamps.entries()) expect(FIXED_LIGHTS.filter((l) => l.lane === i && Math.hypot(l.at[0] - at[0], l.at[2] - at[2]) < 0.01)).toHaveLength(1);
    });

    it('burn as the walk says, whatever the time', () => {
        const strength = (lanes: readonly [number, number], at: number[], time: number) => near(lightsAt({ time, eye: eye(first), lanes }), at)!.colour[0];
        // dark in the one, lit in the other, before the walk (the default)
        expect(strength(LAMPS_BEFORE, first, 1)).toBe(0);
        expect(strength(LAMPS_BEFORE, second, 1)).toBeGreaterThan(0);
        expect(near(lightsAt({ time: 3, eye: eye(first) }), first)!.colour[0]).toBe(0);
        // the walk's own, the same at any time
        expect(strength(LAMPS_AFTER, first, 1)).toBe(strength(LAMPS_AFTER, first, 7.7));
        expect(strength([1.8, 0], second, 2)).toBe(0);
        expect(strength([0, 1.8], second, 2)).toBeGreaterThan(strength([0, 1], second, 2));
    });

    it('burn the same under reduced motion: the walk has already made them steady', () => {
        const [a, b] = [true, false].map((steady) => near(lightsAt({ time: 4.4, eye: eye(first), steady, lanes: [0.35, 0.35] }), first)!.colour);
        expect(a).toEqual(b);
    });
});
