import { describe, expect, it } from 'vitest';
import { SHOT_AT, ARM_LASTS } from '#lib/engine/viewmodel/acts';
import { digitalAt, KILL, KILL_SECONDS, killPhase } from './kill';
import { HUSKS } from '#lib/visit/street/processes';

describe('a kill', () => {
    it('has a windup, a release and an after, in that order', () => {
        expect(killPhase(0)).toBe('windup');
        expect(killPhase(KILL.windup + 0.01)).toBe('release');
        expect(killPhase(KILL.windup + KILL.release + 0.01)).toBe('after');
        expect(killPhase(KILL_SECONDS + 0.01)).toBe('done');
    });

    it('leaves the one hit whole until the release, then digitises it away', () => {
        expect(digitalAt(0)).toBe(0);
        expect(digitalAt(KILL.windup + KILL.release)).toBeCloseTo(0);
        expect(digitalAt(KILL.windup + KILL.release + KILL.after / 2)).toBeCloseTo(0.5);
        expect(digitalAt(KILL_SECONDS)).toBe(1);
    });

    it('is drawn for as long as it takes, and the deck shoots as the windup ends', () => {
        expect(HUSKS.dying).toBe(KILL_SECONDS);
        expect(SHOT_AT * ARM_LASTS.fire).toBeCloseTo(KILL.windup, 1);
    });
});
