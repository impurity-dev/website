import { describe, expect, it } from 'vitest';
import { LASER } from './crew';
import { CrewLaser } from './laser';

const run = (laser: CrewLaser, seconds: number) => {
    const seen: string[] = [];
    const powers: number[] = [];
    for (let t = 0; t < seconds; t += 0.01) {
        laser.step(0.01);
        if (seen.at(-1) !== laser.beat) seen.push(laser.beat);
        powers.push(laser.now.power);
    }
    return { seen, powers };
};

describe('a laser as a machine', () => {
    it('is idle and off until fired, then is aimed, fires, fades and is idle again, on its own', () => {
        const laser = new CrewLaser();
        expect(laser.live).toBe(false);
        expect(laser.now.power).toBe(0);
        laser.fire();
        expect(laser.beat).toBe('aim');
        const { seen } = run(laser, LASER.aim + LASER.fire + LASER.fade + 0.2);
        expect(seen).toEqual(['aim', 'fire', 'fade', 'idle']);
        expect(laser.live).toBe(false);
        expect(laser.now.power).toBe(0);
    });

    it('is faint while aimed, full when fired, and fades out without a flash', () => {
        const laser = new CrewLaser();
        laser.fire();
        const { powers } = run(laser, LASER.aim + LASER.fire + LASER.fade);
        expect(powers[5]).toBeLessThan(0.4);
        expect(Math.max(...powers)).toBe(1);
        expect(powers.some((p) => p > 0.4 && p < 1)).toBe(true);
        // the only rise to full is the beat it is fired on
        expect(powers.slice(1).filter((p, i) => p - powers[i] > 0.35)).toHaveLength(1);
    });

    it('allows only the beats in order: it may be cut off, but not fired again while on', () => {
        const laser = new CrewLaser();
        const graph = laser.machine.graph();
        expect(graph).toEqual({ idle: ['aim'], aim: ['fire', 'idle'], fire: ['fade', 'idle'], fade: ['idle'] });
        laser.fire();
        run(laser, 0.5);
        laser.fire();
        expect(laser.beat).toBe('fire');
        laser.clear();
        expect(laser.beat).toBe('idle');
    });
});
