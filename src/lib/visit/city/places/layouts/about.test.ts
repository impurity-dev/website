import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { getLocation } from '#lib/content/locations';
import { ABOUT_THEME, aboutLayout, brainSdf } from './about';

describe('the About place', () => {
    it('takes the colour of its place in the city', () => {
        expect(ABOUT_THEME.accent).toEqual(getLocation('about')!.accent);
    });

    it('is the directory about, with an overview that looks into it from the way in', () => {
        const layout = aboutLayout(seededRandom(1));

        expect(layout.root).toBe('/home/tyler/about');
        expect(layout.overview.position[0]).toBeLessThan(layout.overview.target[0]);
        expect(layout.props.length).toBeGreaterThan(0);
    });

    it('is the same for the same seed and not for another', () => {
        expect(aboutLayout(seededRandom(1)).scenery).toEqual(aboutLayout(seededRandom(1)).scenery);
        expect(aboutLayout(seededRandom(1)).scenery).not.toEqual(aboutLayout(seededRandom(2)).scenery);
    });

    it('stands each object over the ground, with a label above its top', () => {
        for (const p of aboutLayout(seededRandom(1)).props) {
            expect(p.at.every(Number.isFinite)).toBe(true);
            expect(p.top).toBeGreaterThan(0);
        }
    });
});

describe('brainSdf', () => {
    it('is inside the two hemispheres and the stem, and outside above and far off', () => {
        expect(brainSdf(0, 0, 8)).toBeLessThan(0);
        expect(brainSdf(0, 0, -8)).toBeLessThan(0);
        expect(brainSdf(-2, -14, 0)).toBeLessThan(0);
        expect(brainSdf(0, 60, 0)).toBeGreaterThan(0);
        expect(brainSdf(100, 0, 0)).toBeGreaterThan(0);
    });

    it('splits the two hemispheres with a fissure at the top', () => {
        expect(brainSdf(0, 3, 0)).toBeGreaterThan(brainSdf(0, 3, 6));
    });
});
