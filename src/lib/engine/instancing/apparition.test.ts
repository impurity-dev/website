import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import { Disc } from '#lib/engine/effects/surface/disc';
import { Apparition } from './apparition';
import { writeSheet } from './sheet';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

class Ghost extends Apparition<Disc> {
    constructor() {
        super({ scene: createFakeScene() as never, mesh: lite.createBox({} as never, {}) as never, item: new Disc({ at: [1, 2, 3], width: 4 }) });
    }
    burn = (on: boolean) => this.burns(on);
    update = () => this.sync();
}
const lastCount = () => vi.mocked(lite.setThinInstanceCount).mock.calls.at(-1)![1];

describe('Apparition', () => {
    it('is there only while it burns, and starts out', () => {
        const ghost = new Ghost();
        expect(lastCount()).toBe(0);
        ghost.burn(true);
        expect(lastCount()).toBe(1);
        ghost.burn(false);
        expect(lastCount()).toBe(0);
    });

    it('goes dark when told to leave, but is not brought back by being told to return', () => {
        const ghost = new Ghost();
        ghost.burn(true);
        ghost.setActive(false);
        expect(lastCount()).toBe(0);
        ghost.setActive(true);
        expect(lastCount()).toBe(0);
        ghost.burn(true);
        expect(lastCount()).toBe(1);
    });
});

describe('Disc', () => {
    it('is flat, wide either way, at its place', () => {
        const out = new Float32Array(16);
        const disc = new Disc({ at: [1, 2, 3], width: 4 });
        disc.writeMatrix(out, 0);
        expect(Array.from(out)).toEqual([4, 0, 0, 0, 0, Math.fround(0.1), 0, 0, 0, 0, 4, 0, 1, 2, 3, 1]);
        expect(disc.at).toEqual([1, 2, 3]);
        expect(disc.changed).toBe(true);
        disc.settle();
        expect(disc.changed).toBe(false);
    });
});

describe('writeSheet', () => {
    it('writes out of it, up it and across it as columns, the spare row and its middle last', () => {
        const out = new Float32Array(32);
        writeSheet(out, 16, { at: [1, 2, 3], facing: [0, 1], wide: 4, high: 5, thick: 0.1 }, [7, 8, 9]);
        expect(Array.from(out.slice(16))).toEqual([0, 0, 0.1, 7, 0, 5, 0, 8, -4, 0, 0, 9, 1, 2, 3, 1].map(Math.fround));
        expect(out.slice(0, 16).every((v) => v === 0)).toBe(true);
    });
});
