import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { PLACES, WARD } from '#lib/visit/city/metropolis/nav/plan';
import { plazaOf } from '#lib/visit/city/metropolis/nav/nav';
import { coverCells, coverVoxels, DUCK, STATIONS, WRECKS } from './approach';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

/** Where the visitor stands when the approach is over. */
const harbour = plazaOf('harbour');
const centre = PLACES.find((p) => p.id === 'harbour')!.centre;
const toHub = (p: number[]) => Math.hypot(p[0] - centre[0], p[2] - centre[2]);

describe('the approach', () => {
    it('has a station for the exposed start and each piece of cover', () => {
        // the buoy, and a station for each leg of the run along the causeway
        expect(STATIONS).toHaveLength(4);
    });

    it('brings you closer with every move, ending short of where you will stand', () => {
        const reach = STATIONS.map((s) => toHub(s.position));
        reach.slice(1).forEach((d, i) => expect(d).toBeLessThan(reach[i]));
        expect(reach.at(-1)!).toBeGreaterThan(toHub(harbour));
    });

    it('stays above the water and clear of every structure, even ducked', () => {
        for (const { position } of STATIONS) {
            expect(position[1] - DUCK).toBeGreaterThan(6);
            // out on the water: outside every ward by a good margin
            for (const ward of PLACES) {
                const outside = Math.abs(position[0] - ward.centre[0]) > WARD.width / 2 + 8 || Math.abs(position[2] - ward.centre[2]) > WARD.depth / 2 + 8;
                expect(outside, ward.id).toBe(true);
            }
        }
    });

    it('puts cover close ahead, in view but below the middle of it', () => {
        for (let i = 1; i < STATIONS.length; i++) {
            const { position: eye, target } = STATIONS[i];
            const flat = (p: number[]) => Math.hypot(p[0] - eye[0], p[2] - eye[2]);
            const tilt = Math.atan2(target[1] - eye[1], flat(target));
            const rises = coverVoxels(i, seededRandom(i)).map(({ p }) => {
                expect(flat(p)).toBeLessThan(21);
                return Math.atan2(p[1] - eye[1], flat(p)) - tilt;
            });
            // it reaches up into the frame (whose bottom edge is 0.4 rad down), not over it
            expect(Math.max(...rises)).toBeGreaterThan(-0.3);
            expect(Math.max(...rises)).toBeLessThan(0);
        }
    });

    it('is the same wreckage as cells of the city’s lattice, still close ahead and still rising into view', () => {
        for (let i = 1; i < STATIONS.length; i++) {
            const { position: eye, target } = STATIONS[i];
            const cells = coverCells(i, seededRandom(i));
            expect(cells.length).toBeGreaterThan(40);
            expect(cells.filter((c) => c.at.some((v) => v % 1.5 !== 0))).toEqual([]);
            const flat = (p: number[]) => Math.hypot(p[0] - eye[0], p[2] - eye[2]);
            expect(cells.filter((c) => flat(c.at) > 22)).toEqual([]);
            const tilt = Math.atan2(target[1] - eye[1], flat(target));
            const top = Math.max(...cells.map((c) => Math.atan2(c.at[1] - eye[1], flat(c.at)) - tilt));
            expect(top).toBeGreaterThan(-0.32);
            expect(top).toBeLessThan(0.02);
        }
    });

    it('hides you behind a different wreck each time', () => {
        const shapes = [1, 2, 3].map((i) => coverVoxels(i, seededRandom(1)).length);
        expect(new Set(shapes).size).toBe(WRECKS.length);
    });
});
