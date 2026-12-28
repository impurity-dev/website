import { describe, expect, it } from 'vitest';
import { figureMatrices, swapAt, type Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { dressed, J, personFigure } from '#lib/engine/voxels/figures/person';
import { FOLK, Material } from '#lib/engine/voxels/town';
import { EYES_MOST, FORMS, SEGMENTS, formOf, turnedAt, turnedFigure, TURNING, variety, watching, writhe } from './turned';
import { chaserLook } from '#lib/visit/street/ways/chasers';
import { PEOPLE } from './people';

const look = dressed(0.4);
const figure = turnedFigure(personFigure(look), look);
const stance: Stance = { at: [0, 0, 0], facing: [1, 0] };

/** Which parts are drawn, and with what material. */
const drawn = (turn?: number) => {
    const out = figureMatrices([figure], [{ ...stance, turn }]);
    return figure.parts.flatMap((part, i) => (out[i * 16 + 15] ? [{ part, material: out[i * 16 + 11] }] : []));
};

describe('the people turning', () => {
    it('shows a person until they turn, then what they become', () => {
        expect(drawn().length).toBe(personFigure(look).parts.length);
        expect(drawn().some((d) => d.part.form === 'monster')).toBe(false);
        expect(drawn(1).some((d) => d.part.form === 'human')).toBe(false);
        expect(drawn(1).some((d) => d.part.form === 'monster')).toBe(true);
    });

    it('lights the eyes of one who has them on you, and only then', () => {
        const eyes = (turn?: number) => drawn(turn).filter((d) => d.part.form === 'stare').length;
        expect(eyes()).toBe(0);
        expect(eyes(0)).toBe(2);
        expect(eyes(1)).toBe(0);
    });

    it('goes over a few cubes at a time', () => {
        const half = drawn(0.5);
        expect(half.some((d) => d.part.form === 'human')).toBe(true);
        expect(half.some((d) => d.part.form === 'monster')).toBe(true);
        for (let i = 0; i < 200; i++) expect(swapAt(i)).toBeLessThan(1);
    });

    it('marks one who is turning for the shader, even before a cube has changed', () => {
        expect(drawn().every((d) => d.material < FOLK)).toBe(true);
        expect(drawn(0).every((d) => d.material >= FOLK)).toBe(true);
    });

    it('turns each in their own moment, and at once under reduced motion', () => {
        expect(turnedAt(0.5, undefined).turn).toBe(0);
        expect(turnedAt(1, 0.1).turn).toBe(0);
        expect(turnedAt(0, 0.8).glitch).toBeGreaterThan(0.9);
        expect(turnedAt(1, TURNING.spread + TURNING.seconds).turn).toBe(1);
        expect(turnedAt(1, 0, true)).toEqual({ turn: 1, glitch: 0 });
    });

    it('lays a tentacle’s cubes end to end, none sunk into the last (else they read as flat slabs)', () => {
        const chain = figure.parts.filter(
            (p) => p.form === 'monster' && (p.material === Material.Gloom || p.material === Material.Skin) && p.joint !== J.neck && p.joint !== undefined
        );
        expect(chain.length).toBeGreaterThanOrEqual(4 * 16);
        for (let i = 1; i < chain.length; i++) {
            const [a, b] = [chain[i - 1], chain[i]];
            // the next tentacle starts afresh: only a neighbour in the same one is judged
            if (Math.abs(a.at[0] - b.at[0]) > 1e-9 || Math.abs(a.at[2] - b.at[2]) > 1e-9) continue;
            expect(Math.abs(b.at[1] - a.at[1])).toBeGreaterThanOrEqual((a.size[1] + b.size[1]) / 2 - 1e-9);
        }
    });

    it('gives every joint of a tentacle its own bend', () => {
        expect(writhe(figure, [], 1, 0.3)).toHaveLength(figure.joints.length);
    });

    it('turns heads to you, and bodies after unless they sit', () => {
        for (const person of PEOPLE) {
            const behind = watching(person, stance, [0, 10], 1);
            const neck = behind.angles!.at(-1)!;
            if (person.pose === 'sit') expect(neck).toBeCloseTo(1.4);
            else {
                expect(behind.facing[1]).toBeCloseTo(1);
                expect(neck).toBeCloseTo(0);
            }
        }
    });
});

describe('a person’s cubes stay cubes', () => {
    const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

    it('keeps every cube’s three axes square to each other, at its own size, however the tentacles writhe', () => {
        const bad: string[] = [];
        for (const time of [0, 0.7, 1.9, 3.3, 6.1]) {
            for (const reach of [0, 0.5, 1]) {
                const angles = writhe(figure, [], time, 0.37, reach);
                const out = figureMatrices([figure], [{ ...stance, angles, turn: 1, glitch: 0.5 }]);
                figure.parts.forEach((part, i) => {
                    const o = i * 16;
                    if (!out[o + 15]) return;
                    const [x, y, z] = [0, 4, 8].map((c) => [out[o + c], out[o + c + 1], out[o + c + 2]]);
                    const [w, h, d] = part.size;
                    const off = (a: number, b: number) => Math.abs(a - b) > 1e-4 * Math.max(1, b);
                    if (off(Math.hypot(...x), w) || off(Math.hypot(...y), h) || off(Math.hypot(...z), d)) bad.push(`${i} size t${time} r${reach}`);
                    const square = (a: readonly number[], b: readonly number[], la: number, lb: number) => Math.abs(dot(a, b)) > 1e-4 * la * lb;
                    if (square(x, y, w, h) || square(y, z, h, d) || square(x, z, w, d)) bad.push(`${i} shear t${time} r${reach}`);
                });
            }
        }
        expect(bad).toEqual([]);
    });
});

describe('no two of them alike', () => {
    const seeds = Array.from({ length: 24 }, (_, i) => (i * 0.618034 + 0.13) % 1);

    it('varies by seed, always the same for one, within bounds', () => {
        for (const seed of seeds) {
            const v = variety(seed);
            expect(variety(seed)).toEqual(v);
            expect(v.count).toBeGreaterThanOrEqual(4);
            expect(v.count).toBeLessThanOrEqual(6);
            expect(v.eyes).toBeGreaterThanOrEqual(1);
            expect(v.eyes).toBeLessThanOrEqual(EYES_MOST);
            expect(v.fat).toBeGreaterThan(1);
            expect(v.curl).toBeGreaterThan(0.5);
        }
        expect(new Set(seeds.map((s) => JSON.stringify(variety(s)))).size).toBeGreaterThan(12);
    });

    it('builds each its own tentacles and eyes, the same joints for all, the eyes capped', () => {
        const made = seeds.map((seed) => {
            const l = dressed(seed);
            const f = turnedFigure(personFigure(l), { ...l, seed });
            return { f, eyes: f.parts.filter((p) => p.material === Material.Watching).length };
        });
        expect(new Set(made.map((m) => m.f.parts.length)).size).toBeGreaterThan(5);
        // the same joints for those of one form (the halo and the arms have more)
        expect(new Set(made.map((m) => m.f.joints.length)).size).toBeLessThanOrEqual(3);
        // the head's two, and no more than its own few, and a form's own
        for (const m of made) expect(m.eyes).toBeLessThanOrEqual(2 + EYES_MOST + 12);
    });
});

describe('the four forms of the pack', () => {
    const seeds = { halo: 0.1, maw: 0.3, arms: 0.55, hump: 0.8 } as const;
    const made = (seed: number) => {
        const own = dressed(seed);
        return { own, figure: turnedFigure(personFigure(own), own) };
    };

    it('are told apart by the person’s seed, four of them, and a pack of twelve has all four', () => {
        for (const [form, seed] of Object.entries(seeds)) expect(formOf(seed)).toBe(form);
        expect(new Set(Array.from({ length: 12 }, (_, i) => formOf(chaserLook(i).seed)))).toEqual(new Set(FORMS));
    });

    it('differ in what they have: a halo and arms have more tentacles, a mouth and a hump more cubes of flesh and eyes', () => {
        const base = made(0.99);
        expect(formOf(0.99)).toBe('hump');
        const [halo, maw, arms] = [made(seeds.halo), made(seeds.maw), made(seeds.arms)];
        expect(halo.figure.joints.length).toBeGreaterThan(personFigure(halo.own).joints.length + 6 * SEGMENTS);
        expect(arms.figure.joints.length).toBeGreaterThan(personFigure(arms.own).joints.length + 6 * SEGMENTS);
        expect(halo.figure.joints.length).toBeGreaterThan(arms.figure.joints.length);
        expect(maw.figure.joints.length).toBe(personFigure(maw.own).joints.length + 6 * SEGMENTS);
        const eyes = (f: typeof base.figure) => f.parts.filter((p) => p.material === Material.Watching).length;
        expect(eyes(maw.figure)).toBeGreaterThan(5);
        expect(eyes(base.figure)).toBeGreaterThan(5);
        // a halo's every tentacle looks at you
        expect(eyes(halo.figure)).toBeGreaterThanOrEqual(eyes(made(0.1 + 0.0001).figure));
    });

    it('writhe in every joint they have, whatever the form', () => {
        for (const seed of Object.values(seeds)) {
            const { own, figure: f } = made(seed);
            const angles = writhe(f, [], 1.3, own.seed);
            expect(angles).toHaveLength(f.joints.length);
            expect(angles.every(Number.isFinite)).toBe(true);
        }
    });
});
