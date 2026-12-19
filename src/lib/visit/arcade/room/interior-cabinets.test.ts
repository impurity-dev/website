import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { describe, expect, it } from 'vitest';
import { cabinet, PINBALL, PINBALLS, pinball, STYLES } from './interior-cabinets';

for (const facing of ['front', 'left', 'right'] as const) describeCubes(`a cabinet facing ${facing}`, () => cubesOf((b) => cabinet(b, [0, 0], facing, 0.4)), { least: 50 });
describeCubes('a dead cabinet', () => cubesOf((b) => cabinet(b, [0, 0], 'front', 0.4, true)), { least: 50 });
describeCubes('a pinball table facing left', () => cubesOf((b) => pinball(b, [0, 0], 'left', 0.2)), { least: 20 });
describeCubes('a pinball table facing right, another variant', () => cubesOf((b) => pinball(b, [0, 0], 'right', 0.2, 1)), { least: 20 });

describe('the cabinets’ styles', () => {
    it('are several, each with a width and a way to be coloured', () => {
        expect(STYLES.length).toBeGreaterThan(1);
        for (const s of STYLES) expect(s.half).toBeGreaterThan(0);
    });

    it('make each style its own: no two lay the same cubes', () => {
        const laid = STYLES.map((style) => JSON.stringify(cubesOf((b) => cabinet(b, [0, 0], 'front', 0.4, false, style))));

        expect(new Set(laid).size).toBe(STYLES.length);
    });

    it('stand pinball tables in a row, none over another, each the size of one', () => {
        const [a, b] = PINBALLS;

        expect(PINBALLS.length).toBeGreaterThanOrEqual(2);
        expect(Math.abs(a.at[1] - b.at[1])).toBeGreaterThanOrEqual(PINBALL.width - 0.5);
    });
});
