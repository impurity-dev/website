import { describe, expect, it } from 'vitest';
import {
    packVoxels,
    sdBox,
    sdCapsule,
    sdCone,
    sdCylinder,
    sdIntersect,
    sdMirrorX,
    sdOctahedron,
    sdRepeatXZ,
    sdScale,
    sdSmoothSubtract,
    sdSmoothUnion,
    sdSphere,
    sdSubtract,
    sdTorus,
    sdTranslate,
    sdUnion,
    voxelize
} from './sdf';

describe('SDF primitives', () => {
    it('sdSphere is negative inside, zero on the surface, positive outside', () => {
        expect(sdSphere(0, 0, 0, 2)).toBe(-2);
        expect(sdSphere(2, 0, 0, 2)).toBe(0);
        expect(sdSphere(0, 3, 4, 2)).toBe(3);
    });

    it('sdBox measures face, edge and corner distances', () => {
        expect(sdBox(0, 0, 0, 4, 3, 2)).toBe(-2); // nearest face is z
        expect(sdBox(5, 0, 0, 4, 3, 2)).toBe(1); // past the x face
        expect(sdBox(5, 4, 0, 4, 3, 2)).toBeCloseTo(Math.SQRT2); // past an edge
        expect(sdBox(5, 4, 3, 4, 3, 2)).toBeCloseTo(Math.sqrt(3)); // past a corner
    });

    it('sdCylinder handles the wall, caps and rim', () => {
        expect(sdCylinder(0, 0, 0, 2, 5)).toBe(-2);
        expect(sdCylinder(3, 0, 0, 2, 5)).toBe(1);
        expect(sdCylinder(0, 7, 0, 2, 5)).toBe(2);
        expect(sdCylinder(3, 6, 0, 2, 5)).toBeCloseTo(Math.SQRT2);
    });

    it('sdCone is zero on the base rim and tip', () => {
        expect(sdCone(2, 0, 0, 2, 4)).toBe(0);
        expect(sdCone(0, 4, 0, 2, 4)).toBe(0);
        expect(sdCone(0, 1, 0, 2, 4)).toBeLessThan(0);
        expect(sdCone(0, 6, 0, 2, 4)).toBe(2);
    });

    it('sdCapsule measures distance to the segment minus the radius', () => {
        expect(sdCapsule(0, 5, 0, 0, 0, 0, 0, 10, 0, 1)).toBe(-1);
        expect(sdCapsule(3, 5, 0, 0, 0, 0, 0, 10, 0, 1)).toBe(2);
        expect(sdCapsule(0, 13, 0, 0, 0, 0, 0, 10, 0, 1)).toBe(2); // beyond the end cap
    });

    it('sdTorus is zero on the tube surface', () => {
        expect(sdTorus(4, 0, 0, 3, 1)).toBe(0);
        expect(sdTorus(3, 0, 0, 3, 1)).toBe(-1);
        expect(sdTorus(0, 0, 0, 3, 1)).toBe(2);
    });

    it('sdOctahedron is zero on its vertices', () => {
        expect(sdOctahedron(2, 0, 0, 2)).toBeCloseTo(0);
        expect(sdOctahedron(0, 0, 0, 2)).toBeLessThan(0);
    });
});

describe('SDF combinators', () => {
    it('union, subtract and intersect follow min/max rules', () => {
        expect(sdUnion(1, -2)).toBe(-2);
        expect(sdSubtract(-3, -1)).toBe(1); // carving b out of a
        expect(sdIntersect(-1, 2)).toBe(2);
    });

    it('smooth union never exceeds a hard union and matches it when far apart', () => {
        expect(sdSmoothUnion(0.5, 0.5, 1)).toBeLessThan(0.5);
        expect(sdSmoothUnion(-5, 5, 1)).toBe(-5);
    });

    it('smooth subtract never falls below a hard subtract', () => {
        expect(sdSmoothSubtract(-1, 1, 1)).toBeGreaterThanOrEqual(sdSubtract(-1, 1));
    });

    it('translate, scale and mirror transform the sample point', () => {
        const unitSphere = (x: number, y: number, z: number) => sdSphere(x, y, z, 1);

        expect(sdTranslate(unitSphere, 5, 0, 0, 5, 0, 0)).toBe(-1);
        expect(sdScale(unitSphere, 3, 0, 0, 3)).toBe(0); // sphere of radius 3
        expect(sdMirrorX((x, y, z) => sdSphere(x - 2, y, z, 1), -2, 0, 0)).toBe(-1);
    });

    it('repeats a shape on an XZ lattice', () => {
        const unitSphere = (x: number, y: number, z: number) => sdSphere(x, y, z, 1);

        expect(sdRepeatXZ(unitSphere, 10, 0, -20, 10, 10)).toBe(-1);
        expect(sdRepeatXZ(unitSphere, 0, 0, 0, 10, 10)).toBe(-1);
    });
});

describe('voxelize', () => {
    const bounds = { minX: -3, maxX: 3, minY: -3, maxY: 3, minZ: -3, maxZ: 3 };

    it('places voxels only where the SDF is under the threshold', () => {
        const voxels = voxelize((x, y, z) => sdSphere(x, y, z, 2), bounds);

        expect(voxels.length).toBeGreaterThan(0);
        for (const v of voxels) expect(Math.hypot(v.x, v.y, v.z)).toBeLessThan(2.5);
    });

    it('tags voxels and flags the surface shell', () => {
        const voxels = voxelize((x, y, z) => sdSphere(x, y, z, 2), bounds, { tag: 7 });
        const centre = voxels.find((v) => v.x === 0 && v.y === 0 && v.z === 0)!;
        const surface = voxels.find((v) => v.x === 2 && v.y === 0 && v.z === 0)!;

        expect(voxels.every((v) => v.tag === 7)).toBe(true);
        expect(centre.shell).toBe(false);
        expect(surface.shell).toBe(true);
    });

    it('honours resolution', () => {
        const solid = () => -1;
        const coarse = voxelize(solid, { minX: 0, maxX: 2, minY: 0, maxY: 0, minZ: 0, maxZ: 0 });
        const fine = voxelize(solid, { minX: 0, maxX: 2, minY: 0, maxY: 0, minZ: 0, maxZ: 0 }, { resolution: 0.5 });

        expect(coarse).toHaveLength(3);
        expect(fine).toHaveLength(5);
    });
});

describe('packVoxels', () => {
    it('packs translation matrices and metadata per voxel', () => {
        const { matrices, metadata, count } = packVoxels([
            { x: 1, y: 2, z: 3, distance: -1, shell: false, tag: 4 },
            { x: -1, y: 0, z: 5, distance: 0, shell: true, tag: 9 }
        ]);

        expect(count).toBe(2);
        expect(Array.from(matrices.subarray(0, 16))).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 2, 3, 1]);
        expect(Array.from(matrices.subarray(16, 32))).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -1, 0, 5, 1]);
        expect(Array.from(metadata)).toEqual([1, 2, 3, 4, -1, 0, 5, 9]);
    });

    it('handles an empty voxel list', () => {
        const { matrices, metadata, count } = packVoxels([]);

        expect(count).toBe(0);
        expect(matrices).toHaveLength(0);
        expect(metadata).toHaveLength(0);
    });
});
