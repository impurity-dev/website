/**
 * A room's own sounds, around wherever the visitor stands: each source a level and a side
 * (`pan`, -1 left to 1 right), and either a little tune played on the music's sixteenths (a
 * cabinet's attract loop, as MIDI notes, -1 a rest) or rain on glass. Whoever knows the room
 * works out the mix for where you stand; the engine only plays it. Pure.
 */
import type { BedId } from '#lib/kit/audio/beds/beds';

export type RoomSource = {
    id: string;
    gain: number;
    pan: number;
    /** A tune on the sixteenths, rain on glass, or a bed that is always going (`beds.ts`). */
    sound: { tune: readonly number[] } | { bed: BedId } | 'rain';
};
export type Room = readonly RoomSource[];

/**
 * How loud and which side a source at `at` is, for someone standing at `feet` looking at
 * `faces` (x across, z along; left-handed: x is to the right of z). Loud within `near`, then
 * falling away with distance; never quite silent within the room.
 */
export const placeSource = (feet: readonly number[], faces: readonly number[], at: readonly number[], near = 6) => {
    const [dx, dz] = [at[0] - feet[0], at[2] - feet[2]];
    const distance = Math.hypot(dx, dz);
    const [fx, fz] = [faces[0] - feet[0], faces[2] - feet[2]];
    const ahead = Math.hypot(fx, fz) || 1;
    // right of the way you face: (fz, -fx) in a left-handed frame
    const side = distance ? (dx * fz - dz * fx) / (ahead * distance) : 0;
    return {
        gain: Math.min(1, near / Math.max(near, distance)),
        pan: Math.max(-1, Math.min(1, side * 0.8))
    };
};

/** Which note a source's tune plays on sixteenth `step`, if any. */
export const tuneNote = (source: RoomSource, step: number): number | undefined => {
    if (source.sound === 'rain' || !('tune' in source.sound)) return undefined;
    const { tune } = source.sound;
    const note = tune[((step % tune.length) + tune.length) % tune.length];
    return note >= 0 ? note : undefined;
};
