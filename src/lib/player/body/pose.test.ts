import { describe, expect, it } from 'vitest';
import { armVoxels, ELBOW, SCREEN } from './model';
import { ARM_VOXEL, armPose, armsLens, HELD, onArm, ontoCorners, screenCorners, type ArmPose, type Body } from './pose';

const body = (changes: Partial<Body> = {}): Body => ({
    fov: armsLens(16 / 9),
    aspect: 16 / 9,
    phase: 0,
    pace: 0,
    time: 0,
    sway: [0, 0],
    raised: 0,
    ...changes
});

const SIZES = [
    [1600, 900],
    [390, 780]
] as const;

/** The deck's screen as the view has it, in pixels, on a screen of this size. */
const screen = (width: number, height: number, changes: Partial<Body>) => {
    const aspect = width / height;
    const fov = armsLens(aspect);
    const { forearm } = armPose('left', body({ fov, aspect, ...changes }));
    return screenCorners(forearm, { fov, width, height });
};

/** Where a point of an arm is on the view, in pixels. */
const seen = (pose: ArmPose, p: [number, number, number], width: number, height: number) => {
    const t = Math.tan(armsLens(width / height) / 2);
    const [x, y, z] = onArm(pose, p);
    return [(0.5 + x / (2 * t * (width / height) * z)) * width, (0.5 - y / (2 * t * z)) * height];
};

const onView = (corners: [number, number][], width: number, height: number) => {
    for (const [x, y] of corners) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(width);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(height);
    }
};

describe('the arms', () => {
    it.each(SIZES)('holds the screen up square, upright and all of it on a %i by %i view', (width, height) => {
        const [tl, tr, br, bl] = screen(width, height, { raised: 1 });
        expect(tl[1]).toBeCloseTo(tr[1]);
        expect(tl[0]).toBeCloseTo(bl[0]);
        expect(tr[0]).toBeGreaterThan(tl[0]);
        expect(bl[1]).toBeGreaterThan(tl[1]);
        onView([tl, tr, br, bl], width, height);
        // big enough to read, whichever way the view is narrow
        const share = Math.max((tr[0] - tl[0]) / width, (bl[1] - tl[1]) / height);
        expect(share).toBeGreaterThan(HELD.high - 0.03);
    });

    it.each(SIZES)('rests with both hands ahead, palms in, apart, on a %i by %i view', (width, height) => {
        const view = { fov: armsLens(width / height), aspect: width / height };
        const left = armPose('left', body(view));
        const right = armPose('right', body(view));
        for (const { hand } of [left, right]) expect(hand.z[2]).toBeGreaterThan(0.6);
        // the right palm faces in: the back of the hand out to the right
        expect(right.hand.y[0]).toBeGreaterThan(0.3);
        const tip = (pose: ArmPose) => seen(pose, [0, -4, 24], width, height);
        expect(tip(right.hand)[0] - tip(left.hand)[0]).toBeGreaterThan(width * 0.2);
        // the deck faces up to the eyes
        expect(left.forearm.y[1]).toBeGreaterThan(0.5);
    });

    it.each(SIZES)('rises into a %i by %i view from below, the elbow out of sight', (width, height) => {
        for (const side of ['left', 'right'] as const) {
            const { forearm, hand } = armPose(side, body({ fov: armsLens(width / height), aspect: width / height }));
            const [x, y] = seen(forearm, [0, 0, ELBOW], width, height);
            expect(y > height || x < 0 || x > width, `${side} elbow at ${x}, ${y}`).toBe(true);
            const wrist = seen(forearm, [0, 0, 0], width, height);
            expect(wrist[1]).toBeLessThan(height);
            // the elbow is under the wrist: the forearm comes up into the view
            expect(y).toBeGreaterThan(wrist[1]);
            // big enough to be a hand: wrist to knuckles a good share of the view (the left one
            // rolled to show its deck, so seen more end on)
            const knuckles = seen(hand, [0, 0, 13], width, height);
            const long = Math.hypot(knuckles[0] - wrist[0], knuckles[1] - wrist[1]);
            expect(long / Math.min(width, height)).toBeGreaterThan(side === 'right' ? 0.09 : 0.075);
        }
    });

    it('bends the hand at the wrist, and lets it go as you walk and breathe', () => {
        const still = armPose('right', body());
        const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        // bent toward the palm, not straight on from the forearm
        expect(dot(still.hand.z, still.forearm.z)).toBeLessThan(0.995);
        expect(dot(still.hand.z, still.forearm.y)).toBeLessThan(0);
        expect(still.hand.origin).toEqual(still.forearm.origin);
        const walking = armPose('right', body({ phase: 0, pace: 1 }));
        expect(walking.hand.z).not.toEqual(still.hand.z);
        const later = armPose('right', body({ time: 2 }));
        expect(later.forearm.origin).not.toEqual(still.forearm.origin);
        // the two arms drift apart, never in step
        const drift = (side: 'left' | 'right') => armPose(side, body({ time: 2 })).forearm.origin[1] - armPose(side, body()).forearm.origin[1];
        expect(drift('left')).not.toBeCloseTo(drift('right'), 4);
    });

    it('swings with the feet, the two against each other', () => {
        const at = (side: 'left' | 'right', phase: number, pace: number) => armPose(side, body({ phase, pace })).forearm.origin[2];
        const swing = (side: 'left' | 'right') => at(side, Math.PI / 2, 1) - at(side, Math.PI / 2, 0);
        expect(swing('right')).toBeGreaterThan(0.02);
        expect(swing('left')).toBeLessThan(-0.02);
        expect(armPose('right', body({ phase: 1 }))).toEqual(armPose('right', body()));
    });

    it('springs a little past held up, and comes back', () => {
        const held = armPose('left', body({ raised: 1 })).forearm.origin;
        const past = armPose('left', body({ raised: 1.05 })).forearm.origin;
        expect(past).not.toEqual(held);
        expect(Math.hypot(...past.map((v, i) => v - held[i]))).toBeLessThan(0.05);
    });

    it('sets the screen over everything else under it on the deck', () => {
        const over = armVoxels('left').forearm.filter(({ at: [x, y, z] }) => x > SCREEN.x[0] && x < SCREEN.x[1] && z > SCREEN.z[0] && z < SCREEN.z[1] && y > SCREEN.y);
        expect(over).toEqual([]);
        const centre = onArm(armPose('left', body({ raised: 1 })).forearm, [0, SCREEN.y, (SCREEN.z[0] + SCREEN.z[1]) / 2]);
        expect(centre[0]).toBeCloseTo(0);
        expect(ARM_VOXEL).toBeGreaterThan(0);
    });

    it('lays an element onto the corners it is given', () => {
        const matrix = ontoCorners(
            [
                [10, 20],
                [430, 20],
                [430, 320],
                [10, 320]
            ],
            420,
            300
        );
        expect(matrix).toBe('matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,10,20,0,1)');
        const flat: [number, number] = [0, 0];
        expect(ontoCorners([flat, flat, flat, flat], 420, 300)).toBeUndefined();
    });
});
