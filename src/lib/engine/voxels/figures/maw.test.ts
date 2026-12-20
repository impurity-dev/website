import { describe, expect, it } from 'vitest';
import { fangTip, jaw, LIMB, limbPosition, MAW, mawCells, MawPart, tooth } from './maw';

const parts = <T extends { part: MawPart }>(cells: T[], part: MawPart) => cells.filter((c) => c.part === part);

describe('the Watcher’s face', () => {
    it('keeps its rings nested from the rim in to the throat', () => {
        expect(MAW.rings[0].out).toBe(1);
        MAW.rings.forEach((ring, i) => {
            expect(ring.in).toBeLessThan(ring.out);
            if (i > 0) expect(ring.out).toBeCloseTo(MAW.rings[i - 1].in, 5);
        });
        expect(MAW.rings.at(-1)!.in).toBeCloseTo(MAW.throat, 5);
        expect(MAW.iris).toBeLessThan(MAW.throat);
    });

    it('has teeth that are 0 at the base and 1 at the tip, as many as the ring says', () => {
        const ring = MAW.rings[0];
        expect(tooth(ring, 0)).toBeCloseTo(0, 5);
        expect(tooth(ring, Math.PI / ring.teeth)).toBeCloseTo(1, 5);
        const N = ring.teeth * 40;
        const samples = Array.from({ length: N }, (_, i) => tooth(ring, (i / N) * Math.PI * 2));
        const tips = samples.filter((v) => v > 0.99);
        expect(tips.length).toBe(ring.teeth);
    });

    it('shuts its jaws as the lid closes and gapes on a stare', () => {
        expect(jaw(0, 0)).toBe(1);
        expect(jaw(1, 0)).toBeLessThan(jaw(0.3, 0));
        expect(jaw(1, 1)).toBe(0);
        expect(jaw(0, 1)).toBeLessThan(jaw(1, 0));
        const tip = (shut: number) => fangTip(0, Math.PI / MAW.rings[0].teeth, shut);
        expect(tip(1)).toBeCloseTo(MAW.rings[0].in, 5);
        expect(tip(1)).toBeLessThan(tip(0));
        // a fang never reaches past its own ring
        for (let i = 0; i < MAW.rings.length; i++)
            for (let a = 0; a < 6.3; a += 0.1)
                for (const s of [0, 0.5, 1]) {
                    expect(fangTip(i, a, s)).toBeLessThanOrEqual(MAW.rings[i].out + 1e-9);
                    expect(fangTip(i, a, s)).toBeGreaterThanOrEqual(MAW.rings[i].in - 1e-9);
                }
    });

    describe('as voxels', () => {
        const cells = mawCells({ roots: 8 });

        it('is the same every time and has every part', () => {
            expect(mawCells({ roots: 8 })).toEqual(cells);
            for (const part of [MawPart.Fang, MawPart.Lip, MawPart.Contour, MawPart.Iris, MawPart.Slit]) expect(parts(cells, part).length, MawPart[part]).toBeGreaterThan(0);
            expect(parts(cells, MawPart.Root).length).toBeGreaterThan(0);
        });

        it('stays inside its rim and roots, never claims a slot twice', () => {
            const keys = cells.map((c) => `${c.part}:${c.p.join(',')}`);
            expect(new Set(keys).size).toBe(keys.length);
            for (const c of cells) expect(Math.hypot(c.p[0], c.p[1])).toBeLessThan(c.part === MawPart.Root ? 2 : MAW.rings[0].out + MAW.cells.coarse);
        });

        it('is a rough silhouette: left and right alike, and few coarse cells', () => {
            const side = (sign: number) => parts(cells, MawPart.Fang).filter((c) => Math.sign(c.p[0]) === sign).length;
            expect(Math.abs(side(1) - side(-1))).toBeLessThanOrEqual(Math.ceil(side(1) * 0.15));
            expect(cells.length).toBeLessThan(2500);
            for (const c of parts(cells, MawPart.Fang)) expect(c.size).toBe(MAW.cells.coarse);
        });

        it('lets a small one leave out rings, the eye and roots', () => {
            const small = mawCells({ rings: 1, eye: false });
            expect(parts(small, MawPart.Iris).length).toBe(0);
            expect(parts(small, MawPart.Root).length).toBe(0);
            expect(small.length).toBeLessThan(cells.length / 2);
            expect(Math.min(...small.map((c) => Math.hypot(c.p[0], c.p[1])))).toBeGreaterThanOrEqual(MAW.rings[0].in - MAW.cells.coarse);
        });

        it('draws shut teeth longer than wide-open ones', () => {
            const length = (shut: number) => parts(mawCells({ shut }), MawPart.Fang).length;
            expect(length(1)).toBeGreaterThan(length(0));
        });
    });

    describe('limbs', () => {
        const limbed = mawCells({ rings: 1, limbs: LIMB.count });
        const limbs = parts(limbed, MawPart.Limb);

        it('are left out unless asked for, and are laid the same every time', () => {
            expect(parts(mawCells({ rings: 1 }), MawPart.Limb)).toHaveLength(0);
            expect(limbs).toHaveLength(LIMB.count * LIMB.length);
            expect(mawCells({ rings: 1, limbs: LIMB.count })).toEqual(limbed);
        });

        it('fold in under the rim, and reach out past it when they unfold', () => {
            const bound = MAW.rings[0].out + MAW.cells.coarse;
            for (const { p } of limbs) {
                expect(Math.hypot(...limbPosition(p, 0).slice(0, 2))).toBeLessThanOrEqual(bound);
                expect(Math.hypot(...limbPosition(p, 0).slice(0, 2))).toBeLessThan(Math.hypot(...limbPosition(p, 1).slice(0, 2)));
                expect(limbPosition(p, 1)).toEqual(p);
            }
            expect(Math.max(...limbs.map((c) => Math.hypot(c.p[0], c.p[1])))).toBeGreaterThan(bound);
        });
    });
});
