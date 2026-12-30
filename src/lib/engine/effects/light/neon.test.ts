import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

import {
    addToScene,
    createFakeScene,
    removeFromScene,
    setShaderFloat,
    setThinInstanceCount,
    setThinInstances,
    updateDynamicTexture,
    updateStorageBuffer
} from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { ATLAS, cellOf, FaceWork, NeonSigns, packCells, SIGN_FONT, type NeonSign, type NeonState } from './neon';

const sign = (text: string, vertical = false): NeonSign => ({ id: text, text, vertical, size: 1 });

describe('the picture the signs’ words are drawn in', () => {
    it('gives an upright sign a tall cell, and a level one a wide cell', () => {
        const up = cellOf(sign('カラオケ', true));
        const level = cellOf(sign('NOODLES'));
        expect(up.high).toBeGreaterThan(up.wide * 2);
        expect(level.wide).toBeGreaterThan(level.high * 2);
    });

    it('sets every cell inside it, none over another', () => {
        const cells = Array.from({ length: 30 }, (_, i) => cellOf(sign('レジュメ前'.slice(0, 1 + (i % 5)), i % 2 === 0)));
        const placed = packCells(cells).map((p, i) => ({ ...p, ...cells[i] }));
        for (const a of placed) {
            expect(a.x + a.wide).toBeLessThanOrEqual(ATLAS.width);
            expect(a.y + a.high).toBeLessThanOrEqual(ATLAS.height);
            for (const b of placed) if (a !== b) expect(a.x + a.wide <= b.x || b.x + b.wide <= a.x || a.y + a.high <= b.y || b.y + b.high <= a.y).toBe(true);
        }
    });
});

const shaders = { get: () => ({ vertex: '', fragment: '' }) } as unknown as ShaderLibrary;
const signs: NeonSign[] = [
    { id: 'a', text: 'NOODLES', vertical: false, size: 2 },
    { id: 'b', text: 'バー', vertical: true, size: 2 }
];
const lit = (id: string, over: Partial<NeonState> = {}): NeonState => ({
    id,
    at: [1, 2, 3],
    across: [1, 0],
    out: [0, 1],
    colour: [1, 0, 0.5],
    lit: 1,
    flicker: 0,
    ...over
});
const make = (indoors?: boolean) => new NeonSigns({ scene: createFakeScene(), shaders, name: 'neon', signs, font: SIGN_FONT, indoors });

describe('NeonSigns', () => {
    afterEach(() => vi.clearAllMocks());

    it('is added to the scene, and taken out on dispose', () => {
        const neon = make();
        expect(addToScene).toHaveBeenCalledTimes(1);
        neon.dispose();
        expect(removeFromScene).toHaveBeenCalledTimes(1);
    });

    it('draws no words where there is no page', () => {
        make();
        expect(updateDynamicTexture).not.toHaveBeenCalled();
    });

    it('draws the words on a page, level ones across and upright ones down', () => {
        const fills: string[] = [];
        const ink = { fillText: (t: string) => fills.push(t), fillStyle: '', textAlign: '', textBaseline: '', font: '' };
        vi.stubGlobal('document', { createElement: () => ({ getContext: () => ink }) });
        try {
            make();
        } finally {
            vi.unstubAllGlobals();
        }
        expect(fills).toEqual(['NOODLES', 'バ', 'ー']);
        expect(updateDynamicTexture).toHaveBeenCalledTimes(1);
    });

    it('draws nothing once disposed before the words arrive', () => {
        const ink = { fillText: vi.fn(), fillStyle: '', textAlign: '', textBaseline: '', font: '' };
        vi.stubGlobal('document', { createElement: () => ({ getContext: () => ink }) });
        try {
            const neon = make();
            vi.clearAllMocks();
            neon.dispose();
            // @ts-expect-error reaching the private lettering to see it refuse
            neon.letter([], SIGN_FONT);
        } finally {
            vi.unstubAllGlobals();
        }
        expect(updateDynamicTexture).not.toHaveBeenCalled();
    });

    it('lights the signs named, ignores an unknown one, and skips a repeat', () => {
        const neon = make();
        vi.clearAllMocks();
        neon.show([lit('a'), lit('nope')]);
        expect(updateStorageBuffer).toHaveBeenCalledTimes(1);
        expect(setThinInstances).toHaveBeenCalledTimes(1);
        neon.show([lit('a'), lit('nope')]);
        expect(updateStorageBuffer).toHaveBeenCalledTimes(1);
    });

    it('keeps what it shows hidden while inactive, and brings it back', () => {
        const neon = make();
        neon.setActive(false);
        expect(setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        vi.clearAllMocks();
        neon.setActive(false);
        expect(setThinInstanceCount).not.toHaveBeenCalled();
        neon.show([lit('b')]);
        expect(setThinInstances).not.toHaveBeenCalled();
        neon.setActive(true);
        expect(setThinInstances).toHaveBeenCalledTimes(1);
        expect(setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 2);
    });

    it('sets how far indoors it is, and counts its time', () => {
        const neon = make(true);
        neon.setIndoors(0.7);
        expect(setShaderFloat).toHaveBeenLastCalledWith(expect.anything(), 'clear', 0.7);
        neon.update(0.5);
        neon.update(0.25);
        expect(setShaderFloat).toHaveBeenLastCalledWith(expect.anything(), 'time', 0.75);
    });
});

describe('FaceWork', () => {
    it('is named for its face, and loads nothing where there is no page', async () => {
        const work = new FaceWork({ font: SIGN_FONT });
        expect(work.id).toBe('face-noto-sans-jp-signs');
        await expect(work.run()).resolves.toBeUndefined();
    });

    it('adds the loaded face to the page’s fonts', async () => {
        const added: unknown[] = [];
        const loaded = {};
        vi.stubGlobal('document', { fonts: { add: (f: unknown) => added.push(f) } });
        vi.stubGlobal(
            'FontFace',
            class {
                load = () => Promise.resolve(loaded);
            }
        );
        try {
            await new FaceWork({ font: SIGN_FONT }).run();
        } finally {
            vi.unstubAllGlobals();
        }
        expect(added).toEqual([loaded]);
    });
});
