import { describe, expect, it, vi } from 'vitest';
import type { Stance } from '#lib/engine/voxels/figures/jointed-figures';
import type { Pack } from '#lib/visit/street/plunge/pack';
import type { Husk } from '#lib/visit/street/town/processes';
import { KILL, KILL_SECONDS } from './kill';
import { FightFx } from './fight-fx';

const CHASER = 0;
const WALKER = 100;

const make = (steady = false) => {
    const pack = { spawn: vi.fn(), throw: vi.fn(), stop: vi.fn(), push: vi.fn() };
    const fx = new FightFx({ pack: pack as unknown as Pack, steady });
    return { fx, pack };
};
const stance = (over: Partial<Stance> = {}): Stance => ({ at: [1, 0, 2], facing: [0, 1], ...over });
const husk = (slot: number, state: Husk['state'] = 'running', pid = 400 + slot): Husk => ({ slot, pid, state });
/** Draw a husk once, so that it has a body to hit. */
const draw = (fx: FightFx, slot: number) => fx.process(stance(), slot);

describe('FightFx, the pack', () => {
    it('spawns a chaser that is new in its slot, but not the first time they are listed', () => {
        const { fx, pack } = make();
        fx.husks([husk(CHASER, 'running', 400)]);
        expect(pack.spawn).not.toHaveBeenCalled();
        fx.husks([husk(CHASER, 'running', 401)]);

        expect(pack.spawn).toHaveBeenCalledWith(CHASER);
    });

    it('does not spawn anything for a walker in the crowd', () => {
        const { fx, pack } = make();
        fx.husks([husk(CHASER)]);
        fx.husks([husk(WALKER, 'running', 1), husk(CHASER)]);
        fx.husks([husk(WALKER, 'running', 2), husk(CHASER)]);

        expect(pack.spawn).not.toHaveBeenCalled();
    });
});

describe('FightFx, drawing a person', () => {
    it('leaves a person alone while none are processes', () => {
        const { fx } = make();

        expect(fx.process(stance(), 5)).toEqual({ ...stance(), hidden: false });
    });

    it('remembers where each was drawn, about its middle, for the deck to aim at', () => {
        const { fx } = make();
        fx.husks([husk(CHASER)]);
        draw(fx, CHASER);

        expect(fx.bodies.get(CHASER)![0]).toBe(1);
        expect(fx.bodies.get(CHASER)![1]).toBeGreaterThan(0);
    });

    it('hides one that is no longer a process, and forgets where it was', () => {
        const { fx } = make();
        fx.husks([husk(CHASER), husk(WALKER)]);
        draw(fx, WALKER);
        fx.husks([husk(CHASER)]);

        expect(fx.process(stance(), WALKER).hidden).toBe(true);
        expect(fx.bodies.has(WALKER)).toBe(false);
    });

    it('draws one dying as digital and glitching, and gone once it has dropped out', () => {
        const { fx } = make();
        fx.husks([husk(CHASER, 'dying')]);
        const dying = fx.process(stance(), CHASER);

        expect(dying.glitch).toBe(1);
        expect(dying.digital).toBe(1);
        expect(dying.hidden).toBe(true);
    });

    it('holds a hit one whole through the windup, then digitises it, with no flicker if steady', () => {
        const { fx } = make();
        fx.husks([husk(CHASER)]);
        draw(fx, CHASER);
        fx.kill(CHASER, 'zap');
        fx.husks([husk(CHASER, 'dying')]);
        expect(fx.process(stance(), CHASER).digital).toBeUndefined();
        fx.step(KILL.windup + KILL.release + 0.4);
        const mid = fx.process(stance(), CHASER);

        expect(mid.digital).toBeGreaterThan(0);
        expect(mid.digital).toBeLessThan(1);
        const steady = make(true);
        steady.fx.husks([husk(CHASER, 'dying')]);
        expect(steady.fx.process(stance(), CHASER).digital).toBe(1);
    });
});

describe('FightFx, killing', () => {
    it('throws the one struck by a blow when the windup is over, and shoots no beam', () => {
        const { fx, pack } = make();
        fx.husks([husk(CHASER)]);
        draw(fx, CHASER);
        fx.kill(CHASER, 'punch');
        fx.step(KILL.windup - 0.05);
        expect(pack.throw).not.toHaveBeenCalled();
        fx.step(0.1);

        expect(pack.throw).toHaveBeenCalledWith(CHASER);
        expect(fx.shot()).toEqual([]);
    });

    it('stops the one shot, sends a beam to where it stood, and shoves the pack back for a chaser', () => {
        const { fx, pack } = make();
        fx.husks([husk(CHASER)]);
        draw(fx, CHASER);
        fx.kill(CHASER, 'zap');
        fx.step(KILL.windup + 0.01);

        expect(pack.stop).toHaveBeenCalledWith(CHASER);
        expect(pack.push).toHaveBeenCalled();
        expect(fx.shot()).toHaveLength(1);
        expect(fx.shot()[0].at).toEqual(fx.bodies.get(CHASER));
    });

    it('does not push the pack for a walker shot, and sends no beam where nothing was drawn', () => {
        const { fx, pack } = make();
        fx.husks([husk(CHASER), husk(WALKER)]);
        fx.kill(WALKER, 'zap');
        fx.step(KILL.windup + 0.01);

        expect(pack.stop).toHaveBeenCalledWith(WALKER);
        expect(pack.push).not.toHaveBeenCalled();
        expect(fx.shot()).toEqual([]);
    });

    it('lets a beam wear off, and gives each its own number', () => {
        const { fx } = make();
        fx.husks([husk(CHASER), husk(1)]);
        draw(fx, CHASER);
        draw(fx, 1);
        fx.kill(CHASER, 'zap');
        fx.kill(1, 'zap');
        fx.step(KILL.windup + 0.5);

        expect(new Set(fx.shot().map((s) => s.id)).size).toBe(fx.shot().length);
        fx.step(5);
        expect(fx.shot()).toEqual([]);
    });

    it('sets a sweep’s shots a little apart, one after another', () => {
        const { fx, pack } = make();
        fx.husks([husk(0), husk(1), husk(2)]);
        for (const i of [0, 1, 2]) {
            draw(fx, i);
            fx.kill(i, 'zap');
        }
        fx.step(KILL.windup + 0.001);
        expect(pack.stop).toHaveBeenCalledTimes(1);
        fx.step(0.2);

        expect(pack.stop).toHaveBeenCalledTimes(3);
    });

    it('forgets a kill once it is over', () => {
        const { fx } = make();
        fx.husks([husk(CHASER)]);
        draw(fx, CHASER);
        fx.kill(CHASER, 'zap');
        fx.step(KILL_SECONDS + 1);
        fx.husks([husk(CHASER)]);

        expect(fx.process(stance(), CHASER).digital).toBeUndefined();
    });
});

describe('FightFx, what may be killed', () => {
    it('is those running and drawn, the pack before the rest, the nearest first', () => {
        const { fx } = make();
        fx.husks([husk(0), husk(1), husk(WALKER), husk(WALKER + 1, 'dying')]);
        fx.process(stance({ at: [50, 0, 0] }), 0);
        fx.process(stance({ at: [5, 0, 0] }), 1);
        fx.process(stance({ at: [1, 0, 0] }), WALKER);
        fx.process(stance({ at: [2, 0, 0] }), WALKER + 1);

        expect(fx.targets([0, 0, 0]).map((t) => t.slot)).toEqual([1, 0, WALKER]);
    });

    it('is none when nothing is drawn', () => {
        const { fx } = make();
        fx.husks([husk(0)]);

        expect(fx.targets([0, 0, 0])).toEqual([]);
    });
});
