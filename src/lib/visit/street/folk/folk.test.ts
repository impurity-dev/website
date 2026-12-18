import { describe, expect, it } from 'vitest';
import { COATS, dogFigure, gestureAt, robotFigure } from './folk';

describe('the street folk', () => {
    it('gestures the same way for the same seed and moment', () => {
        expect(gestureAt(3, 1.5)).toEqual(gestureAt(3, 1.5));
    });

    it('makes a dog and a robot for any seed', () => {
        for (const seed of [0, 1, 7]) {
            expect(dogFigure(COATS[0], seed)).toBeDefined();
            expect(robotFigure(seed)).toBeDefined();
        }
    });

    it('is the same dog for the same seed', () => {
        expect(dogFigure(COATS[0], 4)).toEqual(dogFigure(COATS[0], 4));
    });
});
