import { describe, expect, it } from 'vitest';
import { BEDS } from '#lib/kit/audio';
import { localeOf, LOCALES, streetRoom } from './street-sounds';

describe('street sounds', () => {
    it('gives every locale a mix of beds that exist, each with a voice of its own', () => {
        for (const locale of LOCALES) {
            const room = streetRoom(locale);

            expect(room.length, locale).toBeGreaterThan(0);
            expect(new Set(room.map((s) => s.id)).size, locale).toBe(room.length);
            for (const source of room) {
                expect(source.sound, locale).toHaveProperty('bed');
                expect(Object.keys(BEDS), locale).toContain((source.sound as { bed: string }).bed);
                expect(source.gain, locale).toBeGreaterThan(0);
                expect(source.pan, locale).toBe(0);
            }
        }
    });

    it('lets a bed two places share keep its voice across the step between them', () => {
        const ids = (l: (typeof LOCALES)[number]) => streetRoom(l).map((s) => s.id);

        expect(ids('street').filter((id) => ids('run').includes(id))).toContain('bed:street');
    });

    it('scales a bed’s own level by how much of it a place has', () => {
        const [loud] = streetRoom('street');
        const [soft] = streetRoom('cafe');

        expect(loud.gain).toBeCloseTo(BEDS.street.level);
        expect(soft.gain).toBeCloseTo(BEDS.street.level * 0.45);
    });

    it('puts the safehouse by itself, wherever the story says you stand', () => {
        expect(localeOf('safehouse', 'run:train')).toBe('safehouse');
        expect(localeOf('safehouse', undefined)).toBe('safehouse');
    });

    it('knows the stands of the station, the cafe, the alleys, and the falling roof', () => {
        expect(localeOf('hub', 'platform')).toBe('station');
        expect(localeOf('hub', 'cafe')).toBe('cafe');
        expect(localeOf('hub', 'alley')).toBe('passage');
        expect(localeOf('hub', 'falling')).toBe('roof');
        expect(localeOf('hub', 'run:train')).toBe('roof');
    });

    it('is the street for anywhere else, a number or nothing', () => {
        expect(localeOf('hub', 3)).toBe('street');
        expect(localeOf('hub', undefined)).toBe('street');
        expect(localeOf('hub', 'somewhere new')).toBe('street');
    });
});
