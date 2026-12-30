import { describe, expect, it } from 'vitest';
import { Cooldown, Ease, Stopwatch } from './timers';

describe('the small behaviours', () => {
    it('a stopwatch counts only once begun, and can be stopped', () => {
        const watch = new Stopwatch();
        watch.tick(1);
        expect(watch.seconds).toBeUndefined();
        watch.start();
        watch.tick(0.5);
        watch.start(9);
        expect(watch.seconds).toBeCloseTo(0.5);
        expect(watch.running).toBe(true);
        watch.stop();
        expect(watch.running).toBe(false);
        expect(new Stopwatch({ seconds: 2 }).seconds).toBe(2);
    });

    it('an ease goes to one while on and back to nought while off, over its seconds, never past', () => {
        const ease = new Ease({ seconds: 0.8 });
        expect(ease.toward(true, 0.4)).toBeCloseTo(0.5);
        expect(ease.toward(true, 5)).toBe(1);
        expect(ease.toward(false, 0.4)).toBeCloseTo(0.5);
        expect(ease.toward(false, 5)).toBe(0);
    });

    it('a cooldown goes off after its first wait, then every wait it is given, and begins again on reset', () => {
        const cool = new Cooldown({ first: 1.2 });
        expect(cool.tick(1, 7)).toBe(false);
        expect(cool.tick(0.3, 7)).toBe(true);
        expect(cool.tick(6.9, 3)).toBe(false);
        expect(cool.tick(0.2, 3)).toBe(true);
        expect(cool.tick(2.9, 3)).toBe(false);
        cool.reset();
        expect(cool.tick(1.1, 7)).toBe(false);
        expect(cool.tick(0.2, 7)).toBe(true);
    });
});
