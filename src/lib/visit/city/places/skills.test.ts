import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { getLocation } from '#lib/content/locations';
import { helixLayout, podVoxels, SKILLS_THEME } from './skills';

describe('the Skills place', () => {
    it('takes the colour of its place in the city', () => {
        expect(SKILLS_THEME.accent).toEqual(getLocation('skills')!.accent);
    });

    it('is a pod for each file along an arc, none of them at the same place', () => {
        const layout = helixLayout(seededRandom(1));

        expect(layout.root).toBe('/home/tyler/skills');
        expect(layout.props.length).toBeGreaterThan(2);
        expect(new Set(layout.props.map((p) => p.at.join())).size).toBe(layout.props.length);
    });

    it('puts a bead in a pod for every skill, to a most of twenty', () => {
        const count = (n: number) => podVoxels([0, 0, 0], n).length;

        expect(count(9) - count(4)).toBe(5);
        expect(count(40)).toBe(count(20));
        expect(count(0)).toBeGreaterThan(20);
    });

    it('builds a pod where it is asked', () => {
        expect(Math.min(...podVoxels([200, 0, 0], 3).map((v) => v.p[0]))).toBeGreaterThan(190);
    });

    it('is the same for the same seed, and takes as many pods as it has groups to show', () => {
        const [a, b] = [helixLayout(seededRandom(1)), helixLayout(seededRandom(1))];

        expect(a.scenery).toEqual(b.scenery);
        expect(helixLayout(seededRandom(1), []).props.length).toBe(a.props.length);
    });
});
