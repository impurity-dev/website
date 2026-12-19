import { describe, expect, it } from 'vitest';
import { EMOTIONS, Expression, LOOKS } from './expression';

describe('an expression', () => {
    it('moves to any emotion and stays put when asked for the one it has', () => {
        const face = new Expression();
        const seen: string[] = [];
        face.subscribe((e) => seen.push(e));
        face.feel('afraid');
        face.feel('afraid');
        face.feel('relieved');
        expect(face.emotion).toBe('relieved');
        expect(seen).toEqual(['calm', 'afraid', 'relieved']);
    });

    it('has a look for every emotion, and alarm widens the eyes', () => {
        expect(Object.keys(LOOKS).sort()).toEqual([...EMOTIONS].sort());
        expect(LOOKS.afraid.pupil).toBeGreaterThan(LOOKS.calm.pupil);
        expect(LOOKS.angry.tilt).toBeGreaterThan(0);
        expect(LOOKS.afraid.tilt).toBeLessThan(0);
    });
});
