import { describe, expect, it } from 'vitest';
import { LAMP_COUNT } from '#lib/engine/effects/light/lamps';
import { FIXED_LIGHTS, lightsAt, strengthAt, trainLights } from './street-lights';
import { FIRST_LANE, lampOf } from '#lib/visit/street/buildings/side-alleys';
import { postOf, POSTS } from '#lib/visit/street/buildings/lanes';
import { LAMPS_AFTER, LAMPS_BEFORE, type Lamps } from '#lib/visit/street/folk/walk';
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
        // (the walk's lamps are none of this: they come first, when lit, wherever they are)
        const lit = lightsAt({ time: 0, eye, steady: true, lanes: LAMPS_BEFORE.map(() => 0) });
        const nearest = FIXED_LIGHTS.filter((l) => l.lane === undefined).sort(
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

describe('the first walk’s lamps', () => {
    const lamps = [
        (() => {
            const [u, y, s] = lampOf(FIRST_LANE);
            return streetPoint(s, u, y - 0.75);
        })(),
        ...POSTS.map((_, i) => {
            const [u, y, s] = postOf(i);
            return streetPoint(s, u, y - 0.75);
        })
    ];
    const [first, farthest] = lamps;
    const nearest = lamps.at(-1)!;
    const quiet = (over: Record<number, number>) => lamps.map((_, i) => over[i] ?? 0);
    const eye = (at: number[]) => [at[0], at[1], at[2]] as [number, number, number];
    const near = (lit: ReturnType<typeof lightsAt>, at: number[]) => lit.find((l) => Math.hypot(l.at[0] - at[0], l.at[1] - at[1], l.at[2] - at[2]) < 0.01);
    const lit = (lanes: Lamps, at: number[], time = 1) => near(lightsAt({ time, eye: eye(first), lanes }), at)?.colour[0] ?? 0;

    it('are in the list once each, the first alley’s and one on each post of the second, lit by the walk and never by the clock', () => {
        expect(FIXED_LIGHTS.filter((l) => l.lane !== undefined).map((l) => l.lane)).toEqual(lamps.map((_, i) => i));
        expect(FIXED_LIGHTS.filter((l) => l.lane !== undefined).every((l) => l.moves === undefined)).toBe(true);
        for (const [i, at] of lamps.entries()) expect(FIXED_LIGHTS.filter((l) => l.lane === i && Math.hypot(l.at[0] - at[0], l.at[2] - at[2]) < 0.01)).toHaveLength(1);
    });

    it('burn as the walk says, whatever the time, and are not in the list when out', () => {
        // all dark before the walk (the default), the first alley's low after it
        for (const at of lamps) expect(lit(quiet({}), at)).toBe(0);
        expect(near(lightsAt({ time: 3, eye: eye(first) }), farthest)).toBeUndefined();
        expect(lit(LAMPS_AFTER, first)).toBe(lit(LAMPS_AFTER, first, 7.7));
        expect(lit(LAMPS_AFTER, first)).toBeGreaterThan(0);
        expect(lit(LAMPS_AFTER, farthest)).toBe(0);
        // one post on and the others off, whatever that is
        expect(lit(quiet({ [lamps.length - 1]: 1 }), nearest, 2)).toBeGreaterThan(0);
        expect(lit(quiet({ [lamps.length - 1]: 1 }), farthest, 2)).toBe(0);
        expect(lit(quiet({ 1: 1.8 }), farthest, 2)).toBeGreaterThan(lit(quiet({ 1: 1 }), farthest, 2));
    });

    it('are always among the lights, however far down their alley and the street, once lit', () => {
        const far = eye(streetPoint(0, 0, 8));
        expect(near(lightsAt({ time: 1, eye: far, lanes: quiet({ 1: 1 }) }), farthest)).toBeDefined();
    });

    it('burn the same under reduced motion: the walk has already made them steady', () => {
        const [a, b] = [true, false].map((steady) => near(lightsAt({ time: 4.4, eye: eye(first), steady, lanes: quiet({ 0: 0.35 }) }), first)!.colour);
        expect(a).toEqual(b);
    });

    it('are dim: the long alleys’ lamps give only part of what they are told', () => {
        const full = FIXED_LIGHTS.find((l) => l.lane === 0)!.colour[0] * 1.35;
        expect(lit(quiet({ 0: 1 }), first)).toBeLessThan(full);
    });
});
