import { describe, expect, it } from 'vitest';
import { figureMatrices } from './jointed-figures';
import { dressed, PERSON_CUBE, PERSON_HEIGHT, posedFigure, posedStances, personFigure, wearOf, WEARS, type Person } from './person';
import { Material, type Frame } from '#lib/engine/voxels/town';

const FRAME: Frame = { at: (p) => p, x: [1, 0, 0], z: [0, 0, 1] };

/** Every cube of one person as they stand, in the world. */
const cubes = (person: Partial<Person>) => {
    const whole: Person = {
        at: [0, 0, 0],
        faces: [0, 1],
        pose: 'stand',
        look: dressed(0.5),
        ...person
    };
    const figure = posedFigure(whole);
    const matrices = figureMatrices([figure], posedStances([whole], FRAME, 0));
    return figure.parts.map((part, i) => ({
        material: part.material,
        half: part.size[1] / 2,
        at: [...matrices.subarray(i * 16 + 12, i * 16 + 15)]
    }));
};
const top = (bs: ReturnType<typeof cubes>, m?: number) => Math.max(...bs.filter((b) => m === undefined || b.material === m).map((b) => b.at[1]));
const sole = (bs: ReturnType<typeof cubes>) => Math.min(...bs.map((b) => b.at[1] - b.half));

describe('a person', () => {
    it('stands a person’s height, feet on the ground, a face and hair on top', () => {
        const bs = cubes({});
        expect(Math.abs(sole(bs))).toBeLessThan(0.1);
        expect(top(bs)).toBeCloseTo((PERSON_HEIGHT - 0.5) * PERSON_CUBE, 1);
        expect(top(bs, Material.Hair)).toBe(top(bs));
        expect(bs.some((b) => b.material === Material.Skin)).toBe(true);
    });

    it('faces the way it is told, what it holds out ahead of it', () => {
        const ladle = (faces: Person['faces']) => {
            const bs = cubes({ faces, pose: 'work', look: dressed(0.5, { carries: 'ladle' }) });
            const held = bs.filter((b) => b.material === Material.Metal && b.at[1] > 1);
            return [held[0].at[0] * faces[0] + held[0].at[2] * faces[1], held.length];
        };
        for (const faces of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0]
        ] as const) {
            const [ahead, many] = ladle(faces);
            expect(many).toBeGreaterThan(0);
            expect(ahead).toBeGreaterThan(0.5);
        }
    });

    it('is one of many up close: everything there is to wear turns up on someone', () => {
        const seeds = Array.from({ length: 60 }, (_, i) => (i * 0.0173) % 1);
        expect(new Set(seeds.map(wearOf)).size).toBe(WEARS.length);
        const shapes = new Set(seeds.map((s) => personFigure(dressed(s)).parts.length));
        expect(shapes.size).toBeGreaterThan(2);
    });

    it('holds an umbrella over the head', () => {
        const brolly = cubes({ pose: 'umbrella' });
        expect(top(brolly, Material.Brolly)).toBeGreaterThan(top(cubes({})));
    });

    it('sits lower, feet to the floor, on a bench or a high stool', () => {
        for (const seat of [3, 6, 10]) {
            const bs = cubes({ pose: 'sit', seat });
            expect(Math.abs(sole(bs)), `${seat}`).toBeLessThan(0.2);
            const coat = bs.filter((b) => b.material === Material.Cloth).map((b) => b.at[1]);
            expect(Math.min(...coat)).toBeGreaterThan(seat * PERSON_CUBE - 0.25);
        }
        expect(top(cubes({ pose: 'sit', seat: 3 }))).toBeLessThan(top(cubes({})));
    });
});

describe('a person digitised', () => {
    const whole: Person = {
        at: [0.1, 0, 0.1],
        faces: [0, 1],
        pose: 'stand',
        look: dressed(0.5)
    } as never;
    const drawn = (digital: number) => {
        const figure = posedFigure(whole);
        const stances = posedStances([whole], FRAME, 0).map((s) => ({ ...s, digital }));
        const m = figureMatrices([figure], stances);
        const live = figure.parts.map((_, i) => i).filter((i) => m[i * 16 + 15] !== 0);
        return { m, live };
    };

    it('keeps every cube at none, snaps the rest to a coarse grid, and has none left at all', () => {
        const [none, some, all] = [drawn(0), drawn(0.5), drawn(1)];
        expect(none.live.length).toBeGreaterThan(some.live.length);
        expect(some.live.length).toBeGreaterThan(0);
        expect(all.live).toHaveLength(0);
        for (const i of some.live) {
            const [x, y, z] = [12, 13, 14].map((k) => some.m[i * 16 + k]);
            for (const v of [x, y, z]) expect(Math.abs(v / 0.375 - Math.round(v / 0.375))).toBeLessThan(0.02);
        }
    });
});
