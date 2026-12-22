import { describe, expect, it } from 'vitest';
import { Material } from '#lib/engine/voxels/town';
import { figureMatrices, jointFrames, swapAt, type Figure, type Stance } from './jointed-figures';

const figure: Figure = {
    joints: [
        { pivot: [0, 2, 0], axis: 'pitch' },
        { pivot: [0, 1, 0], axis: 'pitch', parent: 0 }
    ],
    parts: [
        { at: [0, 3, 0], size: [1, 1, 1], material: 1 as never },
        { at: [0, 1.5, 0], size: [0.5, 1, 0.5], material: 2 as never, joint: 0 },
        { at: [0, 0.5, 0], size: [0.5, 1, 0.5], material: 3 as never, joint: 1, form: 'monster' }
    ],
    seed: 0.25
};
const stance = (extra: Partial<Stance> = {}): Stance => ({ at: [5, 0, 5], facing: [1, 0], ...extra });

describe('swapAt', () => {
    it('spreads the moments of change across 0.2 to 0.8', () => {
        const moments = Array.from({ length: 50 }, (_, i) => swapAt(i));

        expect(Math.min(...moments)).toBeGreaterThanOrEqual(0.2);
        expect(Math.max(...moments)).toBeLessThan(0.8);
        expect(new Set(moments).size).toBeGreaterThan(40);
    });
});

describe('jointFrames', () => {
    it('leaves a figure at rest where it stands', () => {
        const [hip] = jointFrames(figure.joints);

        expect(hip.at).toEqual([0, 0, 0]);
        expect(hip.x).toEqual([1, 0, 0]);
    });

    it('swings a pitch joint about its pivot and carries the joint below it', () => {
        const [hip, knee] = jointFrames(figure.joints, [Math.PI / 2, 0]);

        expect(hip.x[1]).toBeCloseTo(1);
        expect(knee.x[1]).toBeCloseTo(1);
        // the pivot itself stays put
        const pivot = [hip.at[0] + hip.y[0] * 2, hip.at[1] + hip.y[1] * 2];
        expect(pivot[0]).toBeCloseTo(0);
        expect(pivot[1]).toBeCloseTo(2);
    });
});

describe('figureMatrices', () => {
    it('writes one matrix a part, the figure seed and its place in the last column', () => {
        const out = figureMatrices([figure], [stance()]);

        expect(out).toHaveLength(3 * 16);
        expect(out[7]).toBeCloseTo(0.25);
        expect([out[12], out[13], out[14]]).toEqual([5, 3, 5]);
    });

    it('draws a hidden figure as nothing', () => {
        expect(figureMatrices([figure], [stance({ hidden: true })]).every((n) => n === 0)).toBe(true);
    });

    it('shows the monster parts only once it has turned', () => {
        const part = (turn: number) => figureMatrices([figure], [stance({ turn })]).slice(32, 48);

        expect(part(0).every((n) => n === 0)).toBe(true);
        expect(part(1).some((n) => n !== 0)).toBe(true);
    });

    it('lights the eyes of a stare the figure’s own yellow when glaring, shows none when not, and as before when not said', () => {
        const eyed: Figure = { ...figure, parts: [{ at: [0, 3, 0], size: [1, 1, 1], material: Material.Amber, form: 'stare' }], joints: [] };
        const material = (extra: Partial<Stance>) => figureMatrices([eyed], [stance({ turn: 0, ...extra })])[11] % 64;
        // nothing is shown without a turn, and with it as the turn has it (amber)
        expect(figureMatrices([eyed], [stance()]).every((n) => n === 0)).toBe(true);
        expect(material({})).toBe(Material.Amber);
        // glaring: the yellow; not glaring: gone
        expect(figureMatrices([eyed], [stance({ turn: 0, glare: true })])[11] % 64).toBe(Material.WatchEyes);
        expect(figureMatrices([eyed], [stance({ turn: 0, glare: false })]).every((n) => n === 0)).toBe(true);
    });

    it('tears a glaring figure by its glitch, and the glitch is in the first column’s last number', () => {
        const eyed: Figure = { ...figure, parts: [{ at: [0, 3, 0], size: [1, 1, 1], material: Material.Skin }], joints: [] };
        expect(figureMatrices([eyed], [stance({ turn: 0, glitch: 0.7, glare: true })])[3]).toBeCloseTo(0.7);
        expect(figureMatrices([eyed], [stance({ glitch: 0.7 })])[3]).toBe(0);
    });

    it('drops every cube once fully digitised', () => {
        expect(figureMatrices([figure], [stance({ digital: 1 })]).every((n) => n === 0)).toBe(true);
    });
});
