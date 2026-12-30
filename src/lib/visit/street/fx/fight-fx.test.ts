import { describe, expect, it, vi } from 'vitest';
import type { Stance } from '#lib/engine/voxels/figures/jointed-figures';
import type { Pack } from '#lib/visit/street/plunge/pack';
import type { Husk } from '#lib/visit/street/town/processes';
import { KILL, KILL_SECONDS } from './kill';
import { FightFx, REACH } from './fight-fx';

const CHASER = 0;
const WALKER = 100;

const make = (steady = false, takes?: { begin: () => void }) => {
    const pack = { spawn: vi.fn(), throw: vi.fn(), stop: vi.fn(), push: vi.fn() };
    const fx = new FightFx({ pack: pack as unknown as Pack, steady, takes });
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

describe('FightFx, the deck on its target', () => {
    it('shoots a beam at a lone target and one pulse, not a beam each, at a sweep', () => {
        const lone = make();
        lone.fx.husks([husk(CHASER)]);
        draw(lone.fx, CHASER);
        lone.fx.kill(CHASER, 'zap');
        lone.fx.step(KILL.windup + 0.01);
        expect(lone.fx.shot().map((b) => b.pulse)).toEqual([false]);

        const sweep = make();
        sweep.fx.husks([husk(CHASER), husk(WALKER)]);
        draw(sweep.fx, CHASER);
        draw(sweep.fx, WALKER);
        sweep.fx.kill(CHASER, 'zap', true);
        sweep.fx.kill(WALKER, 'zap', true);
        sweep.fx.step(KILL.windup + 0.5);
        expect(sweep.fx.shot().map((b) => b.pulse)).toEqual([true]);
    });

    it('holds the body frozen where the shot hit it, the beam on it, through the dissolve', () => {
        const { fx } = make(false, { begin: vi.fn() });
        fx.husks([husk(CHASER)]);
        draw(fx, CHASER);
        fx.kill(CHASER, 'zap');
        fx.step(KILL.windup + 0.01);
        const first = fx.shot()[0].at[0];
        fx.process(stance({ at: [5, 0, 2] }), CHASER);
        fx.step(0.1);

        // it is caught where it stood: what is drawn of it stays, and the beam with it
        expect(fx.shot()[0].at[0]).toBe(first);
        expect(fx.process(stance({ at: [9, 0, 2] }), CHASER).at[0]).toBe(first);
    });

    it('stays locked on a body it has hit while it dissolves, and lets go once it is gone', () => {
        const { fx } = make(false, { begin: vi.fn() });
        fx.husks([husk(CHASER)]);
        draw(fx, CHASER);
        fx.kill(CHASER, 'zap');
        fx.husks([]);
        fx.process(stance(), CHASER);
        expect(fx.targets([0, 0, 0])).toEqual([]);
        expect(fx.locked([0, 0, 0]).map((t) => t.slot)).toEqual([CHASER]);
        expect(fx.where(CHASER)).toBeDefined();
        fx.step(5);

        expect(fx.locked([0, 0, 0])).toEqual([]);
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

describe('FightFx, a shot that charged', () => {
    const charged = () => {
        const pack = { spawn: vi.fn(), throw: vi.fn(), stop: vi.fn(), push: vi.fn() };
        const takes = { begin: vi.fn() };
        const fx = new FightFx({ pack: pack as unknown as Pack, steady: false, takes });
        return { fx, takes, pack };
    };

    it('lands at once, without the windup, and hands the body to the dissolve where it stood', () => {
        const { fx, takes, pack } = charged();
        fx.husks([husk(CHASER, 'running', 400)]);
        draw(fx, CHASER);
        fx.kill(CHASER, 'zap');
        fx.husks([husk(CHASER, 'dying', 400)]);
        // it is whole until the beam has crossed (the release), not for the windup as well
        fx.step(KILL.release - 0.05);
        expect(takes.begin).not.toHaveBeenCalled();
        expect(fx.process(stance(), CHASER).hidden).toBe(false);
        fx.step(0.1);

        expect(pack.stop).toHaveBeenCalledWith(CHASER);
        expect(takes.begin).toHaveBeenCalledTimes(1);
        const [id, at] = takes.begin.mock.calls[0];
        expect(id).toBe(400);
        expect(at[0]).toBe(1);
        expect(at[1]).toBeLessThan(0.5);
        // what was shot is the dissolve's now: not digitised as well
        expect(fx.process(stance(), CHASER)).toMatchObject({ hidden: true });
    });

    it('does not dissolve what a blow throws back, which is thrown as it was', () => {
        const { fx, takes, pack } = charged();
        fx.husks([husk(CHASER)]);
        draw(fx, CHASER);
        fx.kill(CHASER, 'punch');
        fx.step(KILL.windup + 0.01);

        expect(pack.throw).toHaveBeenCalledWith(CHASER);
        expect(takes.begin).not.toHaveBeenCalled();
    });
});

describe('FightFx, the dissolve of what the deck takes', () => {
    it('begins the dissolve where the body stood even if the process has already gone from the list', () => {
        const begin = vi.fn();
        const { fx } = make(false, { begin });
        fx.husks([husk(CHASER)]);
        draw(fx, CHASER);
        fx.kill(CHASER, 'zap');
        // the story has taken it off the list before the shot lands
        fx.husks([]);
        fx.process(stance(), CHASER);
        fx.step(KILL.release + 0.01);

        expect(begin).toHaveBeenCalledTimes(1);
        expect(begin.mock.calls[0][1][0]).toBe(1);
    });
});

describe('FightFx, a thing thrown at you', () => {
    const SLOT = 10_002;

    it('may be locked on where it is in the air, and is gone from the lock once it is not', () => {
        const { fx } = make();
        fx.throwing(SLOT, [4, 3, 9]);
        expect(fx.locked([0, 0, 0])).toEqual([{ pid: 0, slot: SLOT, at: [4, 3, 9] }]);
        expect(fx.where(SLOT)).toEqual([4, 3, 9]);
        fx.throwing(SLOT, undefined);
        expect(fx.locked([0, 0, 0])).toEqual([]);
        // where it was last is kept, for a shot that lands just after
        expect(fx.where(SLOT)).toEqual([4, 3, 9]);
    });

    it('is taken by the shot’s dissolve where it is, the deck held on it, with no one of the pack touched (plan 05)', () => {
        const begin = vi.fn();
        const { fx, pack } = make(false, { begin });
        fx.throwing(SLOT, [4, 3, 9]);
        fx.kill(SLOT, 'zap');
        expect(fx.holds(SLOT)).toBe(true);
        fx.step(KILL.release + 0.01);
        expect(begin).toHaveBeenCalledWith(SLOT, [4, 3, 9], SLOT);
        expect(fx.shot()).toEqual([expect.objectContaining({ at: [4, 3, 9], pulse: false })]);
        expect(pack.stop).not.toHaveBeenCalled();
        expect(pack.push).not.toHaveBeenCalled();
    });
});

describe('FightFx, a person the crew clears', () => {
    it('offers the people of the street, turned or not, never the pack; the one taken dissolves, is hidden and offered no more', () => {
        const begin = vi.fn();
        const { fx } = make(false, { begin });
        fx.husks([husk(WALKER), husk(CHASER)]);
        draw(fx, WALKER);
        draw(fx, CHASER);
        expect(fx.clearable().map((c) => c.slot)).toEqual([WALKER]);
        fx.clear(CHASER);
        expect(begin).not.toHaveBeenCalled();
        const calm = make(false, { begin });
        calm.fx.husks([]);
        draw(calm.fx, WALKER + 1);
        expect(calm.fx.clearable().map((c) => c.slot)).toEqual([WALKER + 1]);
        return clears(calm.fx, begin);
    });

    const clears = (fx: FightFx, begin: ReturnType<typeof vi.fn>) => {
        fx.clear(WALKER + 1);
        expect(begin).toHaveBeenCalledTimes(1);
        expect(fx.process(stance(), WALKER + 1).hidden).toBe(true);
        expect(fx.clearable()).toEqual([]);
        fx.clear(WALKER + 1);
        expect(begin).toHaveBeenCalledTimes(1);
    };

    it('dissolves in the colour of the helper whose laser took it (VESPER orange, ORIN blue)', () => {
        const begin = vi.fn();
        const { fx } = make(false, { begin });
        draw(fx, WALKER + 1);
        draw(fx, WALKER + 2);
        fx.clear(WALKER + 1, 'vesper');
        fx.clear(WALKER + 2, 'orin');
        expect(begin.mock.calls.map((c) => c[3])).toEqual(['vesper', 'orin']);
    });

    it('comes back long after, in a street that is still there', () => {
        const { fx } = make(false, { begin: vi.fn() });
        draw(fx, WALKER + 1);
        fx.clear(WALKER + 1);
        fx.step(200);
        expect(fx.process(stance(), WALKER + 1).hidden).toBeFalsy();
    });
});

describe('FightFx, what is in reach', () => {
    it('targets and takes the people near you and the pack, never the people far off, and a sweep locks and dissolves none of those', () => {
        const begin = vi.fn();
        const { fx } = make(false, { begin });
        const [near, far] = [WALKER, WALKER + 1];
        fx.husks([husk(CHASER), husk(near), husk(far)]);
        fx.process(stance({ at: [5, 0, 0] }), near);
        fx.process(stance({ at: [REACH * 3, 0, 0] }), far);
        fx.process(stance({ at: [REACH * 3, 0, 0] }), CHASER);
        expect(fx.targets([0, 0, 0]).map((t) => t.slot)).toEqual([CHASER, near]);
        for (const slot of [CHASER, near, far]) fx.kill(slot, 'zap', true);
        fx.step(KILL.windup + 0.5);
        expect(begin.mock.calls.map(([, , slot]) => slot).sort()).toEqual([CHASER, near]);
        expect(fx.holds(far)).toBe(false);
        expect(fx.locked([0, 0, 0]).some((t) => t.slot === far)).toBe(false);
    });
});
