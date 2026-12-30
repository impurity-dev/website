import { describe, expect, it } from 'vitest';
import { cardOf, type CardName } from '#lib/app/screens/chooser/cards';
import { DissolvePlan, WAVE_PX_S, type Box } from './dissolve';
import { stillLit } from './dissolve-painter';

const box = (left: number, top: number, width = 100, height = 100): Box => ({
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height
});
/** Three cards side by side, 50px apart. */
const row = new Map<CardName, Box>([
    ['hack', box(0, 0)],
    ['plain', box(150, 0)],
    ['soon', box(300, 0)]
]);

describe('the dissolve plan', () => {
    it('wipes every card but the chosen one, from the side that faces it', () => {
        const plan = new DissolvePlan({ chosen: 'plain', boxes: row });
        expect([...plan.wipes.keys()].sort()).toEqual(['hack', 'soon']);
        expect(plan.wipes.get('hack')?.to).toBe('to left');
        expect(plan.wipes.get('soon')?.to).toBe('to right');
    });

    it('starts each wipe when the wave reaches the near edge and takes as long as the card is wide', () => {
        const plan = new DissolvePlan({ chosen: 'plain', boxes: row });
        for (const name of ['hack', 'soon'] as const) {
            expect(plan.wipes.get(name)?.wait).toBeCloseTo(50 / WAVE_PX_S);
            expect(plan.wipes.get(name)?.span).toBeCloseTo(100 / WAVE_PX_S);
        }
        // the further card waits longer
        const far = new DissolvePlan({ chosen: 'hack', boxes: row });
        expect(far.wipes.get('soon')!.wait).toBeGreaterThan(far.wipes.get('plain')!.wait);
    });

    it('goes down a card on a narrow screen, where they are stacked', () => {
        const stacked = new Map<CardName, Box>([
            ['plain', box(0, 0)],
            ['hack', box(0, 150)]
        ]);
        expect(new DissolvePlan({ chosen: 'plain', boxes: stacked }).wipes.get('hack')?.to).toBe('to bottom');
        expect(new DissolvePlan({ chosen: 'hack', boxes: stacked }).wipes.get('plain')?.to).toBe('to top');
    });

    it('covers the other cards in cells, each in its own card’s colour, none on the chosen one', () => {
        const plan = new DissolvePlan({ chosen: 'plain', boxes: row });
        expect(plan.shards.length).toBeGreaterThan(20);
        const colours = new Set(plan.shards.map((cell) => cell.rgb));
        expect(colours).toEqual(new Set([cardOf('hack').rgb, cardOf('soon').rgb]));
        // none lies on the chosen card
        for (const cell of plan.shards) expect(cell.x < 150 || cell.x > 250).toBe(true);
    });

    it('reaches the cells nearest the chosen card first', () => {
        const plan = new DissolvePlan({ chosen: 'plain', boxes: row });
        const left = plan.shards.filter((cell) => cell.x < 150);
        const nearest = left.reduce((a, b) => (b.x > a.x ? b : a));
        const furthest = left.reduce((a, b) => (b.x < a.x ? b : a));
        expect(nearest.delay).toBeLessThan(furthest.delay);
    });

    it('gives each cell its own random seed, from the source it is given', () => {
        const same = new DissolvePlan({ chosen: 'plain', boxes: row, dice: { next: () => 0.5 } });
        expect(new Set(same.shards.map((cell) => cell.seed))).toEqual(new Set([0.5]));
        const spread = new DissolvePlan({ chosen: 'plain', boxes: row });
        expect(new Set(spread.shards.map((cell) => cell.seed)).size).toBeGreaterThan(10);
    });

    it('draws the wave from the chosen card’s outline in its colour', () => {
        const plan = new DissolvePlan({ chosen: 'hack', boxes: row });
        expect(plan.wave.box).toBe(row.get('hack'));
        expect(plan.wave.rgb).toBe(cardOf('hack').rgb);
    });
});

describe('a cell fizzling out', () => {
    it('is the same for the same cell and step', () => {
        for (const q of [0.1, 0.4, 0.8]) expect(stillLit(0.37, q)).toBe(stillLit(0.37, q));
    });
    it('is lit less and less often, and never at the very end', () => {
        const share = (q: number) => Array.from({ length: 200 }, (_, i) => stillLit(i / 200, q)).filter(Boolean).length;
        expect(share(0.05)).toBeGreaterThan(share(0.5));
        expect(share(0.5)).toBeGreaterThan(share(0.95));
        expect(share(0.999)).toBe(0);
    });
});
