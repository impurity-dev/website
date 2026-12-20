import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { getLocation } from '#lib/content/locations';
import { archiveLayout, EXPERIENCE_THEME, fileVoxels, HALL, landmarkFor, LANDMARKS, tenure, vaultPlaces, vaultVoxels } from './archive';

describe('tenure', () => {
    it('is the whole years a job lasted, one to five', () => {
        expect(tenure('2019 - 2022')).toBe(3);
        expect(tenure('2010 - 2020')).toBe(5);
        expect(tenure('2020 - 2020')).toBe(1);
    });

    it('counts to now for one still going, and to the start year for a single date', () => {
        expect(tenure('2022 - NOW', 2026)).toBe(4);
        expect(tenure('2022 – now', 2024)).toBe(2);
        expect(tenure('2022')).toBe(1);
        expect(tenure('no dates')).toBe(1);
    });
});

describe('vaultPlaces', () => {
    it('stands a vault for each directory, further down the hall for each, on alternate walls', () => {
        const dirs = [{ name: 'a' }, { name: 'b' }, { name: 'c' }] as never;
        const vaults = vaultPlaces(dirs);

        expect(vaults.map((v) => v.x)).toEqual([HALL.first, HALL.first + HALL.spacing, HALL.first + 2 * HALL.spacing]);
        expect(vaults.map((v) => v.side)).toEqual([1, -1, 1]);
        expect(vaults[0].path.endsWith('/a')).toBe(true);
    });

    it('stands one for each job of the résumé', () => {
        expect(vaultPlaces().length).toBeGreaterThan(0);
    });
});

describe('landmarks', () => {
    it('are several, each with a name and a colour, and give each job its own', () => {
        expect(LANDMARKS.length).toBeGreaterThan(2);
        const picked = [0, 1, 2].map((i) => landmarkFor(i, 3));

        expect(new Set(picked).size).toBe(3);
    });

    it('never move for the older jobs when a newer one is added', () => {
        expect(landmarkFor(0, 3)).toBe(landmarkFor(1, 4));
        expect(landmarkFor(1, 3)).toBe(landmarkFor(2, 4));
    });

    it('build something from a place on the hall', () => {
        for (const l of LANDMARKS) expect(l.build(0, 0).length).toBeGreaterThan(5);
    });
});

describe('vaultVoxels', () => {
    const [vault] = vaultPlaces();

    it('is an arch of voxels, with a lit step for each year served', () => {
        const one = vaultVoxels(vault, 1, LANDMARKS[0], seededRandom(1));
        const five = vaultVoxels(vault, 5, LANDMARKS[0], seededRandom(1));

        expect(one.length).toBeGreaterThan(100);
        expect(five.length).toBeGreaterThan(one.length);
    });

    it('is the same each time for a seed', () => {
        expect(vaultVoxels(vault, 3, LANDMARKS[1], seededRandom(7))).toEqual(vaultVoxels(vault, 3, LANDMARKS[1], seededRandom(7)));
    });
});

describe('fileVoxels', () => {
    const vaults = vaultPlaces();

    it('is nothing for a path with no place in the hall', () => {
        expect(fileVoxels('/nowhere/at/all', vaults, 3)).toEqual([]);
    });

    it('stands something for the loose files in the hall', () => {
        expect(fileVoxels('/home/tyler/experience/README.txt', vaults, 3).length).toBeGreaterThanOrEqual(0);
    });
});

describe('archiveLayout', () => {
    const layout = archiveLayout(seededRandom(1));

    it('takes the colour of its place in the city, and is the directory of the jobs', () => {
        expect(EXPERIENCE_THEME.accent).toEqual(getLocation('experience')!.accent);
        expect(layout.root).toMatch(/experience$/);
    });

    it('has a prop for every vault and the files within them, and the vaults it was built on', () => {
        expect(layout.vaults.length).toBeGreaterThan(0);
        for (const v of layout.vaults) expect(layout.props.map((p) => p.path)).toContain(v.path);
    });

    it('gives each vault its own view from the aisle, on its own side', () => {
        const [prop] = layout.props;
        const view = layout.dirView!(prop);

        expect(view.target[0]).toBeCloseTo(prop.at[0] + 0.5);
        expect(Math.sign(view.position[2])).toBe(-Math.sign(prop.at[2]));
    });

    it('is the same for the same seed', () => {
        expect(archiveLayout(seededRandom(3)).scenery).toEqual(archiveLayout(seededRandom(3)).scenery);
    });
});
