import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

import { addToScene, createBox, createFakeScene, removeFromScene, setShaderFloat, setShaderUniform, setThinInstanceCount, setThinInstances } from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { FIELD, Mark, MarkPool, TargetField, writeShell } from './target-field';

const matrixOf = (specs: Parameters<Mark['set']>[0][], capacity: number) => {
    const out = new Float32Array(capacity * 16);
    specs.slice(0, capacity).forEach((spec, i) => {
        const mark = new Mark();
        mark.set(spec);
        mark.writeMatrix(out, i * 16);
    });
    return out;
};

describe('Mark', () => {
    it('sizes each volume round a person, sets it a little lower than the point aimed at, and tells which it is', () => {
        const m = matrixOf(
            [
                { at: [10, 5, 20], mode: 'scan' },
                { at: [1, 5, 2], mode: 'attack' }
            ],
            4
        );

        expect(m[0]).toBeCloseTo(FIELD.wide);
        expect(m[5]).toBeCloseTo(FIELD.high);
        expect(m[10]).toBeCloseTo(FIELD.wide);
        expect([m[12], m[13], m[14], m[15]]).toEqual([10, 5 - FIELD.lower, 20, 0]);
        expect(m[16 + 15]).toBe(1);
    });

    it('colours each in the tone it is given (a shot’s lock warms as it goes)', () => {
        const m = matrixOf(
            [
                { at: [0, 0, 0], mode: 'scan' },
                { at: [0, 0, 0], mode: 'attack', tone: [1, 0.29, 0.29] }
            ],
            2
        );

        expect(m[3]).toBeLessThan(m[11]);
        expect(m[16 + 3]).toBeGreaterThan(m[16 + 11]);
    });

    it('is drawn by a pool that keeps no more than it has room for', () => {
        const pool = new MarkPool({ scene: createFakeScene() as never, mesh: createBox({} as never, {}) as never, capacity: 2 });
        pool.place([
            { at: [0, 0, 0], mode: 'scan' },
            { at: [0, 0, 0], mode: 'scan' },
            { at: [0, 0, 0], mode: 'scan' }
        ]);
        expect(pool.count).toBe(2);
    });
});

describe('writeShell', () => {
    it('gives each cube of a body the scan’s colour, leaves the cubes that are not there as they were, and does not touch the figure’s own', () => {
        const body = new Float32Array(32);
        body.set([1, 0, 0, 9, 0, 1, 0, 8, 0, 0, 1, 7, 5, 0, 5, 1], 0);
        const shell = new Float32Array(32);
        writeShell(shell, body, [0.1, 0.2, 0.3], 2);

        expect([shell[3], shell[7], shell[11], shell[15]]).toEqual([expect.closeTo(0.1), expect.closeTo(0.2), expect.closeTo(0.3), 0]);
        expect(shell.slice(16).every((v) => v === 0)).toBe(true);
        expect(body[3]).toBe(9);
    });
});

describe('TargetField', () => {
    const shaders = { get: () => ({ vertex: '', fragment: '' }) } as unknown as ShaderLibrary;
    const make = () => new TargetField({ scene: createFakeScene(), shaders, capacity: 4 });
    afterEach(() => vi.clearAllMocks());

    it('adds both its meshes to the scene and takes both out on dispose', () => {
        const field = make();
        expect(addToScene).toHaveBeenCalledTimes(2);
        field.dispose();
        expect(removeFromScene).toHaveBeenCalledTimes(2);
    });

    it('picks out the marks, counts them, and puts all out when there are none', () => {
        const field = make();
        vi.clearAllMocks();
        const marks = [{ at: [0, 0, 0] as [number, number, number], mode: 'scan' as const }];
        field.show(marks, 0.5);
        expect(field.count).toBe(1);
        expect(setThinInstances).toHaveBeenLastCalledWith(expect.anything(), expect.any(Float32Array), 1);
        field.show(marks, 0.5);
        expect(setShaderFloat).toHaveBeenLastCalledWith(expect.anything(), 'time', 1);
        field.show([], 0.1);
        expect(field.count).toBe(0);
        expect(setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
    });

    it('lays the scan over a body’s cubes, and takes it off when the body goes', () => {
        const field = make();
        vi.clearAllMocks();
        const matrices = new Float32Array(32);
        field.show([], 0.1, { matrices, feet: 2 });
        expect(setThinInstances).toHaveBeenCalledWith(expect.anything(), expect.any(Float32Array), 2);
        expect(setShaderUniform.mock.lastCall![2][0]).toBe(2);
        field.show([], 0.1, { matrices, feet: 2, tone: [1, 0, 0] });
        expect(setThinInstanceCount).not.toHaveBeenCalled();
        field.show([], 0.1);
        expect(setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
    });

    it('lays nothing over a body with no cubes', () => {
        const field = make();
        vi.clearAllMocks();
        field.show([], 0.1, { matrices: new Float32Array(0), feet: 0 });
        expect(setThinInstances).not.toHaveBeenCalled();
    });
});
