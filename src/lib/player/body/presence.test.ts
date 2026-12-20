import { describe, expect, it } from 'vitest';
import { BUILT } from '#lib/engine/effects/build';
import { FORM, formSeconds } from './form';
import { ArmsPresence } from './presence';

/** Run it shown (or not) for `seconds`, a frame at a time. */
const run = (arms: ArmsPresence, seconds: number, hidden = false, still = false) => {
    let last = arms.update(0, hidden, still);
    for (let t = 0; t < seconds; t += 1 / 60) last = arms.update(1 / 60, hidden, still);
    return last;
};

describe('your arms coming into view', () => {
    it('is built in, then the deck boots, then it is on', () => {
        const arms = new ArmsPresence();
        expect(arms.state).toBe('unseen');
        const forming = run(arms, 0.2);
        expect(arms.state).toBe('forming');
        expect(forming.deck).toBe('off');
        expect(forming.formed).toBeLessThan(1);
        run(arms, formSeconds(FORM.full.build));
        expect(arms.state).toBe('booting');
        const on = run(arms, FORM.full.boot + 0.1);
        expect(arms.state).toBe('on');
        expect(on).toMatchObject({ deck: 'on', formed: BUILT });
        expect(on.power).toBeGreaterThan(1.12);
    });

    it('is built quick after a trip, and whole again for a new visit', () => {
        const arms = new ArmsPresence();
        run(arms, 5);
        run(arms, 1, true);
        expect(arms.state).toBe('hidden');
        run(arms, formSeconds(FORM.quick.build) + FORM.quick.boot + 0.1);
        expect(arms.state).toBe('on');
        arms.reset();
        run(arms, formSeconds(FORM.quick.build) + FORM.quick.boot + 0.1);
        expect(arms.state).not.toBe('on');
    });

    it('with less motion is simply there', () => {
        const arms = new ArmsPresence();
        expect(arms.update(1 / 60, false, true)).toMatchObject({ deck: 'on', formed: BUILT });
    });

    it('hidden mid-build, the deck is dark', () => {
        const arms = new ArmsPresence();
        run(arms, 0.2);
        expect(run(arms, 0.1, true).deck).toBe('off');
    });
});
