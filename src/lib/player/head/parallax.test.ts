import { describe, expect, it } from 'vitest';
import type { Pose } from '#lib/engine/cameras/director';
import { Settings } from '#lib/core/runtime/settings';
import { bearing, turnBetween } from '#lib/engine/cameras/head';
import { GLANCE_BACK } from './glance';
import { AIM_ROOM, Parallax } from './parallax';

const rest: Pose = { position: [0, 0, 0], target: [0, 0, 10] };
const behind = {
    aimed: () => undefined as [number, number, number] | undefined,
    pouncer: () => undefined as [number, number, number] | undefined,
    moment: () => undefined as [number, number, number] | undefined,
    chaser: () => [0, 0, -10] as [number, number, number]
};

const make = (over: { reduced?: boolean; standing?: boolean; moving?: boolean; street?: typeof behind | undefined } = {}) => {
    const street = 'street' in over ? over.street : { ...behind };
    const parallax = new Parallax({
        settings: new Settings({ matches: () => over.reduced ?? false }),
        feet: { rush: { running: false, move: over.moving ? 'vault' : undefined }, standing: over.standing ?? true, lens: 0 },
        world: { behind: () => street }
    });
    return { parallax, street };
};
const turned = (a: Pose, b: Pose) => Math.hypot(a.target[0] - b.target[0], a.target[1] - b.target[1], a.target[2] - b.target[2]);

describe('Parallax, aiming', () => {
    it('comes round to what the deck is on and holds the cursor there, with no look begun', () => {
        const { parallax, street } = make();
        street!.aimed = () => [10, 0, 0];
        let view = rest;
        for (let i = 0; i < 20; i++) view = parallax.lookingBack(rest, 0.1);

        expect(turned(view, rest)).toBeGreaterThan(0);
        expect(view.target[0]).toBeGreaterThan(rest.target[0]);
    });

    /** The most the head's heading moves in one 60th of a second, over `frames` frames with `change` run before each. */
    const fastest = (parallax: Parallax, frames: number, change: (i: number) => void = () => {}) => {
        let [last, most] = [bearing(parallax.lookingBack(rest, 1 / 60)).yaw, 0];
        for (let i = 0; i < frames; i++) {
            change(i);
            const yaw = bearing(parallax.lookingBack(rest, 1 / 60)).yaw;
            most = Math.max(most, Math.abs(turnBetween(last, yaw)));
            last = yaw;
        }
        return { most, last };
    };

    it('swings from one thing to another, never snapping: under 7 radians a second, and there in about a second', () => {
        const { parallax, street } = make();
        street!.pouncer = () => [10, 0, 0];
        fastest(parallax, 120);
        street!.pouncer = () => undefined;
        street!.aimed = () => [-10, 0, 0.5];
        const swung = fastest(parallax, 90);

        expect(swung.most).toBeLessThan(7 / 60);
        expect(Math.abs(turnBetween(swung.last, Math.atan2(0.5, -10)))).toBeLessThan(0.1);
    });

    it('does not flip the head round as what it follows crosses straight behind', () => {
        const { parallax, street } = make();
        let x = 3;
        street!.pouncer = () => [x, 0, -10];
        fastest(parallax, 120);
        const crossed = fastest(parallax, 120, () => (x -= 0.05));

        expect(crossed.most).toBeLessThan(0.05);
    });

    it('says it is swinging a long way round while it is, so the world may slow, and not once it is there', () => {
        const { parallax, street } = make();
        street!.aimed = () => [0, 0, -10];
        parallax.lookingBack(rest, 1 / 60);
        expect(parallax.swinging).toBe(true);
        for (let i = 0; i < 120; i++) parallax.lookingBack(rest, 1 / 60);

        expect(parallax.swinging).toBe(false);
    });

    it('never spins as what it looks at passes nearly overhead (a mouth over the street you run under)', () => {
        const { parallax, street } = make();
        let x = 4;
        street!.moment = () => [x, 25, 0.3];
        fastest(parallax, 60);
        const under = fastest(parallax, 160, () => (x -= 0.05));

        expect(under.most).toBeLessThan(4 / 60);
    });

    it('never spins when a new look eases in while the head is still turned from the last', () => {
        const { parallax, street } = make();
        let on = true;
        street!.moment = () => (on ? [10, 30, 2] : undefined);
        fastest(parallax, 40);
        on = false;
        fastest(parallax, 6);
        parallax.glance(0);
        const eased = fastest(parallax, 200);

        expect(eased.most).toBeLessThan(5 / 60);
    });

    it('stays put under reduced motion', () => {
        const { parallax, street } = make({ reduced: true });
        street!.aimed = () => [10, 0, 0];

        expect(parallax.lookingBack(rest, 1)).toBe(rest);
    });
});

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
    it('gives room round something close the deck is on: the nearer, the wider, and none for what is far', () => {
        const lens = (at: [number, number, number]) => {
            const { parallax, street } = make();
            street!.aimed = () => at;
            let fov = 1;
            for (let i = 0; i < 60; i++) {
                parallax.lookingBack(rest, 1 / 30);
                fov = parallax.stretch(1, 1 / 30);
            }
            return fov;
        };

        expect(lens([0, 0, 2])).toBeGreaterThan(lens([0, 0, 6]));
        expect(lens([0, 0, 6])).toBeGreaterThan(1.05);
        expect(lens([0, 0, 30])).toBeCloseTo(1, 2);
        expect(lens([0, 0, 2])).toBeLessThanOrEqual(1 + AIM_ROOM.most);
    });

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

describe('Parallax, the look back at the mouth', () => {
    const looks = (over: Parameters<typeof make>[0] = {}, set: (street: typeof behind & { lookback?: () => [number, number, number] | undefined }) => void = () => {}) => {
        const { parallax, street } = make(over);
        const wide = street as typeof behind & { lookback?: () => [number, number, number] | undefined };
        wide.lookback = () => [0, 8, -20];
        set(wide);
        let view = rest;
        for (let i = 0; i < 90; i++) view = parallax.lookingBack(rest, 1 / 30);
        return view;
    };

    it('turns the head round to the mouth after you, coming round by the long turn, never a snap', () => {
        const view = looks();
        expect(view.target[2]).toBeLessThan(rest.target[2]);
        expect(turned(view, rest)).toBeGreaterThan(5);
    });

    it('is held while a dodge is made, never done under reduced motion, and gives way to a shot or a pounce', () => {
        expect(turned(looks({ moving: true }), rest)).toBeLessThan(0.01);
        expect(turned(looks({ reduced: true }), rest)).toBeLessThan(0.01);
        const shot = looks({}, (street) => (street.aimed = () => [10, 0, 0]));
        expect(shot.target[0]).toBeGreaterThan(rest.target[0]);
        const pounce = looks({}, (street) => (street.pouncer = () => [10, 0, 0]));
        expect(pounce.target[0]).toBeGreaterThan(rest.target[0]);
    });
});

describe('Parallax, over something jumped', () => {
    it('is not turned aside by a thing the deck is on or one pouncing: the head goes straight up and down', () => {
        const { parallax, street } = make({ moving: true });
        street!.aimed = () => [10, 0, 0];
        street!.pouncer = () => [-10, 0, 0];
        let view = rest;
        for (let i = 0; i < 30; i++) view = parallax.lookingBack(rest, 0.1);

        expect(turned(view, rest)).toBeCloseTo(0);
    });
});
