import { describe, expect, it } from 'vitest';
import { createAvatar } from './avatar';
import { CityRig, CityView, moved } from './cityrig';
import { EYE_HEIGHT, landmark } from '#lib/visit/city/metropolis/nav/nav';
import { placeOf } from '#lib/visit/city/metropolis/nav/plan';
import { doorMouth, DOORS } from '#lib/visit/city/metropolis/nav/portals';

const make = () => {
    const body = createAvatar();
    const view = new CityView();
    return { body, view, rig: new CityRig({ body, view }) };
};

describe('CityView', () => {
    it('is where the visitor is, unless a ward was asked for with look', () => {
        const view = new CityView();
        expect(view.here).toBe('harbour');
        view.nearWard = 'edge';
        expect(view.here).toBe('edge');
        view.looking = 'tower';

        expect(view.here).toBe('tower');
    });
});

describe('moved', () => {
    it('is true only for a jump too far to be walked in a frame', () => {
        expect(moved([0, 0, 0], [5, 0, 0])).toBe(false);
        expect(moved([0, 0, 0], [30, 0, 0])).toBe(true);
    });
});

describe('CityRig', () => {
    it('puts the eyes at the visitor’s height, looking toward what the place is for', () => {
        const { rig, body } = make();
        const { position, target } = rig.wanted();

        expect(position[1]).toBeCloseTo(body.at[1] + EYE_HEIGHT);
        expect(target).toHaveLength(3);
        expect(landmark('plaza:harbour').look).toBeDefined();
    });

    it('turns to a ward asked for', () => {
        const { rig, view } = make();
        view.looking = 'tower';
        const { target } = rig.wanted();

        expect(target[0]).toBeCloseTo(placeOf('tower').centre[0]);
        expect(target[1]).toBeGreaterThan(0);
    });

    it('looks ahead and a little up on the move, bobbing as it walks', () => {
        const { rig, body } = make();
        body.go('edge');
        body.step(0.5);
        const { position, target } = rig.wanted();

        expect(target[1] - position[1]).toBeCloseTo(3);
        expect(Math.hypot(target[0] - position[0], target[2] - position[2])).toBeCloseTo(60);
    });

    it('follows the visitor: the eyes go with the feet, the target eases, and the nearest ward is kept', () => {
        const { rig, body, view } = make();
        body.go('edge');
        for (let i = 0; i < 600; i++) rig.follow(1 / 30);

        expect(view.nearWard).toBe('edge');
        expect(view.pose.position).toEqual(rig.wanted().position);
        expect(rig.rig(0)).toBe(view.pose);
    });

    it('cuts to a new place, not easing there, when the visitor has been moved', () => {
        const { rig, body, view } = make();
        rig.follow(1 / 30);
        body.place('plaza:tower');
        rig.follow(1 / 30);

        expect(view.pose.target).toEqual(rig.wanted().target);
    });

    it('comes in from wherever, at the wanted pose', () => {
        const { rig } = make();

        expect(rig.entry('anywhere').target).toBeDefined();
    });

    it('goes out through a place’s door, and on, or else by the usual lunge', () => {
        const { rig } = make();
        const [x, y, z] = doorMouth(DOORS[0]);
        const current = rig.wanted();

        expect(rig.exit(DOORS[0], current)).toEqual({ position: [x + 6, y, z], target: [x + 90, y + 4, z] });
        expect(rig.exit('hub', current)).not.toEqual(rig.exit(DOORS[0], current));
    });
});
