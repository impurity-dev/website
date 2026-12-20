import { describe, expect, it } from 'vitest';
import { EMOTIONS } from '#lib/kit/face';
import { BEAT_EMOTION, corruptionOf, dyingOf, emotionOf, unmet } from './emotions';
import { BEATS, TIPS } from './story-script';

describe('emotions', () => {
    it('gives every beat of the script an emotion the face has, and no beat that is not in it', () => {
        expect(Object.keys(BEAT_EMOTION).sort()).toEqual(BEATS.map((b) => b.id).sort());
        for (const emotion of Object.values(BEAT_EMOTION)) expect(EMOTIONS).toContain(emotion);
    });

    it('lets WINSLOW overrun glitch, the Watcher be angry, and the rest follow the beat', () => {
        expect(emotionOf('overrun', 'x', 'ride')).toBe('glitch');
        expect(emotionOf('watcher', 'x', 'ride')).toBe('angry');
        expect(emotionOf('vesper', 'x', 'turned')).toBe(BEAT_EMOTION.turned);
    });

    it('finds the feeling of a tip by its words once the opening is over, and is calm otherwise', () => {
        expect(emotionOf('orin', TIPS.evaded.text, undefined)).toBe('relieved');
        expect(emotionOf('orin', TIPS.seen.text, undefined)).toBe('alarmed');
        expect(emotionOf('orin', 'anything else', undefined)).toBe('calm');
    });

    it('lets something creep over WINSLOW beat by beat, taking him at the notice, and no one else', () => {
        expect(corruptionOf('butler', 'ride')).toBe(0);
        expect(corruptionOf('butler', 'notice')).toBe(1);
        expect(corruptionOf('butler', 'stare')).toBeLessThan(corruptionOf('butler', 'stir'));
        expect(corruptionOf('vesper', 'notice')).toBe(0);
        expect(corruptionOf('butler', undefined)).toBe(0);
        expect(corruptionOf('butler', 'chase1')).toBe(0);
    });

    it('has WINSLOW come apart only as his last line is typed, at the notice', () => {
        expect(dyingOf('overrun', 'notice', 5, 10)).toBe(0.5);
        expect(dyingOf('overrun', 'notice', 50, 10)).toBe(1);
        expect(dyingOf('overrun', 'notice', 5, 0)).toBe(0);
        expect(dyingOf('overrun', 'seen', 5, 10)).toBe(0);
        expect(dyingOf('butler', 'notice', 5, 10)).toBe(0);
    });

    it('keeps the crew a mystery until they are met at the safe house, and no one else', () => {
        expect(unmet('vesper', 'ride')).toBe(true);
        expect(unmet('orin', 'through')).toBe(true);
        expect(unmet('vesper', 'safe')).toBe(false);
        expect(unmet('vesper', 'chase1')).toBe(true);
        expect(unmet('vesper', undefined)).toBe(false);
        expect(unmet('butler', 'ride')).toBe(false);
    });
});
