import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import type { Instanced } from './batch';
import { Cloud } from './cloud';
import { Pool } from './pool';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

const mesh = () => lite.createBox({} as never, {}) as never;
const scene = () => createFakeScene() as never;
const lastCount = () => vi.mocked(lite.setThinInstanceCount).mock.calls.at(-1)![1];
const laid = () => vi.mocked(lite.setThinInstances).mock.calls.at(-1)![1] as Float32Array;

class Dot implements Instanced {
    changed = true;
    x = 0;
    writeMatrix = (out: Float32Array, offset: number) => void (out[offset] = this.x);
    writeColour = (out: Float32Array, offset: number) => void (out[offset] = this.x * 2);
    settle = () => void (this.changed = false);
}

class Dots extends Pool<Dot> {
    constructor(coloured = false) {
        super({ scene: scene(), mesh: mesh(), items: Array.from({ length: 4 }, () => new Dot()), coloured });
    }
    put = (xs: number[]) => {
        xs.forEach((x, i) => (this.items[i].x = x));
        this.fill(xs.length);
    };
}

class Bits extends Cloud {
    constructor(count = 3) {
        super({ scene: scene(), mesh: mesh(), material: {} as never, matrices: new Float32Array(count * 16), count, colours: new Float32Array(count * 4) });
    }
    update = (dt: number) => this.tick(dt);
}

class Timed extends Cloud {
    constructor(target: { material?: unknown }, material: never) {
        super({ scene: scene(), mesh: target as never, material, matrices: new Float32Array(16), count: 1 });
    }
    update = (dt: number) => this.tick(dt);
}

describe('Pool', () => {
    it('is in the scene and draws nothing until it is given something', () => {
        const dots = new Dots();
        expect(lite.addToScene).toHaveBeenCalledOnce();
        expect(dots.count).toBe(0);
        expect(lastCount()).toBe(0);
        expect(dots.capacity).toBe(4);
    });

    it('lays the first few it is given, and no more than it has room for', () => {
        const dots = new Dots();
        dots.put([5, 6]);
        expect(dots.count).toBe(2);
        expect([laid()[0], laid()[16]]).toEqual([5, 6]);
        const more = vi.mocked(lite.setThinInstances);
        dots.put([1, 2, 3, 4]);
        expect(more).toHaveBeenLastCalledWith(expect.anything(), expect.any(Float32Array), 4);
    });

    it('draws none when it is given none', () => {
        const dots = new Dots();
        dots.put([1]);
        dots.put([]);
        expect(dots.count).toBe(0);
        expect(lastCount()).toBe(0);
    });

    it('keeps its one buffer: a frame allocates none', () => {
        const dots = new Dots();
        const made = vi.spyOn(globalThis, 'Float32Array');
        for (let i = 0; i < 30; i++) dots.put([i, i, i]);
        expect(made).not.toHaveBeenCalled();
        made.mockRestore();
    });

    it('sends each item’s colour too, when it is asked to', () => {
        const dots = new Dots(true);
        dots.put([3]);
        expect(vi.mocked(lite.setThinInstanceColors).mock.calls.at(-1)![1][0]).toBe(6);
        expect(lite.setThinInstanceColors).toHaveBeenCalledOnce();
        const plain = new Dots();
        vi.mocked(lite.setThinInstanceColors).mockClear();
        plain.put([3]);
        expect(lite.setThinInstanceColors).not.toHaveBeenCalled();
    });

    it('lays what it was given while hidden, but shows none of it until it is shown', () => {
        const dots = new Dots();
        dots.setActive(false);
        dots.put([1, 2]);
        expect(lastCount()).toBe(0);
        dots.setActive(true);
        expect(lastCount()).toBe(2);
    });

    it('leaves the scene when disposed', () => {
        new Dots().dispose();
        expect(lite.removeFromScene).toHaveBeenCalledOnce();
    });
});

describe('Cloud', () => {
    it('lays its cubes once, with their colours, and counts them', () => {
        const bits = new Bits(5);
        expect(bits.count).toBe(5);
        expect(lite.setThinInstances).toHaveBeenCalledWith(expect.anything(), expect.any(Float32Array), 5);
        expect(lite.setThinInstanceColors).toHaveBeenCalledOnce();
    });

    it('owns its material, put on the mesh, and a clock it moves on and gives the shader', () => {
        const material = {} as never;
        const target = mesh() as { material?: unknown };
        const timed = new Timed(target, material);
        expect(target.material).toBe(material);
        timed.update(0.5);
        timed.update(0.25);
        expect(timed.time).toBe(0.75);
        expect(lite.setShaderFloat).toHaveBeenLastCalledWith(material, 'time', 0.75);
    });

    it('is hidden and shown as a whole, and not picked', () => {
        const bits = new Bits(5);
        bits.setActive(false);
        expect(lastCount()).toBe(0);
        bits.setActive(true);
        expect(lastCount()).toBe(5);
    });
});
