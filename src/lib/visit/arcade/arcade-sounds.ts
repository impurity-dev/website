/**
 * What the arcade sounds like where you stand, and what each thing done in it sounds like.
 * The three live cabinets each run their own attract tune (DEEP STACK is dark and silent),
 * louder as you walk up and from the side they stand on; rain beats on the glass of the doors.
 * Pure: a spot in, the room's mix out (`kit/audio/mixer/audio-room.ts`); a deed in, its sounds out.
 */
import { BEDS, JUKEBOX, placeSource, type BedId, type Effect, type Room, type RoomSource } from '#lib/kit/audio';
import type { Deed } from '#lib/kit/explore';
import { CABINETS, DOORS, ROW_Z, STANDS, type LiveCabinet, type Spot } from '#lib/visit/arcade/room/room';

/** Each live cabinet's attract loop, two bars of sixteenths (MIDI notes, -1 a rest). */
export const ATTRACT: Record<LiveCabinet['id'], readonly number[]> = {
    // PACKET RUN: a busy run up and down, packets racing along a wire
    'packet-run': [76, -1, 79, -1, 83, -1, 79, -1, 76, -1, 74, -1, 71, -1, -1, -1, 76, -1, 79, -1, 83, -1, 86, -1, 88, -1, -1, -1, -1, -1, -1, -1],
    // QUORUM: three notes in agreement, then a fourth that holds out
    quorum: [72, -1, -1, -1, 76, -1, -1, -1, 79, -1, -1, -1, -1, -1, -1, -1, 72, -1, -1, -1, 76, -1, -1, -1, 79, -1, -1, -1, 78, -1, -1, -1],
    // RAINLINE: slow high drops, falling
    rainline: [91, -1, -1, -1, -1, -1, 88, -1, -1, -1, -1, -1, 84, -1, -1, -1, -1, -1, -1, -1, 86, -1, -1, -1, -1, -1, 83, -1, -1, -1, -1, -1]
};

/** The racing music: a driving, rolling eighth-note bass with a bright call over it, two bars. */
export const RACE_TUNE: readonly number[] = [45, 57, 45, 57, 45, 57, 45, 69, 45, 57, 45, 57, 48, 60, 52, 64, 43, 55, 43, 55, 43, 55, 43, 67, 43, 55, 43, 55, 47, 59, 50, 62];

/** The track of the jukebox that drives (four on the floor, a rolling bass): what plays at the karts. */
export const RACING_TRACK = JUKEBOX.findIndex((t) => t.title === 'Echo Park 2084');

/**
 * The machines that hum softly where they stand, each a bed (`kit/audio/beds/machines.ts`) heard only
 * close to (`near` is short): the live cabinets, the dead one's failing supply, the changer, the
 * claw, the booth, the counter and the pinball.
 */
export const SOFT: readonly {
    id: string;
    machine: BedId;
    at: readonly [number, number, number];
}[] = [
    { id: 'packet-run:soft', machine: 'fan', at: [-6, 5, ROW_Z] },
    { id: 'quorum:soft', machine: 'relay', at: [-1, 5, ROW_Z] },
    { id: 'rainline:soft', machine: 'drip', at: [4, 5, ROW_Z] },
    { id: 'deep-stack:soft', machine: 'failing', at: [9, 5, ROW_Z] },
    { id: 'changer:soft', machine: 'hopper', at: [-16, 4, 1] },
    { id: 'claw:soft', machine: 'crt', at: [19, 5, 28] },
    { id: 'booth:soft', machine: 'capacitor', at: [6, 5, 54] },
    { id: 'counter:soft', machine: 'printer', at: [16, 4, 1] },
    { id: 'pinball:soft', machine: 'solenoid', at: [19.5, 4, 16.5] }
];

/** How near a soft machine must be to be heard at full. */
const SOFT_NEAR = 3;

/** The level of the room's sources, as heard right up close. */
const LEVEL = { cabinet: 0.55, rain: 0.5, race: 0.75 };

/** The arcade around someone standing at `spot`. */
export const arcadeRoom = (spot: Spot): Room => {
    const { feet, faces } = STANDS[spot];
    const cabinets = CABINETS.filter((c): c is LiveCabinet => !('dead' in c)).map((c) => {
        const { gain, pan } = placeSource(feet, faces, [c.x, 5, ROW_Z]);
        return { id: c.id, gain: gain * LEVEL.cabinet, pan, sound: { tune: ATTRACT[c.id] } };
    });
    const glass = placeSource(feet, faces, [DOORS.x, 5, 0], 8);
    // the track hall's racing music: all of it at the karts, a faint thump through the wall elsewhere
    const race = placeSource(feet, faces, [0, 4, 100], 40);
    // the hall is always going: its buzz, and the traffic through the doors; the kart hall's engines
    const hall = placeSource(feet, faces, [0, 5, 30], 70);
    const street = placeSource(feet, faces, [DOORS.x, 5, 0], 10);
    const engines = placeSource(feet, faces, [0, 4, 100], 40);
    const bed = (id: string, name: BedId, at: { gain: number; pan: number }, scale = 1): RoomSource => ({
        id,
        gain: at.gain * BEDS[name].level * scale,
        pan: at.pan,
        sound: { bed: name }
    });
    const soft = SOFT.map(({ id, machine, at }) => bed(id, machine, placeSource(feet, faces, at, SOFT_NEAR)));
    return [
        bed('hall', 'hall', { gain: hall.gain, pan: hall.pan * 0.3 }),
        bed('leak', 'traffic', street, 0.8),
        bed('engines', 'karts', engines, spot === 'gokarts' ? 1 : 0.25),
        ...soft,
        ...cabinets,
        {
            id: 'race',
            gain: race.gain * LEVEL.race * (spot === 'gokarts' ? 1 : 0.18),
            pan: race.pan,
            sound: { tune: RACE_TUNE }
        },
        { id: 'rain', gain: glass.gain * LEVEL.rain, pan: glass.pan, sound: 'rain' as const }
    ];
};

/** A sound, `after` seconds from the deed. */
export type Cue = { effect: Effect; after: number };

/** What a deed done in the arcade sounds like (nothing, for one it has no sound for). */
export const deedSounds = (deed: Deed): Cue[] => {
    const now = (effect: Effect, after = 0): Cue => ({ effect, after });
    switch (deed.verb) {
        case 'play':
            return deed.thing === 'deep-stack' ? [] : [now('cabinet')];
        case 'take':
            return [now('pickup')];
        // a lesson done: the ticket printing, and the jingle
        case 'clear':
            return [now('ticket'), now('cleared', 0.55)];
        case 'use':
            switch (deed.thing) {
                case 'changer':
                    return [now('coin')];
                // the claw always runs; on a win it closes on something and lifts it
                case 'claw':
                    return deed.detail ? [now('claw'), now('grab', 1.7)] : [now('claw')];
                case 'booth':
                    return [now('shutter', 0.4), now('shutter', 1.1), now('shutter', 1.8), now('ticket', 2.6)];
                case 'bell':
                    return [now('bell')];
                // the loop told something: kill, partition, heal, retry
                case 'track':
                    return [now(['claw', 'needle', 'cleared', 'coin'][deed.detail ?? 0] as Effect)];
                case 'jukebox':
                    return [now('needle')];
            }
    }
    return [];
};
