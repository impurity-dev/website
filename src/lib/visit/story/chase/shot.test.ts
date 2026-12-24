import { describe, expect, it } from 'vitest';
import { CHARGE_SLOW, PUNCH, Shot, SHOT } from './shot';

const TARGET = { slots: [3], pid: 4242 };

const setup = (quickness?: number) => {
    const shot = new Shot({ quickness });
    const phases: string[] = [];
    shot.machine.onChange(({ to }) => phases.push(to));
    const pass = (seconds: number) => {
        for (let t = 0; t < seconds - 1e-9; t += 0.05) shot.send({ type: 'tick', dt: 0.05 });
    };
    return { shot, phases, pass };
};

describe('the shot', () => {
    it('runs charging, firing, dissolving, recoiling and recharging, then is ready again', () => {
        const { shot, phases, pass } = setup();
        expect(shot.idle).toBe(true);
        shot.send({ type: 'kill', target: TARGET });
        expect(shot.target).toEqual(TARGET);
        pass(Object.values(SHOT).reduce((a, b) => a + b, 0) + 0.3);
        expect(phases).toEqual(['charging', 'holding', 'firing', 'dissolving', 'recoiling', 'recharging', 'idle']);
        expect(shot.target).toBeUndefined();
    });

    it('loses a kill typed while busy, and does not queue it', () => {
        const { shot, phases, pass } = setup();
        shot.send({ type: 'kill', target: TARGET });
        shot.send({ type: 'kill', target: { slots: [9], pid: 1 } });
        expect(shot.ignored).toBe(1);
        expect(shot.target).toEqual(TARGET);
        pass(4);
        expect(phases.filter((p) => p === 'charging')).toHaveLength(1);
        expect(shot.idle).toBe(true);
    });

    it('goes back to idle when the target is lost while charging, not after', () => {
        const a = setup();
        a.shot.send({ type: 'kill', target: TARGET });
        a.shot.send({ type: 'lost' });
        expect(a.shot.idle).toBe(true);
        const b = setup();
        b.shot.send({ type: 'kill', target: TARGET });
        b.pass(SHOT.charging + SHOT.holding + 0.1);
        b.shot.send({ type: 'lost' });
        expect(b.shot.phase).toBe('firing');
        // held, a beat before it fires, it can still be called off
        const c = setup();
        c.shot.send({ type: 'kill', target: TARGET });
        c.pass(SHOT.charging + 0.1);
        expect(c.shot.phase).toBe('holding');
        c.shot.send({ type: 'lost' });
        expect(c.shot.idle).toBe(true);
    });

    it('slows the world only while it charges, and reports progress through each part', () => {
        const { shot, pass } = setup();
        expect(shot.pace).toBe(1);
        shot.send({ type: 'kill', target: TARGET });
        expect(shot.pace).toBe(CHARGE_SLOW);
        pass(SHOT.charging / 2);
        expect(shot.progress).toBeGreaterThan(0.4);
        expect(shot.progress).toBeLessThan(0.6);
        pass(SHOT.charging);
        expect(shot.pace).toBe(1);
    });

    it('is a quick blow for a punch: no slowed world, and over in a moment', () => {
        const { shot, phases, pass } = setup();
        shot.send({ type: 'kill', target: { ...TARGET, punch: true } });
        expect(shot.pace).toBe(1);
        pass(PUNCH.charging + PUNCH.firing + PUNCH.recoiling + PUNCH.recharging + 0.4);
        expect(phases.at(-1)).toBe('idle');
        expect(PUNCH.charging + PUNCH.firing).toBeLessThan(SHOT.charging);
    });

    it('is quicker later in the chase', () => {
        const { shot, pass } = setup(0.5);
        shot.send({ type: 'kill', target: TARGET });
        pass(SHOT.charging * 0.5 + 0.1);
        expect(shot.phase).toBe('holding');
        const usual = setup();
        usual.shot.send({ type: 'kill', target: TARGET });
        usual.pass(SHOT.charging * 0.5 + 0.1);
        expect(usual.shot.phase).toBe('charging');
    });

    it('only moves along its graph', () => {
        const { shot } = setup();
        expect(shot.machine.graph()).toEqual({
            idle: ['charging'],
            charging: ['holding', 'idle'],
            holding: ['firing', 'idle'],
            firing: ['dissolving'],
            dissolving: ['recoiling'],
            recoiling: ['recharging'],
            recharging: ['idle']
        });
    });
});
