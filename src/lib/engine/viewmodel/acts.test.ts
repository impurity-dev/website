import { describe, expect, it } from 'vitest';
import { ARM_ACTS, ARM_LASTS, ArmActor, REDUCED, sample, SHOT_AT, SPRAY_SHOTS } from './acts';
import { aloft, armPose, armsLens, type Body } from './pose';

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

/** The arms `t` seconds into an act, aimed at `aim`. */
const doing = (name: (typeof ARM_ACTS)[number], t: number, aim: [number, number, number] = [0, 0, 1]) =>
    (['left', 'right'] as const).map((side) => armPose(side, body({ act: { ...sample(name, t), aim } })));

const rest = (['left', 'right'] as const).map((side) => armPose(side, body()));
const moved = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

describe('what the arms do', () => {
    it('starts and ends every act at rest', () => {
        for (const name of ARM_ACTS) {
            expect(doing(name, 0)[0].forearm.origin, name).toEqual(rest[0].forearm.origin);
            expect(doing(name, ARM_LASTS[name])[1].forearm.origin, name).toEqual(rest[1].forearm.origin);
        }
    });

    it('fires from the deck arm, aimed at the target, and kicks as the shot leaves', () => {
        const to: [number, number, number] = [0.5, 0.2, 1];
        const [left, right] = doing('fire', ARM_LASTS.fire * (SHOT_AT - 0.02), to);
        // the left forearm points at it
        const aim = left.forearm.z;
        const want = to.map((v) => v / Math.hypot(...to));
        expect(aim[0] * want[0] + aim[1] * want[1] + aim[2] * want[2]).toBeGreaterThan(0.95);
        // up off its rest; the right barely moves
        expect(left.forearm.origin[1] - rest[0].forearm.origin[1]).toBeGreaterThan(0.08);
        expect(moved(right.forearm.origin, rest[1].forearm.origin)).toBeLessThan(0.03);
        const after = doing('fire', ARM_LASTS.fire * (SHOT_AT + 0.02), to)[0];
        expect(after.forearm.origin[2]).toBeLessThan(left.forearm.origin[2]);
    });

    it('strikes with the right hand, forward and in', () => {
        const [, right] = doing('strike', ARM_LASTS.strike * 0.5);
        expect(right.forearm.origin[2] - rest[1].forearm.origin[2]).toBeGreaterThan(0.15);
        expect(right.forearm.origin[0]).toBeLessThan(rest[1].forearm.origin[0]);
    });

    it('guards with both forearms up across the face', () => {
        const [left, right] = doing('guard', ARM_LASTS.guard * 0.5);
        for (const [i, arm] of [left, right].entries()) {
            expect(arm.forearm.origin[1] - rest[i].forearm.origin[1]).toBeGreaterThan(0.15);
            // across: each points toward the other side
            expect(Math.sign(arm.forearm.z[0])).toBe(i === 0 ? 1 : -1);
        }
    });

    it('is a machine: an act runs its time, can be cut off, and says when it fires', () => {
        const actor = new ArmActor();
        expect(actor.state).toBe('still');
        actor.act('spray');
        let shots = 0;
        for (let t = 0; t < ARM_LASTS.spray + 0.1; t += 1 / 60) {
            actor.step(1 / 60, false);
            if (actor.shot(1 / 60)) shots++;
        }
        expect(shots).toBe(SPRAY_SHOTS.length);
        expect(actor.state).toBe('still');
        actor.act('reach');
        actor.step(0.1, false);
        actor.act('guard');
        expect(actor.state).toBe('guard');
        actor.clear();
        expect(actor.state).toBe('still');
    });

    it('plants the right hand on a vault, down and ahead, bent back at the wrist', () => {
        const [, right] = doing('vault', ARM_LASTS.vault * 0.4);
        expect(right.forearm.origin[1]).toBeLessThan(rest[1].forearm.origin[1] - 0.05);
        expect(right.forearm.origin[2]).toBeGreaterThan(rest[1].forearm.origin[2] + 0.1);
    });

    it('reaches up to climb, one hand then the other', () => {
        const first = doing('climb', ARM_LASTS.climb * 0.27);
        const then = doing('climb', ARM_LASTS.climb * 0.71);
        expect(first[1].forearm.origin[1]).toBeGreaterThan(first[0].forearm.origin[1] + 0.1);
        expect(then[0].forearm.origin[1]).toBeGreaterThan(then[1].forearm.origin[1] + 0.1);
    });

    it('flings both arms out wide falling, and lets them be on the ground', () => {
        const falling = (['left', 'right'] as const).map((side) => armPose(side, body({ air: -1 })));
        for (const [i, arm] of falling.entries()) {
            expect(arm.forearm.origin[1]).toBeGreaterThan(rest[i].forearm.origin[1] + 0.05);
            expect(Math.abs(arm.forearm.origin[0])).toBeGreaterThan(Math.abs(rest[i].forearm.origin[0]));
        }
        expect(armPose('left', body({ air: 0 }))).toEqual(rest[0]);
        expect(Math.hypot(...aloft('right', 0).shift)).toBe(0);
    });

    it('does a little of it where less motion is asked for', () => {
        const full = sample('guard', 0.4).right.shift[1];
        expect(sample('guard', 0.4, true).right.shift[1]).toBeCloseTo(full * REDUCED);
    });

    it('plays a moving act in the time it is given, as the legs do', () => {
        const actor = new ArmActor();
        actor.act('vault', undefined, 0.35);
        const half = actor.step(0.175, false);
        expect(half.right.shift[2]).toBeCloseTo(sample('vault', ARM_LASTS.vault / 2).right.shift[2]);
        actor.step(0.2, false);
        expect(actor.state).toBe('still');
    });

    it('holds the ring up over the wire with the right hand through a swing', () => {
        const mid = sample('swing', ARM_LASTS.swing * 0.5);
        expect(mid.right.shift[1]).toBeGreaterThan(0.3);
        expect(mid.right.turn[1]).toBeGreaterThan(1);
        expect(mid.right.flex).toBeGreaterThan(0.5);
    });
});
