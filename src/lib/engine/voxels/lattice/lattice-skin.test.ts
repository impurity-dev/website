import { describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { createFakeScene } from '#lib/_test/lite-mock';
import { undeclaredUniforms } from '#lib/_test/shader-uniforms';
import { Kind } from './lattice';
import { LatticeSkin } from './lattice-skin';
import { VoxelFactory } from './factory';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

const skin = (states?: number) =>
    new LatticeSkin({
        scene: createFakeScene() as never,
        shaders: new ShaderLibrary() as never,
        voxelManager: new VoxelFactory({ engine: {} as never }) as never,
        cells: [{ at: [0, 0, 0], along: 0, seed: 0.1, kind: Kind.Pod }],
        accent: [1, 0, 0],
        shader: states ? 'pods' : 'lattice',
        states
    });

describe('a lattice skin that keeps state for each of its things', () => {
    it('holds a table of states only when it is given a count, and sends what it is told', () => {
        vi.mocked(lite.createStorageBuffer).mockClear();
        vi.mocked(lite.updateStorageBuffer).mockClear();
        skin().setStates(new Float32Array(4));
        expect(lite.createStorageBuffer).not.toHaveBeenCalled();
        expect(lite.updateStorageBuffer).not.toHaveBeenCalled();
        const pods = skin(8);
        expect(lite.createStorageBuffer).toHaveBeenCalledOnce();
        pods.setStates(new Float32Array(32).fill(1));
        expect(lite.updateStorageBuffer).toHaveBeenCalledOnce();
    });

    it('declares the table for the shader that reads it', () => {
        vi.mocked(lite.createShaderMaterial).mockClear();
        skin(8);
        const options = vi.mocked(lite.createShaderMaterial).mock.calls[0][0];
        expect(options.storageBuffers?.map((b) => b.name)).toEqual(['podState']);
    });
});

describe('a lattice skin of one cell', () => {
    it('counts its cells, and takes the tint of a portal, the tear of the picture, no spots and a hold still', () => {
        const one = skin();
        vi.mocked(lite.setShaderUniform).mockClear();
        vi.mocked(lite.setShaderFloat).mockClear();
        one.setTints([[1, 0, 0, 1]]);
        one.setTear(2);
        one.setSpots([]);
        one.holdStill();

        expect(one.count).toBe(1);
        expect(lite.setShaderUniform).toHaveBeenCalledWith(expect.anything(), 'tint0', [1, 0, 0, 1]);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'tear', 2);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'gnash', 0);
    });
});

describe('the shader of a place', () => {
    it('is given every uniform it reads, searchlights too, and its table', () => {
        vi.mocked(lite.createShaderMaterial).mockClear();
        const shaders = new ShaderLibrary();
        new LatticeSkin({
            scene: createFakeScene() as never,
            shaders: shaders as never,
            voxelManager: new VoxelFactory({ engine: {} as never }) as never,
            cells: [],
            accent: [1, 0, 0],
            shader: 'place',
            states: 2
        });
        const options = vi.mocked(lite.createShaderMaterial).mock.calls[0][0];
        expect(undeclaredUniforms(shaders.get('place'), options.uniforms)).toEqual([]);
        expect(options.storageBuffers?.map((b) => b.name)).toEqual(['podState']);
    });
});

describe('the shader of the voxel city', () => {
    it('is given every uniform it reads', () => {
        vi.mocked(lite.createShaderMaterial).mockClear();
        const shaders = new ShaderLibrary();
        new LatticeSkin({
            scene: createFakeScene() as never,
            shaders: shaders as never,
            voxelManager: new VoxelFactory({ engine: {} as never }) as never,
            cells: [],
            accent: [1, 0, 0],
            shader: 'town'
        });
        const options = vi.mocked(lite.createShaderMaterial).mock.calls[0][0];
        expect(undeclaredUniforms(shaders.get('town'), options.uniforms)).toEqual([]);
    });
});
