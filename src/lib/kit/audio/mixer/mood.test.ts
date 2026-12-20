import { describe, expect, it } from 'vitest';
import { introSnapshot } from '#lib/visit/city/metropolis/life/intro';
import { soundMood } from './mood';

describe('soundMood', () => {
    it('is calm and has no heartbeat when nothing is looking', () => {
        expect(soundMood(undefined)).toEqual({ tension: 0, heart: 0, closeness: 0 });
    });

    it('tightens and quickens the heart as it closes in', () => {
        const searching = soundMood(introSnapshot('searching'));
        const locked = soundMood(introSnapshot('locked'));
        expect(searching.heart).toBeGreaterThan(0);
        expect(locked.tension).toBeGreaterThan(searching.tension);
        expect(locked.heart).toBeGreaterThan(searching.heart);
    });

    it('flat-lines when traced', () => {
        expect(soundMood({ ...introSnapshot('locked'), traced: true }).heart).toBe(0);
    });

    it('lets you hear your pulse when one miss from the end', () => {
        const weak = soundMood({ ...introSnapshot(undefined), integrity: 30 });
        expect(weak.heart).toBeGreaterThan(0);
    });
});
