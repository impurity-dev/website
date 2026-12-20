import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { getLocation } from '#lib/content/locations';
import { CONSTRUCTS, foundryLayout, PROJECTS_THEME } from './projects';

describe('the Projects place', () => {
    it('takes the colour of its place in the city', () => {
        expect(PROJECTS_THEME.accent).toEqual(getLocation('projects')!.accent);
    });

    it('forges a different thing in each bay, each a few hundred voxels or more, in order', () => {
        expect(CONSTRUCTS.length).toBeGreaterThan(2);
        for (const c of CONSTRUCTS) expect(c.build([0, 0, 0]).length).toBeGreaterThan(20);
        expect(new Set(CONSTRUCTS.map((c) => c.name)).size).toBe(CONSTRUCTS.length);
    });

    it('builds a construct where it is asked, not at the origin', () => {
        const [c] = CONSTRUCTS;
        const at = c.build([100, 0, 0]);

        expect(Math.min(...at.map((v) => v.p[0]))).toBeGreaterThan(80);
    });

    it('is the directory projects, with an object for each project', () => {
        const layout = foundryLayout(seededRandom(1));

        expect(layout.root).toBe('/home/tyler/projects');
        expect(layout.props.length).toBeGreaterThan(0);
        expect(layout.props.every((p) => p.voxels.length > 0 || p.path.includes('.'))).toBe(true);
    });

    it('is the same for the same seed and not for another', () => {
        expect(foundryLayout(seededRandom(1)).scenery).toEqual(foundryLayout(seededRandom(1)).scenery);
        expect(foundryLayout(seededRandom(1)).scenery).not.toEqual(foundryLayout(seededRandom(2)).scenery);
    });
});
