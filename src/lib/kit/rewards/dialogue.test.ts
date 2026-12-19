import { describe, expect, it } from 'vitest';
import { asked, progressed, READY, taken } from './dialogue';
import { REWARDS } from './rewards';

describe('dialogue', () => {
    it('says how far along the errand is', () => {
        expect(progressed(1, 3)).toContain('1 of 3');
        expect(asked({ ask: 'read two' } as never)).toContain('read two');
        expect(READY).toContain('take');
    });

    it('explains what the rewards are for only the first time one is taken', () => {
        expect(taken(REWARDS[0], 1)).toHaveLength(3);
        expect(taken(REWARDS[0], 2)).toHaveLength(2);
    });

    it('sends you to the blackout once all are held', () => {
        expect(taken(REWARDS[0], REWARDS.length).at(-1)).toContain('blackout');
        expect(taken(REWARDS[0], 2).at(-1)).toContain(`2 of ${REWARDS.length}`);
    });
});
