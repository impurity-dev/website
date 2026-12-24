import { describe, expect, it, vi } from 'vitest';
import type { Pose } from '#lib/engine/cameras/director';
import { HeadLook } from './head-look';
import { Settings } from '#lib/core/runtime/settings';

const rest: Pose = { position: [0, 6, 0], target: [0, 6, 10] };
const head = (where: Record<string, [number, number, number]> = { lamp: [10, 6, 0] }) => {
    const faceAhead = vi.fn();
    const h = new HeadLook({
        world: { locate: (what) => where[what], camera: { dragging: false, faceAhead } },
        settings: new Settings({ matches: () => false })
    });
    return { h, faceAhead };
};
/** Two poses the same, to a hair. */
const same = (a: Pose, b: Pose) => [...a.position, ...a.target].forEach((v, i) => expect(v).toBeCloseTo([...b.position, ...b.target][i], 6));
const run = (h: HeadLook, seconds: number, pose = rest) => {
    let out = pose;
    for (let t = 0; t < seconds; t += 0.1) out = h.pose(pose, 0.1, 6);
    return out;
};

describe('the head', () => {
    it('rests where the scene wants it while nothing is typed about', () => {
        const { h } = head();
        same(run(h, 1), rest);
        expect(h.held()).toBeUndefined();
    });

    it('comes round to what a line is about, as surely as the typing, and lets go after', () => {
        const { h, faceAhead } = head();
        h.face({ what: 'lamp', strength: 1 });
        expect(faceAhead).toHaveBeenCalled();
        const turned = run(h, 4);
        expect(turned.target[0]).toBeGreaterThan(5);
        expect(h.held()).toMatchObject({ what: 'lamp' });
        h.face({ what: undefined, strength: 0 });
        expect(h.held()).toBeUndefined();
        expect(run(h, 6).target[0]).toBeCloseTo(0, 1);
    });

    it('stays where it is once fully round: more letters of the same name never pull it away or back', () => {
        const { h } = head();
        h.face({ what: 'lamp', strength: 0.5 });
        const round = run(h, 2).target[0];
        for (const strength of [0.6, 0.8, 1]) {
            h.face({ what: 'lamp', strength });
            expect(run(h, 0.3).target[0]).toBeCloseTo(round, 6);
        }
    });

    it('glances at something for a while unasked, then looks back', () => {
        const { h } = head();
        h.glance('lamp', 1);
        expect(run(h, 0.8).target[0]).toBeGreaterThan(0.5);
        // a glance is not something typed: nothing is held for the visor
        expect(h.held()).toBeUndefined();
        expect(run(h, 8).target[0]).toBeCloseTo(0, 1);
    });

    it('turns to nothing it cannot find, and faces ahead again when the feet set off', () => {
        const { h, faceAhead } = head();
        h.face({ what: 'nowhere', strength: 1 });
        same(run(h, 2), rest);
        faceAhead.mockClear();
        h.pose(rest, 0.1, 6);
        h.pose({ position: [0, 6, 5], target: [0, 6, 15] }, 0.1, 6);
        expect(faceAhead).toHaveBeenCalled();
    });

    it('forgets it all in a new place', () => {
        const { h } = head();
        h.face({ what: 'lamp', strength: 1 });
        run(h, 2);
        h.clear();
        h.face({ what: undefined, strength: 0 });
        same(h.pose(rest, 0.1, 6), rest);
    });
});
