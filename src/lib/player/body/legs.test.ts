import { describe, expect, it } from 'vitest';
import { BONES, kneeOf, LEG_HOLD, LEG_LASTS, LEG_MOVES, LegActor, legPose, legSeen, legShown, STANCES, turnedAway, type LegMoveName } from './legs';
import { armsLens } from './pose';

const SIZES = [16 / 9, 390 / 780];
const at = (name: LegMoveName, share: number, side: 'left' | 'right' = 'right') => legPose(side, { move: { name, t: LEG_LASTS[name] * share } });
const seen = (name: LegMoveName, share: number, side: 'left' | 'right' = 'right') => SIZES.every((aspect) => legSeen(at(name, share, side), armsLens(aspect), aspect));
const dist = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

describe('your legs', () => {
    it('are out of sight standing, looking ahead, on either shape of view', () => {
        for (const aspect of SIZES) for (const side of ['left', 'right'] as const) expect(legSeen(legPose(side, {}), armsLens(aspect), aspect)).toBe(false);
    });

    it('are never drawn standing, but are in the fall, on either shape of view', () => {
        const body = {};
        expect(legShown(legPose('right', body), body, armsLens(16 / 9), 16 / 9)).toBe(false);
        const falling = { move: { name: 'fall' as const, t: 2 } };
        for (const aspect of SIZES) for (const side of ['left', 'right'] as const) expect(legShown(legPose(side, falling), falling, armsLens(aspect), aspect)).toBe(true);
    });

    it.each([
        ['vault', 0.45],
        ['leap', 0.4],
        ['drop', 0.65],
        ['slide', 0.5],
        ['climb', 0.25]
    ] as const)('show in a %s', (name, share) => {
        expect(seen(name, share)).toBe(true);
        // and are gone again once it is over
        expect(at(name, 1)).toEqual(legPose('right', {}));
    });

    it('show in a hop, both legs together, on either shape of view', () => {
        expect(seen('hop', 0.35, 'left')).toBe(true);
        expect(seen('hop', 0.55, 'right')).toBe(true);
        expect(at('hop', 1)).toEqual(legPose('right', {}));
    });

    it('go together in a hop and a slide: both knees up as one, both boots out as one, neither wide of the body (Mirror’s Edge, owner 2026-12-28)', () => {
        for (const name of ['hop', 'slide'] as const)
            for (const u of [0.2, 0.4, 0.6, 0.8]) {
                const [left, right] = [at(name, u, 'left'), at(name, u, 'right')];
                expect(left.shin.origin[1]).toBeCloseTo(right.shin.origin[1], 5);
                expect(left.boot.origin[2]).toBeCloseTo(right.boot.origin[2], 5);
                expect(Math.abs(left.boot.origin[0])).toBeLessThan(0.6);
            }
    });

    it('keeps each bone its length, the knee bent forward', () => {
        for (const stance of Object.values(STANCES)) {
            const knee = kneeOf(stance);
            expect(dist(knee, stance.hip)).toBeCloseTo(BONES.thigh, 4);
            expect(knee[2]).toBeGreaterThanOrEqual(Math.min(stance.hip[2], stance.foot[2]) - 0.05);
        }
        const { thigh, shin } = at('vault', 0.45);
        expect(dist(thigh.origin, shin.origin)).toBeCloseTo(BONES.thigh, 4);
    });

    it('vaults with one knee up and the other trailing', () => {
        const [left, right] = [at('vault', 0.45, 'left'), at('vault', 0.45, 'right')];
        expect(right.shin.origin[1]).toBeGreaterThan(left.shin.origin[1] + 0.2);
        expect(left.boot.origin[2]).toBeLessThan(0);
    });

    it('mirrors the left leg across', () => {
        const [left, right] = [legPose('left', {}), legPose('right', {})];
        expect(left.shin.origin[0]).toBeCloseTo(-right.shin.origin[0]);
        expect(left.shin.origin[1]).toBeCloseTo(right.shin.origin[1]);
    });

    it('does none of it where less motion is asked for', () => {
        expect(legPose('right', { move: { name: 'leap', t: 0.3 } }, true)).toEqual(legPose('right', {}));
    });

    it('is a machine: a move runs its time, can be cut off', () => {
        const legs = new LegActor();
        expect(legs.state).toBe('still');
        expect(legs.began()).toBeUndefined();
        legs.move('vault');
        expect(legs.began()).toEqual({ name: 'vault', seconds: LEG_LASTS.vault });
        expect(legs.began()).toBeUndefined();
        const now = legs.step(0.1);
        expect(now?.name).toBe('vault');
        expect(now?.t).toBeCloseTo(0.1);
        for (let t = 0; t < LEG_LASTS.vault * LEG_HOLD; t += 0.05) legs.step(0.05);
        legs.move('drop');
        expect(legs.state).toBe('drop');
        expect(legs.began()?.name).toBe('drop');
        for (let t = 0; t < LEG_LASTS.drop + 0.1; t += 0.05) legs.step(0.05);
        expect(legs.state).toBe('still');
        legs.move('fall');
        legs.clear();
        expect(legs.state).toBe('still');
        expect(legs.began()).toBeUndefined();
        expect(LEG_MOVES).toContain('fall');
    });

    it('lets a move run far enough to be seen before the next cuts it off', () => {
        const legs = new LegActor();
        legs.move('vault');
        legs.step(0.1);
        legs.began();
        legs.move('leap');
        legs.move('drop');
        expect(legs.state).toBe('vault');
        expect(legs.began()).toBeUndefined();
        let t = 0.1;
        while (legs.state === 'vault') t += (legs.step(0.02), 0.02);
        expect(t).toBeGreaterThanOrEqual(LEG_LASTS.vault * LEG_HOLD - 1e-9);
        expect(t).toBeLessThan(LEG_LASTS.vault * LEG_HOLD + 0.05);
        // the latest asked for goes next
        expect(legs.state).toBe('drop');
        expect(legs.began()?.name).toBe('drop');
    });

    it('falls at once, whatever was under way; a clear forgets what waited', () => {
        const legs = new LegActor();
        legs.move('vault');
        legs.step(0.05);
        legs.move('fall');
        expect(legs.state).toBe('fall');
        const other = new LegActor();
        other.move('vault');
        other.move('leap');
        other.clear();
        for (let i = 0; i < 40; i++) other.step(0.05);
        expect(other.state).toBe('still');
    });

    it('plays a move given its own time faster or slower to fit, holding for its share', () => {
        const legs = new LegActor();
        legs.move('vault', 0.35);
        expect(legs.began()).toEqual({ name: 'vault', seconds: 0.35 });
        // half its time is half the vault
        expect(legs.step(0.175)?.t).toBeCloseTo(LEG_LASTS.vault / 2);
        legs.step(0.18);
        expect(legs.state).toBe('still');
        // a long one holds off the next for its own share
        legs.move('swing', 2);
        legs.move('drop');
        legs.step(2 * LEG_HOLD - 0.1);
        expect(legs.state).toBe('swing');
        legs.step(0.2);
        expect(legs.state).toBe('drop');
    });

    it('swings under the wire: knees up to it, legs out ahead, down to land', () => {
        expect(seen('swing', 0.45)).toBe(true);
        expect(at('swing', 0.45).boot.origin[2]).toBeGreaterThan(at('swing', 0.72).boot.origin[2]);
        expect(at('swing', 1)).toEqual(legPose('right', {}));
    });
});

describe('the boots in the fall', () => {
    it('point their toes away, down toward the maw, with their tops up to you, never turned over', () => {
        for (const side of ['left', 'right'] as const)
            for (let t = 0; t < 12; t += 0.25) {
                const { boot } = legPose(side, { move: { name: 'fall', t } });
                // toes away from the eyes (the maw), the top of the foot up, the sole under it
                expect(boot.z[2], `${side} toe at ${t}`).toBeGreaterThan(0.5);
                expect(boot.y[1], `${side} top at ${t}`).toBeGreaterThan(0.3);
            }
    });
});

describe('your legs, with the head turned away from the body', () => {
    const slide = (side: 'left' | 'right' = 'right') => at('slide', 0.5, side);

    it('stay put while the head looks round: they swing to the right of the view, and out of it looking back', () => {
        const body = slide();
        expect(turnedAway(body, 0)).toBe(body);
        const aside = turnedAway(body, 0.5);
        expect(aside.boot.origin[0]).toBeGreaterThan(body.boot.origin[0]);
        for (const aspect of SIZES) {
            expect(legSeen(body, armsLens(aspect), aspect)).toBe(true);
            expect(legSeen(turnedAway(body, Math.PI), armsLens(aspect), aspect)).toBe(false);
        }
        // and are back in view once the head is round again
        expect(turnedAway(turnedAway(body, 2), -2).boot.origin[2]).toBeCloseTo(body.boot.origin[2], 6);
    });

    it('keep their size as they turn', () => {
        const body = slide('left');
        const turned = turnedAway(body, 1.2);
        expect(dist(turned.boot.origin, turned.shin.origin)).toBeCloseTo(dist(body.boot.origin, body.shin.origin), 6);
    });
});
