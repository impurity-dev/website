import { describe, expect, it } from 'vitest';
import { FLOOR } from '#lib/visit/arcade/play/arcade-acts';
import { LESSONS, LESSON_IDS, learned, type Progress } from './lessons';

const none: Progress = { spot: 'door', visited: [], listed: false, read: [], looked: [], played: [], helped: false, joined: false, asked: [], floor: FLOOR };

describe('the lessons', () => {
    it('has one for each id, each with steps to take', () => {
        expect(LESSONS.map((l) => l.id)).toEqual([...LESSON_IDS]);
        for (const lesson of LESSONS) expect(lesson.steps.length).toBeGreaterThan(0);
    });

    it('is learned when its last step is done', () => {
        const look = LESSONS.find((l) => l.id === 'look')!;
        expect(learned(look, none)).toBe(false);
        expect(learned(look, { ...none, looked: ['doors'] })).toBe(true);
    });
});
