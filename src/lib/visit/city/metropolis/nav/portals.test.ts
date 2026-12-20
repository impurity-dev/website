import { describe, expect, it } from 'vitest';
import type { SectionId } from '#lib/content/locations';
import { Kind } from '#lib/engine/voxels/lattice/lattice';
import { BUILDINGS as SECTION_BUILDINGS } from '#lib/sims/topology';
import { buildingOf } from './plan';
import { EYE_HEIGHT, thresholdOf } from './nav';
import { DOORS, doorCells, doorMouth, MOUTHS, portalCells, seedOfDoor, STANDOFF } from './portals';

describe('the five doors', () => {
    it('are one for each section, in front of the building it lives in', () => {
        expect([...DOORS].sort()).toEqual(Object.keys(SECTION_BUILDINGS).sort());
        for (const section of DOORS) {
            const bay = buildingOf(SECTION_BUILDINGS[section].machine);
            const cells = doorCells(section);
            expect(cells.length, section).toBeGreaterThan(120);
            const xs = cells.map((c) => c.at[0]);
            // hung in front of the bay (to its west), never through it
            expect(Math.max(...xs), section).toBeLessThan(bay.at[0] - 2);
            expect(Math.min(...xs), section).toBeGreaterThan(bay.at[0] - STANDOFF - 12);
        }
    });

    it('each have a frame and a lit mouth, and the shader can tell them apart by their seed', () => {
        const seeds = new Set<number>();
        for (const section of DOORS) {
            const cells = doorCells(section);
            expect(
                cells.some((c) => c.kind === Kind.Portal),
                section
            ).toBe(true);
            expect(Math.min(...MOUTHS[section].half), section).toBeGreaterThanOrEqual(8);
            expect(new Set(cells.map((c) => c.seed)), section).toEqual(new Set([seedOfDoor(section)]));
            expect(Math.floor(seedOfDoor(section) * 5), section).toBe(DOORS.indexOf(section));
            seeds.add(seedOfDoor(section));
        }
        expect(seeds.size).toBe(5);
    });

    it('are unlike one another: no two share a silhouette', () => {
        const shape = (section: SectionId) => {
            const cells = doorCells(section).filter((c) => c.kind === Kind.Portal);
            const us = cells.map((c) => c.at[2]);
            const vs = cells.map((c) => c.at[1]);
            const depth = new Set(cells.map((c) => c.at[0])).size;
            return [cells.length, Math.round(Math.max(...us) - Math.min(...us)), Math.round(Math.max(...vs) - Math.min(...vs)), depth].join('/');
        };
        expect(new Set(DOORS.map(shape)).size).toBe(5);
    });

    it('leave the mouth open: nothing of the frame stands in the middle', () => {
        for (const section of DOORS) {
            const cells = doorCells(section);
            const bay = buildingOf(SECTION_BUILDINGS[section].machine);
            const middle = cells.filter(
                (c) => c.kind === Kind.Portal && Math.hypot(c.at[2] - bay.at[2], c.at[1] - bay.at[1]) < 3 && Math.abs(c.at[0] - (bay.at[0] - STANDOFF)) < 3
            );
            expect(middle, section).toEqual([]);
        }
    });

    it('have a mouth at the middle of the frame, to be gone through', () => {
        for (const section of DOORS.filter((d) => d !== 'contact')) {
            const [mx, my, mz] = doorMouth(section);
            const frame = doorCells(section).filter((c) => c.kind === Kind.Portal);
            const mean = (i: number) => frame.reduce((n, c) => n + c.at[i], 0) / frame.length;
            expect(Math.abs(mean(1) - my), section).toBeLessThan(4);
            expect(Math.abs(mean(2) - mz), section).toBeLessThan(4);
            expect(Math.abs(mean(0) - mx), section).toBeLessThan(4);
        }
    });

    it('are on the lattice, and leave room to stand at their thresholds', () => {
        const cells = portalCells();
        expect(cells.filter((c) => c.at.some((v) => v % 1.5 !== 0))).toEqual([]);
        for (const section of DOORS) {
            const [x, y, z] = thresholdOf(section);
            expect(
                cells.filter((c) => Math.hypot(c.at[0] - x, c.at[1] - (y + EYE_HEIGHT), c.at[2] - z) < 4),
                section
            ).toEqual([]);
        }
    });
});
