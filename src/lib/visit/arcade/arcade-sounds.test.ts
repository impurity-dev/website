import { describe, expect, it } from 'vitest';
import { BEDS, MACHINE_CEILING, placeSource, tuneNote } from '#lib/kit/audio';
import { JUKEBOX } from '#lib/kit/audio';
import { arcadeRoom, ATTRACT, deedSounds, RACE_TUNE, RACING_TRACK, SOFT } from './arcade-sounds';
import { CABINETS, SPOTS } from '#lib/visit/arcade/room/room';

const source = (spot: (typeof SPOTS)[number], id: string) => arcadeRoom(spot).find((s) => s.id === id)!;

describe('the arcade’s sounds', () => {
    it('hears a thing on the right on the right, ahead in the middle, and nearer louder', () => {
        const right = placeSource([0, 0, 0], [0, 0, 10], [10, 0, 0]);
        const left = placeSource([0, 0, 0], [0, 0, 10], [-10, 0, 0]);
        const ahead = placeSource([0, 0, 0], [0, 0, 10], [0, 0, 10]);
        expect(right.pan).toBeGreaterThan(0.5);
        expect(left.pan).toBeLessThan(-0.5);
        expect(Math.abs(ahead.pan)).toBeLessThan(0.01);
        expect(placeSource([0, 0, 0], [0, 0, 1], [0, 0, 3]).gain).toBeGreaterThan(placeSource([0, 0, 0], [0, 0, 1], [0, 0, 30]).gain);
    });

    it('plays the live cabinets louder in the row than at the door, and the rain louder at the door', () => {
        for (const id of ['packet-run', 'quorum', 'rainline']) expect(source('row', id).gain).toBeGreaterThan(source('door', id).gain);
        expect(source('door', 'rain').gain).toBeGreaterThan(source('booth', 'rain').gain);
        // facing the row, PACKET RUN is on the left and RAINLINE on the right
        expect(source('row', 'packet-run').pan).toBeLessThan(0);
        expect(source('row', 'rainline').pan).toBeGreaterThan(0);
    });

    it('keeps the dead cabinet silent, and gives each live one its own tune', () => {
        expect(arcadeRoom('row').some((s) => s.id === 'deep-stack')).toBe(false);
        const live = CABINETS.filter((c) => !('dead' in c && c.dead)).map((c) => c.id);
        expect(Object.keys(ATTRACT).sort()).toEqual([...live].sort());
        expect(new Set(Object.values(ATTRACT).map((t) => t.join())).size).toBe(live.length);
        const quorum = source('row', 'quorum');
        expect(tuneNote(quorum, 0)).toBe(72);
        expect(tuneNote(quorum, 1)).toBeUndefined();
        expect(tuneNote(source('row', 'rain'), 0)).toBeUndefined();
    });

    it('always has a bed going wherever you stand, and the machines hum only close to', () => {
        for (const spot of SPOTS) {
            const room = arcadeRoom(spot);
            expect(source(spot, 'hall').gain).toBeGreaterThan(0);
            for (const s of room) if (typeof s.sound === 'object' && 'bed' in s.sound) expect(s.gain).toBeLessThanOrEqual(BEDS[s.sound.bed].level);
        }
        // a soft machine: at its side it is heard, across the hall it is nearly nothing
        expect(source('change', 'changer:soft').gain).toBeGreaterThan(source('claw', 'changer:soft').gain * 3);
        for (const { id } of SOFT) expect(source('row', id).gain).toBeLessThanOrEqual(MACHINE_CEILING);
        // the dead cabinet still has its failing supply, but no tune
        expect(tuneNote(source('row', 'deep-stack:soft'), 0)).toBeUndefined();
        // the karts' engines are loud at the karts and faint elsewhere
        expect(source('gokarts', 'engines').gain).toBeGreaterThan(source('door', 'engines').gain * 2);
    });

    it('sounds out each deed: coins, the claw and its grab on a win, the booth’s flashes, tickets', () => {
        expect(deedSounds({ verb: 'use', thing: 'changer' }).map((c) => c.effect)).toEqual(['coin']);
        expect(deedSounds({ verb: 'use', thing: 'claw', detail: 0 }).map((c) => c.effect)).toEqual(['claw']);
        expect(deedSounds({ verb: 'use', thing: 'claw', detail: 1 }).map((c) => c.effect)).toEqual(['claw', 'grab']);
        expect(deedSounds({ verb: 'use', thing: 'booth' }).filter((c) => c.effect === 'shutter')).toHaveLength(3);
        expect(deedSounds({ verb: 'play', thing: 'deep-stack' })).toEqual([]);
        expect(deedSounds({ verb: 'play', thing: 'quorum' })[0].effect).toBe('cabinet');
        expect(deedSounds({ verb: 'use', thing: 'jukebox', detail: 2 })[0].effect).toBe('needle');
        expect(deedSounds({ verb: 'glance', thing: 'doors' })).toEqual([]);
    });

    it('plays racing music at the karts: all of it there, a faint thump elsewhere, and the driving track', () => {
        const at = source('gokarts', 'race');
        const away = source('row', 'race');
        expect(at.gain).toBeGreaterThan(0.5);
        expect(away.gain).toBeLessThan(at.gain * 0.3);
        expect(RACE_TUNE).toHaveLength(32);
        expect(RACE_TUNE.filter((n) => n >= 0).length).toBeGreaterThan(24);
        expect(JUKEBOX[RACING_TRACK].title).toBe('Echo Park 2084');
        expect(JUKEBOX[RACING_TRACK].kicks).toEqual([0, 4, 8, 12]);
    });
});
