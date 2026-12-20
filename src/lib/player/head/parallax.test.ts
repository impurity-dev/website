import { describe, expect, it } from 'vitest';
import type { Pose } from '#lib/engine/cameras/director';
import { Settings } from '#lib/core/runtime/settings';
import { GLANCE_BACK } from './glance';
import { Parallax } from './parallax';

const rest: Pose = { position: [0, 0, 0], target: [0, 0, 10] };
const behind = {
    pouncer: () => undefined as [number, number, number] | undefined,
    moment: () => undefined as [number, number, number] | undefined,
    chaser: () => [0, 0, -10] as [number, number, number]
};

const make = (over: { reduced?: boolean; standing?: boolean; moving?: boolean; street?: typeof behind | undefined } = {}) => {
    const street = 'street' in over ? over.street : { ...behind };
    const parallax = new Parallax({
        settings: new Settings({ matches: () => over.reduced ?? false }),
        feet: { rush: { running: false, move: over.moving ? 'vault' : undefined }, standing: over.standing ?? true },
        world: { behind: () => street }
    });
    return { parallax, street };
};
const turned = (a: Pose, b: Pose) => Math.hypot(a.target[0] - b.target[0], a.target[1] - b.target[1], a.target[2] - b.target[2]);

describe('Parallax, looking back', () => {
    it('holds the view as it is when no look has begun', () => {
        const { parallax } = make();

        expect(parallax.looking).toBe(false);
        expect(parallax.lookingBack(rest, 0.1)).toBe(rest);
    });

    it('turns the head toward the chaser as a look goes on, and eases back when it is let go', () => {
        const { parallax } = make();
        parallax.glance(0.5);
        let view = rest;
        for (let i = 0; i < 20; i++) view = parallax.lookingBack(rest, 0.1);
        expect(parallax.looking).toBe(true);
        expect(turned(view, rest)).toBeGreaterThan(0);
        parallax.release();
        for (let i = 0; i < 100; i++) view = parallax.lookingBack(rest, 0.1);

        expect(parallax.looking).toBe(false);
        expect(turned(view, rest)).toBeLessThan(0.01);
    });

    it('begins a look when something grabs you', () => {
        const { parallax } = make();
        parallax.grab();

        expect(parallax.looking).toBe(true);
    });

    it('stays still for a look under reduced motion', () => {
        const { parallax } = make({ reduced: true });
        parallax.glance(0.5);
        let view = rest;
        for (let i = 0; i < 20; i++) view = parallax.lookingBack(rest, 0.1);

        expect(turned(view, rest)).toBe(0);
    });

    it('holds the head round on one pouncing on you, and on a moment of the chase when no move holds the eyes', () => {
        const pounce = make();
        pounce.street!.pouncer = () => [5, 0, -5];
        let view = rest;
        for (let i = 0; i < 40; i++) view = pounce.parallax.lookingBack(rest, 0.1);
        expect(turned(view, rest)).toBeGreaterThan(0);
        const moment = make();
        moment.street!.moment = () => [-5, 0, -5];
        for (let i = 0; i < 40; i++) view = moment.parallax.lookingBack(rest, 0.1);
        expect(turned(view, rest)).toBeGreaterThan(0);
        const busy = make({ moving: true });
        busy.street!.moment = () => [-5, 0, -5];
        for (let i = 0; i < 40; i++) view = busy.parallax.lookingBack(rest, 0.1);

        expect(turned(view, rest)).toBe(0);
    });

    it('ends a look once it has run its course, and does nothing when the street is not built', () => {
        const { parallax } = make();
        parallax.glance(0);
        for (let i = 0; i < 400; i++) parallax.lookingBack(rest, 0.1);
        expect(parallax.looking).toBe(false);
        const bare = make({ street: undefined });
        bare.parallax.glance(GLANCE_BACK.after);

        expect(bare.parallax.lookingBack(rest, 0.1)).toBe(rest);
    });
});

describe('Parallax, the lens', () => {
    it('begins where the base is, and widens at a run, never under reduced motion or when not standing', () => {
        const still = make({ standing: false });
        expect(still.parallax.stretch(1, 0.1)).toBe(1);
        const reduced = make({ reduced: true });
        expect(reduced.parallax.stretch(1, 0.1)).toBe(1);
        const running = make();
        const first = running.parallax.stretch(1, 0.1);

        expect(first).toBeGreaterThanOrEqual(1);
    });
});
