import { describe, expect, it } from 'vitest';
import { RollingStats } from './rolling';

describe('RollingStats', () => {
    it('reads zero when empty', () => {
        const stats = new RollingStats();

        expect([stats.count, stats.mean, stats.max, stats.p95]).toEqual([0, 0, 0, 0]);
    });

    it('keeps the mean and worst of what it has', () => {
        const stats = new RollingStats();
        [1, 2, 3, 6].forEach(stats.push);

        expect(stats.mean).toBe(3);
        expect(stats.max).toBe(6);
    });

    it('forgets the oldest reading once full', () => {
        const stats = new RollingStats({ size: 3 });
        [100, 1, 2, 3].forEach(stats.push);

        expect(stats.count).toBe(3);
        expect(stats.max).toBe(3);
    });

    it('shows the stutter the mean hides in the 95th percentile', () => {
        const stats = new RollingStats({ size: 100 });
        for (let i = 0; i < 100; i++) stats.push(i < 94 ? 1 : 50);

        expect(stats.p95).toBe(50);
        expect(stats.mean).toBeLessThan(5);
    });

    it('starts over on clear', () => {
        const stats = new RollingStats({ size: 2 });
        [5, 6, 7].forEach(stats.push);
        stats.clear();
        stats.push(1);

        expect([stats.count, stats.max]).toEqual([1, 1]);
    });
});
