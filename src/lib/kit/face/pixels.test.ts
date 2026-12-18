import { describe, expect, it } from 'vitest';
import { EMOTIONS, LOOKS } from './expression';
import { PixelGrid, H, mix, rgba, W } from './pixels';
import { characterFrame, type Pose } from './sprites';

const pose = (over: Partial<Pose> = {}): Pose => ({
    emotion: 'calm',
    look: LOOKS.calm,
    gaze: { x: 0, y: 0, blink: 1, mouth: 0 },
    clock: 0,
    ...over
});
const filled = (g: PixelGrid, from: number, to: number) => {
    let n = 0;
    for (let y = from; y < to; y++) for (let x = 0; x < W; x++) if (g.get(x, y)) n++;
    return n;
};
const same = (a: PixelGrid, b: PixelGrid) => a.px.every((v, i) => v === b.px[i]);

describe('the pixel grid', () => {
    it('is square', () => expect(W).toBe(H));

    it('reads colours as a canvas does and mixes them', () => {
        expect(rgba('#ff0000')).toBe(0xff0000ff);
        expect(rgba('#0f0')).toBe(0xff00ff00);
        expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    });

    it('draws an ellipse symmetrically, a rect, and an outline around them', () => {
        const g = new PixelGrid();
        const c = rgba('#fff');
        g.ellipse(20, 20, 6, 4, c);
        for (let y = 0; y < H; y++) for (let x = 1; x <= 6; x++) expect(!!g.get(20 - x, y)).toBe(!!g.get(20 + x, y));
        g.outline(rgba('#000'));
        expect(g.get(20, 15)).toBe(rgba('#000'));
        expect(g.get(20, 20)).toBe(c);
    });

    it('fills a polygon and slides rows sideways', () => {
        const g = new PixelGrid();
        g.poly(
            [
                [10, 10],
                [20, 10],
                [20, 20],
                [10, 20]
            ],
            rgba('#fff')
        );
        expect(g.get(15, 15)).toBeTruthy();
        expect(g.get(25, 15)).toBe(0);
        g.shiftRows(10, 20, 5);
        expect(g.get(12, 15)).toBe(0);
        expect(g.get(27, 15)).toBe(0);
        expect(g.get(22, 15)).toBeTruthy();
    });
});

describe('the characters', () => {
    const WHO = ['vesper', 'orin', 'butler', 'overrun', 'attendant', 'watcher'];

    it('draws every character in every emotion, inside the grid, the same way twice', () => {
        for (const who of WHO)
            for (const emotion of EMOTIONS) {
                const p = pose({ emotion, look: LOOKS[emotion] });
                const a = characterFrame(who, p);
                expect(filled(a, 0, H)).toBeGreaterThan(300);
                expect(same(a, characterFrame(who, p))).toBe(true);
            }
    });

    it('shows feeling: another emotion, and a mouth open to talk, are other pictures', () => {
        const calm = characterFrame('vesper', pose());
        expect(same(calm, characterFrame('vesper', pose({ emotion: 'afraid', look: LOOKS.afraid })))).toBe(false);
        expect(same(calm, characterFrame('vesper', pose({ gaze: { x: 0, y: 0, blink: 1, mouth: 1 } })))).toBe(false);
        expect(same(calm, characterFrame('vesper', pose({ gaze: { x: 0, y: 0, blink: 0.08, mouth: 0 } })))).toBe(false);
    });

    it('gives WINSLOW a top hat, and nobody else', () => {
        // the crown of the hat is up in the top rows, where no one else has anything
        expect(filled(characterFrame('butler', pose()), 0, 12)).toBeGreaterThan(100);
        expect(filled(characterFrame('overrun', pose()), 0, 12)).toBeGreaterThan(100);
        expect(filled(characterFrame('orin', pose()), 0, 8)).toBe(0);
        expect(filled(characterFrame('vesper', pose()), 0, 4)).toBe(0);
    });

    it('shows a question mark, not the face, for someone not met yet', () => {
        const met = characterFrame('vesper', pose());
        const stranger = characterFrame('vesper', pose(), true);
        expect(same(met, stranger)).toBe(false);
        // it does not depend on how they feel
        expect(same(stranger, characterFrame('vesper', pose({ emotion: 'afraid', look: LOOKS.afraid }), true))).toBe(true);
    });

    it('tears WINSLOW as something takes hold, and brings him apart as he dies', () => {
        const clean = characterFrame('butler', pose({ clock: 1 }));
        const torn = characterFrame('butler', pose({ clock: 1, corruption: 1 }));
        expect(same(clean, torn)).toBe(false);
        const dying = characterFrame('butler', pose({ clock: 1, dying: 0.6 }));
        expect(filled(dying, 0, H)).toBeLessThan(filled(clean, 0, H) * 0.6);
        // at the end only the flat line is left
        const gone = characterFrame('butler', pose({ clock: 1, dying: 1 }));
        expect(filled(gone, 0, H)).toBe(W);
    });

    it('draws the Watcher as a creature: a great eye that fills the frame, in red, and a mouth that opens', () => {
        const shut = characterFrame('watcher', pose({ emotion: 'angry', look: LOOKS.angry }));
        const open = characterFrame('watcher', pose({ emotion: 'angry', look: LOOKS.angry, gaze: { x: 0, y: 0, blink: 1, mouth: 1 } }));
        expect(filled(shut, 0, H)).toBeGreaterThan(1500);
        expect(same(shut, open)).toBe(false);
        let red = 0;
        for (let i = 0; i < shut.px.length; i++) if ((shut.px[i] & 0xff) > 0xb0 && ((shut.px[i] >> 8) & 0xff) < 0x60) red++;
        expect(red).toBeGreaterThan(40);
    });

    it('moves the not-yet-met icon and keeps it mysterious: a dark hood, no face', () => {
        const a = characterFrame('vesper', pose({ clock: 0 }), true);
        const b = characterFrame('vesper', pose({ clock: 1.3 }), true);
        expect(same(a, b)).toBe(false);
        // no skin or hair of theirs is shown
        const skin = rgba('#dca37f');
        expect(a.px.includes(skin)).toBe(false);
    });
});
