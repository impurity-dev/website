import { describe, expect, it } from 'vitest';
import { effectExhibits } from '#lib/engine/effects/_stories/Effects.exhibits';
import { argTypesOf, controlsFor, defaultsOf, hexOf, rgbOf } from './controls';

describe('story controls', () => {
    it('start at their values, and keep the class’s apart from the showcase’s', () => {
        const a = controlsFor('class').number('power', 1, [0, 1], 'Brightness.', {
            on: 'Beam.power'
        });
        const b = controlsFor('showcase').boolean('loop', true, 'Replay.');
        expect(defaultsOf([a, b])).toEqual({ power: 1, loop: true });
        const types = argTypesOf('Beam', [a, b]);
        expect(types.power.table.category).toBe('On the class: Beam');
        expect(types.power.description).toContain('Beam.power');
        expect(types.loop.table.category).toBe('Showcase only (not on the class)');
        expect(types.loop.description).toContain('not on the class');
    });

    it('read colours as the picker writes them', () => {
        expect(rgbOf('#ff8000')).toEqual([1, 128 / 255, 0]);
        expect(rgbOf('rgba(0, 255, 0, 1)')).toEqual([0, 1, 0]);
        expect(rgbOf('#fff')).toEqual([1, 1, 1]);
        expect(hexOf(rgbOf('#3366cc'))).toBe('#3366cc');
    });

    it('say where every control of an effect belongs, with a name of its own', () => {
        for (const exhibit of effectExhibits) {
            const names = (exhibit.controls ?? []).map((c) => c.name);
            expect(exhibit.thing, exhibit.id).toBeTruthy();
            expect(names.length, exhibit.id).toBeGreaterThan(2);
            expect(new Set(names).size, exhibit.id).toBe(names.length);
            for (const c of exhibit.controls ?? []) {
                expect(c.doc, `${exhibit.id}.${c.name}`).not.toBe('');
                if (c.owner === 'class') expect(c.on, `${exhibit.id}.${c.name}`).toBeTruthy();
            }
        }
    });
});
