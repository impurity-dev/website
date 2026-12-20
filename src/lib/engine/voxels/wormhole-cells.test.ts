import { describe, expect, it, vi } from 'vitest';
import { createFakeScene } from '#lib/_test/lite-mock';
import * as lite from '@babylonjs/lite';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { undeclaredUniforms } from '#lib/_test/shader-uniforms';
import { axesOf, NO_WORMHOLE, tunnelToWorld, Wormhole } from '#lib/engine/scene/wormhole';
import { packWormhole, TUNNEL, wormholeCells, WormKind } from './wormhole-cells';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

describe('the wormhole’s cells', () => {
    const cells = wormholeCells();

    it('are the same every time, and few enough to draw in one go', () => {
        expect(wormholeCells().length).toBe(cells.length);
        expect(cells.length).toBeGreaterThan(5_000);
        expect(cells.length).toBeLessThan(30_000);
    });

    it('make a wall of rings round the axis, ahead of the camera and out of its face', () => {
        const wall = cells.filter((c) => c.kind === WormKind.Wall);
        expect(Math.min(...wall.map((c) => c.at[2]))).toBeGreaterThanOrEqual(0);
        expect(Math.max(...wall.map((c) => c.at[2]))).toBeLessThan(TUNNEL.length);
        // every ring is round, whatever its radius, and none is on the camera
        for (const c of wall) expect(Math.hypot(c.at[0], c.at[1])).toBeGreaterThan(TUNNEL.radii[0] * 0.8);
        // rings differ in phase, so they build and break out of step
        expect(new Set(wall.map((c) => c.ring.toFixed(2))).size).toBeGreaterThan(20);
    });

    it('hold lightning across the tunnel, and a light at its far end', () => {
        const bolts = cells.filter((c) => c.kind === WormKind.Bolt);
        expect(bolts.length).toBeGreaterThan(100);
        expect(Math.max(...bolts.map((c) => Math.hypot(c.at[0], c.at[1])))).toBeLessThan(TUNNEL.radii.at(-1)! * 1.1);
        const light = cells.filter((c) => c.kind === WormKind.Light);
        expect(light.length).toBeGreaterThan(20);
        expect(new Set(light.map((c) => c.at[2]))).toEqual(new Set([TUNNEL.light]));
    });

    it('pack with their ring and kind in the spare row', () => {
        const { matrices, count } = packWormhole(cells);
        expect(count).toBe(cells.length);
        const i = cells.findIndex((c) => c.kind === WormKind.Bolt);
        expect(matrices[i * 16 + 11]).toBe(WormKind.Bolt);
        expect(matrices[i * 16 + 3]).toBeCloseTo(cells[i].ring);
        expect(matrices[i * 16 + 14]).toBeCloseTo(cells[i].at[2]);
    });
});

describe('the wormhole in the world', () => {
    it('is carried on the camera’s own axes: ahead is where it looks', () => {
        const pose = {
            position: [10, 5, -3] as [number, number, number],
            target: [10, 5, 97] as [number, number, number]
        };
        const { forward, right, up } = axesOf(pose);
        expect(forward).toEqual([0, 0, 1]);
        expect(Math.abs(right[0])).toBeCloseTo(1);
        expect(up[1]).toBeCloseTo(1);
        expect(tunnelToWorld(pose, [0, 0, 50])).toEqual([10, 5, 47]);
    });

    it('shows nothing until it is used, and every uniform its shader reads is declared', () => {
        const wormhole = new Wormhole({
            scene: createFakeScene() as never,
            shaders: new ShaderLibrary() as never
        });
        const pose = {
            position: [0, 0, 0] as [number, number, number],
            target: [0, 0, 1] as [number, number, number]
        };
        vi.mocked(lite.setThinInstanceCount).mockClear();
        wormhole.update(0.1, NO_WORMHOLE, pose);
        expect(lite.setThinInstanceCount).not.toHaveBeenCalled();
        wormhole.update(0.1, { ...NO_WORMHOLE, amount: 1, tint: [1, 0, 0] }, pose);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), wormhole.count);
        wormhole.update(0.1, NO_WORMHOLE, pose);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        const options = vi.mocked(lite.createShaderMaterial).mock.calls.at(-1)![0];
        expect(undeclaredUniforms(new ShaderLibrary().get('wormhole'), options.uniforms)).toEqual([]);
    });
});
