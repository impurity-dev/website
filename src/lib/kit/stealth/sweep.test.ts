import { describe, expect, it } from 'vitest';
import { REACTION_GRACE, SWEEP, SWEEP_PERIOD, Sweep, sightAt } from './sweep';

const running = () => {
    const sweep = new Sweep();
    sweep.start();
    return sweep;
};
const run = (sweep: Sweep, seconds: number, step = 0.05) => {
    for (let t = 0; t < seconds - 1e-9; t += step) sweep.sights.send({ type: 'tick', dt: step });
};

describe('the eye’s round', () => {
    it('goes clear, turning, looking, and round again', () => {
        const sweep = running();
        const seen: string[] = [];
        sweep.sights.onChange(({ to }) => seen.push(to));

        run(sweep, SWEEP_PERIOD * 2 + 0.2);
        // the third round has not begun yet

        expect(seen).toEqual(['turning', 'sweeping', 'clear', 'turning', 'sweeping', 'clear']);
    });

    it('keeps to the clock however the time is cut up', () => {
        const nearEdge = (clock: number) => [0, SWEEP.clear, SWEEP.clear + SWEEP.turning, SWEEP_PERIOD].some((edge) => Math.abs((clock % SWEEP_PERIOD) - edge) < 1e-6);
        for (const step of [0.03, 0.05, 0.1, 0.37]) {
            const sweep = running();
            let clock = 0;
            for (let i = 0; i < 400; i++) {
                sweep.sights.send({ type: 'tick', dt: step });
                // steps over 0.1s are cut short, as after a stall
                clock += Math.min(0.1, step);
                if (!nearEdge(clock)) expect(sweep.sight, `${step}s steps at ${clock}`).toBe(sightAt(clock));
            }
        }
    });

    it('reports where in the round it is, for a meter', () => {
        const sweep = running();
        run(sweep, SWEEP.clear + 0.5);

        expect(sweep.sight).toBe('turning');
        expect(sweep.clock).toBeCloseTo(SWEEP.clear + 0.5, 1);
    });

    it('forgives a move made as the eye begins to turn, not once it has', () => {
        const sweep = running();
        run(sweep, SWEEP.clear + REACTION_GRACE / 2);
        expect(sweep.sight).toBe('turning');
        expect(sweep.seen).toBe(false);

        run(sweep, REACTION_GRACE);
        expect(sweep.seen).toBe(true);
    });

    it('never forgives once it is looking', () => {
        const sweep = running();
        run(sweep, SWEEP.clear + SWEEP.turning + 0.1);

        expect(sweep.sight).toBe('sweeping');
        expect(sweep.seen).toBe(true);
    });

    it('is never seen while clear', () => {
        const sweep = running();

        expect(sweep.seen).toBe(false);
        run(sweep, SWEEP.clear - 0.2);
        expect(sweep.seen).toBe(false);
    });

    it('starts over when reset, and when its place is entered again', () => {
        const sweep = running();
        run(sweep, SWEEP.clear + 1);

        sweep.reset();
        expect(sweep.sight).toBe('clear');
        expect(sweep.clock).toBe(0);

        run(sweep, SWEEP.clear + 1);
        sweep.stop();
        sweep.start();
        expect(sweep.clock).toBe(0);
    });

    it('takes only a short step after a stall', () => {
        const sweep = running();

        sweep.sights.send({ type: 'tick', dt: 60 });

        expect(sweep.clock).toBeLessThan(0.2);
    });
});
