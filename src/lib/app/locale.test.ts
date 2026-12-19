import { describe, expect, it } from 'vitest';
import { LocaleMachine } from './locale';
import { streetRoom, LOCALES } from '#lib/visit/street';
import { BEDS } from '#lib/kit/audio';

const started = () => {
    const locale = new LocaleMachine();
    locale.start();
    return locale;
};

describe('the locale machine', () => {
    it('follows where you stand: station, street, café, alley, the chase', () => {
        const locale = started();
        const stand = (station: string) => {
            locale.send({ type: 'stood', place: 'hub', station });
            return locale.state;
        };
        expect(stand('platform')).toBe('station');
        expect(stand('stall')).toBe('street');
        expect(stand('cafe')).toBe('cafe');
        expect(stand('backalley')).toBe('passage');
        expect(stand('run:chase1')).toBe('run');
        expect(stand('run:train')).toBe('roof');
    });

    it('is quiet in the arcade (its room is its own) and the street again on stepping out', () => {
        const locale = started();
        locale.send({ type: 'stood', place: 'arcade', station: 'row' });
        expect(locale.state).toBe('quiet');
        locale.send({ type: 'mood', mood: 'calm', where: 'arcade' });
        expect(locale.state).toBe('quiet');
        locale.send({ type: 'mood', mood: 'calm', where: 'street' });
        expect(locale.state).toBe('street');
    });

    it('goes to the safehouse when sheltered and the city when hunted, and keeps the city on the causeway', () => {
        const locale = started();
        locale.send({ type: 'mood', mood: 'sheltered' });
        expect(locale.state).toBe('safehouse');
        locale.send({ type: 'mood', mood: 'hunted' });
        expect(locale.state).toBe('city');
        locale.send({ type: 'stood', place: 'hub', station: 3 });
        expect(locale.state).toBe('city');
    });
});

describe('each locale’s mix', () => {
    it('always has a bed going, none louder than its own ceiling', () => {
        for (const locale of LOCALES) {
            const room = streetRoom(locale);
            expect(room.length).toBeGreaterThan(0);
            for (const source of room) {
                const bed = typeof source.sound === 'object' && 'bed' in source.sound;
                expect(bed).toBe(true);
                expect(source.gain).toBeGreaterThan(0);
                if (typeof source.sound === 'object' && 'bed' in source.sound) expect(source.gain).toBeLessThanOrEqual(BEDS[source.sound.bed].level);
            }
        }
    });

    it('sounds different from one locale to the next', () => {
        const mixes = LOCALES.map((l) =>
            streetRoom(l)
                .map((s) => `${s.id}@${s.gain}`)
                .join()
        );
        expect(new Set(mixes).size).toBe(LOCALES.length);
    });
});

describe('the locale in the city', () => {
    it('is the city’s once you stand at any of its waypoints, from any bed', () => {
        const locale = started();
        locale.send({ type: 'mood', mood: 'calm', where: 'street' });
        expect(locale.state).toBe('street');
        locale.send({ type: 'ward', ward: 'harbour' });
        expect(locale.state).toBe('city');
        locale.send({ type: 'ward', ward: 'edge' });
        expect(locale.state).toBe('city');
    });
});
